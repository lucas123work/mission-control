import re,json,numpy as np,soundfile as sf
from kokoro_onnx import Kokoro
k=Kokoro("../dl/kokoro-v1.0.onnx","../dl/voices-v1.0.bin")
SR=24000
shots=[];t=0.0;buf=[];cur=None
def sil(s):
    global t; n=int(s*SR); buf.append(np.zeros(n,'f4')); t+=n/SR
for ln in open('script.txt'):
    ln=ln.strip()
    if not ln or ln[0]=='#': continue
    if ln[0]=='@':
        a=ln[1:].split('|')
        if cur: cur['end']=t
        cur=dict(name=a[0],tag=a[1],tagText=a[2],start=t,lines=[]);shots.append(cur)
        if a[0] not in('title','endcard'): sil(.25)
        continue
    m=re.search(r'\{([\d.]+)\}$',ln); p=float(m[1]) if m else .3
    if m: ln=ln[:m.start()].strip()
    if ln:
        txt,_,say=ln.partition(' || '); say=say or txt
        a,_=k.create(say,voice="bm_george",speed=.96,lang="en-gb")
        idx=np.where(np.abs(a)>.012)[0]; a=a[max(0,idx[0]-600):idx[-1]+2400]
        a=a.astype('f4'); a[:200]*=np.linspace(0,1,200); a[-1200:]*=np.linspace(1,0,1200)
        cur['lines'].append(dict(text=txt,s=round(t,3),e=round(t+len(a)/SR,3)))
        buf.append(a); t+=len(a)/SR
    sil(p)
cur['end']=t
v=np.concatenate(buf); sf.write('voice_raw.wav',v,SR)
hop=SR//24; env=[float(np.sqrt(np.mean(v[i:i+hop]**2))) for i in range(0,len(v),hop)]
json.dump(dict(dur=t,shots=shots,env=[round(e,3) for e in env]),open('timing.json','w'))
print(t/60)
