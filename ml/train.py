"""Build district-level one-step experiments. Only summaries are served."""
import argparse, hashlib, json
from pathlib import Path
import numpy as np
import pandas as pd
from sklearn.linear_model import Ridge

parser=argparse.ArgumentParser()
parser.add_argument('file')
parser.add_argument('--mirror',action='store_true')
parser.add_argument('--out',default='data/models.json')
a=parser.parse_args()
df=pd.read_csv(a.file)
if a.mirror:
    names={'Wheat':'Wheat','Rapeseed &Mustard':'Mustard','Gram':'Gram','Potato':'Potato','Rice':'Paddy','Bajra':'Pearl millet','Maize':'Maize','Moong(Green Gram)':'Mung bean'}
    df=df.rename(columns=dict(State_Name='state',District_Name='district',Crop_Year='year',Season='season',Crop='crop'))
    df=df[df.crop.isin(names)&(df.Area>0)&(df.Production>=0)].copy()
    df.crop=df.crop.map(names)
    df['quintals_per_acre']=df.Production/df.Area*4.0468564224
cols=['state','district','crop','season']
for c in cols:df[c]=df[c].str.strip()
df=df[cols+['year','quintals_per_acre']].dropna()
if a.mirror:df=df.drop_duplicates(cols+['year'],keep=False)
if df.duplicated(cols+['year']).any():raise ValueError('Duplicate district/crop/season/year')
if not np.isfinite(df.quintals_per_acre).all() or (df.quintals_per_acre<0).any():raise ValueError('Invalid yields')
rows=[]
for key,g in df.sort_values('year').groupby(cols):
    years=g.year.to_numpy()
    cut=np.flatnonzero(np.diff(years)!=1)
    start=cut[-1]+1 if len(cut) else 0
    y=g.quintals_per_acre.to_numpy()[start:]
    if len(y)<10 or np.max(y)>500 or np.mean(y)<=0:continue
    def predict(v):
        scale=max(v.mean(),0.01)
        z=v/scale
        x=np.column_stack([z[:-2],z[1:-1]])
        return max(0.,float(Ridge(alpha=1).fit(x,z[2:]).predict([z[-2:]])[0]*scale))
    errors=[abs(predict(y[:i])-y[i]) for i in range(len(y)-3,len(y))]
    base=np.abs(np.diff(y[-4:])).mean()
    rows.append(dict(zip(cols,key),year=int(years[-1])+1,n=len(y),estimate=round(predict(y),2),
                     mae=round(float(np.mean(errors)),2),baseline=round(float(base),2)))
if not rows:raise ValueError('Need at least 10 consecutive annual observations in a group')
summary=dict(groups=len(rows),states=len(set(r['state'] for r in rows)),
             first=min(r['year'] for r in rows),last=max(r['year'] for r in rows),
             mae=round(float(np.mean([r['mae'] for r in rows])),2),
             baseline=round(float(np.mean([r['baseline'] for r in rows])),2),
             source_sha256=hashlib.sha256(Path(a.file).read_bytes()).hexdigest())
Path(a.out).write_text(json.dumps(dict(summary=summary,rows=rows),ensure_ascii=False),encoding='utf8')
print(summary)
