import re,json,numpy as np,soundfile as sf,hashlib,os,sys
from concurrent.futures import ProcessPoolExecutor
SR=24000
V={'N':('bm_george',.97),'A':('af_kore',.95),'B':('bm_lewis',.98),'E':('im_nicola',.92),'O':('bf_emma',1.0),'P':('bf_alice',.92),'M':('bf_lily',.9)}
K=None
def say(a):
    who,t=a;v,sp=V[who];f='vc/'+hashlib.md5(f'{v}{sp}{t}'.encode()).hexdigest()+'.npy'
    if os.path.exists(f): return
    global K
    if K is None:
        from kokoro_onnx import Kokoro;import onnxruntime as ort
        o=ort.SessionOptions();o.intra_op_num_threads=1;K=Kokoro.from_session(ort.InferenceSession('../dl/kokoro-v1.0.onnx',o),'../dl/voices-v1.0.bin')
    x,_=K.create(t,voice=v,speed=sp,lang='en-gb');np.save(f,x.astype('f4'))
def key(who,t): v,sp=V[who];return np.load('vc/'+hashlib.md5(f'{v}{sp}{t}'.encode()).hexdigest()+'.npy')
def parse(ln):
    ln=re.sub(r'\{[\d.]+\} \|\|','||',ln);m=re.search(r'\{(=?)([\d.:]+)\}$',ln);p=(m[1],m[2]) if m else ('','.3')
    if m: ln=ln[:m.start()].strip()
    who='N'
    if ln[:1]=='>': who=ln[1];ln=ln[3:]
    a,_,b=ln.partition(' || ');return who,a,b or a,p
if __name__=='__main__':
    os.makedirs('vc',exist_ok=True);L=[l.strip() for l in open('script.txt')];L=[l for l in L if l and l[0]!='#']
    job=[(w,s) for w,a,s,p in map(parse,[l for l in L if l[0] not in '@^']) if s]
    with ProcessPoolExecutor(4) as ex: list(ex.map(say,job))
    shots=[];t=0.;tr={k:[] for k in V};cur=None;T0=None
    for ln in L:
        if ln[0]=='@':
            a=ln[1:].split('|')
            if cur: cur['end']=t
            cur=dict(name=a[0],tag=a[1],tagText=a[2],start=t,lines=[]);shots.append(cur)
            if a[0] not in('title','endcard','phone','rewind','hold','who','strait'): t+=.25
            continue
        if ln=='^': T0=t;continue
        who,txt,s,p=parse(ln)
        if s:
            a=key(who,s);i=np.where(np.abs(a)>.012)[0];a=a[max(0,i[0]-600):i[-1]+2400].copy();a[:200]*=np.linspace(0,1,200);a[-1200:]*=np.linspace(1,0,1200)
            cur['lines'].append(dict(who=who,text=txt,s=round(t,3),e=round(t+len(a)/SR,3)));tr[who].append((t,a));t+=len(a)/SR
        if p[0]:
            m_,s_=p[1].split(':');tg=T0+int(m_)*60+float(s_);print('pad to',p[1],'slack',round(tg-t,2));t=max(t,tg)
        else: t+=float(p[1])
    cur['end']=t;N=int(t*SR)+SR
    out=[]
    for k in V:
        x=np.zeros(N,'f4')
        for s,a in tr[k]: i=int(s*SR);x[i:i+len(a)]+=a
        out.append(x)
    sf.write('voices.wav',np.stack(out,1),SR);v=np.sum(out,0);h=SR//24;env=[round(float(np.sqrt(np.mean(v[i:i+h]**2))),3) for i in range(0,len(v),h)]
    json.dump(dict(dur=t,T0=T0,shots=shots,env=env),open('timing.json','w'))
    for s in shots: c=s['start']-T0;print(f"{s['name']:9s} {s['start']:7.2f} len {s['end']-s['start']:6.2f}  clock {int(c//60)}:{c%60:05.2f}")
    print('total',t,t/60,'words',sum(len(l['text'].split()) for s in shots for l in s['lines']))
