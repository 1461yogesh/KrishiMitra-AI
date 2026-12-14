"""Two interchangeable stores. Only the backend can read the cloud table."""
import os, time, json, sqlite3, uuid
from contextlib import closing
import httpx
from fastapi import HTTPException

URL = os.getenv('SUPABASE_URL','').rstrip('/')
KEY = os.getenv('SUPABASE_SERVICE_KEY','')
PUB = os.getenv('SUPABASE_PUBLISHABLE_KEY','')
if PUB and (not PUB.startswith('sb_publishable_') or PUB==KEY):
    raise RuntimeError('Use the Supabase publishable key in SUPABASE_PUBLISHABLE_KEY. Never place secret keys there.')
if URL and not URL.startswith('https://'):
    raise RuntimeError('Use an HTTPS Supabase project URL.')
CLOUD = bool(URL and KEY and PUB)
DB = os.getenv('LOCAL_DB','krishi.sqlite3')

def remote(method, query, body=None):
    from monitor import observe
    with observe('Supabase DB'):return _remote(method,query,body)

def _remote(method, query, body=None):
    headers={'apikey':KEY,'Prefer':'return=representation'}
    if KEY.startswith('ey'): headers['Authorization']='Bearer '+KEY
    r=httpx.request(method, URL+'/rest/v1/km_records',params=query,headers=headers,json=body,timeout=20)
    if r.status_code==409: raise HTTPException(409,'Version conflict')
    if not r.is_success: raise HTTPException(503,'Check database.sql and backend configuration')
    return r.json()

def local(sql, args):
    with closing(sqlite3.connect(DB,timeout=15)) as db:
        db.row_factory=sqlite3.Row
        db.execute('create table if not exists records(id text primary key,owner_id text,kind text,body text,rev integer,created integer)')
        try:
            rows=db.execute(sql,args).fetchall()
            db.commit()
        except sqlite3.IntegrityError:
            raise HTTPException(409,'Version conflict')
        return [dict(dict(r),body=json.loads(r['body'])) for r in rows]

def records(kind,owner=None,id=None,limit=100):
    filters={'kind':kind}
    if owner is not None: filters['owner_id']=owner
    if id is not None: filters['id']=id
    if CLOUD:
        return remote('GET',{**{k:'eq.'+v for k,v in filters.items()},'order':'created.desc','limit':limit})
    return local('select * from records where '+' and '.join(k+'=?' for k in filters)+' order by created desc limit ?',[*filters.values(),limit])

def insert(kind,owner,body,id=None):
    row=dict(id=id or uuid.uuid4().hex,owner_id=owner,kind=kind,body=body,rev=1,created=int(time.time()*1000))
    if CLOUD:return remote('POST',{},row)[0]
    return local('insert into records values(?,?,?,?,?,?) returning *',
                 [row['id'],owner,kind,json.dumps(body),1,row['created']])[0]

def change(row,body):
    if CLOUD:
        q={k:'eq.'+str(row[k]) for k in ('id','owner_id','rev')}
        result=remote('PATCH',q,dict(body=body,rev=row['rev']+1)) if body is not None else remote('DELETE',q)
    else:
        sql='delete from records' if body is None else 'update records set body=?,rev=rev+1'
        result=local(sql+' where id=? and owner_id=? and rev=? returning *',
                     ([] if body is None else [json.dumps(body)])+[row['id'],row['owner_id'],row['rev']])
    if not result:raise HTTPException(409,'Newer changes exist. Export local work before reloading.')
    return result[0]

def price_jobs():
    if not CLOUD:
        yield from records('prices',limit=100000)
        return
    offset=0
    while True:
        rows=remote('GET',{'select':'owner_id,query:body->query,watch:body->watch,checked:body->checked','kind':'eq.prices','body->>watch':'eq.true','order':'id.asc','limit':50,'offset':offset})
        if not rows:return
        for r in rows:yield dict(owner_id=r["owner_id"],body=r)
        offset+=len(rows)

def scan(kind):
    offset=0
    while True:
        if CLOUD:
            query=dict(kind='eq.'+kind,order='id.asc',limit=100,offset=offset)
            if kind=='state':query['select']='owner_id,farms:body->farms'
            if kind=='paused':query['select']='owner_id'
            page=remote('GET',query)
            if kind=='state':
                for r in page:r['body']={'farms':r.get('farms') or []}
        else:
            page=local('select * from records where kind=? order by id limit 100 offset ?',[kind,offset])
        if not page:return
        yield from page
        offset+=len(page)
        if len(page)<100 and not CLOUD:return

def paused(uid):
    return bool(records('paused',uid,'pause_'+uid))

def watch_summaries(uid):
    if CLOUD:
        rows=remote('GET',{'select':'query:body->query,target:body->target','kind':'eq.prices',
                           'owner_id':'eq.'+uid,'body->>watch':'eq.true','order':'created.desc','limit':500})
    else:
        rows=[x['body'] for x in records('prices',uid,limit=500) if x['body'].get('watch')]
    return [dict(**x['query'],target=x.get('target')) for x in rows]
