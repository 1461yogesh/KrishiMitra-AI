"""Owner-scoped weather subscriptions and in-app notices."""
import hashlib,time,math,threading,logging
import httpx
from fastapi import HTTPException
import store as db
import mandi
from monitor import observe

locks=[threading.Lock() for _ in range(32)]
def key(*parts):
    return hashlib.sha256(repr(parts).encode()).hexdigest()

def notice(uid,kind,identity,en,hi):
    try:db.insert('notice',uid,dict(kind=kind,en=en,hi=hi,read=False),key(uid,kind,identity))
    except HTTPException as exc:
        if exc.status_code!=409:raise

def forecast(lat,lon):
    with observe('Open-Meteo'):
        response=httpx.get('https://api.open-meteo.com/v1/forecast',params={
            'latitude':lat,'longitude':lon,'timezone':'Asia/Kolkata','forecast_days':7,
            'daily':'temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max'},timeout=10)
        response.raise_for_status()
        data=response.json()['daily']
        if not data.get('time'):raise ValueError('Missing forecast')
        return data

def point(d):
    try:
        lat,lon=float(d['lat']),float(d['lon'])
        if 6<=lat<=38 and 67<=lon<=98:return round(lat,4),round(lon,4)
    except (ValueError,TypeError,KeyError):pass
    raise HTTPException(400,'Select a field in India')

def run_check(row):
    b=row['body']
    uid=row['owner_id']
    with locks[int(key(row['id'])[:2],16)%32]:
        current=db.records('weather_watch',uid,row['id'])
        if not current or current[0]['rev']!=row['rev']:return
        data=forecast(*point(b))
        b['checked']=int(time.time())
        b['result']='clear'
        day=str(mandi.today())
        if day not in data['time']:raise ValueError('Old forecast')
        i=data['time'].index(day)
        rain=data['precipitation_probability_max'][i]
        wind=data['wind_speed_10m_max'][i]
        if not all(type(x) in (float,int) and math.isfinite(x) for x in (rain,wind)):raise ValueError('Incomplete forecast')
        if rain>=b['rain'] or wind>=b['wind']:
            en=f"{b['name']} · {day} · Rain chance {rain}% · Max wind {wind} km/h"
            hi=f"{b['name']} · {day} · बारिश की संभावना {rain}% · अधिकतम हवा {wind} किमी/घंटा"
            notice(uid,'weather',(row['id'],day),en,hi)
            b['result']='hit'
            if b['email'] and b.get('sent')!=day:
                if not mandi.mail_ready():b['result']='mail_failed'
                else:
                    receipt=key('weather-mail',uid,row['id'],day)
                    try:claim=db.insert('alert_receipt',uid,{'day':day},receipt)
                    except HTTPException as exc:
                        if exc.status_code!=409:raise
                        b['sent']=day
                    else:
                        try:mandi.mail(uid,en,'Weather')
                        except Exception:
                            db.change(claim,None)
                            b['result']='mail_failed'
                        else:b['sent']=day
        db.change(row,b)

def cycle(stop):
    while not stop.is_set():
        try:
            for row in db.scan('weather_watch'):
                if stop.is_set():return
                try:
                    if time.time()-row['body'].get('checked',0)>=10800 and not db.paused(row['owner_id']):
                        run_check(row)
                except Exception:logging.warning('Weather watch deferred')
        except Exception:logging.warning('Weather scheduler unavailable')
        stop.wait(300)
