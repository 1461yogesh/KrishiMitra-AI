"""Dated market reports. All credentials stay on the server."""
import hashlib, math, os, smtplib, ssl, threading, time, logging
from datetime import date, datetime, timedelta, timezone
from email.message import EmailMessage
import httpx
from fastapi import HTTPException
import store as db
from monitor import observe

GOV='https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070'
INDIA='https://api.dharun.dev/v1/mandi'
IST=timezone(timedelta(hours=5,minutes=30))
locks=[threading.Lock() for _ in range(64)]
aliases={}
for names in ['Wheat गेहूँ गेहूं गेंहू gehun gehu','Paddy धान चावल dhan','Potato आलू aloo','Onion प्याज प्याज़','Tomato टमाटर','Mustard सरसों','Gram चना','Maize मक्का','Bajra बाजरा','Brinjal बैंगन','Cabbage पत्तागोभी','Cauliflower फूलगोभी','Garlic लहसुन','Ginger अदरक','Barley जौ','Cotton कपास','Soyabean सोयाबीन','Sugarcane गन्ना','Peas मटर','Lemon नींबू','Moong मूंग','Urd उड़द','Groundnut मूंगफली']:
    first,*others=names.split()
    for alias in [first,*others]: aliases[alias.casefold()]=first
aliases.update({'लौकी':'Bottle gourd','हरी मिर्च':'Green Chilli','अरहर':'Red gram/Arhar/Tur(whole)','भिंडी':'Bhindi(Ladies Finger)','खीरा':'Cucumbar(Kheera)'})

def today():
    return datetime.now(IST).date()

def parse_day(value):
    for fmt in ('%Y-%m-%d','%d/%m/%Y','%d-%m-%Y'):
        try:return datetime.strptime(str(value)[:10],fmt).date()
        except (ValueError,TypeError):pass

def number(v):
    try:
        x=float(str(v).replace(',',''))
        return x if 0<x<1e8 and math.isfinite(x) else None
    except ValueError:return None

def matches(a,b):
    a,b=a.casefold(),b.casefold()
    return a==b or a.startswith(b+'(') or (b=='mustard' and a=='rapeseed &mustard')

def normalize(row,q,source,day=None):
    if not isinstance(row,dict):return
    def field(k):return str(row.get(k) or '').strip()[:100]
    if any(field(k).casefold()!=q[k].casefold() for k in ('state','district')):return
    if not matches(field('commodity'),q['commodity']) or not field('market'):return
    d=parse_day(field('arrival_date') or field('date'))
    if not d or d<date(2000,1,1) or d>today() or (day and d!=day):return
    low,mid,high=[number(row.get(k)) for k in ('min_price','modal_price','max_price')]
    if any(field(k) and number(field(k)) is None for k in ("min_price","max_price")):return
    if not mid or (low and low>mid) or (high and high<mid):return
    return dict(**{k:field(k) for k in ('state','district','market','commodity','variety','grade')},
                arrival_date=d.isoformat(),min_price=low,modal_price=mid,max_price=high,source=source)

def identity(r):
    return tuple(r[k].casefold() for k in ('commodity','market','variety','grade','arrival_date'))

def fetch(url,params,q,day=None):
    try:
        with observe('Data.gov.in' if url==GOV else 'India API'):
            rows,error=_fetch(url,params,q,day)
            if error and 'incomplete' not in error:
                if 'timeout' in error:raise httpx.ReadTimeout('timeout')
                if 'HTTP' in error:raise HTTPException(int(error.split()[-1]))
                raise ValueError(error)
            return rows,error
    except (ValueError,httpx.ReadTimeout,HTTPException):return rows,error

def _fetch(url,params,q,day=None):
    gov=url==GOV
    name='Data.gov.in' if gov else 'India API'
    try:
        r=httpx.get(url,params=params,timeout=5)
        if r.status_code!=200:return [],name+' HTTP '+str(r.status_code)
        if 'text/html' in r.headers.get('content-type','').lower():return [],name+' HTML instead of JSON'
        data=r.json()
        rows=data.get('records' if gov else 'data') if isinstance(data,dict) else None
        if not isinstance(rows,list):return [],name+' invalid response'
        partial=len(rows)>=1000 or (not gov and int((data.get('meta') or {}).get('total') or 0)>len(rows))
        result=[v for row in rows if (v:=normalize(row,q,name,day))]
        return result,(name+' response may be incomplete' if partial else '')
    except httpx.TimeoutException:return [],name+' timeout'
    except (httpx.HTTPError,ValueError,TypeError,AttributeError):return [],name+' unavailable'

def collect(q,key,days=8,full=False,offset=0):
    now=today()
    rows,errors=[],[]
    if key and not full:
        params={'api-key':key,'format':'json','limit':1000}
        params.update({'filters['+k+']':q[k] for k in ('state','district','commodity')})
        rows,err=fetch(GOV,params,q)
        if err:errors.append(err)
        if len(rows)==1000:errors.append('Primary result may be truncated.')
        if any(r['arrival_date']==now.isoformat() for r in rows):return rows,errors
    deadline=time.monotonic()+(75 if full else 21)
    for i in range(days):
        day=now-timedelta(days=i+offset)
        if time.monotonic()>deadline:
            errors.append('Search incomplete. Retry later.')
            break
        # District queries also find varieties such as Paddy(Basmati).
        batch,err=fetch(INDIA,dict(state=q['state'],district=q['district'],date=day.isoformat(),limit=1000),q,day)
        if err:
            errors.append(err)
            if '429' in err or sum('incomplete' not in e for e in errors)>=3:
                errors.append('Search incomplete. Retry later.')
                break
        rows.extend(batch)
        if len(batch)==1000:errors.append('District result may be truncated.')
        if not full and any(r['arrival_date']>=day.isoformat() for r in rows):break
    return rows,list(dict.fromkeys(errors))

def ident(u,q):
    return 'prices_'+hashlib.sha256(repr((u,*(q[k].casefold() for k in ('state','district','commodity')))).encode()).hexdigest()

def brevo_settings():
    return os.getenv('BREVO_API_KEY','').strip(), os.getenv('ALERT_FROM','').strip()

def mail_ready():
    token, sender = brevo_settings()
    if token or sender:
        return bool(db.CLOUD and token and sender.count('@') == 1 and not any(c.isspace() for c in sender))
    if os.getenv('RENDER','').lower()=='true' and os.getenv('ALLOW_RENDER_SMTP')!='1':
        return False
    return bool(db.CLOUD and os.getenv('ALERT_GMAIL') and os.getenv('ALERT_APP_PASSWORD'))

def mail(u,body,kind='Mandi'):
    with observe('Mail · '+kind):_mail(u,body,kind)

def _mail(u,body,kind):
    headers={'apikey':db.KEY}
    if db.KEY.startswith('ey'):headers['Authorization']='Bearer '+db.KEY
    r=httpx.get(db.URL+'/auth/v1/admin/users/'+u,headers=headers,timeout=8)
    r.raise_for_status()
    profile=r.json()
    if not profile.get('email_confirmed_at') or not profile.get('email'):raise ValueError()
    token, sender = brevo_settings()
    subject = 'KrishiMitra • '+{'Test':'Test email','Weather':'Weather alert','Mandi':'Mandi target reached'}[kind]
    content = body+('' if kind=='Test' else '\nManage alerts in Notifications or Weather & mandi.')
    if token or sender:
        if not token or '@' not in sender:
            raise ValueError('Incomplete Brevo settings')
        result = httpx.post(
            'https://api.brevo.com/v3/smtp/email',
            headers={'api-key':token,'accept':'application/json'},
            json={'sender':{'email':sender,'name':'KrishiMitra AI'},
                  'to':[{'email':profile['email']}],
                  'subject':subject,'textContent':content},
            timeout=12, follow_redirects=False)
        result.raise_for_status()
        if not result.json().get('messageId'):
            raise ValueError('Missing email receipt')
        return
    msg=EmailMessage()
    msg['From']=os.environ['ALERT_GMAIL']
    msg['To']=profile['email']
    msg['Subject']=subject
    msg.set_content(content)
    with smtplib.SMTP_SSL('smtp.gmail.com',465,timeout=12,context=ssl.create_default_context()) as smtp:
        smtp.login(msg['From'],os.environ['ALERT_APP_PASSWORD'].replace(' ',''))
        smtp.send_message(msg)

def notify(u,b):
    target=b.get('target')
    if not target:return
    hits=[r for r in b['history'] if r['arrival_date']==today().isoformat() and r['modal_price']>=target]
    if not hits or b.get('sent')==today().isoformat():return
    lines=[f"{r['district']} / {r['market']} / {r['commodity']} / {r['variety']} / {r['arrival_date']} / INR {r['modal_price']}/quintal / {r['source']}" for r in hits[:25]]
    from alerts import notice
    r=max(hits,key=lambda x:x['modal_price'])
    summary=f"{r['district']} · {r['market']} · {r['commodity']} · {r['variety']} · ₹{r['modal_price']}/q · {r['arrival_date']}"
    notice(u,'mandi',(ident(u,b['query']),today().isoformat()),'Target reached · '+summary,'लक्ष्य भाव मिला · '+summary)
    if not mail_ready():return
    # Unique claim suppresses duplicate alerts across restarts and overlapping workers.
    claim_id=ident(u,b['query'])+'_'+today().strftime('%Y%m%d')
    try:claim=db.insert('alert_receipt',u,{'day':today().isoformat()},claim_id)
    except HTTPException as exc:
        if exc.status_code==409:return
        raise
    try:mail(u,'\n'.join(lines))
    except Exception:
        db.change(claim,None)
        b['delivery']='Email failed. Check sender and verified account.'
        return
    b['sent']=today().isoformat()
    b['delivery']='Email sent '+b['sent']

def update(u,q,key,action='lookup',target=None,offset=0):
    uid=ident(u,q)
    with locks[int(uid[-4:],16)%len(locks)]:
        found=db.records('prices',u,uid)
        b=found[0]['body'] if found else dict(query=q,history=[],errors=[],checked=0,watch=True)
        if action=='read' and not found:b['watch']=False
        if action=='alert':
            if target and not mail_ready():raise HTTPException(409,'Configure alert email first')
            b.update(target=target,delivery='',watch=True)
        if action=='stop':b.update(watch=False,target=None,delivery='')
        if action=='start':b.update(watch=True)
        refresh=action in ('lookup','history','auto','start') and (action=='history' or time.time()-b['checked']>120)
        if action=='auto' and (not b.get('watch') or time.time()-b['checked']<10800):return
        if refresh:
            rows,issues=collect(q,key,5 if action=='history' else 8,action=='history',offset)
            if action=='history' and offset:
                issues=list(dict.fromkeys(b.get('errors',[])+issues))
            merged={identity(r):r for r in b['history']}
            for r in sorted(rows,key=lambda x:x['source']=='Data.gov.in'):
                k=identity(r)
                if k not in merged or r['source']=='Data.gov.in' or merged[k]['source']==r['source']:merged[k]=r
            if len(merged)>1800:issues.append('Showing up to 1800 recent rows.')
            b.update(history=sorted(merged.values(),key=lambda r:r['arrival_date'],reverse=True)[:1800],
                     checked=int(time.time()),errors=issues,matched=sorted({r['arrival_date'] for r in rows}|(set(b.get('matched',[])) if action=='history' and offset else set())))
        if action!='read':
            saved=db.change(found[0],b) if found else db.insert('prices',u,b,uid)
            previous=(b.get('sent'),b.get('delivery'))
            notify(u,b)
            if previous!=(b.get('sent'),b.get('delivery')):db.change(saved,b)
        latest=b['history'][0]['arrival_date'] if b['history'] else ''
        return dict(**b,today=today().isoformat(),cached=latest not in b.get('matched',[]) or today().isoformat()!=datetime.fromtimestamp(b['checked'],IST).date().isoformat(),
                    records=[r for r in b['history'] if r['arrival_date']==latest],emailReady=mail_ready())

def worker(stop,key):
    while not stop.is_set():
        try:
            for row in db.price_jobs():
                if stop.is_set():return
                b=row['body']
                if b.get('watch') and time.time()-b['checked']>=10800:
                    try:
                        if not db.paused(row['owner_id']):update(row['owner_id'],b['query'],key,'auto')
                    except Exception:logging.warning('Market refresh failed. Will retry.')
        except Exception:logging.warning('Market schedule unavailable. Check database access.')
        stop.wait(300)
