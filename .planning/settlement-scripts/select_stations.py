import json, os, sys, re, math, gzip, time, urllib.request
import pandas as pd
S=sys.argv[1]; G=S+'/ghcn'; D=G+'/by_station'
C=json.load(open(S+'/cities.json'))
WIND=['AWND','WSF2','WSF5','WSFG','WSFM','WSF1']; KEEP=['TMAX','TMIN','PRCP','SNOW']+WIND
LO,HI='20150101','20251031'; NDAYS=len(pd.date_range('2015-01-01','2025-10-31'))
LIM={'TMAX':(-90,60),'TMIN':(-90,60),'PRCP':(0,2000)}
def hav(a,b,c,d):
    a,b,c,d=map(math.radians,(a,b,c,d)); h=math.sin((c-a)/2)**2+math.cos(a)*math.cos(c)*math.sin((d-b)/2)**2
    return 6371*2*math.asin(math.sqrt(h))
st={}
for l in open(G+'/ghcnd-stations.txt'):
    st[l[:11]]={'id':l[:11],'lat':float(l[12:20]),'lon':float(l[21:30]),'elev':float(l[31:37]),'name':l[41:71].strip()}
inv={}
for l in open(G+'/ghcnd-inventory.txt'):
    inv.setdefault(l[:11],{})[l[31:35]]=(int(l[36:40]),int(l[41:45]))
def fetch(i):
    assert re.fullmatch(r'[A-Z0-9-]{11}',i)
    p=f'{D}/{i}.csv.gz'
    if not os.path.exists(p):
        with urllib.request.urlopen(f'https://www.ncei.noaa.gov/pub/data/ghcn/daily/by_station/{i}.csv.gz',timeout=120) as r:
            b=r.read(80_000_000+1)
        assert len(b)<=80_000_000
        open(p+'.tmp','wb').write(b); os.replace(p+'.tmp',p); time.sleep(.3)
    return p
def cov(p):
    n={};src={};qdrop={};tot=0
    with gzip.open(p,'rt',errors='replace') as f:
        for l in f:
            a=l.rstrip('\n').split(',')
            if len(a)<7 or a[1]<LO or a[1]>HI or a[2] not in KEEP: continue
            if a[5].strip(): qdrop[a[2]]=qdrop.get(a[2],0)+1; continue
            n[a[2]]=n.get(a[2],0)+1
            if a[2]=='PRCP': src[a[6]]=src.get(a[6],0)+1
    return {k:round(v/NDAYS,4) for k,v in n.items()},src,qdrop
sel=[]
for c in C:
    cand=[]
    for i,e in inv.items():
        if not all(k in e for k in ('TMAX','TMIN','PRCP')): continue
        if any(e[k][1]<2022 or e[k][0]>2018 for k in ('TMAX','TMIN','PRCP')): continue
        d=hav(c['lat'],c['lon'],st[i]['lat'],st[i]['lon'])
        if d<=40: cand.append((d,i))
    cand.sort(); tried=[]; good=[]
    for d,i in cand[:12]:
        try: cv,src,q=cov(fetch(i))
        except Exception as ex:
            tried.append({'id':i,'km':round(d,1),'error':str(ex)[:80]}); continue
        rec={**st[i],'km':round(d,1),'cov':cv,'prcp_src':src,'qdrop':q,'years':{k:inv[i][k] for k in inv[i] if k in KEEP}}
        tried.append(rec)
        if min(cv.get(k,0) for k in ('TMAX','TMIN','PRCP'))>=.7: good.append(rec)
        if len(good)>=2: break
    ok=[t for t in tried if 'cov' in t]
    if good: pick=good[0]; second=good[1] if len(good)>1 else None; note='ok'
    elif ok:
        pick=max(ok,key=lambda t:(sum(t['cov'].get(k,0)>=.7 for k in ('TMAX','TMIN','PRCP')),min(t['cov'].get(k,0) for k in ('TMAX','TMIN','PRCP')))); second=None; note='no station met 70% on all three'
    else: pick=None; second=None; note='no candidate within 40 km'
    sel.append({'city':c['id'],'n_candidates':len(cand),'pick':pick,'second':second,'note':note,'tried':[{'id':t['id'],'km':t['km'],'cov':t.get('cov'),'err':t.get('error')} for t in tried]})
    if pick:
        print(c['id'],len(cand),pick['id'],pick['name'],pick['km'],{k:pick['cov'].get(k,0) for k in ('TMAX','TMIN','PRCP','SNOW')},[k for k in WIND if k in pick['cov']],pick['prcp_src'],'2nd',second and second['id'],note,flush=True)
    else: print(c['id'],len(cand),'NONE',note,flush=True)
json.dump(sel,open(G+'/selected.json','w'),indent=0)
print('DONE')
