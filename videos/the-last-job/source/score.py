import numpy as np,json,soundfile as sf
from scipy.signal import fftconvolve,butter,sosfilt,resample_poly
SR=48000;D=json.load(open('timing.json'));N=int((D['dur']+.2)*SR);rs=np.random.RandomState(4)
sh={s['name']:s for s in D['shots']};S=lambda n:sh[n]['start'];E=lambda n:sh[n]['end'];L=lambda n,k:sh[n]['lines'][k]['s'];LE=lambda n,k:sh[n]['lines'][k]['e']
dry=np.zeros((N,2),'f4');wet=np.zeros((N,2),'f4')
def put(b,t,x,g=1,pan=0,w=.3):
    i=int(t*SR);
    if i<0: x=x[-i:];i=0
    x=x[:max(0,N-i)]
    if not len(x): return
    l,r=np.cos((pan+1)*np.pi/4),np.sin((pan+1)*np.pi/4)
    st=np.stack([x*l,x*r],1)*g*1.41 if x.ndim==1 else x*g
    dry[i:i+len(x)]+=st*(1-w);wet[i:i+len(x)]+=st*w
f0=lambda m:440*2**((m-69)/12)
def filt(x,fc,t='low',o=2): return sosfilt(butter(o,fc,t,fs=SR,output='sos'),x,axis=0)
def pad(ms,dur,g,bright=900,att=1.5,rel=2.0):
    n=int((dur+rel)*SR);t=np.arange(n)/SR;o=np.zeros((n,2))
    for m in ms:
        for v in range(3):
            f=f0(m)*(1+(v-1)*.0032+rs.randn()*.0006);p=rs.rand()*6.28
            w=np.zeros(n)
            for h in range(1,9):
                if f*h<6000: w+=np.sin(2*np.pi*f*h*t+p*h+.3*np.sin(.5*t+v))/h**1.35
            a=(v-1)*.6;o[:,0]+=w*(1-a)/2;o[:,1]+=w*(1+a)/2
    e=np.minimum(1,t/att)*np.clip((dur+rel-t)/rel,0,1);e=e*e*(3-2*e)
    return filt(o*e[:,None],bright)*g/len(ms)
def pluck(m,d=1.6,br=5):
    t=np.arange(int(d*SR))/SR;f=f0(m);x=sum(np.sin(2*np.pi*f*h*t*(1+.0004*h*h))*np.exp(-t*(2.2+h*1.1))/h**1.2 for h in range(1,br+1));return x*np.minimum(1,t/.004)
def piano(m,d=4):
    t=np.arange(int(d*SR))/SR;f=f0(m);x=sum(np.sin(2*np.pi*f*h*np.sqrt(1+.0004*h*h)*t)*np.exp(-t*(.9+.45*h))/h**1.5 for h in range(1,9));x+=filt(rs.randn(len(t))*np.exp(-t*70),1800)*.25;return x*np.minimum(1,t/.003)
def boom(d=3.5,f=46,k=1):
    t=np.arange(int(d*SR))/SR;ph=2*np.pi*np.cumsum(f*(1+2.2*np.exp(-t*22)))/SR;x=np.sin(ph)*np.exp(-t*1.7);x+=filt(rs.randn(len(t)),420)*np.exp(-t*9)*1.4;return np.tanh(x*1.5*k)*.8
def hit():
    t=np.arange(int(2.2*SR))/SR;return filt(rs.randn(len(t)),2600)*np.exp(-t*6)*.5+np.sin(2*np.pi*58*t)*np.exp(-t*4)
def riser(d,hi=5000):
    n=int(d*SR);t=np.arange(n)/n;x=rs.randn(n);o=np.zeros(n);B=24
    for b in range(B):
        a=int(b*n/B);z=min(n,int((b+1)*n/B)+400);seg=filt(x[max(0,a-2000):z],[120+hi*.4*(b/B)**2,300+hi*((b+1)/B)**2],'band')[-(z-a):];w=np.ones(z-a);w[:400]=np.linspace(0,1,400);
        if z-a>400:w[-400:]=np.linspace(1,0,400)
        o[a:z]+=seg*w
    return o*t**2.4+np.sin(2*np.pi*np.cumsum(80+240*t**2)/SR)*t**3*.25
def whoosh(d=.9): 
    n=int(d*SR);t=np.arange(n)/n;return filt(rs.randn(n),[250,2600],'band')*np.sin(np.pi*t**.7)**2
def tick(f=2400): t=np.arange(int(.05*SR))/SR;return np.sin(2*np.pi*f*t)*np.exp(-t*110)
def click(): t=np.arange(int(.12*SR))/SR;x=filt(rs.randn(len(t)),[900,5000],'band')*np.exp(-t*160);x[int(.028*SR):]+=(filt(rs.randn(len(t)),[600,3000],'band')*np.exp(-t*120))[:len(t)-int(.028*SR)]*.7;return x*3
# ---- harmony per section: (start,end,chords,chord length,bright,arp style)
Dm=[50,57,62,65];Bb=[46,58,62,65];F_=[53,57,60,65];C_=[48,55,60,64];Gm=[43,55,58,62];A_=[45,57,61,64];Am=[45,57,60,64];Eb=[51,58,63,67];Dsus=[50,57,62,67]
sec=[('city_open','title',[Dm,Bb,Gm,A_],6.2,750,'sparse'),('title','cards',[Dm,Bb],5.6,1300,'pulse'),
('cards','eye',[Dm,Dm,Bb,Gm,Dm,Eb],5.4,800,'pulse'),('eye','curve',[F_,C_,Dsus,Bb],6.0,1300,'piano'),('curve','act2',[Dm,Bb,F_,C_],4.6,1000,'drive'),
('act2','office',[F_,Bb,C_,Dsus],5.6,1500,'arp'),('office','switchboard',[Dm,Bb,Gm,Dm],5.8,800,'pulse'),('switchboard','question',[Bb,F_,Gm,Dm],6.2,900,'piano'),('question','act3',[Dm,Eb],5.4,700,'low'),
('act3','chess',[F_,C_,Bb],5.6,1200,'arp'),('chess','tower',[Bb,F_,C_,Dm],6.0,1150,'piano'),('tower','shared',[Gm,Eb],7,650,'low'),('shared','redline',[F_,C_,Dsus,Bb],5.6,1400,'arp'),
('redline','sunlight',[Dm,Dm,Eb,Dm],6.5,480,'heart'),('sunlight','machines',[Bb],5,1500,'none'),('machines','geneva',[Dm,Eb,Dm,Gm],4.8,700,'war'),('geneva','enough',[Gm,Dm],6.5,700,'low'),
('enough','dna',[Dm],10.5,500,'none'),('dna','why',[F_,C_,Bb,F_],6.2,1500,'piano'),('why','blackout',[Dm,Bb,F_,C_],6.0,1000,'pulse'),('blackout','woman',[Dm,Eb,Gm,A_],5.8,650,'war2'),
('woman','reveal',[Bb,F_,C_,Dm],6.2,1300,'piano'),('reveal','ask',[Dm,Bb,Gm,Bb],7.2,700,'sparse'),('ask','END',[Bb,C_,F_,F_],5.8,1500,'arp')]
silence=[(LE('last_window',0)-.05,S('years')+.1),(LE('sight',0)-.2,L('sight',1)),(LE('bunker',3)-.5,S('sunlight')+.3),(LE('dna',0)-.6,L('dna',1)-.1),(LE('reveal',0)-.2,L('reveal',2)-.2)]
for a,b,ch,cl,br,st in sec:
    t0=S(a);t1=D['dur'] if b=='END' else S(b);n=max(1,round((t1-t0)/cl));c=(t1-t0)/n
    for i in range(n):
        q=ch[i%len(ch)];t=t0+i*c
        put(0,t-.3,pad(q[1:],c+.3,.17,br),w=.45);put(0,t-.1,pad([q[0]-12 if q[0]>47 else q[0]],c,.13,260,.8,1.2),w=.1)
        if st in('pulse','drive','war','war2','heart'):
            be={'pulse':c/8,'drive':c/10,'war':c/12,'war2':c/10,'heart':c/7}[st]
            k=0
            while k*be<c-.01:
                r=q[0]-12 if q[0]>47 else q[0]
                if st=='heart':
                    if k%2==0: put(0,t+k*be,boom(.5,50),.33,w=.1);put(0,t+k*be+.24,boom(.4,46),.2,w=.1)
                else:
                    put(0,t+k*be,filt(pluck(r+12,.5,7),700 if st=='pulse' else 1300),.16 if st=='pulse' else .22,(-1)**k*.25,w=.15)
                    if st in('drive','war') and k%2==0: put(0,t+k*be,boom(.35,52),.22,w=.05)
                    if st in('war','war2') and k%4==3: put(0,t+k*be,filt(rs.randn(int(.12*SR))*np.exp(-np.arange(int(.12*SR))/SR*40),3000,'high'),.05,.3,w=.3)
                k+=1
        if st=='arp':
            pt=[1,2,3,2,1,3,2,3];be=c/8
            for k in range(8): put(0,t+k*be,pluck(q[pt[k]]+12,1.8,4),.075,np.sin(k*1.7)*.6,w=.5)
        if st=='piano':
            for k,j in enumerate([0,2,3,1]): put(0,t+k*c/4,piano(q[j]+(12 if k else 0)),.12 if k else .17,(k-1.5)*.2,w=.4)
        if st=='sparse':
            put(0,t+c*.02,piano(q[3]+12,5),.13,-.2,w=.6);put(0,t+c*.52,piano(q[2]+12,5),.09,.3,w=.6)
# silences on the bed
bed=np.ones(N)
for a,b in silence:
    i,j=int(a*SR),int(b*SR);r=int(.18*SR);bed[i:j]=0;bed[max(0,i-r):i]*=np.linspace(1,0,r)[-min(r,i):];q=int(.4*SR);bed[j:j+q]*=np.linspace(0,1,q)
bed[-int(2.2*SR):]*=np.linspace(1,0,int(2.2*SR));bed[:int(.4*SR)]*=np.linspace(0,1,int(.4*SR))
wet*=1;dry*=bed[:,None];wet*=bed[:,None]
# ---- effects
def B(t,g=.55): put(0,t,boom(),g,w=.35)
def Wh(t,g=.16,p=0): put(0,t-.45,whoosh(),g,p,w=.4)
def Ri(t,d,g=.2): put(0,t-d,riser(d),g,w=.3)
B(.15,.6);put(0,LE('last_window',0)+.08,click(),.55,w=.45);Ri(S('years')+.1,.9,.12);B(S('years')+.1,.5);Ri(L('years',0)+1.6,1.4,.14)
Ri(S('title'),2.2,.3);B(S('title'),.95);put(0,S('title'),hit(),.4,w=.5)
for n in['cards','eye','curve']: B(S(n)+.1,.65);Wh(S(n)+.1)
for i,o in enumerate((2.7,3.8,5.0)): put(0,S('voice_tease')+o,boom(1.2,60),.35,w=.3)
put(0,L('rule',1),pluck(74,2),.25,-.3,w=.5);put(0,L('rule',2),pluck(77,2),.25,.3,w=.5)
for k in range(46): put(0,L('bugs',1)-.4+k*.1+rs.rand()*.06,tick(1500+rs.rand()*1800),.05,rs.rand()*1.6-.8,w=.3)
B(S('bug27')+2.2,.4);off=L('globe_off',0)+(LE('globe_off',0)-L('globe_off',0))*.81
for k in range(24): put(0,S('globe_off')+.6+k*.12,pluck(74+[0,3,7,10][k%4],.5,3),.05,rs.rand()*1.6-.8,w=.5)
t=np.arange(int(1.6*SR))/SR;put(0,off,np.sin(2*np.pi*np.cumsum(420*np.exp(-t*3)+30)/SR)*np.exp(-t*1.8),.4,w=.4);B(off,.55)
for k in range(30): put(0,L('lattice',1)+2.6+k*.153,tick(1800),.06,(k%2)*.6-.3,w=.2)
B(L('lattice',1)+7.2,.4);put(0,L('lattice',1)+7.2,pluck(81,3),.2,w=.6)
hc=L('lock_crack',0)+4.2;Ri(hc,3.2,.32);B(hc,1.0);put(0,hc,hit(),.75,w=.45)
cr=np.zeros(int(2.4*SR))
for k in range(70):
    i=int(abs(rs.randn())*.6*SR);c=filt(rs.randn(1400)*np.exp(-np.arange(1400)/160),[800,6000],'band');cr[i:i+1400][:len(cr[i:i+1400])]+=c[:len(cr[i:i+1400])]*rs.rand()
put(0,hc,cr,.6,w=.35)
for k,o in enumerate((.7,3.1,4.4,6.9)): put(0,L('lock_crack',1)+o,click(),.3,.3,w=.3)
for k in range(5): put(0,S('chip')+4.4+k*1.25,pluck(74+[0,4,7,12,7][k],2),.14,w=.6)
for k in range(27): put(0,L('sight',1)+.8+k*.04,tick(2600),.03,k/14-1,w=.4)
put(0,L('sight',1)+3.2,piano(77,5),.25,w=.6);put(0,L('sight',1)+3.2,piano(81,5),.18,w=.6)
l3=L('curve',3)
for o in(L('curve',2)+.2,L('curve',2)+2.6,L('curve',2)+5.1): put(0,o,boom(1,64),.35,w=.25)
Ri(l3+1.85,2.1,.34);B(l3+1.85,.9);B(L('curve_up',1),.75);put(0,L('curve_up',1),hit(),.35,w=.5)
for n in['act2','act3']: Ri(S(n)+.1,1.5,.2);B(S(n)+.1,.9);put(0,S(n)+.1,hit(),.3,w=.5)
for i in range(6): put(0,S('office')+.5+i*.42,click(),.3,0,w=.5);put(0,S('office')+.5+i*.42,np.sin(2*np.pi*100*np.arange(int(1.2*SR))/SR)*np.exp(-np.arange(int(1.2*SR))/SR*3),.05,w=.4)
B(L('canary',1)+7,.4);
for k in range(3): 
    t=np.arange(int(.16*SR))/SR;put(0,L('canary',2)+3.0+k*.21,np.sin(2*np.pi*np.cumsum(3300+900*np.sin(2*np.pi*13*t))/SR)*np.sin(np.pi*t/.16)**2,.035,.2,w=.6)
B(S('crowd')+2.9,.5);B(L('crowd',1)+.8,.4);B(L('crowd',2)+.5,.45)
for k in range(26): put(0,S('switchboard')+.4+rs.rand()*7,click(),.10,rs.rand()*1.6-.8,w=.4)
for k in range(40): put(0,L('switchboard',1)+k*.085,click(),.13,rs.rand()*1.6-.8,w=.3)
for i in range(7): put(0,L('switchboard',2)+1+i*.42,boom(.9,56),.28,w=.3)
B(L('switch_after',2)+4.3,.55);Ri(E('question')-.5,4,.25)
put(0,L('chess',1)+4.6+.62,hit(),.5,w=.4)
for i,o in enumerate((2.7,4.6,5.7,6.7)): put(0,S('stage')+o,click(),.4,(i-1.5)*.4,w=.5);put(0,S('stage')+o,boom(.8,70),.25,w=.3)
j=L('chess_live',1)+3.9;t=np.arange(int(4*SR))/SR;cw=filt(rs.randn(len(t),2),[350,2400],'band')*(np.minimum(1,t/.35)*np.exp(-t*.75))[:,None];put(0,j,cw,.16,w=.4)
B(L('tower',1)+.3,.5);B(S('shared')+.4,.4);Wh(S('shared')+1)
B(S('redline')+.05,1.0);put(0,S('redline')+.05,hit(),.5,w=.5)
q0=L('bunker',1)+1.5
for k in range(5): put(0,q0+k*.7,boom(1,58),.5,w=.3)
t=np.arange(int(7*SR))/SR;al=(np.sign(np.sin(2*np.pi*1.66*t))>0)*np.sin(2*np.pi*620*t);put(0,q0,filt(al,1500)*np.exp(-t*.28),.055,w=.5)
put(0,S('sunlight')+.3,piano(74,5),.25,w=.6);put(0,S('sunlight')+.3,piano(78,5),.2,w=.6)
B(L('machines',1),.6);B(L('machines',2)-.1,.7);Ri(L('machines',3)+5.0,6,.34);B(L('machines',3)+5.0,1.0);put(0,L('machines',3)+5.0,hit(),.6,w=.4)
t=np.arange(int(5*SR))/SR;bz=sum(np.sign(np.sin(2*np.pi*(92+k*3.7)*t+k)) for k in range(6))/6;put(0,S('swarm'),filt(bz,900)*np.minimum(1,t/1.5)*np.clip((5-t),0,1),.10,w=.3)
for k in range(14): put(0,S('swarm')+4+k*.36,boom(.7,50+rs.rand()*14),.3,rs.rand()*1.2-.6,w=.4)
B(L('swarm',1)+4,1.0)
B(L('enough',0)+1.5,.95);put(0,L('enough',0)+1.5,hit(),.4,w=.6);put(0,L('enough',2),whoosh(.4),.3,-.3,w=.3);put(0,L('enough',2)+.12,whoosh(.4),.3,.3,w=.3)
t=np.arange(int(11*SR))/SR;wv=filt(rs.randn(len(t),2),900)*(.35+.65*np.sin(np.pi*t/5.2)**2)[:,None]*(np.minimum(1,t)*np.clip(11-t,0,1))[:,None];put(0,L('dna',1)-.5,wv,.12,w=.2)
put(0,S('laser')+2.6,hit(),.45,w=.4);t=np.arange(int(2.6*SR))/SR;put(0,S('laser')+.9,np.sign(np.sin(2*np.pi*110*t))*np.clip(2.6-t,0,.2)*5,.03,w=.3)
for i,o in enumerate((2.6,4.1,5.9)): put(0,S('why')+o,boom(1,62),.35,w=.3);put(0,S('why')+o,pluck([62,65,69][i],2.4),.2,w=.5)
for i in range(3): put(0,L('why',1)+.5+i*.3,click(),.35,(i-1)*.5,w=.4)
put(0,S('fourteen')+.8+.42,hit(),.35,w=.3)
for i in range(1,14): put(0,L('fourteen',1)+3.4+i*.38+.42,boom(.5,70+i*2),.32,(i%7-3)*.2,w=.25)
bk=L('blackout',1)
t=np.arange(int(2.4*SR))/SR;put(0,bk+.3,np.sin(2*np.pi*np.cumsum(220*np.exp(-t*1.6)+22)/SR)*np.exp(-t*.9),.5,w=.4);B(bk+.35,.9)
Ri(bk+7.5,1.4,.15);B(bk+10.5,.6)
put(0,LE('woman',1)-.28,click(),.55,w=.45);put(0,L('woman',2)+1.4,click(),.4,w=.45)
B(L('reveal',1),.6);t0=L('reveal',2)+3.5
for k in range(40): put(0,t0+k*.12,tick(1200+rs.rand()*2400),.025,rs.rand()*1.6-.8,w=.4)
B(L('reveal',3)+2.6,.5);Ri(L('reveal',3)+3.5,.9,.15);B(L('reveal',4)+2.4,.7);B(S('endcard')+.1,.4)
for n in sh:
    if n in('years','lock_tease','bugs','globe_off','lattice','rivals','chip','protein','canary','crowd','switchboard','survey','keynes','machines','geneva','dna','ozone','laser'): Wh(S(n),.09,rs.rand()-.5)
# reverb
n=int(3.2*SR);t=np.arange(n)/SR;ir=rs.randn(n,2)*np.exp(-t*2.1)[:,None];ir=filt(ir,5200);ir=filt(ir,180,'high');ir/=np.sqrt((ir**2).sum(0))
rv=np.stack([fftconvolve(wet[:,c],ir[:,c])[:N] for c in(0,1)],1)
m=dry+wet*.5+rv*.75;m=filt(m,28,'high')
sf.write('music.wav',(m/np.abs(m).max()*.9).astype('f4'),SR)
# ---- voice chain + duck + mix
v,_=sf.read('voice_raw.wav');v=resample_poly(v,2,1);v=np.pad(v,(0,max(0,N-len(v))))[:N]
v=filt(v,75,'high');v=v+.22*filt(v,190)+.16*filt(v,4200,'high')
e=np.sqrt(filt(v**2,12).clip(1e-9));th=.09;v*=np.where(e>th,(e/th)**(-.42),1);v/=np.abs(v).max();
sr_=fftconvolve(v,ir[:int(.9*SR),0]*np.exp(-t[:int(.9*SR)]*5))[:N];v=v+sr_*.055
act=(np.sqrt(filt(v**2,8).clip(0))>.012).astype(float);k=int(.22*SR);act=fftconvolve(act,np.hanning(2*k)/k)[k:k+N].clip(0,1)
np.savez('stems.npz',m=m.astype('f4'),v=v.astype('f4'),act=act.astype('f4'))
