f0=lambda m:440*2**((m-69)/12)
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