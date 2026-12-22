import json,re
d=json.load(open('timing.json'))
def ts(t,c=','): t=max(0,t);return f"{int(t//3600):02d}:{int(t%3600//60):02d}:{int(t%60):02d}{c}{int(round(t%1*1000))%1000:03d}"
out=[];n=1
for s in d['shots']:
  for l in s['lines']:
    w=l['text'].split();ch=[];cur=[]
    for x in w:
      cur.append(x)
      if len(' '.join(cur))>=62 or (x[-1] in '.?!:' and len(' '.join(cur))>22): ch.append(' '.join(cur));cur=[]
    if cur:
      if ch and len(' '.join(cur))<14: ch[-1]+=' '+' '.join(cur)
      else: ch.append(' '.join(cur))
    T=sum(map(len,ch));t=l['s']
    for c in ch:
      e=t+(l['e']-l['s'])*len(c)/T
      if len(c)>42:
        m=min((i for i,k in enumerate(c) if k==' '),key=lambda i:abs(i-len(c)/2));c=c[:m]+'\n'+c[m+1:]
      out.append(f"{n}\n{ts(t)} --> {ts(e)}\n{c}\n");n+=1;t=e
open('out/the-last-job.en.srt','w').write('\n'.join(out))
S={s['name']:s['start'] for s in d['shots']}
for k,v in [('city_open','x'),('rule',''),('cards',''),('eye',''),('curve',''),('act2',''),('switchboard',''),('act3',''),('tower',''),('redline',''),('enough',''),('fourteen',''),('woman',''),('reveal','')]: print(f"{int(S[k]//60)}:{int(S[k]%60):02d} {k}")
