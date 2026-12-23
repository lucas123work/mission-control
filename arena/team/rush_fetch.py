# 1-minute futures candles: Oct + Nov 2026 monthly files, December daily files
import io,json,os,zipfile,urllib.request,datetime as d
from concurrent.futures import ThreadPoolExecutor
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','cache','team','fut.json')
C={'DOGE':'DOGEUSDT','SHIB':'1000SHIBUSDT','PEPE':'1000PEPEUSDT','BONK':'1000BONKUSDT','FLOKI':'1000FLOKIUSDT','TRUMP':'TRUMPUSDT','PUMP':'PUMPUSDT','WIF':'WIFUSDT','FARTCOIN':'FARTCOINUSDT'}
t0=int(d.datetime(2026,10,1,tzinfo=d.timezone.utc).timestamp()*1000); end=int(d.datetime(2026,12,22,tzinfo=d.timezone.utc).timestamp()*1000); n=(end-t0)//60000
J=[(s,f'monthly/klines/{b}/1m/{b}-1m-2026-{m}.zip') for s,b in C.items() for m in('10','11')]+[(s,f'daily/klines/{b}/1m/{b}-1m-2026-12-{x:02d}.zip') for s,b in C.items() for x in range(1,22)]
B={s:[None]*n for s in C}; bad=[]
def go(j):
    s,p=j
    for k in range(3):
        try: raw=urllib.request.urlopen('https://data.binance.vision/data/futures/um/'+p,timeout=40).read(); break
        except Exception as e: err=e
    else: bad.append((p,str(err))); return
    z=zipfile.ZipFile(io.BytesIO(raw)); 
    for l in z.read(z.namelist()[0]).decode().splitlines():
        r=l.split(',')
        if not r[0].isdigit(): continue
        i=(int(r[0])-t0)//60000
        if 0<=i<n: B[s][i]=[float(x) for x in r[1:5]]
with ThreadPoolExecutor(12) as ex: list(ex.map(go,J))
print('failed',len(bad),bad[:3]); print(n,'minutes')
for s,b in B.items():
    g=[x for x in b if x]; print(s,len(g),'range/min %.3f%%'%(sum((x[1]-x[2])/x[3] for x in g)/max(1,len(g))*100),'change %.0f%%'%((g[-1][3]/g[0][3]-1)*100) if g else '')
json.dump({'t0':t0,'names':list(B),'b':list(B.values())},open(OUT,'w'))
