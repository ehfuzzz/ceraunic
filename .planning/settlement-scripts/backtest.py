import json, gzip, sys, re, os
import numpy as np, pandas as pd
S=sys.argv[1]; DATA=sys.argv[2]; G=S+'/ghcn'
sel=json.load(open(G+'/selected.json')); cities={c['id']:c for c in json.load(open(S+'/cities.json'))}
IDX=pd.date_range('2015-01-01','2025-10-31'); N=len(IDX)
YM=np.array(IDX.strftime('%Y-%m')); UYM,YMI=np.unique(YM,return_inverse=True)
REPS=2000
LIM={'TMAX':(-90,60),'TMIN':(-90,60),'PRCP':(0,2000),'SNOW':(0,3000)}
def load_station(i):
    v={k:np.full(N,np.nan) for k in LIM}; pos={d.strftime('%Y%m%d'):n for n,d in enumerate(IDX)}; dropped={}
    with gzip.open(f'{G}/by_station/{i}.csv.gz','rt',errors='replace') as f:
        for l in f:
            a=l.rstrip('\n').split(',')
            if len(a)<7 or a[2] not in LIM or a[1] not in pos or a[5].strip(): continue
            if not re.fullmatch(r'-?\d+',a[3]): continue
            x=int(a[3])/10 if a[2]!='SNOW' else int(a[3])/10  # tenths C, tenths mm; SNOW mm -> cm
            lo,hi=LIM[a[2]]
            if not lo<=x<=hi: dropped[a[2]]=dropped.get(a[2],0)+1; continue
            v[a[2]][pos[a[1]]]=x
    return v,dropped
def load_model(cid):
    d=json.load(open(f'{DATA}/{cid}.json')); 
    assert d['n']==N
    return {k:np.array([np.nan if x is None else x for x in d[k]],float) for k in('tmax','tmin','rain','snow')}
def roll7(a):
    return pd.Series(a).rolling(7,min_periods=7).sum().values
def shift_station(a,k):
    # returns station value of day D+k at position D
    out=np.full(N,np.nan)
    if k==0: out[:]=a
    elif k>0: out[:-k]=a[k:]
    else: out[-k:]=a[:k]
    return out
CON={'heat':('tmax','TMAX'),'cold':('tmin','TMIN'),'wet':('rain','PRCP'),'dry':('rain','PRCP'),'snow':('snow','SNOW')}
def pays(con,vals,th):
    if con=='dry':
        r=roll7(vals); return r<=1,~np.isnan(r)
    ok=~np.isnan(vals)
    if con=='heat': return vals>=th,ok
    if con=='cold': return vals<=th,ok
    return vals>=th,ok
def counts(m,s,ok):
    f=lambda x: np.bincount(YMI,x.astype(float),len(UYM))
    return np.stack([f(ok),f(ok&(m!=s)),f(ok&s),f(ok&m),f(ok&s&m)])  # n, dis, s, m, both
def stats(c):
    n,dis,sp,mp,both=c
    if n==0: return None
    return {'n_days':int(n),'base_rate_model':round(mp/n,4),'base_rate_station':round(sp/n,4),'mismatch':round(dis/n,4),
      'p_model_given_station':round(both/sp,4) if sp else None,'p_station_given_model':round(both/mp,4) if mp else None,
      'n_station_pays':int(sp),'n_model_pays':int(mp),'n_both_pay':int(both),
      'mismatch_share_of_pay_days':round(dis/(sp+mp-both),4) if sp+mp-both else None,
      'mismatch_if_independent':round(mp/n*(1-sp/n)+sp/n*(1-mp/n),4)}
def boot(C,seed):
    # C: 5 x months
    rng=np.random.default_rng(seed); idx=rng.integers(0,C.shape[1],(REPS,C.shape[1]))
    A=C[:,idx].sum(2)
    with np.errstate(all='ignore'):
        mis=A[1]/A[0]; pms=A[4]/A[2]; psm=A[4]/A[3]
    q=lambda x:[round(float(v),4) for v in np.nanpercentile(x,[2.5,97.5])] if np.isfinite(x).any() else None
    return {'mismatch_ci':q(mis),'p_model_given_station_ci':q(pms),'p_station_given_model_ci':q(psm)}
def sanity(mr,sr):
    both=~np.isnan(mr)&~np.isnan(sr)
    F={}
    F['wet_days_per_year_station']=round(float((sr[both]>=1).mean()*365.25),1); F['wet_days_per_year_model']=round(float((mr[both]>=1).mean()*365.25),1)
    F['wet_day_ratio_station_over_model']=round(float((sr[both]>=1).sum()/max(1,(mr[both]>=1).sum())),3)
    F['rain_total_ratio_station_over_model']=round(float(sr[both].sum()/max(.1,mr[both].sum())),3)
    F['zero_share_station']=round(float((sr[both]==0).mean()),3); F['zero_share_model_under_0p1']=round(float((mr[both]<.1).mean()),3)
    df=pd.DataFrame({'ym':YM,'m':mr,'s':sr,'b':both})[lambda x:x.b]
    g=df.groupby('ym').agg(m=('m','sum'),s=('s','sum'),n=('s','count'))
    wet=g[(g.m>=50)&(g.n>=20)]
    F['wet_months_checked']=int(len(wet)); F['wet_months_station_under_1mm']=int((wet.s<1).sum())
    F['wet_month_zero_share']=round(float((wet.s<1).mean()),3) if len(wet) else None
    big=both&(mr>=20)
    sp=np.vstack([shift_station(sr,-1),sr,shift_station(sr,1)])
    allz=np.nan_to_num(sp,nan=-1).max(axis=0)==0
    F['model_ge20mm_days']=int(big.sum()); F['station_exact_zero_on_those_days']=round(float((sr[big]==0).mean()),3) if big.any() else None
    F['station_zero_all_of_day_before_same_after']=round(float(allz[big].mean()),3) if big.any() else None
    miss=np.isnan(sr)&~np.isnan(mr); pres=both
    F['model_rain_mean_on_station_missing_days']=round(float(mr[miss].mean()),2) if miss.any() else None
    F['model_rain_mean_on_station_present_days']=round(float(mr[pres].mean()),2)
    yr=pd.Series(~np.isnan(sr),index=IDX).groupby(IDX.year).mean().round(3); F['coverage_by_year']={int(k):float(v) for k,v in yr.items()}
    reasons=[]
    if F['wet_day_ratio_station_over_model']<.6: reasons.append('station reports far fewer wet days than the model')
    if F['rain_total_ratio_station_over_model']<.5: reasons.append('station rain total under half the model total')
    if (F['wet_month_zero_share'] or 0)>=.05: reasons.append('station shows about zero rain in months the model has 50+ mm')
    if F['model_rain_mean_on_station_missing_days'] and F['model_rain_mean_on_station_missing_days']>1.5*F['model_rain_mean_on_station_present_days'] and miss.sum()>30: reasons.append('station gaps fall on wetter model days')
    if big.sum()>=20 and F['station_zero_all_of_day_before_same_after']>=.10: reasons.append('station shows zero across day before, same day and day after on 10%+ of days the model has 20+ mm')
    F['flag_reasons']=reasons; F['flagged']=bool(reasons)
    return F
def corr(a,b):
    ok=~np.isnan(a)&~np.isnan(b)
    if ok.sum()<100: return None
    return float(pd.Series(a[ok]).corr(pd.Series(b[ok]),method='spearman'))
rows=[];stn=[];mats={}
_m=[x for x in sel if x['city']=='miami'][0]
_st={l[:11]:l for l in open(G+'/ghcnd-stations.txt') if l.startswith('USW00012839')}['USW00012839']
_alt={'id':'USW00012839','name':_st[41:71].strip(),'elev':float(_st[31:37]),'km':None,'cov':{},'prcp_src':{},'qdrop':{}}
import math
def _hav(a,b,c,d):
    a,b,c,d=map(math.radians,(a,b,c,d)); h=math.sin((c-a)/2)**2+math.cos(a)*math.cos(c)*math.sin((d-b)/2)**2
    return round(6371*2*math.asin(math.sqrt(h)),1)
_alt['km']=_hav(cities['miami']['lat'],cities['miami']['lon'],float(_st[12:20]),float(_st[21:30]))
sel=sel+[{'city':'miami','pick':_alt,'second':None,'note':'ok','tried':[],'sensitivity':True}]
seed=100
for s in sel:
    cid=s['city']; c=cities[cid]; p=s['pick']; g=json.load(open(f'{S}/model/{cid}.json'))
    M=load_model(cid)
    SENS=bool(s.get('sensitivity'))
    base={'sensitivity':SENS,'city':cid,'name':c['name'],'country':c['country'],'model_grid':{'lat':round(g['latitude'],3),'lon':round(g['longitude'],3),'elev_m':g['elevation']}}
    if not p:
        for con in CON: rows.append({**base,'contract':con,'status':'not_enough_data','reason':s['note'],'station_id':None,'distance_km':None})
        stn.append({'city':cid,'pick':None,'note':s['note'],'tried':s['tried']}); continue
    V,drop=load_station(p['id'])
    cov={k:round(float((~np.isnan(V[k])).mean()),4) for k in V}
    san=sanity(M['rain'],V['PRCP']) if cov['PRCP']>=.05 else None
    V2=None
    if s.get('second'): V2,_=load_station(s['second']['id'])
    stn.append({'sensitivity':SENS,'city':cid,'station_id':p['id'],'station_name':p['name'],'distance_km':p['km'],'station_elev_m':p['elev'],'model_elev_m':g['elevation'],'coverage':cov,'wind_elements':{k:v for k,v in p['cov'].items() if k.startswith(('AW','WS'))},'prcp_source_flags':p['prcp_src'],'quality_flag_drops':p['qdrop'],'note':s['note'],'prcp_sanity':san,'second_station':s.get('second') and {k:s['second'][k] for k in('id','name','km')},'tried':s['tried']})
    snow_days=max(int(np.nansum(M['snow']>=1)),int(np.nansum(V['SNOW']>=1)))
    th0={'heat':float(np.nanquantile(V['TMAX'],.9)) if cov['TMAX'] else None,'cold':float(np.nanquantile(V['TMIN'],.1)) if cov['TMIN'] else None,'wet':10.0,'dry':1.0,'snow':1.0}
    for con,(mk,sk) in CON.items():
        seed+=1
        r={**base,'contract':con,'station_id':p['id'],'station_name':p['name'],'distance_km':p['km'],'station_elev_m':p['elev'],'threshold':None if th0[con] is None else round(th0[con],1),'unit':'C' if con in('heat','cold') else 'cm' if con=='snow' else 'mm','element_coverage':cov[sk],'flags':[]}
        if s['note']!='ok' or p['km']>20: pass
        if p['km']>20: r['flags'].append('station over 20 km from city point')
        if con=='snow' and snow_days<11:
            r.update(status='not_applicable',reason=f'fewer than 11 snow days in sample (model or station; max {snow_days})'); rows.append(r); continue
        if cov[sk]<.7:
            r.update(status='not_enough_data',reason=f'{sk} coverage {cov[sk]:.0%} under 70%'); rows.append(r); continue
        th=th0[con]
        mp,mok=pays(con,M[mk],th)
        res={};C={};cor={}
        for k in(-1,0,1):
            sv=shift_station(V[sk],k)
            sp,sok=pays(con,sv,th); ok=mok&sok
            C[k]=counts(mp,sp,ok); res[str(k)]=stats(C[k].sum(1)); cor[k]=corr(M[mk],sv)
        wc=round(int(C[0][0].sum())/N,4)
        r['contract_day_coverage']=wc
        if wc<.7:
            r.update(status='not_enough_data',reason=f'only {wc:.0%} of days have a complete input window'); rows.append(r); continue
        r['status']='ok'
        r.update(res['0']); r.update(boot(C[0],seed))
        r['shift_test']=res; r['value_corr_by_shift']={str(k):None if v is None else round(v,3) for k,v in cor.items()}
        ak=max(cor,key=lambda k:cor[k] if cor[k] is not None else -9)
        r['aligned_shift']=ak; r['aligned']={**res[str(ak)],**boot(C[ak],seed+5000)}
        r['lowest_mismatch_shift']=int(min(res,key=lambda k:res[k]['mismatch']))
        both=~np.isnan(M[mk])&~np.isnan(shift_station(V[sk],ak))
        r['value_bias_model_minus_station']=round(float(np.mean(M[mk][both]-shift_station(V[sk],ak)[both])),2)
        # extra: heat and cold with the model's own percentile, to split level bias from day-to-day disagreement
        if con in('heat','cold'):
            q=.9 if con=='heat' else .1
            th_m=float(np.nanquantile(M[mk],q)); mp2,_=pays(con,M[mk],th_m)
            sp2,sok2=pays(con,shift_station(V[sk],ak),th); (SENS or mats.setdefault('own_'+con,[]).append((cid,counts(mp2,sp2,mok&sok2),None,False,0))); r['extra_model_own_percentile']={'model_threshold':round(th_m,1),**stats(counts(mp2,sp2,mok&sok2).sum(1))}
        if con in('wet','dry') and san and san['flagged']: r['flags'].append('station rain failed a sanity check: '+'; '.join(san['flag_reasons']))
        fl=any('sanity' in f for f in r['flags'])
        if not SENS: mats.setdefault(con,[]).append((cid,C[0],C[ak],fl,r['aligned_shift']))
        # control: second station vs picked station
        if V2 is not None and (~np.isnan(V2[sk])).mean()>=.7:
            cr={k:corr(V[sk],shift_station(V2[sk],k)) for k in(-1,0,1)}; bk=max(cr,key=lambda k:cr[k] if cr[k] is not None else -9)
            b=shift_station(V2[sk],bk); a=shift_station(V[sk],ak)
            # A at D+ak aligned to model D; B must be A-aligned: B day = A day + bk
            bb=shift_station(V2[sk],ak+bk) if abs(ak+bk)>0 else V2[sk].copy()
            ap,aok=pays(con,a,th); bp,bok=pays(con,bb,th); okk=aok&bok&mok
            CC2=counts(bp,ap,okk); CC1=counts(mp,ap,okk)
            r['control_second_station']={'id':s['second']['id'],'name':s['second']['name'],'km_from_city':s['second']['km'],'km_between_stations':_hav(p['lat'],p['lon'],s['second']['lat'],s['second']['lon']),'shift_vs_first':bk,'n_days':int(CC2[0].sum()),
              'second_vs_first':stats(CC2.sum(1)),'second_vs_first_boot':boot(CC2,seed+7000),'model_vs_first_same_days':stats(CC1.sum(1)),'model_vs_first_boot':boot(CC1,seed+7000)}
            mats.setdefault('ctl_'+con,[]).append((cid,CC1,CC2,fl,0))
        rows.append(r)
# pooled
def pool(items,which,flag_ok=True,seed=1):
    arr=[it[which] for it in items if flag_ok or not it[3]]
    if not arr: return None
    X=np.stack(arr)  # cities x 5 x months
    tot=X.sum((0,2)); out=stats(tot); out['n_cities']=len(arr)
    rng=np.random.default_rng(seed); nc,_,nm=X.shape
    idx=rng.integers(0,nm,(REPS,nm)); A=X.sum(0)[:,idx].sum(2)
    cs=rng.integers(0,nc,(REPS,nc)); idx2=rng.integers(0,nm,(REPS,nm))
    B=np.stack([X[cs[i]].sum(0)[:,idx2[i]].sum(1) for i in range(REPS)],1)
    with np.errstate(all='ignore'):
        f=lambda Z:{'mismatch':[round(float(v),4) for v in np.nanpercentile(Z[1]/Z[0],[2.5,97.5])],'p_model_given_station':[round(float(v),4) for v in np.nanpercentile(Z[4]/Z[2],[2.5,97.5])],'p_station_given_model':[round(float(v),4) for v in np.nanpercentile(Z[4]/Z[3],[2.5,97.5])],'mismatch_share_of_pay_days':[round(float(v),4) for v in np.nanpercentile(Z[1]/(Z[2]+Z[3]-Z[4]),[2.5,97.5])]}
        out['ci_year_month']=f(A); out['ci_city_and_year_month']=f(B)
    per=[(it[0],round(float(it[which][4].sum()/it[which][2].sum()),3) if it[which][2].sum() else None, round(float(it[which][1].sum()/it[which][0].sum()),3)) for it in items if flag_ok or not it[3]]
    out['per_city_p_model_given_station_and_mismatch']=per
    return out
P={}
for con,it in mats.items():
    if con.startswith('ctl_'):
        P[con]={'model_vs_first':pool(it,1),'second_vs_first':pool(it,2)}
    elif con.startswith('own_'):
        P[con]=pool(it,1)
    else:
        P[con]={'shift0':pool(it,1),'aligned':pool(it,2),'shift0_no_flagged':pool(it,1,False),'aligned_no_flagged':pool(it,2,False)}
hr=json.load(open(S+'/hourly_result.json')) if os.path.exists(S+'/hourly_result.json') else None
sens=[r for r in rows if r.get('sensitivity')]; rows=[r for r in rows if not r.get('sensitivity')]
for r in rows+sens: r.pop('sensitivity',None)
extra={con:P.pop('own_'+con) for con in('heat','cold')}
meta={'simulated_demo_only':True,'window':['2015-01-01','2025-10-31'],'n_days':N,'bootstrap':f'{REPS} draws, year-month blocks','shift_meaning':'k = station day D+k compared with model day D','model_source':'Open-Meteo archive (reanalysis), city point, fixed-offset local day','station_source':'GHCN-Daily, empty quality flag only','caveats':['reanalysis with a lag of days, not a real-time product','radar not tested','one grid cell vs one station','licences not cleared for commercial use','a mismatch does not say which source is right']}
json.dump({'meta':meta,'pooled':P,'extra_heat_cold_model_own_percentile':extra,'stations':stn,'rows':rows,'sensitivity_miami_airport_rows':sens,'rain_burst':hr},open(DATA+'/backtest.json','w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'),allow_nan=False)
for k,v in extra.items(): print(k,v['p_model_given_station'],v['ci_year_month']['p_model_given_station'],v['ci_city_and_year_month']['p_model_given_station'],v['p_station_given_model'],v['mismatch'])
