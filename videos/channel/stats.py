#!/usr/bin/env python3
"""Reads the public numbers of both channels. One gentle request per page; a number it cannot read is null, never a guess.
Usage: python3 stats.py          print today's numbers and the change since the last saved day
       python3 stats.py --save   also store them in stats.json (one entry per day, UK date)
       python3 stats.py --doc    print only the JSON the dashboard's database takes (see DAILY.md)"""
import json,re,subprocess,sys,time,pathlib,datetime,zoneinfo
YT='TomorrowOnRecord';TT='tomorrowonrecord';F=pathlib.Path(__file__).with_name('stats.json')
UA='Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140 Safari/537.36'
def get(u):
    r=subprocess.run(['curl','-sL','-m','25','-A',UA,'-H','Accept-Language: en-GB','-H','Cookie: SOCS=CAI','-w','\n%{http_code}',u],capture_output=True,text=True,errors='ignore').stdout
    s,_,c=r.rpartition('\n');time.sleep(2);return s if c=='200' else ''
def num(t):
    m=re.match(r'([\d.,]+)\s*([KMB]|thousand|million|billion)?',t.strip(),re.I)
    if not m: return 0 if t.strip().lower().startswith('no ') else None
    return int(round(float(m[1].replace(',',''))*{'k':1e3,'t':1e3,'m':1e6,'b':1e9}.get((m[2] or ' ')[0].lower(),1)))
def tag(s,i):
    m=re.search(r'id="'+i+r'"[^>]*>(.*?)</script>',s,re.S)
    try: return json.loads(m[1]) if m else {}
    except ValueError: return {}
def walk(o,k):
    if isinstance(o,dict):
        for a,b in o.items():
            if a==k: yield b
            yield from walk(b,k)
    elif isinstance(o,list):
        for x in o: yield from walk(x,k)
def youtube():
    h=get(f'https://www.youtube.com/@{YT}');o={'subscribers':None,'video_count':None,'views':None,'videos':{}}
    m=re.search(r'"([\d.,]+[KMB]?|No)(?: million| thousand)? subscribers?(?:, ([\d.,KM]+) videos?)?"',h)
    if m: o['subscribers']=num(m[1]) if m[1]!='No' else 0;o['video_count']=num(m[2]) if m[2] else None
    a=re.search(r'"viewCountText":"([\d.,]+|No) views?"',get(f'https://www.youtube.com/@{YT}/about'))
    if a: o['views']=num(a[1]) if a[1]!='No' else 0
    for t in ('videos','shorts'):
        s=get(f'https://www.youtube.com/@{YT}/{t}');ms=re.search(r'var ytInitialData = (\{.*?\});</script>',s,re.S);d=json.loads(ms[1]) if ms else {}
        for v in walk(d,'shortsLockupViewModel'):
            i=next(walk(v,'videoId'),None);a=re.match(r'(.*), ([\d.,]+ ?\w*|No) views? ',v.get('accessibilityText',''))
            if i and a: o['videos'][i]={'title':a[1],'views':num(a[2]) if a[2]!='No' else 0,'kind':'short'}
        for v in walk(d,'lockupViewModel'):
            i=v.get('contentId');n=next((c for c in walk(v.get('metadata',{}),'content') if isinstance(c,str) and re.search(r'views?$',c)),None);ti=next(walk(v.get('metadata',{}),'title'),{})
            if i and n: o['videos'][i]={'title':ti.get('content') if isinstance(ti,dict) else ti,'views':num(n),'kind':'video'}
    return o
def tiktok():
    d=tag(get(f'https://www.tiktok.com/@{TT}'),'__UNIVERSAL_DATA_FOR_REHYDRATION__');s=((d.get('__DEFAULT_SCOPE__',{}).get('webapp.user-detail') or {}).get('userInfo') or {}).get('stats') or {}
    o={'followers':s.get('followerCount'),'likes':s.get('heartCount'),'video_count':s.get('videoCount'),'videos':{}}
    e=tag(get(f'https://www.tiktok.com/embed/@{TT}'),'__FRONTITY_CONNECT_STATE__')
    for l in walk(e,'videoList'):
        for v in l or []:
            if v.get('id'): o['videos'][v['id']]={'title':(v.get('desc') or '')[:220],'views':v.get('playCount')}
    return o
now=datetime.datetime.now(zoneinfo.ZoneInfo('Europe/London'));day=str(now.date());H=json.loads(F.read_text()) if F.exists() else {}
N={'time':now.strftime('%H:%M'),'youtube':youtube(),'tiktok':tiktok()};
if '--doc' in sys.argv:
    at=int(time.time()*1000);y,t=N['youtube'],N['tiktok'];c=lambda d:{k:v for k,v in d.items() if v is not None}
    vs=lambda p:{i:c({'t':v['title'],'v':v['views'],'k':v.get('kind')}) for i,v in p['videos'].items()}
    yo=c({'subs':y['subscribers'],'views':y['views'],'count':y['video_count']});to=c({'followers':t['followers'],'likes':t['likes'],'count':t['video_count']})
    if yo: yo['at']=at
    if to: to['at']=at
    if y['videos']: yo.update(videos=vs(y),videosAt=at)
    if t['videos']: to.update(videos=vs(t),videosAt=at)
    print(json.dumps({'day':day,'data':c({'yt':yo or None,'tt':to or None})},ensure_ascii=False));sys.exit()
prev=max((k for k in H if k<day),default=None);P=H.get(prev,{})
show=lambda a,b:'not available' if a is None else f'{a:,}'+(f' ({a-b:+,})' if b is not None else '')
print(f'{day} {N["time"]} UK, change since {prev or "nothing saved yet"}')
for p,ks in (('youtube',('subscribers','views','video_count')),('tiktok',('followers','likes','video_count'))):
    q=P.get(p,{});print(p.upper());[print('  ',k.replace('_',' '),show(N[p][k],q.get(k))) for k in ks];vs=N[p]['videos']
    if not vs: print('   views per video: not available')
    for i,v in vs.items(): print('  ',v['title'] or i,'| views',show(v['views'],q.get('videos',{}).get(i,{}).get('views')))
if '--save' in sys.argv: H[day]=N;F.write_text(json.dumps(H,indent=1,ensure_ascii=False)+'\n');print('saved')
