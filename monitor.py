"""Process-local service observations. Never record URLs, payloads or credentials."""
import time, threading
from collections import deque
from contextlib import contextmanager
import httpx
from fastapi import HTTPException

lock=threading.Lock()
services={}
events=deque(maxlen=120)
active={}
started=int(time.time()*1000)

def seen(uid):
    with lock:
        active[uid]=int(time.time()*1000)
        if len(active)>10000:active.pop(next(iter(active)))

@contextmanager
def observe(name):
    start=time.monotonic()
    status='ok'
    try:yield
    except httpx.TimeoutException:
        status='timeout'
        raise
    except (httpx.HTTPStatusError,HTTPException) as exc:
        status='HTTP '+str(exc.response.status_code if hasattr(exc,'response') else exc.status_code)
        if name=='NASA' and status=='HTTP 404' and getattr(exc,'detail','')=='Empty tile':status='empty'
        raise
    except ValueError as exc:
        status='failed'
        if name in ('Data.gov.in','India API'):
            for reason in ('HTML instead of JSON','invalid response','unavailable'):
                if str(exc)==name+' '+reason:status=reason
        raise
    except Exception:
        status='failed'
        raise
    finally:
        with lock:
            entry=services.setdefault(name,dict(calls=0,failed=0))
            entry['calls']+=1
            entry['failed']+=int(status not in ('ok','empty'))
            if status=='empty':entry['empty']=entry.get('empty',0)+1
            if status=='HTTP 404':entry['missing']=entry.get('missing',0)+1
            entry.update(status=status,ms=round(1000*(time.monotonic()-start)),at=int(time.time()*1000))
            if status not in ('ok','empty') or name.startswith('Mail'):
                if name=='NASA' and events and events[0]['name']==name and events[0]['status']==status and entry['at']-events[0]['at']<60000:
                    events[0].update(**entry,count=events[0].get('count',1)+1)
                else:events.appendleft(dict(name=name,**entry))

def snapshot(enabled):
    with lock:
        return dict(started=started,events=list(events),health=[
            dict(name=k,**(services.get(k,dict(status='waiting',calls=0,failed=0)) if on else
            dict(status='off',calls=0,failed=0))) for k,on in enabled.items()])

def incident(path,status):
    # Record known route names only. Never log URL parameters or request content.
    if path not in {'/api/mandi','/api/compare','/api/chat','/api/save','/api/forecast','/api/tile','/api/place',
                    '/api/board','/api/weather-watch','/api/weather','/api/inbox','/api/test-email',
                    '/api/admin','/api/admin/access','/api/me','/api/watches','/api/read'}:
        path='Application'
    with lock:
        events.appendleft(dict(name=path,status='HTTP '+str(status),at=int(time.time()*1000)))
