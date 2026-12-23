from snd import *
import time;t00=time.time();B=Bus(7);rs=B.rs;put=B.put
F=lambda t:t
exec(open('mdefs.py').read())
Dm=[38,50,57,62,65];Bb=[34,46,58,62,65];F_=[29,41,57,60,65];C_=[36,48,55,60,64];Gm=[31,43,55,58,62];A_=[33,45,57,61,64];Eb=[39,51,58,63,67];Ds=[38,50,57,62,67]
sec1=[('city_open','title',[Dm,Bb,Gm,A_],6.2,'sparse'),('title','cards',[Dm,Bb],5.6,'pulse'),('cards','eye',[Dm,Dm,Bb,Gm,Dm,Eb],5.4,'pulse'),('eye','curve',[F_,C_,Ds,Bb],6.0,'piano'),('curve','act2',[Dm,Bb,F_,C_],4.6,'drive'),
('act2','office',[F_,Bb,C_,Ds],5.6,'arp'),('office','switchboard',[Dm,Bb,Gm,Dm],5.8,'pulse'),('switchboard','question',[Bb,F_,Gm,Dm],6.2,'piano'),('question','act3',[Dm,Eb],5.4,'low'),
('act3','chess',[F_,C_,Bb],5.6,'arp'),('chess','tower',[Bb,F_,C_,Dm],6.0,'piano'),('tower','shared',[Gm,Eb],7,'low'),('shared','redline',[F_,C_,Ds,Bb],5.6,'arp'),
('redline','sunlight',[Dm,Dm,Eb,Dm],6.5,'heart'),('sunlight','machines',[Bb],5,'none'),('machines','geneva',[Dm,Eb,Dm,Gm],4.8,'war'),('geneva','enough',[Gm,Dm],6.5,'low'),
('enough','dna',[Dm],10.5,'none'),('dna','why',[F_,C_,Bb,F_],6.2,'piano'),('why','blackout',[Dm,Bb,F_,C_],6.0,'pulse'),('blackout','woman',[Dm,Eb,Gm,A_],5.8,'war2'),
('woman','reveal',[Bb,F_,C_,Dm],6.2,'piano'),('reveal','ask',[Dm,Bb,Gm,Bb],7.2,'sparse'),('ask','END',[Bb,C_,F_,F_],5.8,'arp')]
PG=dict(sparse=.15,pulse=.15,piano=.17,drive=.18,arp=.19,low=.16,heart=.10,none=.18,war=.20,war2=.17)
mel={'piano':[3,4,2,3,4,3,2,1],'sparse':[4,3]}
for a,b,ch,cl,st in sec1:
    t0=S(a);t1=D['dur'] if b=='END' else S(b);n=max(1,round((t1-t0)/cl));c=(t1-t0)/n
    for i in range(n):
        q=ch[i%len(ch)];t=t0+i*c;hi=st in('arp','piano') and i%2
        strings(t-.15,q[2:]+([q[4]+12] if hi else []),c,PG[st],1.1,1.4,.5,trem=.5 if st in('heart','war2') else 0)
        strings(t-.05,[q[0]],c,PG[st]*.95,.5,1.1,.25)
        k={'pulse':8,'drive':16,'war':16,'war2':16}.get(st)
        if k:
            be=c/k;gr=i/max(1,n-1)
            for j in range(k):
                ac=j%8 in(0,3,6) if k==16 else j%4==0
                spic(t+j*be,q[1] if ac or j%2==0 else q[2],{'pulse':.13,'drive':.17,'war':.22,'war2':.18}[st]*(1.3 if ac else .8)*(.8+.35*gr))
                if st!='pulse' and ac: taiko(t+j*be,{'drive':.16,'war':.34,'war2':.24}[st],56 if j else 48,(-.2,.2)[j%2])
                if st=='war' and j%2: shaker(t+j*be,.03,.3)
                if st=='pulse' and j%2==0: tick(t+j*be,.03,.3*(-1)**(j//2))
            if st=='war': brass(t,[q[0]+12,q[2],q[3]],c*.55,.20,.05,.8,swell=(.6,1.2))
            if st=='drive' and i>=n-2: brass(t,[q[1],q[2],q[3]],c*.9,.14*(1+i-(n-2)),.5,.6,swell=(.4,1.3))
        if st=='heart':
            k=0
            while k*.92<c-.05:
                for o,g in((0,.3),(.24,.18)): qq=np.arange(int(.4*SR))/SR;put(t+k*.92+o,np.sin(2*np.pi*np.cumsum(52*(1+.6*np.exp(-qq*30)))/SR)*np.exp(-qq*11),g,0,.1)
                k+=1
        if st=='arp':
            pt=[1,2,3,4,3,2,3,2];be=c/8
            for k in range(8): harp(t+k*be,q[pt[k]]+(12 if k in(2,3,4,6) else 0),.20,np.sin(k*1.7)*.6)
            if i%2: brass(t,[q[1],q[2],q[3]],c*.8,.09,.7,1.,('french-horn',))
        if st=='piano':
            piano(t,q[1],.30,c*.9,.35,-.2)
            for k in range(4): piano(t+(k+.5)*c/4 if k else t+.02,q[mel['piano'][(i*4+k)%8]]+12*(k>0),.24 if k else .26,c*.6,.45,(k-1.5)*.2)
            if i%2==0: solo('cello',t+c*.5,[(q[3],c*.55),(q[4],c*.45)],.11,.15,.5)
        if st=='sparse':
            piano(t+c*.02,q[4]+12,.26,4,.6,-.2);piano(t+c*.27,q[3]+12,.15,3,.6,.1);piano(t+c*.52,q[2]+12,.2,4,.6,.3)
            if i%2: solo('cello',t,[(q[3],c),(q[2],c)],.12,.2,.55)
        if st=='low': brass(t,[q[0]+12,q[2]],c*.8,.10,1.2,1.2,('trombone','french-horn'))
# accents
def slam(t,ms=(38,50,57,62),g=.42,d=1.8): brass(t,list(ms),d,g,.03,1.3,('trombone','tuba','french-horn'));strings(t,[50,57,62,69],d+.3,g*.8,.04,1.5,.5);taiko(t,.6,48);boom(t,.7,38)
def swell(t,d,g=.16): strings(t-d,[57,62,69],d,g,d*.6,.06,.4,(.15,1.6),1);brass(t-d*.7,[45,50],d*.68,g*.8,d*.4,.08,swell=(.2,1.6))
swell(S('title'),2.4,.22);slam(S('title'),(26,38,45,50,57),.6,2.2)
for n in('act2','act3'): swell(S(n)+.1,1.6,.16);slam(S(n)+.1,(41,53,57,60) if n=='act2' else (41,48,57,65),.38,1.9)
hc=L('lock_crack',0)+4.2;swell(hc,3.0,.2);slam(hc,(26,38,39,50),.55,2.6)
l3=L('curve',3);swell(l3+1.85,2.2,.18);slam(l3+1.85,g=.45);slam(L('curve_up',1),(34,46,58,62),.4)
slam(S('redline')+.05,(26,38,39),.6,2.8);swell(L('machines',3)+5.0,5.5,.24);slam(L('machines',3)+5.0,(26,38,39,51),.5,2.2)
slam(L('swarm',1)+4,(26,38,44,51),.55,2.6);slam(L('enough',0)+1.5,(26,38,45),.42,3.5)
bk=L('blackout',1);slam(bk+.35,(26,38,39),.45,3);solo('cello',S('enough')+5.5,[(50,4),(53,4),(57,8)],.16,0,.5)
solo('violin',S('ask')+5.6,[(65,3),(67,3),(69,5),(72,5),(70,3),(69,4),(65,9)],.13,-.2,.6)
silence=[(LE('last_window',0)-.05,S('years')+.1),(LE('sight',0)-.2,L('sight',1)),(LE('bunker',3)-.5,S('sunlight')+.3),(LE('dna',0)-.6,L('dna',1)-.1),(LE('reveal',0)-.2,L('reveal',2)-.2)]
bed=np.ones(N,'f4')
for a,b in silence:
    i,j=int(a*SR),int(b*SR);r=int(.25*SR);bed[i:j]=0;bed[max(0,i-r):i]*=np.linspace(1,0,min(r,i));q=int(.4*SR);bed[j:j+q]*=np.linspace(0,1,q)
B.dry*=bed[:,None];B.wet*=bed[:,None];B.out(hall(3.2),'mus_a.npz',.8);print('music',round(time.time()-t00))
