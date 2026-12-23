F=lambda t:T0+round((t-T0)*2)/2                 # snap to the clock's half seconds
def sec(m):  # section for a string note: instrument, pan
    return ('contrabass',.25) if m<40 else ('cello',.35) if m<57 else ('violin',-.35)
def strings(t,ms,d,g=.3,att=.8,rel=1.2,w=.45,swell=None,trem=0):
    for m in ms:
        i,p=sec(m)
        for v in range(3 if i!='contrabass' else 2):
            o=.0 if att<.2 else rs.rand()*.5
            x=note(i,m,d,1,att,rel,(v-1)*7+rs.randn()*2,o)
            if trem: q=np.arange(len(x))/SR;x=x*(1-.75*trem*(.5+.5*np.cos(2*np.pi*(6.7+v*.4+rs.rand()*.5)*q+rs.rand()*6)))
            if swell: q=np.linspace(0,1,len(x));x=x*(swell[0]+(swell[1]-swell[0])*q**1.6)
            put(t+rs.rand()*.02,x,g/(1.4*len(ms)**.6),p+(v-1)*.28+rs.randn()*.05,w)
def spic(t,m,g=.3,d=.13,w=.22):
    i,p=sec(m)
    for v in range(2): put(t+rs.rand()*.008,note(i,m,d,1,.004,.11,(v*2-1)*6),g*(.92+rs.rand()*.16),p+(v-.5)*.3,w)
def brass(t,ms,d,g=.3,att=.06,rel=.5,insts=('trombone','french-horn'),w=.4,swell=None):
    for m in ms:
        for k,i in enumerate(insts):
            if i=='tuba' and m>52: continue
            x=note(i,m,d,1,att,rel,rs.randn()*5)
            if swell: q=np.linspace(0,1,len(x));x=x*(swell[0]+(swell[1]-swell[0])*q**2)
            put(t+rs.rand()*.012,x,g/len(ms)**.6,(-.4,.35,.1)[k%3],w)
def solo(inst,t,seq,g=.4,pan=0,w=.4,leg=.18):     # seq: (midi or None, beats of 0.5 s)
    for m,b in seq:
        if m is not None: put(t,note(inst,m,b*.5,1,.07 if inst!='piano' else .003,leg if inst!='piano' else 1.4,rs.randn()*2),g,pan,w)
        t+=b*.5
    return t
piano=lambda t,m,g=.4,d=3.,w=.4,p=0.:put(t,note('piano',m,d,1,.002,1.2),g,p,w)
harp=lambda t,m,g=.3,p=0.,w=.45:put(t,note('harp',m,2.2,1,.002,1.),g,p,w)
def taiko(t,g=.5,f=62,p=0.):
    q=np.arange(int(1.3*SR))/SR;x=np.sin(2*np.pi*np.cumsum(f*(1+1.1*np.exp(-q*28)))/SR)*np.exp(-q*5.2)+filt(rs.randn(len(q)),900)*np.exp(-q*30)*1.3;put(t,np.tanh(x*1.4),g,p,.32)
def boom(t,g=.6,f=40):
    q=np.arange(int(4*SR))/SR;x=np.sin(2*np.pi*np.cumsum(f*(1+2.0*np.exp(-q*18)))/SR)*np.exp(-q*1.35)+filt(rs.randn(len(q)),300)*np.exp(-q*7)*1.2;put(t,np.tanh(x*1.6),g,0,.25)
def shaker(t,g=.05,p=0): q=np.arange(int(.09*SR))/SR;put(t,filt(rs.randn(len(q)),5000,'high')*np.exp(-q*55),g,p,.2)
def tick(t,g=.10,p=0.):
    q=np.arange(int(.07*SR))/SR;x=filt(rs.randn(len(q)),[1500,6500],'band')*np.exp(-q*120)+.35*np.sin(2*np.pi*2100*q)*np.exp(-q*140);put(t,x,g,p,.25)
Dm=[38,50,57,62,65];Bb=[34,46,58,62,65];Gm=[31,43,58,62,67];Am=[33,45,57,61,64];F_=[29,41,57,60,65];C_=[36,48,55,60,64];Eb=[39,51,58,63,67];DM=[38,50,57,62,66];GM=[31,43,59,62,67];AM=[33,45,57,61,64];BmM=[35,47,59,62,66]
def grid(a,b,cl):
    t=[a];k=np.ceil((a-T0+.6*cl)/cl)*cl+T0
    while k<b-.35*cl: t.append(k);k+=cl
    return list(zip(t,t[1:]+[b]))
def pads(a,b,ch,cl=4,g=.22,att=1.,trem=0,low=True,w=.5):
    for i,(t,u) in enumerate(grid(a,b,cl)):
        q=ch[i%len(ch)];strings(t-.15,q[2:],u-t,g,att,1.3,w,trem=trem)
        if low: strings(t-.05,[q[0]],u-t,g*.9,.5,1.,.25)
def osti(a,b,ch,cl=4,g=.2,pat=(1,0,0,1,0,0,1,0),step=.25,up=0,octv=(1,2),cr=None,gate=.13):
    gr=grid(a,b,cl);t=T0+np.ceil((a-T0)/step-1e-6)*step;k=int(round((t-T0)/step))
    while t<b-.02:
        i=max(j for j,(x,_) in enumerate(gr) if x<=t+1e-6);q=ch[i%len(ch)];ac=pat[k%len(pat)]
        z=1 if cr is None else cr[0]+(cr[1]-cr[0])*(t-a)/(b-a);spic(t,q[octv[0] if ac else (octv[1] if k%2 else octv[0])]+up,g*z*(1.35 if ac else .75),gate);t+=step;k+=1
def ticks(a,b,g=.09,half=False):
    t=T0+np.ceil(a-T0);k=int(round(t-T0))
    while t<b: tick(t,g*(1 if k%2 else .7),.25 if k%2 else -.25);t+=1;k+=1
def drums(a,b,lv=1.,cr=None):
    t=T0+np.ceil((a-T0)/.25-1e-6)*.25;k=int(round((t-T0)/.25))
    while t<b-.05:
        z=lv*(1 if cr is None else cr[0]+(cr[1]-cr[0])*(t-a)/(b-a));q=k%16
        if q in(0,3,6): taiko(t,.42*z,58 if q else 50,(-.2,.3,.1)[q//3])
        if q in(8,11,14,15): taiko(t,.30*z,72+q,(.35 if q%2 else -.3))
        if k%2: shaker(t,.05*z,.4*(-1)**(k//2))
        t+=.25;k+=1