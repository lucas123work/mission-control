import json,numpy as np,soundfile as sf
from kokoro_onnx import Kokoro
k=Kokoro("../dl/kokoro-v1.0.onnx","../dl/voices-v1.0.bin");SR=24000
new="And lasers built to blind soldiers were banned before they became a normal weapon of war."
d=json.load(open('timing.json'));v,_=sf.read('voice_raw.wav',dtype='float32')
i=next(j for j,s in enumerate(d['shots']) if s['name']=='laser');l=d['shots'][i]['lines'][0]
lim=d['shots'][i]['end']-l['s']-.15
for sp in(.96,1.0,1.04,1.08,1.12):
    a,_=k.create(new,voice="bm_george",speed=sp,lang="en-gb");ix=np.where(np.abs(a)>.012)[0];a=a[max(0,ix[0]-600):ix[-1]+2400].astype('f4')
    if len(a)/SR<=lim: break
print(sp,len(a)/SR,'slot',lim)
a[:200]*=np.linspace(0,1,200);a[-1200:]*=np.linspace(1,0,1200)
p=int(l['s']*SR);q=int(d['shots'][i]['end']*SR);v[p:q]=0;v[p:p+len(a)]=a
l['text']=new;l['e']=round(l['s']+len(a)/SR,3);sf.write('voice_raw.wav',v,SR);json.dump(d,open('timing.json','w'))
s=open('script.txt').read();s=s.replace('they ever became','they became');open('script.txt','w').write(s)
