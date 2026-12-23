from snd import *
import sys,time
SP=dict(a=('phone','patriot'),b=('patriot','real'),c=('real','claude'),d=('claude','who'),e=('who',None));q=SP[sys.argv[1]];B=Bus(7,S(q[0])-1,S(q[1])+8 if q[1] else None);rs=B.rs;put=B.put;t00=time.time()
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
TH=[(62,2),(65,2),(69,3),(67,1),(65,2),(64,2),(62,4)];TH2=[(62,2),(65,2),(69,3),(72,1),(70,2),(69,2),(67,2),(69,6)]
MAJ=[(62,2),(66,2),(69,3),(67,1),(66,2),(64,2),(62,4),(62,2),(66,2),(69,3),(74,1),(73,2),(71,2),(69,8)]
sect=sys.argv[1] if len(sys.argv)>1 else 'all'
def part(p): return sect in('all',p)
if part('a'):
    # cold open
    strings(.3,[26,38],15,.30,2.5,2,.4);strings(1.0,[81],9,.05,2.,2,.7,trem=1);strings(5.3,[74,77],10,.08,2.5,2,.6,trem=.6);brass(L('phone',2)-.3,[38,45],3.2,.20,1.2,1.2,('trombone','tuba'));boom(L('phone',3)+.05,.5)
    a=S('nobody');solo('cello',a+.4,[(50,3),(53,3),(57,4),(55,2),(53,3),(52,1),(50,3)],.34,.1,.5);pads(a,E('nobody'),[Dm,Bb],4,.10)
    a=S('promise');pads(a,E('promise'),[Dm,Bb,Gm,Am],3.2,.15);osti(a+.5,E('promise')-.1,[Dm,Bb,Gm,Am],3.2,.16,cr=(.5,1.7));brass(E('promise')-3.2,[45,52,57],3.0,.22,1.6,.15,swell=(.2,1.6));strings(E('promise')-3.2,[69,73,76],3.05,.2,1,.12,.5,(.2,1.6),1)
    a=S('title')
    brass(a,[26,38,45,50],2.2,.62,.03,1.4,('trombone','tuba','french-horn'));strings(a,[38,50,57,62,65,69,74],2.6,.5,.04,1.6,.5);boom(a,1.0,36);taiko(a,.8,48);[taiko(a+k,.5-.05*i,56+i*4,(-1)**i*.4) for i,k in enumerate((1.0,1.25,1.5,2.0))]
    a=S('rule');piano(a+.35,62,.30);piano(L('rule',0)+2.1,69,.28);piano(L('rule',0)+2.1,57,.2);strings(a+2,[38],4,.12,1.5,.8)
    # 00:00
    a=T0;b=E('lamps');ch=[Dm,F_,Bb,C_];pads(a+.5,b,ch,4,.12,1.6)
    for i,(t,u) in enumerate(grid(a+.5,b,4)):
        q=ch[i%4]
        for k,j in enumerate((1,2,3,4,3,2,3,4)):
            if t+k*.5<u-.05: harp(t+k*.5,q[j]+(12 if k%2 else 0),.16,np.sin(k*1.3)*.6)
    solo('cello',T0+8,[(m-12,d) for m,d in TH],.26,.15);solo('violin',T0+24,TH2,.16,-.2,.6)
    a=S('ghosts');pads(a,E('ghosts'),[Dm,Eb],6,.14,2,.7);ticks(a+2,E('ghosts'),.05)
    for i in range(7): harp(a+1.5+i*3,[86,82,81,87][i%4],.10,(-1)**i*.6,.75)
    strings(L('ghosts',2),[74,75],6.5,.09,3,1,.6,trem=1)
    a=S('swarm');b=E('swarm');pads(a,b,[Dm,Bb],4,.16,1.);osti(a,b,[Dm,Bb],4,.18,cr=(.6,1.3));drums(a+4,b,.5,(.3,.9));strings(b-3.4,[69,74,77],3.3,.13,1.2,.2,.5,(.3,1.4),1)
    a=S('vision');b=E('vision');ch=[Dm,Dm,Bb,Bb,Gm,Eb];pads(a,b,ch,4,.12);osti(a+.2,b,ch,4,.12,(1,0,0,0,1,0,0,0),cr=(.8,1.4));ticks(a,b,.10);brass(L('vision',5),[38,45],3,.16,1.,1.,('french-horn','trombone'));brass(L('vision',6)-.2,[39,46],2.1,.22,.6,.6);boom(L('vision',6),.45)
    a=S('deck');b=S('strike');strings(a,[62,69],5.5,.14,1.5,1.5);strings(a+3,[74,75],8.5,.11,3,.3,.6,(.3,1.6),1);strings(a+5.5,[38,45],6,.18,1.5,.4,.4,(.4,1.5))
    b0=LE('strike',0)+.55;strings(b,[62,63,69,75],b0+.5-b,.2,.3,.05,.5,(.5,1.6),1)
    for k in range(int((b0+.5-b)/.25)): taiko(b0+.5-.25*(k+1),max(.08,.5-.06*k),60)
    brass(b0+.55,[26,38,39],2.6,.5,.02,1.2,('trombone','tuba','french-horn'));strings(L('strike',1)-.6,[50,57],5.5,.09,2,1.4,.6)
if part('b'):
    a=S('patriot');b=E('patriot');strings(a,[26,38],7.8,.20,2,1,.35);strings(a+3,[69,70],5,.06,2,1,.7,trem=1);ticks(S('patriot',8.2),LE('patriot',2)+.3,.13);osti(S('patriot',8.2),LE('patriot',2)+.3,[Dm,Eb],4,.10,(1,0,0,0,0,0,0,0),.5,cr=(.6,1.6))
    c3=L('patriot',3)+.25;solo('violin',c3+.4,[(69,3),(65,2),(62,3),(64,2),(62,5)],.16,-.1,.65);strings(c3,[50,57,62],6.5,.10,2,1.5,.6)
    a=S('answer');b=E('answer');ch=[Dm,Dm,Bb,Gm,Eb,Am];mid=L('answer',1)-.25
    strings(a,[38,45,50],mid-a,.22,2,.4,.4,(.4,1.6));ticks(a,mid,.12);osti(a+2,mid,ch,4,.12,cr=(.5,1.6));brass(mid-2.5,[39,46,51],2.45,.3,1,.1,swell=(.3,1.6))
    c4=L('answer',7)-.2
    osti(mid,c4,ch,4,.30);osti(mid,c4,ch,4,.14,step=.125,octv=(3,4),pat=(1,0,0,0));drums(mid,c4,1.15);pads(mid,c4,ch,4,.22,.1,.7)
    for i,(t,u) in enumerate(grid(mid,c4,4)): brass(t,[ch[i%6][0]+(12 if ch[i%6][0]<34 else 0),ch[i%6][1]+7],min(2.6,u-t),.34,.04,.5,('trombone','tuba','french-horn'))
    for k in(1,4): brass(L('answer',k),[50,57,62],.5,.35,.02,.3)
    for k in(3,5): brass(L('answer',k),[51,58,63],.5,.35,.02,.3)
    solo('french-horn',T0+round((LE('answer',6)-T0)/.5)*.5+.5,[(62,2),(65,2),(69,3),(67,1),(65,2),(63,3)],.42,-.3,.5)
    pads(c4,b,[Dm,Bb],4,.18,.3);osti(c4,b,[Dm,Bb],4,.12);drums(c4,b,.35)
    # markets: tight and electronic, still the same clock
    a=S('flash');b=E('flash');c1=L('flash',1)+5.4;c2=L('flash',3)-.15;c3=L('flash',4)-.2;c4=L('flash',5)-.1;ch=[Dm,Bb,F_,C_]
    def syn(t,m,g=.1,p=0,d=.22): 
        q=np.arange(int(d*SR))/SR;f=440*2**((m-69)/12);x=sum(np.sin(2*np.pi*f*h*q)/h for h in range(1,8));put(t,filt(x,400+2600*np.exp(-3))*np.exp(-q*14)*np.minimum(1,q/.003),g,p,.35)
    t=F(a);k=0
    while t<c3:
        q=ch[int((t-a)//4)%4];syn(t,q[(1,3,2,4)[k%4]]+(12 if k%8>4 else 0),.12*(1 if t<c2 else .6),(-1)**k*.5);
        if k%4==0: taiko(t,.16,54)
        t+=.25 if t<c1 else .125;k+=1
    pads(a,c3,ch,4,.10);strings(c3,[74,75,69],c4-c3,.2,.4,.1,.5,(.6,1.4),1)
    for i in range(14): put(c3+i*.42,note('cello',57-i,.42,1,.05,.2),.34,.2,.3);put(c3+i*.42,note('contrabass',45-i,.42,1,.05,.2),.34,-.1,.3)
    drums(c3,c4,.8);boom(c4,.8);strings(c4,[50,57],3,.08,1,1)
    a=S('water');strings(a+1.2,[38,50],13.5,.10,3,2.5,.5);solo('cello',a+2.2,[(62,3),(65,3),(69,5),(67,2),(65,3),(64,3),(62,7)],.34,.1,.6);strings(a+7.8,[74,77,81],7,.07,3,2,.7)
    a=S('bridge');b=E('bridge');strings(a,[38,39],b-a,.18,1,.5,.4,(.5,1.3));ticks(a,b,.12);osti(a+1,b,[Dm,Eb],4,.14,cr=(.6,1.7));[taiko(L('bridge',1)+k*.33,.25+.02*k,60+k,(-1)**k*.3) for k in range(11)]
    a=S('blink');b=E('blink');strings(a,[45,50],b-a,.10,1,.3,.4,(.6,1.6))
    for v in(1.55,2.7,3.6): t=L('blink',1)+v;brass(t,[38,50],.35,.32,.01,.3);taiko(t,.55,55)
    osti(L('blink',1)+5.4,b,[Dm],4,.22,step=.125);drums(L('blink',1)+5.4,b,.7,(.4,1.1))
if part('c'):
    a=S('real');b=E('jet');ch=[Dm,Bb,Gm,C_];pads(a,b,ch,4,.17,.6);osti(a,b,ch,4,.2,cr=(.8,1.3));drums(a+2,b,.6,(.6,1.0))
    solo('french-horn',F(S('real',4)),[(50,3),(57,3),(62,4),(60,3),(57,3)],.3,-.3,.5);strings(L('jet',1)-.2,[62,69,74],4,.16,.6,1.,.5,trem=.8)
    a=S('blackout');c3=L('blackout',2)-.25;ch=[Dm,Eb];pads(a,c3,ch,4,.2,.4);osti(a,c3,ch,4,.28);drums(a,c3,1.);[brass(L('blackout',1)+o,[38,45,50],.7,.42,.02,.4,('trombone','tuba')) for o in(.55,1.35,2.35)]
    off=L('blackout',2)+5.75;strings(c3,[62,65,69],off-c3,.14,1.2,.3,.6);piano(L('blackout',3),57,.24,4,.6);piano(L('blackout',3)+1.2,53,.2,4,.6)
    a=S('notice');b=E('notice');ch=[Bb,F_,Gm,Dm]
    for i,(t,u) in enumerate(grid(a,b,4)):
        q=ch[i%4];strings(t,q[2:],u-t,.07,1.5,1.5,.6);piano(t,q[1],.26,4,.45,-.1);piano(t+1,q[3]+12,.17,3,.5,.2);piano(t+2,q[4]+12,.19,3,.5,.1);piano(t+3,q[2]+12,.14,3,.5,-.2)
    a=S('switch');b=E('switch');strings(a,[38,45],b-a,.12,2,1);ticks(a,b,.08);t=T0+np.ceil((a-T0)/2)*2;k=0
    while t<b-.6: (solo('cello',t,[(50,1),(53,1),(51,1.6)],.26,-.55) if k%2==0 else solo('violin',t,[(62,1),(65,1),(63,1.6)],.18,.55));t+=2;k+=1
    [brass(L('switch',3)+2.35+i*.45,[m],.6,.34,.02,.5) for i,m in enumerate((50,51))]
    a=S('officer');b=E('officer');ch=[Dm,Dm,Gm,Eb];pads(a,b,ch,6,.09,2);ticks(a,b,.12);t=F(a+.6);k=0
    while t<b-.3: put(t,note('contrabass',[38,38,41,37][int((t-a)//6)%4],.12,1,.004,.1),.34,0,.15);t+=.5 if k%3<2 else 1.;k+=1
    [piano(S('officer',o),m,.16,4,.6) for o,m in((2.9,74),(8.9,77),(14.9,73),(20.9,72))]
    a=S('policy');b=E('policy');strings(a,[38,45],b-a,.12,1.5,1.);[piano(t,m,.26,3,.5) for t,m in((L('policy',0)+2.9,62),(L('policy',1)+.75,50),(L('policy',1)+.75,38),(L('policy',2)+.6,61),(L('policy',2)+.6,49))];ticks(L('policy',2),b,.16)
    a=S('geneva');b=E('geneva');ch=[Bb,F_,C_,Gm];vn=L('geneva',1)+5.2;pads(a,vn,ch,4,.18,1.2);solo('french-horn',F(a+.5),[(58,3),(62,3),(65,4),(69,2),(67,4),(65,4)],.26,-.3,.55);strings(L('geneva',1)+.2,[70,74,77],vn-L('geneva',1)-.2,.14,1.5,.1,.5,(.3,1.5));brass(vn,[31,43,49],2.4,.4,.02,1.,('trombone','tuba'));strings(vn+.4,[43,50],b-vn-.4,.10,1,1.)
    a=S('wargame');z=L('wargame',5);ch=[Dm,Eb,Dm,Am];t=F(a+.2);k=0
    while t<z-1.6:
        q=ch[int((t-a)//4)%4];harp(t,q[(1,3,2,4,3,2)[k%6]]+(12 if k%3==0 else 0),.17,np.sin(k)*.6);
        if k%8 in(0,3): put(t,note('contrabass',q[0] if q[0]>30 else q[0]+12,.15,1,.004,.1),.3,.1,.2)
        t+=.25;k+=1
    pads(a,z-1.6,ch,4,.10);brass(L('wargame',2)+.2,[38,44,50],2.2,.34,.03,1.,('trombone','tuba'));strings(L('wargame',4),[74,75],LE('wargame',4)-L('wargame',4)+.2,.13,1,.05,.5,(.4,1.6),1);boom(z+.05,.7);h=L('wargame',6);strings(h,[69,74],2.7,.14,1,.1,.6,(.4,1.5));brass(h+2.65,[26,38,45,51],1.7,.46,.02,.8,('trombone','tuba','french-horn'));boom(h+2.65,.8)
if part('d'):
    a=S('claude');b=E('claude');strings(a,[50,57,64],b-a,.10,2.5,2,.6);[piano(a+.6+i*1.5,m,.17,4,.65,(-1)**i*.3) for i,m in enumerate((74,69,76,74,69,72,76,74,69,65,67,69))];strings(L('claude',3),[74,78],7,.05,3,2,.7)
    a=S('sub');b=E('sub');strings(a,[26,38],25,.22,3,2,.35);strings(L('sub',2),[62,63],7.5,.10,3,.6,.6,(.3,1.5),1);ticks(L('sub',2),L('sub',3)+3,.08);A=L('sub',4);[put(S('sub',.6)+i*2,note('contrabass',38 if i%2 else 39,.5,1,.01,.4),.24,0,.3) for i in range(13)];brass(L('sub',3),[38,45],4,.18,1.5,.2,swell=(.3,1.4));solo('cello',A+1.9,[(50,2),(53,2),(57,3),(55,1),(53,2),(52,2),(50,2)],.36,.1,.55);c2=LE('sub',4)+.55;strings(c2-.1,[50,57,62,66],4.6,.24,1.,2,.55,(.4,1.2))
    a=S('norad');b=E('norad');strings(a+2,[26,38],8.5,.18,2,.8);c1=L('norad',1)+7.2;osti(c1,L('norad',3)+3.2,[Dm,Eb,Gm,Am],4,.2,cr=(.7,1.6));ticks(c1,L('norad',4)-.4,.14);pads(c1,L('norad',3)+3.2,[Dm,Eb,Gm,Am],4,.16,.6,.8);drums(L('norad',2),L('norad',3)+3.2,.7,(.4,1.2));strings(L('norad',3)+3.0,[74,75,81],2.9,.14,.2,.05,.5,None,1);L4=L('norad',4);strings(L4,[50,57,62,65],4.8,.14,.4,2,.6);piano(L4,62,.3,4,.5);piano(L4,38,.3,4,.5)
    a=S('chip');harp(a+.3,81,.2);harp(a+1.4,82,.2);strings(a,[45,50],8.6,.12,1,1);[harp(L('chip',1)+.4+i*.09,m,.2,i*.2-.3) for i,m in enumerate((62,65,69,74))]
    a=S('gap');sl=L('gap',2)+.15;pads(a,sl,[Bb,F_,C_,Dm],3.1,.20,.8);solo('cello',a+.4,[(m-12,d) for m,d in TH2],.3,.1,.5);strings(sl-2.6,[69,74],2.7,.12,1,.05,.5,(.3,1.6),1);sl+=.55;brass(sl,[26,38,44],2.4,.55,.01,1.,('trombone','tuba'));boom(sl,.9,34)
    # the climb: everything, then nothing
    a=S('climb');b=L('climb',4)+.05;ch=[Dm,Bb,Gm,Eb,Dm,Am];m1=L('climb',1)-.1;pads(a,m1,ch,4,.2,.3,.6);osti(a,m1,ch,4,.28);drums(a,m1,1.);[brass(t,[ch[i%6][1],ch[i%6][1]+7],2.4,.32,.04,.5,('trombone','tuba')) for i,(t,u) in enumerate(grid(a,m1,4))]
    pads(m1,b,ch,4,.20,.5,.5);osti(m1,b,ch,4,.17,cr=(.8,2.0));osti(L('climb',2),b,ch,4,.10,step=.125,octv=(3,4),pat=(1,0,0,0),cr=(.6,1.9));drums(m1,b,.8,(.45,1.6));ticks(m1,b,.12)
    t=F(L('climb',2));k=0
    while t<b-.4: brass(t,[50+k,57+k],.9,.2+.02*k,.05,.2);t+=1;k+=1
    a=S('pledge');b=E('pledge');strings(a+.2,[50,57],b-a-1,.10,3,2,.6);solo('french-horn',a+3,[(62,3),(65,3),(69,5),(67,2),(65,3),(64,3),(62,6)],.26,-.2,.6);solo('violin',a+14.5,[(74,3),(77,3),(76,5),(74,2),(72,3),(74,6)],.12,.2,.7)
    a=S('waiting');b=S('who')+.0;strings(a+.3,[38,50],b-a-.8,.14,3,.1,.45,(.4,1.7));ticks(a,b,.15);e3=LE('waiting',3);strings(e3-1,[62,63,69],b-e3+.6,.12,4,.05,.55,(.15,2.0),1)
    t=T0+np.ceil((a+4-T0));k=0
    while t<b-.05: taiko(t,.10+.55*((t-a)/(b-a))**3,48);taiko(t+.22,.06+.3*((t-a)/(b-a))**3,46);t+=1 if t<b-9 else .5;k+=1
    strings(b-7,[74,75,81,82],6.9,.1,5,.04,.5,(.1,2.4),1);brass(b-3,[38,39,45],2.95,.3,1.5,.04,swell=(.1,2))
if part('e'):
    a=S('who');strings(L('who',4),[38,45],13,.12,3,1.5);piano(L('who',4),50,.22,4,.6);[piano(L('who',4)+1+i*2,m,.14,4,.65,(-1)**i*.3) for i,m in enumerate((69,65,64,62,65))];strings(L('who',5)+2,[62,69],3,.10,1.5,1,.6)
    a=S('five');p0=L('five',2)-.1;p1=L('five',3)+1.2;strings(a+.3,[45,50],L('five',1)-a,.10,2,1);osti(L('five',1)+.5,L('five',1)+7.2,[Dm,Am],4,.18,cr=(.6,1.6));drums(L('five',1)+2,L('five',1)+7.2,.5,(.4,1.2));brass(L('five',1)+7.2,[38,45,50],.4,.4,.01,.12);ticks(L('five',1)+7.3,p1,.2);strings(p1,[50,57,62,66],4.4,.2,.8,1.2,.5);[harp(p1+.1+i*.25,m,.2,i*.12-.5) for i,m in enumerate((62,66,69,74,78,81,86))]
    a=S('sixty');b=E('sixty');pads(a,b,[Bb,F_,C_,DM],4,.14,1.2);ticks(a,L('sixty',0)+6.8,.08);[tick(L('sixty',0)+6.8+k*.1,.10,(-1)**k*.3) for k in range(29)];b0=L('sixty',1)+.4;harp(b0+1.4,74,.25);harp(b0+1.4,81,.25);strings(b0+3,[69,74,78],3,.10,1.5,.4,.6)
    a=S('again');b=E('again');ch=[Dm,F_]
    for i,(t,u) in enumerate(grid(a,b-1.2,4)):
        q=ch[i%2]
        for k,j in enumerate((1,2,3,4,3,2,3,4)):
            if t+k*.5<u: harp(t+k*.5,q[j]+(12 if k%2 else 0),.15,np.sin(k*1.3)*.6)
    pads(a,b-1.2,ch,4,.10);solo('cello',a+.5,[(m-12,d) for m,d in TH[:5]],.24,.15);strings(L('again',2)-.6,[62,63,69,75],L('again',2)+1.6-L('again',2)+.6,.15,.6,.02,.5,(.3,1.8),1)
    # the five silent seconds belong to the clock and one heartbeat (sfx); the light returns with the number
    d=L('hold',2)+.35;strings(d,[50,57,62,66],E('hold')+1-d,.16,.9,2,.6);piano(d,62,.24,4,.55);piano(d+.5,69,.2,4,.55)
    a=S('peace');b=E('peace');ch=[DM,GM,DM,AM]
    pads(a,b,ch,4,.16,1.4)
    for i,(t,u) in enumerate(grid(a,b,4)):
        q=ch[i%4]
        for k,j in enumerate((1,2,3,4,3,2,3,4)):
            if t+k*.5<u-.05: harp(t+k*.5,q[j]+(12 if k%2 else 0),.15,np.sin(k*1.3)*.6)
    solo('cello',a+.3,[(m-12,d) for m,d in MAJ[:7]],.32,.12,.5);solo('violin',a+8.3,MAJ[7:],.2,-.2,.6);solo('french-horn',a+8.3,[(m-12,d) for m,d in MAJ[7:]],.18,-.35,.6)
    a=S('point');b=E('point');ch=[BmM,GM,DM,AM,BmM];pads(a,b,ch,4,.18,1.);osti(a+4,b-.5,ch,4,.14,cr=(.5,1.4));w=L('point',2);solo('french-horn',F(a+8),[(62,3),(66,3),(69,4),(71,4),(69,4)],.28,-.3,.5);drums(w-4,w,.5,(.3,1.));boom(w+.7,.6);brass(w+.7,[38,45,50,54],2.6,.3,.05,1.4,('french-horn','trombone'));strings(w+.7,[62,66,69,74],3,.22,.1,1.6)
    a=S('ask');c1=L('ask',2)-.15;strings(a,[50,57,62],c1-a,.12,1.5,.5,.55);[piano(a+.6+i*1.,m,.2,3,.55,(-1)**i*.3) for i,m in enumerate((74,69,66,69,74,76,69))];pads(c1,E('ask'),[Dm,Eb],3,.18,.3,.7);osti(c1,E('ask'),[Dm,Eb],3,.24,cr=(.8,1.5));drums(c1+1,E('ask'),.8,(.5,1.2))
    a=S('endcard');b=D['dur'];ch=[Dm,Bb,Gm];boom(a,.8);brass(a,[26,38,45],1.6,.4,.02,1.2,('trombone','tuba'));pads(a,b-2.5,ch,4,.2,.4);osti(a,b-3,ch,4,.2,cr=(1.2,.5));solo('french-horn',a+1,[(62,2),(65,2),(69,3),(67,1),(65,2),(64,2),(62,5)],.34,-.3,.5)
B.out(hall(3.2),f'mus_{sect}.npz',1.05);print(sect,round(time.time()-t00,1),'s peak',round(float(np.abs(B.dry).max()),2))
