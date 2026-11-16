import json, os, sys, csv, re, urllib.request, time
import numpy as np, pandas as pd
S=sys.argv[1]; I=S+'/isd'; csv.field_size_limit(10_000_000)
BASE='https://noaa-global-hourly-pds.s3.amazonaws.com'  # www.ncei.noaa.gov/data/global-hourly/access redirects here
ST=[('newyork','72505394728','Central Park'),('miami','72202012839','Miami Intl'),('tokyo','47662099999','Tokyo'),('toronto','71624099999','Toronto Pearson'),('singapore','48698099999','Singapore Changi')]
YEARS=[2022,2023,2024]; CAP=150_000_000
BAD=set('2367')
got=0
def fetch(f,y):
    global got
    assert re.fullmatch(r'\d{11}',f)
    d=f'{I}/{y}'; os.makedirs(d,exist_ok=True); p=f'{d}/{f}.csv'
    if os.path.exists(p): got+=os.path.getsize(p); return p
    r=urllib.request.urlopen(f'{BASE}/{y}/{f}.csv',timeout=180); n=int(r.headers['Content-Length'])
    if got+n>CAP: raise RuntimeError('budget')
    open(p+'.tmp','wb').write(r.read()); os.replace(p+'.tmp',p); got+=n; return p
def parse(p):
    out=[]; st=dict(rows=0,aa1=0,aa1_01=0,aa1_other=0,bad_q=0,miss=0,aa2_01=0,types={})
    with open(p,newline='',errors='replace') as f:
        for r in csv.DictReader(f):
            st['rows']+=1; a=(r.get('AA1') or '').split(',')
            if (r.get('AA2') or '').startswith('01,'): st['aa2_01']+=1
            if len(a)<4: continue
            st['aa1']+=1
            if a[0]!='01': st['aa1_other']+=1; continue
            st['aa1_01']+=1
            if not re.fullmatch(r'\d{4}',a[1]) or a[1]=='9999': st['miss']+=1; continue
            if a[3] in BAD: st['bad_q']+=1; continue
            v=int(a[1])/10
            if v>300: st['bad_q']+=1; continue
            t=r.get('REPORT_TYPE','').strip(); st['types'][t]=st['types'].get(t,0)+1
            out.append((r['DATE'],v))
    return out,st
def load(f,years):
    rows=[];stats={}
    for y in years:
        o,s=parse(fetch(f,y)); rows+=o; stats[y]=s
    return rows,stats
def boot(ym,num_mask,den_mask,reps=2000,seed=7):
    # ratio num/den with year-month resampling
    u,inv=np.unique(ym,return_inverse=True); n=np.bincount(inv,num_mask.astype(float),len(u)); d=np.bincount(inv,den_mask.astype(float),len(u))
    rng=np.random.default_rng(seed); idx=rng.integers(0,len(u),(reps,len(u)))
    N=n[idx].sum(1);D=d[idx].sum(1)
    with np.errstate(all='ignore'): R=N/D
    return [round(float(x),3) for x in np.nanpercentile(R,[2.5,97.5])]
res=[]
probe=sys.argv[2] if len(sys.argv)>2 else None
for city,f,name in ST:
    us=city in('newyork','miami')
    r0,s0=load(f,[2023])
    n01=s0[2023]['aa1_01']; nz=sum(1 for _,v in r0 if v>0); hit=sum(1 for _,v in r0 if v>=10)
    print(city,f,name,'2023 rows',s0[2023]['rows'],'aa1',s0[2023]['aa1'],'01h',n01,'other',s0[2023]['aa1_other'],'nonzero',nz,'>=10',hit,'aa2_01',s0[2023]['aa2_01'],'badq',s0[2023]['bad_q'],s0[2023]['types'],flush=True)
    usable=n01>=500 and nz>=50
    rec={'city':city,'isd_id':f,'station':name,'aa1_1h_rows_2023':n01,'nonzero_2023':nz,'usable':usable}
    if probe or not usable: res.append(rec); continue
    rows,stats=load(f,YEARS)
    g=pd.DataFrame(rows,columns=['t','v']); g['t']=pd.to_datetime(g['t'],errors='coerce',utc=True); g=g.dropna()
    g['h']=g['t'].dt.ceil('h')
    gh=g.groupby('h')['v'].max()
    d=json.load(open(f'{S}/model/{city}.json')); off=d['utc_offset_seconds']
    m=pd.Series(pd.to_numeric(pd.Series(d['hourly']['precipitation']),errors='coerce').values,index=pd.to_datetime(d['hourly']['time'],utc=True)-pd.Timedelta(seconds=off)).sort_index()
    w=m['2022-01-01':'2024-12-31 23:00']
    gauge=gh.reindex(w.index)
    # lag test: gauge hour h vs model hour h+k
    lags={k:round(float(pd.concat([gauge,w.shift(-k)],axis=1).dropna().corr(method='pearson').iloc[0,1]),3) for k in range(-3,4)}
    best=max(lags,key=lags.get)
    cov=float(gauge.notna().mean())
    # local-day frame (fixed offset, same day as the site files)
    F=pd.DataFrame({'g':gauge,'m':w}); F['day']=(F.index+pd.Timedelta(seconds=off)).strftime('%Y-%m-%d')
    F['m_w1']=w.rolling(3,center=True,min_periods=1).max(); F['m_w3']=w.rolling(7,center=True,min_periods=1).max()
    D=F.groupby('day').agg(g1=('g','max'),gn=('g','count'),gsum=('g','sum'),m1=('m','max'),msum=('m','sum'))
    D['ym']=D.index.str[:7]
    hits=D['g1']>=10; full=D['gn']>=18
    ym=D['ym'].values
    def P(a,b):
        return {'k':int((a&b).sum()),'n':int(b.sum()),'p':round(float((a&b).sum()/b.sum()),3) if b.sum() else None,'ci':boot(ym,(a&b).values,b.values) if b.sum() else None}
    # top-20 gauge hours, one per local day
    T=F.dropna(subset=['g']).sort_values('g',ascending=False).drop_duplicates('day').head(20)
    TD=D.loc[T['day']]
    rng=np.random.default_rng(11)
    def med_ci(x):
        x=np.asarray(x,float); b=np.median(x[rng.integers(0,len(x),(4000,len(x)))],axis=1)
        return {'median':round(float(np.median(x)),3),'ci':[round(float(q),3) for q in np.percentile(b,[2.5,97.5])]}
    with np.errstate(all='ignore'):
        rr={'gauge_mm':med_ci(T['g']),'model_same_hour_mm':med_ci(T['m']),'model_best_within_1h_mm':med_ci(T['m_w1']),'model_best_within_3h_mm':med_ci(T['m_w3']),'model_day_peak_mm':med_ci(TD['m1']),
          'ratio_same_hour':med_ci(T['m']/T['g']),'ratio_within_3h':med_ci(T['m_w3']/T['g']),'ratio_day_peak':med_ci(TD['m1'].values/T['g'].values),'ratio_day_total':med_ci(TD['msum'].values/TD['gsum'].values)}
    rec.update({'years':YEARS,'model_hours':int(len(w)),'gauge_hour_coverage':round(cov,3),'gauge_days_ge_18h':int(full.sum()),'n_days':int(len(D)),'lag_corr_gauge_h_vs_model_h_plus_k':lags,'best_lag_h':best,
      'hourly_corr_best_lag':lags[best],'top20':rr,'top20_min_gauge_mm':float(T['g'].min()),'gauge_max_mm':float(gauge.max()),'model_max_mm':float(w.max()),
      'days_gauge_ge10':int(hits.sum()),'days_model_ge10':int((D['m1']>=10).sum()),
      'P_model_r1h_ge10_given_gauge_ge10':P(D['m1']>=10,hits),'P_model_r1h_ge5_given_gauge_ge10':P(D['m1']>=5,hits),'P_model_daytotal_ge10_given_gauge_ge10':P(D['msum']>=10,hits),
      'P_gauge_ge10_given_model_ge10_full_days':P(hits,(D['m1']>=10)&full),
      'P_model_r1h_ge10_given_gauge_ge20':P(D['m1']>=10,D['g1']>=20),
      'gauge_report_types':{},'aa2_1h_rows':sum(s['aa2_01'] for s in stats.values()),'bad_q_rows':sum(s['bad_q'] for s in stats.values()),'rows_by_year':{y:stats[y]['aa1_01'] for y in YEARS}})
    gm={'newyork':'USW00094728','miami':'USW00012839'}.get(city)
    if gm:
        import gzip
        gd={}
        with gzip.open(f'{S}/ghcn/by_station/{gm}.csv.gz','rt',errors='replace') as zf:
            for l in zf:
                a=l.split(',')
                if a[2]=='PRCP' and '20220101'<=a[1]<='20241231' and not a[5].strip(): gd[a[1][:4]+'-'+a[1][4:6]+'-'+a[1][6:8]]=int(a[3])/10
        gs=pd.Series(gd); hd=gauge.copy(); hd.index=hd.index+pd.Timedelta(seconds=off); hs=hd.groupby(hd.index.strftime('%Y-%m-%d')).sum()
        j=pd.concat([gs,hs],axis=1).dropna()
        rec['gauge_check_vs_same_site_daily']={'ghcn_id':gm,'daily_total_ghcn_mm':round(float(j.iloc[:,0].sum()),1),'sum_of_hourly_rows_mm':round(float(j.iloc[:,1].sum()),1),'daily_corr':round(float(j.corr().iloc[0,1]),3)}
        print('gaugecheck',rec['gauge_check_vs_same_site_daily'])
    print(json.dumps({k:rec[k] for k in rec if k not in('top20',)})[:60]); print(json.dumps(rr),flush=True)
    res.append(rec)
if not probe: json.dump({'downloaded_bytes':got,'stations':res},open(S+'/hourly_result.json','w'),indent=0)
print('bytes',got)
