import numpy as np,json,soundfile as sf,glob,os,re,functools
from scipy.signal import butter,sosfilt,resample_poly,fftconvolve,oaconvolve
from fractions import Fraction
SR=48000;D=json.load(open('timing.json'));T0=D['T0'];N=int((D['dur']+.02)*SR)
sh={s['name']:s for s in D['shots']}
S=lambda n,o=0:sh[n]['start']+o
E=lambda n:sh[n]['end']
L=lambda n,k:sh[n]['lines'][k]['s']
LE=lambda n,k:sh[n]['lines'][k]['e']
def filt(x,fc,t='low',o=2): return sosfilt(butter(o,fc,t,fs=SR,output='sos'),x,axis=0)
class Bus:
    """one span of the film; saved as (offset, stereo) so parts stay small"""
    def __init__(s,seed=1,a=0.,b=None): s.i0=int(max(0,a)*SR);s.n=min(N,int((b or 1e9)*SR))-s.i0;s.dry=np.zeros((s.n,2),'f4');s.wet=np.zeros((s.n,2),'f4');s.rs=np.random.RandomState(seed)
    def put(s,t,x,g=1.,pan=0.,w=.3):
        i=int(t*SR)-s.i0
        if i<0: x=x[-i:];i=0
        x=x[:max(0,s.n-i)]
        if not len(x): return
        if x.ndim==1: a=(np.clip(pan,-1,1)+1)*np.pi/4;x=np.stack([x*np.cos(a),x*np.sin(a)],1)*1.41
        x=(x*g).astype('f4');s.dry[i:i+len(x)]+=x*(1-w);s.wet[i:i+len(x)]+=x*w
    def out(s,ir,name,wg=1.):
        for c in(0,1): s.dry[:,c]+=oaconvolve(s.wet[:,c],ir[:,c].astype('f4'))[:s.n]*wg
        np.savez(name,i=s.i0,x=s.dry)
def hall(d=3.0,seed=3,dark=5200,pre=.022):
    r=np.random.RandomState(seed);n=int(d*SR);t=np.arange(n)/SR;x=r.randn(n,2)
    lo=filt(x,500);mi=filt(x,[500,2500],'band');hi=filt(x,[2500,dark],'band')
    y=lo*np.exp(-t*6.9/d)[:,None]*1.1+mi*np.exp(-t*6.9/(d*.8))[:,None]+hi*np.exp(-t*6.9/(d*.45))[:,None]*.8
    y*=np.minimum(1,t/.03)[:,None]
    for k in range(9):
        i=int((.008+r.rand()*.07)*SR);y[i,k%2]+=(.8-.06*k)*12
    y=np.concatenate([np.zeros((int(pre*SR),2)),y]);return y/np.sqrt((y**2).sum(0))*.9
# ---- recorded instruments
NN={'C':0,'Cs':1,'D':2,'Ds':3,'E':4,'F':5,'Fs':6,'G':7,'Gs':8,'A':9,'As':10,'B':11}
P='../smp/x/tonejs-instrument-'
@functools.lru_cache(None)
def bank(inst):
    b={}
    for f in glob.glob(f"{P}{inst}-{'mp3' if inst=='piano' else 'wav'}/package/*.*"):
        m=re.match(r'([A-G]s?)(\d)\.(wav|mp3)$',os.path.basename(f))
        if m: b[NN[m[1]]+12*(int(m[2])+1)]=f
    return b
@functools.lru_cache(None)
def raw(inst,k):
    x,r=sf.read(bank(inst)[k],dtype='float64');x=x.mean(1) if x.ndim>1 else x
    if r!=SR: x=resample_poly(x,*(lambda q:(q.numerator,q.denominator))(Fraction(SR,r)))
    e=np.abs(x);p=e.max();i=int(np.argmax(e>p*.05));x=x[max(0,i-120):]
    w=x[:int(1.6*SR)];return x/np.sqrt((w**2).mean())*.12
OFF={('cello',40):-51,('cello',70):78,('violin',76):30,('violin',79):21,('violin',91):-42,('tuba',29):-21,('harp',28):-21,('harp',31):-24,('harp',101):-30,('piano',24):-24}   # recordings that sit off pitch, in cents (tune.py)
@functools.lru_cache(4096)
def pitched(inst,m,cents):
    k=min(bank(inst),key=lambda q:(abs(q-m),q));x=raw(inst,k);r=2**((m-k+(cents-OFF.get((inst,k),0))/100)/12)
    i=np.arange(0,len(x)-2,r);j=i.astype(int);f=i-j;return x[j]*(1-f)+x[j+1]*f
def note(inst,m,d,g=1.,att=.01,rel=.25,cents=0,off=0.):
    x=pitched(inst,m,round(cents));x=x[int(off*SR):];n=int((d+rel)*SR)
    if len(x)<n and inst not in('piano','harp'):           # long bow or breath: cross-faded loop of the steady part
        a,b=int(len(x)*.30),int(len(x)*.72);c=int(min(.35*SR,(b-a)*.45));o=x[:b].copy();up=np.sqrt(np.linspace(0,1,c));seg=x[a-c:b]
        while len(o)<n: o[-c:]=o[-c:]*up[::-1]+seg[:c]*up;o=np.concatenate([o,seg[c:]])
        x=o
    x=x[:n].copy();n=len(x);t=np.arange(n)/SR;e=np.minimum(1,t/max(att,.001));e=e*e*(3-2*e)
    r=int(rel*SR);r=min(r,n);e[n-r:]*=np.cos(np.linspace(0,np.pi/2,r))**1.5
    return x*e*g
