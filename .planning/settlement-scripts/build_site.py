import json, os, sys
import numpy as np, pandas as pd
S=sys.argv[1]; OUT=sys.argv[2]
C=json.load(open(S+'/cities.json'))
def fm(x):
    if x is None or not np.isfinite(x): return 'null'
    r=round(float(x),1)
    if r==0: return '0'
    return str(int(r)) if r==int(r) else str(r)
def daily(c):
    d=json.load(open(f"{S}/model/{c['id']}.json")); h=pd.DataFrame(d['hourly'])
    for k in h.columns[1:]: h[k]=pd.to_numeric(h[k],errors='coerce')
    h['day']=h['time'].str[:10]
    p=h['precipitation']; h['r3']=p.rolling(3,min_periods=3).sum()
    g=h.groupby('day',sort=True)
    n=g['precipitation'].count()==24
    ok=lambda col: g[col].count()==24
    out=pd.DataFrame({
     'tmax':g['temperature_2m'].max().where(ok('temperature_2m')),
     'tmin':g['temperature_2m'].min().where(ok('temperature_2m')),
     'rain':g['precipitation'].sum().where(n),
     'snow':g['snowfall'].sum().where(ok('snowfall')),
     'wind':g['wind_speed_10m'].max().where(ok('wind_speed_10m')),
     'gust':g['wind_gusts_10m'].max().where(ok('wind_gusts_10m')),
     'r1h':g['precipitation'].max().where(n),
     'r3h':g['r3'].max().where(n)})
    out['swing']=out['tmax'].diff().abs()
    return d,out
rows=[]; report=[]
for c in C:
    p=f"{S}/model/{c['id']}.json"
    if not os.path.exists(p):
        rows.append({**c,'tz':None,'data':False,'defaults':None}); report.append((c['id'],'NO MODEL FILE')); continue
    d,o=daily(c)
    assert o.index[0]=='2015-01-01'
    assert list(o.index)==[x.strftime('%Y-%m-%d') for x in pd.date_range(o.index[0],o.index[-1])]
    parts=[f'"id":{json.dumps(c["id"])}',f'"name":{json.dumps(c["name"],ensure_ascii=False)}',f'"country":{json.dumps(c["country"])}',
      f'"lat":{c["lat"]}',f'"lon":{c["lon"]}',f'"tz":{json.dumps(d["timezone"])}','"start":"2015-01-01"',f'"n":{len(o)}']
    for k in ['tmax','tmin','rain','snow','wind','gust','r1h','r3h','swing']:
        parts.append(f'"{k}":['+','.join(fm(x) for x in o[k].values)+']')
    txt='{'+','.join(parts)+'}'
    json.loads(txt)
    open(f"{OUT}/{c['id']}.json",'w',encoding='utf-8').write(txt)
    wet=o['rain']>=1
    df={'wet_day_mm':1,'tmax_p90':o['tmax'].quantile(.9),'tmin_p10':o['tmin'].quantile(.1),'rain_wet_p90':o.loc[wet,'rain'].quantile(.9),
        'gust_p90':o['gust'].quantile(.9),'r1h_wet_p90':o.loc[wet,'r1h'].quantile(.9)}
    df={k:round(float(v),1) for k,v in df.items()}
    rows.append({**c,'tz':d['timezone'],'data':True,'defaults':df})
    report.append((c['id'],len(o),int(o.isna().sum().sum())-1,len(txt.encode())//1024,d['utc_offset_seconds'],df))
json.dump(rows,open(OUT+'/cities.json','w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'))
for r in report: print(*r)
