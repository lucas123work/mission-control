from snd import *
import subprocess,time
from scipy.ndimage import maximum_filter1d,uniform_filter1d
_u=uniform_filter1d
def uniform_filter1d(x,n): return np.maximum(_u(np.asarray(x,'f8'),n),0)      # running sums in double: single precision drifts below zero
from scipy.signal import iirpeak,lfilter
tt=time.time();rs=np.random.RandomState(2)
def stem(pat):
    o=np.zeros((N,2),'f4')
    for f in sorted(glob.glob(pat)):
        z=np.load(f);x=z['x'];i=int(z['i']);n=min(len(x),N-i);o[i:i+n]+=x[:n]
    return o
# --- voices, one treatment per character
v7,_=sf.read('voices.wav',dtype='float32');lines=[(s['name'],l) for s in D['shots'] for l in s['lines']]
def eq(x,f,q,db): b,a=iirpeak(f,q,fs=SR);return x+(10**(db/20)-1)*lfilter(b,a,x)
def comp(x,th=-22,ratio=2.6):
    e=np.sqrt(uniform_filter1d(x**2,int(.02*SR)))+1e-7;e=uniform_filter1d(e,int(.03*SR));g=np.minimum(0,(th-20*np.log10(e))*(1-1/ratio));return x*10**(g/20)
def deess(x): s=filt(x,[5200,9500],'band');e=np.sqrt(uniform_filter1d(s**2,int(.006*SR)));return x-s*np.clip(1-.028/(e+1e-6),0,.6)
def lvl(x): a=np.abs(x)>.02;return x/(np.sqrt((x[a]**2).mean())+1e-9)*.115 if a.any() else x
rm=hall(.5,5,7000,.004);big=hall(2.4,6,5000,.03)
V=np.zeros((N,2),'f4');act=np.zeros(N,'f4');W='NABEOPM'
def mod(x,dly,dep,hz,ph): t=np.arange(len(x))/SR;i=np.clip(np.arange(len(x))-(dly+dep*np.sin(2*np.pi*hz*t+ph))*SR,0,len(x)-2);j=i.astype(int);f=i-j;return x[j]*(1-f)+x[j+1]*f
for shot,l in lines:
    c=W.index(l['who']);a=int(max(0,l['s']-.08)*24000);b=int((l['e']+.25)*24000);x=resample_poly(v7[a:b,c].astype('f8'),2,1);i=a*2;w=l['who'];pan=0;t=np.arange(len(x))/SR
    x=filt(x,72,'high');x=lvl(x);g=1.
    if w=='N': x=eq(eq(x,240,1.1,-1.5),3300,.9,2.6);x=x+filt(x,9000,'high')*.35;x=lvl(deess(comp(x)));y=np.stack([x,x],1)+.05*np.stack([fftconvolve(x,rm[:,k])[:len(x)] for k in(0,1)],1)
    else:
        x=lvl(comp(x));tail=int(1.6*SR);x=np.concatenate([x,np.zeros(tail)]);t=np.arange(len(x))/SR
        if w=='A': x=.75*x+.25*x*np.sin(2*np.pi*62*t);x=filt(x,[190,7200],'band');y=np.stack([x+.55*mod(x,.011,.0016,.7,0),x+.55*mod(x,.014,.0018,.9,2)],1);r=(big,.20);g=.95
        elif w=='B': z=np.interp(np.arange(len(x))*.84,np.arange(len(x)),x);d=x*(.78+.22*np.sin(2*np.pi*46*t));d=np.tanh(filt(d,[110,5400],'band')*2.5)/2.5;y=np.stack([d+.6*mod(d,.013,.002,.5,0),d+.6*mod(d,.018,.002,.6,2)],1);y=y+filt(x,220)[:,None]*.8;r=(big,.24);g=1.
        elif w=='O': z=np.tanh(filt(x,[340,3300],'band',3)*3.2)/2.6+filt(rs.randn(len(x)),[500,3000],'band')*.003*(np.abs(uniform_filter1d(np.abs(x),4000))>.004);y=np.stack([z,z],1);r=(rm,.05)
        elif w=='P': y=np.stack([x,x],1);r=(rm,.13)
        elif w=='E': y=np.stack([x*.95,x*1.05],1);r=(rm,.16);g=1.02
        else: x=eq(x,4000,1,2);y=np.stack([x*1.1,x*.9],1);r=(rm,.12);g=.92
        y=y+r[1]*3*np.stack([fftconvolve(x,r[0][:,k])[:len(x)] for k in(0,1)],1)
        k=np.sqrt((x[np.abs(x)>.02]**2).mean())/np.sqrt((y.mean(1)[np.abs(x)>.02]**2).mean());y=y*k
    n=min(len(y),N-i);V[i:i+n]+=(y[:n]*g).astype('f4');p=int(l['s']*SR);q=int(l['e']*SR);act[p:q]=1
r=int(.16*SR);act=np.clip(uniform_filter1d(maximum_filter1d(act,int(.34*SR)),r),0,1)
m=stem('mus_*.npz');f=stem('sfx_*.npz');print('loaded',round(time.time()-tt))
rms=lambda x,k=None:20*np.log10(np.sqrt(np.mean((x if k is None else x[k])**2))+1e-9)
sp=act>.95;vd=rms(V.mean(1),sp)
# music: gently evened out, held under speech, allowed to rise in the gaps; planned hushes stay hushed
lv=np.sqrt(uniform_filter1d((m**2).mean(1),int(5*SR)))+1e-5;ref=np.percentile(lv,62);m*=(np.clip(ref/lv,.35,2.)**.42).astype('f4')[:,None];del lv
g=10**((vd-15.8-rms(m[::7],sp[::7]))/20);lift=10**(8.0/20)
mid=filt(m,[900,3600],'band',1).astype('f4');m=m*(g*(lift+(1-lift)*act)).astype('f4')[:,None]-mid*(g*.42*act).astype('f4')[:,None];del mid
sg=.36;f=f*(sg*(1-.60*act)).astype('f4')[:,None]
lf=np.sqrt(uniform_filter1d((f**2).mean(1),int(1.2*SR)))+1e-5;rf=np.percentile(lf,70);f*=(np.clip(rf/lf,.5,2.2)**.30).astype('f4')[:,None];del lf
ef=np.sqrt(maximum_filter1d(uniform_filter1d((f**2).mean(1),int(.02*SR)),int(.05*SR)))+1e-6;cap=10**((vd-9.)/20);f*=(1+(np.minimum(1,cap/ef)-1)*act).astype('f4')[:,None];del ef     # nothing louder than the voice minus 9 dB while it speaks
fm=filt(f,[1000,4000],'band',1).astype('f4');f-=fm*(.45*act)[:,None];del fm
assert all(np.isfinite(q).all() for q in(V,m,f));print('voice',round(vd,1),'music under speech',round(rms(m[sp])-vd,1),'sfx under speech',round(rms(f[sp])-vd,1),'gaps: music',round(rms(m[act<.05])-vd,1),'sfx',round(rms(f[act<.05])-vd,1))
# the rewind: this film's own battle, played backwards on a tape machine that slows to a stop
i0=int(S('rewind')*SR);n=int((E('rewind')-S('rewind'))*SR);t=np.linspace(0,1,n);rate=.4+7.6*np.minimum(1,t/.12)*(1-t)**1.25;pos=(S('patriot')*SR+rate.sum()*1.0)-np.cumsum(rate);src=(m+f)
j=pos.astype(int);w=src[np.clip(j,0,N-1)]*np.sin(np.pi*np.clip(t*1.05,0,1)**.55)[:,None]**.5;w=filt(w,[140,6500],'band');wl=np.sqrt((w**2).mean());w*=10**((vd-7)/20)/wl;duck=(1-.72*act[i0:i0+n])[:,None];f[i0:i0+n]+=(w*duck).astype('f4');del src
x=V*1.0+m+f;x=x.astype('f4')
en=np.ones(N,'f4');en[-int(1.6*SR):]=np.linspace(1,0,int(1.6*SR))**1.5;en[:int(.05*SR)]=np.linspace(0,1,int(.05*SR));x*=en[:,None]
def lufs(y):
    sf.write('tmp.wav',y,SR,subtype='FLOAT');o=subprocess.run('ffmpeg -hide_banner -i tmp.wav -af ebur128=peak=true -f null -'.split(),capture_output=True,text=True).stderr;o=o[o.rindex('Summary'):];return float(re.search(r'I:\s+(-?[\d.]+)',o)[1]),float(re.search(r'LRA:\s+(-?[\d.]+)',o)[1]),float(re.search(r'Peak:\s+(-?[\d.]+)',o)[1])
def lim(x,c=.83):
    pk=maximum_filter1d(np.abs(x).max(1),int(.008*SR));gr=np.minimum(1,c/np.maximum(pk,1e-6));s=uniform_filter1d(gr,int(.008*SR));sl=uniform_filter1d(gr,int(.12*SR));return np.clip(x*np.minimum(s,sl)[:,None],-c-.01,c+.01).astype('f4')
def glue(x):    # soft bus compressor on loud passages so the battle never buries the talk level
    e=np.sqrt(uniform_filter1d((x**2).mean(1),int(.3*SR)))+1e-6;th=.16;g=np.where(e>th,(th/e)**.5,1.).astype('f4');return x*uniform_filter1d(g,int(.15*SR))[:,None]
x=glue(x*(.13/10**(vd/20)));k=1.
for _ in range(2): I,_l,_p=lufs(lim(x*k));k*=10**((-14-I)/20)
y=lim(x*k);print('LUFS,LRA,peak',lufs(y));sf.write('mix.wav',y,SR,subtype='PCM_24')
np.savez('act.npz',act=act[::480]);np.savez('parts.npz',v=(np.sqrt(uniform_filter1d((V**2).mean(1),4800))[::4800]),m=(np.sqrt(uniform_filter1d((m**2).mean(1),4800))[::4800]),f=(np.sqrt(uniform_filter1d((f**2).mean(1),4800))[::4800]),y=(np.sqrt(uniform_filter1d((y**2).mean(1),4800))[::4800]))
print(round(time.time()-tt),'s')
