import json
d=json.load(open('timing.json'));WHO={'A':'MACHINE A','B':'MACHINE B','E':'ELIO','O':'OFFICER','P':'PRESIDENT','M':'MARA'}
def ts(t): t=max(0,t);ms=int(round(t*1000));return f"{ms//3600000:02d}:{ms//60000%60:02d}:{ms//1000%60:02d},{ms%1000:03d}"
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
    for k,c in enumerate(ch):
      e=t+(l['e']-l['s'])*len(c)/T
      if k==0 and l.get('who','N')!='N': c=WHO[l['who']]+': '+c
      if len(c)>42: m=min((i for i,q in enumerate(c) if q==' '),key=lambda i:abs(i-len(c)/2));c=c[:m]+'\n'+c[m+1:]
      out.append(f"{n}\n{ts(t)} --> {ts(e if e-t>.7 or k<len(ch)-1 else t+.7)}\n{c}\n");n+=1;t=e
open('out/the-eleven-minute-war.en.srt','w').write('\n'.join(out));print(n-1,'captions')
for s in d['shots']: print(f"{int(s['start']//60)}:{int(s['start']%60):02d} {s['name']}",end='  ')
