from snd import *
import sys,time
SPANS=dict(a=('phone','ghosts'),b=('ghosts','patriot'),c=('patriot','water'),d=('water','switch'),e=('switch','sub'),f=('sub','climb'),g=('climb','who'),h=('who',None))
p=sys.argv[1];q0=SPANS[p];B=Bus(ord(p),S(q0[0])-1,S(q0[1])+7 if q0[1] else None);rs=B.rs;put=B.put;tt=time.time()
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
if p=='a':
    a=S('phone');room(0,E('phone'),.03)
    for r in(.2,3.,6.): ring(a+r,1.7 if r>.3 else 1.5,.42)
    paper(a+6.2,.06,-.2);creak(a+10.0,.05,.1,.8,220)
    c2=L('phone',2)-.3
    for i,o in enumerate((.5,1.5,1.8,3.1,3.9)): boom(a*0+c2+o+.35,.34,38,3,1.,(-.4,.3,.1,-.2,.5)[i])
    a=S('nobody');sea(a-.3,E('nobody')+.5,.13,1,.5);hum(a,E('nobody'),100,.012);creak(a+4,.05,.3)
    a=S('promise');sea(a,E('promise'),.08,.6);go=a+1.6
    for i in range(60): beep(go+i*.034,300+i*22,.05,.022,np.sin(i*.4)*.7)
    title(L('promise',0)+1.7);title(L('promise',1)+1.9);whoosh(L('promise',1)+.6,.18,1.6)
    whoosh(S('title')+.05,.5,1.4,0,6000);boom(S('title')+.02,.75,36);drones(S('title')+.1,E('title'),.10,8,sw=(1.2,.3))
    c0=L('rule',1)+.75;[click(L('rule',0)+o,.12,(-.5,.5)[i]) for i,o in enumerate((.1,2.1))];thunk(c0,.7,0,90);whoosh(c0,.2,.5)
    for k in range(2): thunk(T0-1+k,.10,0,300)
    a=T0;b=E('lamps');e2=L('lamps',1)+4.3-4.6;sea(a,L('strait',1)+6.7,.15,1.,.7);wind(a,L('strait',1)+4,.02)
    for i,o in enumerate(np.linspace(2.0,5.6,16)): thunk(a+o,.14*(.5+.5*rs.rand()),rs.rand()*1.4-.7,420);hum(a+o,a+o+.5,120,.02,(1,2,4,7),rs.rand()-.5,.1)
    hum(a+3,L('strait',1)+6.7,120,.014,(1,2,4));c=L('strait',1)+6.8;room(c,S('lamps'),.05,140);hum(c,S('lamps'),52,.05,(1,2,3));creak(c+.4,.07,.3)
    a=S('lamps');gl=a+5.2;sea(a,gl,.10,.7,.4);hum(a,gl,120,.05,(1,2,3,4,6));title(a+2.6);whoosh(gl+.1,.3,1.2);room(gl,E('lamps'),.03,120);[ping(gl+.6+i*1.7,2200+i*300,.012,3,(-1)**i*.6) for i in range(4)]
if p=='b':
    a=S('ghosts');t1=L('ghosts',1)+.1;t2=L('ghosts',2);room(a,t1+4,.05,120)
    for i in range(7): ping(a+.6+i*1.6,880*(1+.5*(i%3)),.035,3,(-1)**i*.5)
    for i in range(6): power_down(t1+i*.42,.05,.7);data(t1+i*.42,t1+i*.42+.25,.03,40)
    title(t1+2.2);sea(t2,E('ghosts'),.13,1,.3);wind(t2,E('ghosts'),.03);[beep(t2+2.2+i*.7,700,.12,.03,(-1)**i*.3) for i in range(4)]
    a=S('swarm');wind(a,E('swarm'),.07,700);drones(a,E('swarm')+.3,.22,12,sw=(.35,1.6));[flyby(a+t,.22,1.6,140+30*k,.5,(-1)**k) for k,t in enumerate((3.4,4.6,5.6,6.3,7.0,7.5,8.1,8.6))]
    a=S('vision');m1=L('vision',5);m2=L('vision',6)-.15;drones(a,m1,.05,6);room(a,E('vision'),.04,200)
    for i in range(22): beep(a+1.2+i*.09,1500+40*(i%5),.035,.035,np.sin(i)*.7)
    for t in np.arange(a+3,m1,1.0): beep(t,520,.05,.018,.4)
    data(a+5.6,m1,.012,5);title(a+1.6);beep(L('vision',3)-.12,880,.12,.06);beep(m2+.02,988,.12,.07);beep(m2+.2,988,.12,.07);thunk(m1,.3,0,80);room(m1,m2,.06,130);paper(m1+1,.05,-.3);drones(m2,E('vision'),.06,6);[creak(m1+2,.03,.4,.8)]
    a=S('deck');on=L('deck',2)+1.7;b0=LE('strike',0)+.55;sea(a,b0+4,.13,1,.6);hum(a,b0+2.2,120,.02,(1,2,4));drones(a,b0+.4,.16,9,sw=(.5,1.5));[flyby(a+t,.16,2.0,150+20*k,.4,(-1)**k) for k,t in enumerate((1.4,3.2,5.9,8.2,10.1))]
    thunk(on,.6,.1,160);hum(on,b0+2,60,.05,(1,2,3,4,5));beep(S('strike')+.02,1320,.5,.07)
    H=b0+.55
    for i in range(14):
        t=H+i*.27;q=np.linspace(0,1,int(.55*SR));n=int(.55*SR);put(t-.5,np.sin(2*np.pi*np.cumsum(2300-1500*q)/SR)*q**2*.5+filt(rs.randn(n),[800,4000],'band')*q**2,.13,rs.rand()*1.6-.8,.3);boom(t,.62 if i<13 else 1.0,34+rs.rand()*14,3.4 if i<13 else 5,0.,(rs.rand()*1.5-.75)*(i<13))
    power_down(H+2.2,.25);sea(H+3.4,E('strike')+.3,.14,.8,1.);t=H+4.6
    q=8;put(H+4,env(filt(st2(q),[60,1500],'band')*slow(q,14,.1,1)[:,None],.8,1.5),.07,0,.2)   # fire and bubbles
    for i in range(16): z=tm(.12);put(H+5.5+rs.rand()*3,np.sin(2*np.pi*np.cumsum(180+rs.rand()*160+900*z)/SR)*np.sin(np.pi*z/.12),.05,rs.rand()-.5,.4)
if p=='c':
    a=S('patriot');c1=a+8.2;c2=LE('patriot',2)+.45;c3=L('patriot',3)+.25;c4=L('patriot',3)+2.95
    wind(a,c1,.06,420);hum(a,c1,55,.045,(1,2,3,4));creak(a+3,.03,-.4);room(c1,c2,.05,160)
    for t in np.arange(c1+.2,c2,2.618): ping(t,1050,.07,2.5,-.2)
    data(c1,c2,.008,4);hot=L('patriot',1)+7.6;[beep(hot+i*.32,1250,.14,.07) for i in range(3)]
    for t in np.arange(hot+1.4,c2-.1,.62): beep(t,1250,.07,.04)
    title(L('patriot',2)+.1);click(c2-.05,.4);launch(c2+.15,1.0,c3-c2+1.2,.05)
    q=E('patriot')-c3+.6;x=filt(st2(q),[120,1400],'band')*(.35+.65*np.exp(-((tm(q)-1.2)/2.2)**2))[:,None];put(c3,env(x,.4,1.5),.17,0,.2);put(c4+.9,filt(R(3),500)*np.exp(-tm(3)*2)*1.5,.4,.1,.7)
    a=S('answer');mid=L('answer',1)-.25;w4=L('answer',7)-.2;E6=LE('answer',6)
    sea(a,E('answer'),.10,1.);wind(a,mid,.04);power_down(a+.1,.0);hum(a,mid,46,.09,(1,2,3,5),.4,1.2);x=tm(1.8);put(L('answer',0)+3.6,np.sin(2*np.pi*np.cumsum(60+150*(x/1.8)**2)/SR)*np.sin(np.pi*x/1.8),.18,.4,.3);title(L('answer',0)+5.6,.16);alarm(mid,L('answer',3)-.2,.035)
    ev=[(mid+.2+i*.9,.35*(-1)**i) for i in range(3)]+[(LE('answer',1)+.4+i*.62,.6*(-1)**i) for i in range(8)]+[(L('answer',3)+i*.5,.6*(-1)**i) for i in range(int((w4-L('answer',3))/.5))]
    for i,(t,pp) in enumerate(ev):
        launch(t,.30,3,pp)
        if i>2: boom(t+.33,.30+.12*rs.rand(),36+rs.rand()*20,3,.35,-pp*rs.rand())
    for t in np.arange(E6+.2,w4,.36): boom(t,.42,34+rs.rand()*16,3.2,rs.rand()*.4,rs.rand()*1.6-.8);flyby(t+.18,.14,1.4,260,1.,(-1)**int(t*9))
    for t in np.arange(w4,E('answer')-.3,.9): boom(t,.22,36,3,1.,rs.rand()*1.4-.7)
    a=S('flash');c1=L('flash',1)+5.4;c2=L('flash',3)-.15;c3=L('flash',4)-.2;c4=L('flash',5)-.1;room(a,E('flash'),.03,150);data(a,c1,.03,9)
    t=c1;k=0
    while t<c3-.1:
        u=min(1,(t-c1)/9);z=tm(.16);put(t,np.sin(2*np.pi*(420 if k%2 else 560)*z*(1+.3*np.exp(-z*30)))*np.exp(-z*24),.13,(-1)**k*.7,.35);t+=.62*(1-u)+.24*u;k+=1
    title(c2+1.3,.14);z=tm(3.6);put(c3+.2,np.tanh(2*np.sin(2*np.pi*np.cumsum(520*np.exp(-z*.75))/SR))*np.minimum(1,z/.2)*np.clip((3.6-z)/.4,0,1),.05,0,.4);data(c3,c4,.05,26);alarm(c3+.3,c4-.4,.02,(880,660),.3);thunk(c4+.05,.8,0,70)
if p=='d':
    a=S('water');sea(a-.4,E('water')+.4,.15,.7,1.4);put(a,env(filt(st2(8),[60,1300],'band')*slow(8,13,.1,1)[:,None],.5,3),.05,-.5,.2)
    for i in range(6): boom(a+1+i*2.3,.10,34,3,1.,(-1)**i*.6)
    c1=S('bridge')+L('bridge',0)-S('bridge')-.15;a=S('bridge');sea(a,c1,.12);launch(a+.6,.85,4.2,.1);launch(a+2.6,.5,3.5,-.2);room(c1,E('bridge'),.07,130);hum(c1,E('bridge'),60,.03,(1,2,3,4));alarm(c1+.2,L('bridge',0)+1.2,.02,(700,700));data(c1,E('bridge'),.010,4)
    for k in range(11): launch(L('bridge',1)+.9+k*.33,.20,2.2,.55-.1*k);
    title(L('bridge',1)+1.5)
    a=S('blink');b=E('blink');lv=L('blink',1);room(a,b,.03,100);[heart(t,.30) for t in np.arange(a+.4,lv+1.2,.95)];q=tm(.3);whoosh(lv+.45,.22,.35,0,900);[thunk(lv+v,.5,0,140) for v in(1.55,2.7,3.6)];whoosh(lv+6.,.3,.5);[launch(lv+6.3+i*.18,.22,2.4,(i%5)*.35-.7) for i in range(int((b-lv-6.3)/.18))]
    a=S('real');wind(a,E('real'),.05,500);hum(a,a+3,70,.05,(1,2,3,4,5));[launch(a+2.4+i*.16,.13,1.1,(i%7)*.25-.75) for i in range(48)];drones(a+4,E('real'),.13,9,sw=(.3,1.2));title(L('real',1)+4.4);title(L('real',1)+6.6)
    a=S('jet');b=E('jet');x=filt(st2(b-a),[90,1100],'band')*slow(b-a,.8,.5,1)[:,None];put(a,env(x,.2,.6),.17,0,.2);[flyby(a+t,.75,2.6,210+20*i,1.6,(-1)**i) for i,t in enumerate((2.6,5.2,7.6,10.0,12.4))];hum(a,b,88,.05,(1,2,3,4,6,9))
    a=S('blackout');c0=L('blackout',1)-.1;c=L('blackout',1)+1.35;cc=L('blackout',1)+2.35;c3=L('blackout',2)-.25;hc=L('blackout',2)+3.9;off=L('blackout',2)+5.75;hum(a,c0,48,.05,(1,2));ping(a+.4,1700,.03);boom(a+3.4,.40,40,3,.8);boom(c0+.55,.6,38,3,.3);wind(c,cc,.05);boom(c+.1,.8,40,3.4,0,.1);boom(cc+.4,.55,30,3.5,1.)
    city_amb(c3,off,.12);hum(c3,off,100,.022,(1,2,3));boom(hc,.8,44,3.4,.5,.2)
    for i in range(6): z=tm(.18);put(hc+.4+rs.rand()*1.4,filt(R(.18),[1500,9000],'band')*(rs.rand(len(z))>.86)*np.exp(-z*12)*3,.22,rs.rand()-.5,.4)
    thunk(off,.9,0,60);power_down(off,.65,3);[thunk(off+.35+i*.22,.35-.04*i,(-1)**i*.6,75) for i in range(6)];wind(off+1.5,E('blackout'),.02,300)
    for i in range(5): z=tm(1.5);put(off+3.2+i*.33,np.sin(2*np.pi*(900+60*i)*z)*(np.sin(2*np.pi*3*z)>0),.006,(-1)**i*.7,.8)   # far car alarms
    a=S('notice');n1=L('notice',1);a0,a1,a2,a3,of=n1+.35,n1+2.3,n1+4.0,L('notice',2)-.15,n1+2.75;city_amb(a,of,.10)
    beep(a+2.4,420,.12,.07);beep(a+2.55,330,.2,.07);thunk(of,.35,0,90);power_down(of,.2,1.4);city_amb(of,a2,.05);z=tm(.55);put(of+.35,np.sign(np.sin(2*np.pi*370*z))+np.sign(np.sin(2*np.pi*440*z)),.018,.6,.4);put(of+1.0,np.sign(np.sin(2*np.pi*330*z))+np.sign(np.sin(2*np.pi*415*z)),.014,-.6,.5)
    room(a2,a3,.03);[beep(a2+.7+i*.22,300,.15,.08) for i in range(2)];room(a3,E('notice'),.025,220);z=tm(.8);put(a3+.5,filt(R(.8),[1500,9000],'band')*np.exp(-z*6)*np.minimum(1,z/.03),.25,.1,.2)
    boom(a3+3.9,.18,34,3,1.,.1);[key(a3+4.2+i*.05,.05,.4) for i in range(8)]
if p=='e':
    a=S('switch');b=E('switch');g1=L('switch',1)+.5;hum(a,b,50,.05,(1,2,3,4));room(a,b,.04,130);creak(g1+.5,.10,-.5,1.2,90);creak(g1+1.8,.10,.5,1.2,85);thunk(L('switch',2)+4.6,.15,-.4,180);thunk(L('switch',2)+4.8,.15,.4,170);[title(L('switch',3)+2.35+i*.45,.16,(-.5,.5)[i]) for i in(0,1)]
    a=S('officer');b=E('officer');room(a,b,.06,170);hum(a,b,120,.012,(1,2,3))
    pr=[LE('officer',2)+.35,LE('officer',3)+.35,LE('officer',5)+.18]
    for t in pr: thunk(t,.42,.1,210);beep(t+.06,1320,.09,.05);beep(t+.17,1760,.14,.05)
    for k in(2,3,5): beep(L('officer',k)-.22,740,.09,.05);beep(L('officer',k)-.10,740,.06,.04)
    t=L('officer',4)+.6
    while t<L('officer',5)-1: key(t,.10,-.3);t+=.5
    data(a,b,.006,3);thunk(L('officer',4)+5.0,.3,.1,210);creak(a+3,.04,-.3,.7,200)
    a=S('policy');b=E('policy');room(a,b,.035);thunk(L('policy',0)+2.9,.2);thunk(L('policy',1)+.75,.4,.2,100);[paper(L('policy',1)+o,.14,.2) for o in(.0,.35,.7)]
    a=S('geneva');b=E('geneva');v0=L('geneva',1)+.2;vn=L('geneva',1)+5.2;crowd(a,b,.10);room(a,b,.04,250);title(L('geneva',0)+2.8)
    for i in range(60): beep(v0+.2+3.2*(i/60)**.8,900+(i%6)*60,.04,.018,np.sin(i*2.1)*.8,.5)
    thunk(vn,.75,0,60);beep(vn,180,.7,.12);title(LE('geneva',1)-1.7)
    a=S('wargame');b=E('wargame');c1=L('wargame',1)+6.4;c2=L('wargame',3)-.2;c3=L('wargame',6)-.35;room(a,b,.03,110);hum(a,c1,64,.04,(1,2,3))
    for i in range(21): key(c1+.4+i*.09,.20,(i%7)/3.5-1)
    for i in range(20): beep(L('wargame',2)+.3+i*.07,300-6*i,.09,.05,(i%7)/3.5-1);
    boom(L('wargame',2)+1.75,.45,40,3,.7);[ping(c2+1.4+i*.42,880*2**([0,2,4,5,7,9,11,12][i]/12),.05,1.6,i*.2-.7) for i in range(8)];title(L('wargame',3)+1.5)
    [beep(L('wargame',4)+.3+i*.24,440,.08,.035) for i in range(8)];h=L('wargame',6)+2.6;boom(h+.05,.8,34,4,.3);power_down(h,.2)
    a=S('claude');b=E('claude');room(a,b,.03,120);hum(a,b,74,.045,(1,2,3),0,1.5);t=L('claude',1)+.3
    while t<L('claude',3)-.2: key(t,.07,rs.rand()*.8-.4);t+=.06+rs.exponential(.07)
    whoosh(L('claude',1)+.9,.14,1.4);whoosh(L('claude',3)+.4,.14,1.4)
if p=='f':
    a=S('sub');c1=L('sub',2)+7.0;c2=LE('sub',4)+.55;x=filt(st2(c2-a),[35,240],'band')*3*slow(c2-a,.3,.6,1)[:,None];put(a,env(x,1,.4),.20,0,.2)
    for t in(1.2,4.1,17.,21.): ping(a+t,1250,.13,4,-.2)
    CH=[6.6,7.7,9.2,10.6,12.2,14.0,16.2,18.3,20.2]
    for i,t in enumerate(CH):
        d=4;q=tm(d);k=1. if a+t<c1 else .6;y=np.tanh((np.sin(2*np.pi*np.cumsum(38*(1+1.6*np.exp(-q*12)))/SR)*np.exp(-q*1.5)+filt(R(d),260)*np.exp(-q*2.2)*3+filt(R(d),1400)*np.exp(-q*24)*2)*1.5);put(a+t-.02,env(y,.002,.8),.72*k,(-1)**i*.4,.45);creak(a+t+.7,.12,(-1)**i*.3,1.3,95)
        for j in range(10): z=tm(.1);put(a+t+.6+rs.rand()*1.8,np.sin(2*np.pi*np.cumsum(260+rs.rand()*240+1200*z)/SR)*np.sin(np.pi*z/.1),.03,rs.rand()*1.4-.7,.4)
    hum(c1,c2,58,.06,(1,2,3,5));[heart(t,.28) for t in np.arange(c1+.4,L('sub',4)+1.9,1.05)];[beep(c1+1+i*1.9,2400,.03,.02,.5,.6) for i in range(4)];thunk(L('sub',4)+2.25,.5,0,85)
    sea(c2-.2,E('sub')+.3,.22,1.6,1.);whoosh(c2+.1,.45,1.3,0,4000);wind(c2,E('sub'),.05)
    a=S('norad');b=E('norad');room(a,b,.03);c1=L('norad',1)+7.2;c2=L('norad',3)-.2
    for t in(L('norad',1)-.4,L('norad',2)-.9,L('norad',3)+3.9): ring(t,1.7,.40)
    hum(c1,c2,55,.05,(1,2,3,4));data(c1,c2,.02,10);alarm(c1+.8,LE('norad',1),.025,(760,560),.35);alarm(L('norad',2)+1.8,c2-.2,.045,(900,640),.25);[beep(t,1000,.05,.03) for t in np.arange(c1+1.6,c1+2.6,.08)];thunk(L('norad',4),.4,0,80)
    a=S('chip');b=E('chip');hum(a,b,120,.03,(1,2,3,4,6));data(a,b,.012,7)
    for t in(.8,1.1,1.7,2.4): z=tm(.25);put(a+t,filt(R(.25),[2000,10000],'band')*(rs.rand(len(z))>.8)*np.exp(-z*10)*3,.25,.2,.3)
    z=tm(.6);put(L('chip',1)+.4,sum(np.sin(2*np.pi*f*z)*np.exp(-z*9) for f in(3100,4650,6200)),.05,.2,.4)
    a=S('gap');sl=L('gap',2)+.15;wind(a,sl,.06,300);hum(a,sl,42,.07,(1,2,3));[title(L('gap',1)+o,.12,(-.6,.6)[i]) for i,o in enumerate((1.,1.7))];q=np.linspace(0,1,int(.6*SR));put(sl,filt(R(.6),700)*q**1.5*2,.5,0,.3);boom(sl+.55,1.25,30,5,.35);thunk(sl+.55,1.,0,48);thunk(sl+.62,.5,-.4,70)
if p=='g':
    a=S('climb');m1=LE('climb',0)-.6;c2=L('climb',1)+2.9;c3=L('climb',2)-.1;c4=L('climb',3)-.15;stp=L('climb',4)+.1;sea(a,c4,.12,1.2);put(a,env(filt(st2(c4-a),[50,1400],'band')*slow(c4-a,12,.1,1)[:,None],.5,.4),.06,0,.2)
    for t in np.arange(a+.2,c4,.55): boom(t,(.40 if t<L('climb',1)-.2 or t>c3 else .18),34+rs.rand()*18,3.2,.2 if t<L('climb',1) else .8,rs.rand()*1.6-.8);
    for t in np.arange(a+.4,c4,.8): launch(t,.20 if t<L('climb',1) or t>c3 else .08,2.6,rs.rand()*1.6-.8)
    for i,v in enumerate((4.2,5.6,6.6,7.4,8.2)): thunk(L('climb',1)+v,.35+.06*i,(-1)**i*.35,90+15*i)
    hum(c4,stp,38,.16,(1,2,3,5));alarm(c4,stp,.05,(520,520),.5);z=np.linspace(0,1,int((stp-c4)*SR));put(c4,filt(rs.randn(len(z)),[100,1600],'band')*z**2,.35,0,.3);thunk(stp,.9,0,44)
    a=S('pledge');b=E('pledge');room(a,b,.028,120);whoosh(L('pledge',0)+1.9,.12,1.8);hum(a+1.5,b,110,.022,(1,2,3),0,1.5);[thunk(a+3.2+i*.55,.08,(-1)**i*.4,170) for i in range(4)];creak(L('pledge',1)+2.6,.0)
    a=S('waiting');b=E('waiting');c1=L('waiting',2)-.25;c2=L('waiting',3)-.2;v1=LE('waiting',3)+1.4;v2=v1+3;v3=v2+2.8;v4=v3+2.8
    hum(a,c1,46,.08,(1,2,3,4));x=filt(st2(c1-a),[60,420],'band')*2;put(a,env(x,.3,.6),.11,0,.4);wind(a,c1,.03);city_amb(c1,c2,.08);room(c2,v1,.035);[put(c2+.4+i*2.1,env(filt(R(1.5),[250,900],'band'),.7,.7),.03,-.1,.2) for i in range(2)];sea(v1,v2,.13,.6,1.);room(v2,v3,.05,170);room(v3,v4,.06,130);hum(v3,v4,60,.03,(1,2,3,4));room(v4,b,.03)
    ring(b-1.88,1.6,.62)
if p=='h':
    a=S('who');room(a,L('who',4),.028);click(a+.35,.35,.3,500);thunk(a+.33,.2,.3,260);creak(a+1.1,.05,.1,.6,220);[boom(a+t,.10,34,3,1.,.4) for t in(2.6,7.5,11.4)];hum(L('who',4)-.2,L('who',5)-.2,50,.05,(1,2,3,4))
    for i in range(17): key(L('who',4)+.0+i*.10,.10,(-1)**i*.6)
    sea(L('who',5)-.2,E('who')+.3,.13,.5,1.4);title(LE('who',4)-1.2)
    a=S('five');p0=L('five',2)-.1;p1=L('five',3)+1.2;s7=L('five',1)+7.2;room(a,E('five'),.025,120);data(a,s7,.03,14);z=tm(s7-a);put(a,np.sin(2*np.pi*np.cumsum(420-22*z)/SR),.018,0,.4);thunk(s7,1.0,0,60);power_down(s7,.2,1.);title(L('five',2)+.9)
    [beep(p1+.05+i*.11,700*2**(i/12),.06,.035,i*.1-.6) for i in range(14)];title(p1+.6)
    a=S('sixty');w=L('sixty',0)+6.5;wind(a,w,.06,420);hum(a,w,55,.045,(1,2,3,4));title(a+2.6);title(a+4.6);room(w,E('sixty'),.03,120);b0=L('sixty',1)+.4;whoosh(b0-.7,.25,.7);z=tm(1.8);put(b0,np.sin(2*np.pi*np.cumsum(520*np.exp(-z*1.0))/SR)*np.sin(np.pi*z/1.8),.07,.4,.3);thunk(b0+1.6,.3,.4,90)
    a=S('again');b=E('again');h=L('again',2)+1.55;sea(a-.3,b,.13,1,.5);hum(a,b,120,.02,(1,2,4));drones(a+1,h,.12,9,sw=(.4,1.3));[flyby(a+t,.12,2,150+20*k,.4,(-1)**k) for k,t in enumerate((3.,5.6,7.6))];beep(L('again',2)-.12,1320,.4,.07);thunk(h,.6,0,60)
    a=S('hold');b=E('hold');sea(a,b,.045,.4,.5);[heart(a+t,.50) for t in(.45,1.45,2.45,3.45,4.45,5.40)];[key(a+t,.10) for t in range(5)];drones(a,L('hold',2)+3,.035,6,sw=(1.,.0));t=a+3.75;[thunk(t+i*.52,.10,-.3,240) for i in range(4)];[beep(L('hold',1)-.1+i*.1,1500,.03,.03) for i in range(3)];z=L('hold',2)+.35;[beep(z+i*.12,f,.14,.04) for i,f in enumerate((784,988,1175))]
    a=S('peace');b=E('peace');c1=L('peace',1)+5.6;c2=LE('peace',1)+.3;sea(a-.5,b+.5,.15,.8,.9);wind(a,b,.015);[gull(a+t,.05,pp) for t,pp in((.7,.5),(3.4,-.6),(6.2,.3),(12.6,-.4),(14.4,.6))];hum(a,c1,62,.03,(1,2,3),.4,1.)
    a=S('point');b=E('point');room(a,b,.03,120);hum(a,b,50,.045,(1,2,3,4),0,1.);w=L('point',2);title(L('point',1)+5.6);thunk(w+.7,.4,0,70);[thunk(b-5+0*i,.0) for i in(0,)]
    a=S('ask');c1=L('ask',2)-.15;sea(a,c1,.08,.5,.4);[title(a+t,.10) for t in(1.4,2.1)];room(c1,E('ask'),.03);
    for i in range(70): t=c1+.8+3.2*(i/70)**.75;click(t,.10+.08*rs.rand(),rs.rand()*1.6-.8,700)
    thunk(c1+1.,.5,0,80);boom(E('ask'),.5,34,4,.5);sea(E('ask'),D['dur'],.06,.6)
B.out(hall(2.2,9,6500,.012),f'sfx_{p}.npz',1.);print(p,round(time.time()-tt,1),'peak',round(float(np.abs(B.dry).max()),2),flush=True)
