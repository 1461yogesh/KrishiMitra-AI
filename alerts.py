"""Owner-scoped weather subscriptions and in-app notices."""
from email.utils import parsedate_to_datetime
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


_cache = {}
_guard = threading.Lock()
_lanes = [threading.Lock() for _ in range(32)]
_resume = 0.0

def retry_delay(value):
    try:
        seconds = int(value)
    except (ValueError, TypeError):
        try:
            seconds = parsedate_to_datetime(value).timestamp() - time.time()
        except (ValueError, TypeError, OverflowError, AttributeError, OSError):
            seconds = 900
    return min(86400, max(60, seconds))

def forecast(lat,lon):
    global _resume
    k = (lat,lon,mandi.today())
    with _lanes[hash(k) % len(_lanes)]:
        with _guard:
            now = time.monotonic()
            item = _cache.get(k)
            if item and now < item[0]:
                return item[1]
            if now < _resume:
                raise HTTPException(503,'Weather provider busy. Try later.')
        try:
            daily = _request_daily(lat,lon)
        except httpx.HTTPStatusError as err:
            if err.response.status_code != 429:
                raise
            delay = retry_delay(err.response.headers.get('Retry-After'))
            with _guard:
                _resume = max(_resume, time.monotonic() + delay)
            raise HTTPException(503,'Weather provider busy. Try later.') from None
        with _guard:
            if len(_cache) >= 512:
                _cache.pop(next(iter(_cache)))
            _cache[k] = (time.monotonic()+900,daily)
        return daily

def _request_daily(lat,lon):
    with observe('Open-Meteo'):
        response=httpx.get('https://api.open-meteo.com/v1/forecast',params={
            'latitude':lat,'longitude':lon,'timezone':'Asia/Kolkata','forecast_days':7,
            'daily':'temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max'},timeout=10)
        response.raise_for_status()
        data=response.json()['daily']
        if not isinstance(data,dict) or not isinstance(data.get('time'),list) or str(mandi.today()) not in data['time']:
            raise ValueError('Missing current forecast')
        for field in ('temperature_2m_max','temperature_2m_min','precipitation_sum','precipitation_probability_max','wind_speed_10m_max'):
            if not isinstance(data.get(field),list) or len(data[field])!=len(data['time']):
                raise ValueError('Incomplete forecast')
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
            with _guard:
                delay = _resume-time.monotonic()
            if delay>0:
                stop.wait(min(delay,300))
                continue
            for row in db.scan('weather_watch'):
                if stop.is_set():return
                try:
                    if time.time()-row['body'].get('checked',0)>=10800 and not db.paused(row['owner_id']):
                        run_check(row)
                except Exception as err:
                    with _guard:
                        cooling = _resume > time.monotonic()
                    if cooling:
                        logging.warning('Weather provider cooldown after HTTP 429')
                        break
                    logging.warning('Weather watch deferred (%s)',type(err).__name__)
        except Exception:logging.warning('Weather scheduler unavailable')
        stop.wait(300)
