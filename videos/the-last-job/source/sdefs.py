R=lambda d:rs.randn(int(d*SR));tm=lambda d:np.arange(int(d*SR))/SR
def env(x,a,r):
    n=len(x);e=np.ones(n);i=min(n,int(a*SR));j=min(n,int(r*SR));e[:i]*=np.sin(np.linspace(0,np.pi/2,i))**2;e[n-j:]*=np.cos(np.linspace(0,np.pi/2,j))**2;return x*(e if x.ndim==1 else e[:,None])
def slow(d,hz,lo=0.,hi=1.):
    k=int(d*hz)+4;v=rs.rand(k);t=np.arange(int(d*SR))/SR*hz;i=t.astype(int);f=t-i;f=f*f*(3-2*f);return lo+(hi-lo)*(v[i]*(1-f)+v[i+1]*f)
st2=lambda d:rs.randn(int(d*SR),2)
def sea(a,b,g=.10,rough=1.,lap=0.):                       # deep swell, breaking wash, small laps against a hull
    d=b-a;x=filt(st2(d),260)*2.2*slow(d,.35,.45,1)[:,None]
    for c in(0,1): x[:,c]+=filt(R(d),[350,2600],'band')[:len(x)]*slow(d,.42,0,1)**2*.9*rough;
    if lap:
        y=np.zeros(len(x));t=.4
        while t<d-1:
            q=tm(.35);k=filt(R(.35),[300+rs.rand()*300,1500],'band')*np.sin(np.pi*q/.35)**2;i=int(t*SR);y[i:i+len(k)]+=k*rs.rand();t+=.5+rs.rand()*1.6
        x+=y[:,None]*lap
    put(a,env(x,.6,.8),g,0,.08)
def wind(a,b,g=.05,f=500): d=b-a;x=np.stack([filt(R(d),[f*.5,f*1.6],'band')*slow(d,.5,.2,1) for _ in(0,1)],1);put(a,env(x,.8,.9),g,0,.1)
def hum(a,b,f=100,g=.03,hs=(1,2,3,5),pan=0,r=.3): d=b-a;t=tm(d);put(a,env(sum(np.sin(2*np.pi*f*h*t+h)/h for h in hs),r,r),g,pan,.15)
def drones(a,b,g=.07,n=7,near=0,f=118,sw=(1.,1.)):
    d=b-a;t=tm(d)
    for k in range(n):
        fr=f*(1+.5*rs.rand())*(1+.02*slow(d,.7,-1,1));ph=2*np.pi*np.cumsum(fr)/SR;x=sum(np.sin(ph*h)/h**.8 for h in(1,2,3,4,6,8));x=np.tanh(x*.7)*slow(d,.6,.35,1)*np.linspace(sw[0],sw[1],len(t));put(a,env(filt(x,[180,2600],'band'),.5,.4),g/n**.5,(k/(n-1)*2-1)*.85,.15)
def flyby(t,g=.3,d=2.2,f=170,noise=.6,pan=1):              # doppler pass at t
    q=tm(d)-d*.5;v=1+.16*np.tanh(-q*5);a=1/(1+(q*4.2)**2);x=np.sin(2*np.pi*np.cumsum(f*v)/SR);x=np.tanh(3*x)*.5+filt(R(d),[300,3500],'band')*noise;x=x*a;l=np.clip(pan*q*1.6,-1,1);P=(l+1)*np.pi/4;put(t-d*.5,env(np.stack([x*np.cos(P),x*np.sin(P)],1)*1.4,.1,.1),g,0,.2)
def boom(t,g=.8,f=42,d=3.6,far=0.,p=0):                    # layered explosion
    q=tm(d);sub=np.sin(2*np.pi*np.cumsum(f*(1+2.6*np.exp(-q*16)))/SR)*np.exp(-q*1.5);cr=filt(R(d),6500 if not far else 900)*np.exp(-q*22)*(1-far);bd=filt(R(d),900 if not far else 380)*np.exp(-q*3.4)*1.7;tail=filt(R(d),220)*np.exp(-q*1.1)*slow(d,9,.3,1)*3;x=np.tanh((sub*1.2+cr*1.4+bd+tail)*1.3)
    if not far:                                             # debris
        for k in range(26): i=int((.15+rs.rand()**1.5*1.9)*SR);z=filt(rs.randn(900)*np.exp(-np.arange(900)/140),[700+rs.rand()*2000,7000],'band')*rs.rand()*.5;x[i:i+900]+=z[:len(x[i:i+900])]
    put(t,env(x,.001,.6),g,p,.35)
def launch(t,g=.5,d=3.8,p=0):
    q=tm(d);x=filt(R(d),[90,900],'band')*np.exp(-q*.9)*2.0+filt(R(d),[900,6000],'band')*np.exp(-q*1.9)*(1+.5*np.sin(2*np.pi*31*q))*.9+np.sin(2*np.pi*46*q)*np.exp(-q*2.4);put(t,env(np.tanh(x),.03,.8),g,p,.35);put(t,filt(R(.05),3000)*np.exp(-tm(.05)*80),g*.9,p,.3)
def whoosh(t,g=.2,d=.8,p=0,hi=3200): q=np.linspace(0,1,int(d*SR));put(t-d*.6,filt(R(d),[220,hi],'band')*np.sin(np.pi*q**1.5)**2,g,p,.3)
def click(t,g=.3,p=0,lo=900): 
    x=filt(R(.14),[lo,5200],'band')*np.exp(-tm(.14)*170);i=int(.03*SR);x[i:]+=x[:-i].copy()*.7;put(t,x*3,g,p,.25)
def thunk(t,g=.5,p=0,f=120): q=tm(.5);put(t,np.tanh((np.sin(2*np.pi*f*q*(1+.5*np.exp(-q*40)))*np.exp(-q*13)+filt(R(.5),1800)*np.exp(-q*50)*1.6)*1.4),g,p,.4)
def beep(t,f=1100,d=.09,g=.08,p=0,w=.3): q=tm(d);put(t,env(np.sin(2*np.pi*f*q)+.25*np.sin(4*np.pi*f*q),.004,.02),g,p,w)
def ping(t,f=1400,g=.12,d=3.,p=0): q=tm(d);put(t,np.sin(2*np.pi*f*q+.6*np.sin(2*np.pi*3*q))*np.exp(-q*2.2)*np.minimum(1,q/.01),g,p,.75)
def ring(t,d=1.7,g=.3,p=.35,w=.35):                        # old twin-bell telephone
    q=tm(d+.9);x=np.zeros(len(q));n=int(d*24)
    for k in range(n):
        i=int(k/24*SR);z=q[:len(q)-i];f=(1180,1490)[k%2];x[i:]+=(np.sin(2*np.pi*f*z)+.55*np.sin(2*np.pi*f*2.76*z)*np.exp(-z*8)+.3*np.sin(2*np.pi*f*5.4*z)*np.exp(-z*22))*np.exp(-z*5.5)*np.minimum(1,z/.0008)*(.85+.3*rs.rand())
    put(t,x*.16,g,p,w);put(t,filt(R(d),[1800,6000],'band')*(np.sin(2*np.pi*24*tm(d))>.6),g*.05,p,.2)
def heart(t,g=.4): 
    for o,a in((0,1.),(.27,.65)): q=tm(.4);put(t+o,np.sin(2*np.pi*np.cumsum(52*(1+.6*np.exp(-q*30)))/SR)*np.exp(-q*11),g*a,0,.1)
def key(t,g=.14,p=0): put(t,filt(R(.03),[1600,7000],'band')*np.exp(-tm(.03)*190)*3,g,p,.15)
def power_down(t,g=.4,d=2.4): q=tm(d);ph=np.cumsum(230*np.exp(-q*1.5)+20)/SR;put(t,(np.sin(2*np.pi*ph)+.5*np.sin(4*np.pi*ph)+.3*np.sin(6*np.pi*ph))*np.exp(-q*1.1),g,0,.35)
def alarm(a,b,g=.05,f=(640,480),r=.5): 
    d=b-a;t=tm(d);fr=np.where((t/r).astype(int)%2==0,f[0],f[1]);x=np.sin(2*np.pi*np.cumsum(fr)/SR);put(a,env(filt(np.tanh(2*x),2200),.05,.1),g,0,.45)
def room(a,b,g=.02,f=180): put(a,env(filt(st2(b-a),f)*2,.5,.6),g,0,.1)
def city_amb(a,b,g=.07): put(a,env(filt(st2(b-a),[70,700],'band')*slow(b-a,.4,.6,1)[:,None],.6,.3),g,0,.15)
def crowd(a,b,g=.05):
    d=b-a;x=np.zeros((int(d*SR),2))
    for k in range(26): f=rs.choice([240,320,420,560,700,900]);x[:,k%2]+=filt(R(d),[f*.85,f*1.15],'band')[:len(x)]*(slow(d,4.5,0,1)**3)
    put(a,env(x,.5,.6),g,0,.5)
def paper(t,g=.2,p=0): d=.5;put(t,filt(R(d),[1500,8000],'band')*slow(d,38,0,1)**2*np.sin(np.pi*np.linspace(0,1,int(d*SR))),g,p,.2)
def creak(t,g=.12,p=0,d=1.6,f=140): q=tm(d);fr=f*(1+.25*slow(d,3,-1,1));x=np.sin(2*np.pi*np.cumsum(fr)/SR);x=filt(np.sign(x)*slow(d,14,0,1)**3,[200,1800],'band');put(t,env(x,.2,.3),g,p,.6)
def gull(t,g=.05,p=0): 
    for k in range(3+rs.randint(3)): q=tm(.24);f=1500+500*np.sin(np.pi*q/.24)-900*q;put(t+k*.3,(np.sin(2*np.pi*np.cumsum(f)/SR)+.4*np.sin(4*np.pi*np.cumsum(f)/SR))*np.sin(np.pi*q/.24)**1.5,g*(1-.12*k),p,.5)
def title(t,g=.11,p=0): whoosh(t+.12,g,.45,p,2400)
def data(a,b,g=.03,rate=14):
    t=a
    while t<b: beep(t,[1200,1500,1900,2400,3000][rs.randint(5)],.03,g*(.4+.6*rs.rand()),rs.rand()*1.6-.8);t+=rs.exponential(1/rate)