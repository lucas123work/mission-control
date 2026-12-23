from snd import *
import time;t00=time.time();B0=Bus(9);p='x'
class NS(dict): pass
A=dict(globals());A.update(rs=B0.rs,put=B0.put);exec(open('sdefs.py').read(),A)
O=dict(globals());O.update(rs=np.random.RandomState(4),put=lambda b,t,x,g=1,pan=0,w=.3:B0.put(t,x,g*.9,pan,w));exec(open('odefs.py').read(),O)
from types import SimpleNamespace as Q
s=Q(**{k:v for k,v in A.items() if callable(v)})
def deep(t,g=.55):
    q=np.arange(int(3.6*SR))/SR;x=np.sin(2*np.pi*np.cumsum(40*(1+2.0*np.exp(-q*18)))/SR)*np.exp(-q*1.4)+filt(B0.rs.randn(len(q)),300)*np.exp(-q*7)*1.2;B0.put(t,np.tanh(x*1.6),g*.9,0,.25)
O['B']=deep;exec(open('ofx.py').read(),O)
# room and weather for every place we go
s.city_amb(0,E('last_window'),.10);s.wind(0,S('last_window'),.05,600);s.room(S('last_window'),E('last_window'),.03);s.paper(S('last_window')+1.2,.05,.1)
s.hum(S('lock_tease'),E('lock_tease'),60,.02);s.hum(S('cards')+2,E('cards'),60,.02);s.data(S('bugs'),E('bug27')-1,.02,10);s.hum(S('bugs'),E('bug27'),55,.03)
s.hum(S('globe_off'),L('globe_off',0)+3,75,.025);s.data(S('lattice')+4,E('lattice')-3,.014,12);s.creak(S('rivals')+3,.12,0,3,70);s.thunk(E('rivals')-3.2,.4)
s.heart(S('eye')+1,.35);s.heart(S('eye')+2.1,.35);s.heart(S('eye')+3.2,.35);s.hum(S('chip')+3.5,E('chip'),220,.018,(1,2,3))
for k in range(5): s.whoosh(S('protein')+1.6+k*.9,.05,.8,(-1)**k*.4)
s.wind(S('curve'),E('curve_up'),.035,400);s.city_amb(S('act2'),E('act2')+.5,.12);s.room(S('dawn'),E('dawn'),.04)
for k in range(3): s.gull(S('dawn')+1.5+k*3.1,.02,-.4+k*.4)
s.city_amb(S('dawn'),E('dawn'),.05);s.hum(S('office')+.5,E('office'),100,.03);s.key(S('office')+1,.05)
s.wind(S('canary'),E('canary'),.04,300)
for k in range(12): s.creak(S('canary')+2+k*1.9,.015,.3,.5,300)
s.crowd(S('crowd'),E('crowd'),.05);s.crowd(S('switchboard'),E('switchboard')-6,.07);s.hum(S('switchboard'),E('switchboard')-5,120,.02);s.power_down(L('switchboard',2)+1,.12,3.5)
s.room(S('chess'),E('chess_live'),.05);s.crowd(S('chess_live')+.5,E('chess_live'),.08)
def clap(a,d,g):                    # many hands, one at a time
    x=np.zeros((int(d*SR),2));r=B0.rs
    for h in range(70):
        t=r.rand()*.5;pr=.19+r.rand()*.09;f=900+r.rand()*1500;pn=r.rand();st=r.rand()*.5
        while t<d-.1:
            n=int(.035*SR);z=filt(r.randn(n),[f*.7,f*1.7],'band')*np.exp(-np.arange(n)/SR*150);i=int(t*SR);v=np.sin(np.pi*min(1,t/d*1.25+.12*0+.05))**.6 if t/d<.76 else max(0,1-t/d)*2;x[i:i+n,0]+=z*v*(1-pn);x[i:i+n,1]+=z*v*pn;t+=pr*(.92+.16*r.rand())
    B0.put(a,x,g,0,.4)
clap(L('chess_live',1)+3.7,4.4,.35);clap(S('stage')+4.7,1.6,.12)
for k in range(8): s.thunk(S('stage')+9.6,.0)
s.wind(S('tower'),E('tower'),.06,450);s.city_amb(S('shared'),E('shared'),.09)
for k in range(9): s.thunk(S('keynes')+5.5+k*.35,.10,(k/8-.5),200)
q0=L('bunker',1)+1.5;s.hum(S('bunker'),S('sunlight'),50,.035);s.alarm(q0,L('bunker',2)+.5,.06);s.hum(S('bunker'),S('sunlight'),400,.006,(1,));[s.heart(L('bunker',2)+1+k*1.0,.3) for k in range(int(LE('bunker',3)-L('bunker',2)-1))]
s.wind(S('sunlight'),E('sunlight'),.03,700);s.hum(S('machines'),S('swarm'),60,.045,(1,2,3,4,5));s.data(L('machines',1),S('swarm'),.03,26)
sw=S('swarm');zc=sw+L('swarm',0)-sw+1.9;cut=zc+2.1;s.sea(sw-.2,cut,.13,1,.4);s.drones(sw-.2,zc+.6,.20,10,sw=(.7,1.4));s.flyby(sw+1.2,.25,1.8,170);s.wind(sw,zc,.05)
for i in range(9): s.boom(zc+i*.216,.55 if i<8 else .9,34+i*2,2.6 if i<8 else 3.4,0.,(-1)**i*.5)
s.power_down(cut-.1,.15);a0=cut
for k in range(16): s.boom(a0+.6+k*.5,.22,36+(k%5)*3,2.6,1.,(k%5-2)*.35)
s.launch(a0+.3,.12,3);s.alarm(L('swarm',1)-.4,L('swarm',1)+4,.03,(520,520),.25)
s.crowd(S('geneva'),E('geneva'),.045);s.paper(S('geneva')+8,.05,-.3);s.room(S('geneva'),E('geneva'),.03)
s.sea(L('dna',1)-.6,E('dna'),.13,.9,.3);[s.gull(L('dna',1)+1.2+k*2.6,.03,.4-k*.3) for k in range(3)]
s.wind(S('ozone'),E('ozone'),.05,350);s.hum(S('ozone'),E('ozone'),90,.015);s.hum(S('laser')+.9,S('laser')+4.1,110,.04,(1,2,3,4,5,7));s.thunk(S('laser')+2.55,.45,.1,90)
for i in range(3): s.power_down(L('why',1)+.5+i*.3+.3*(i>0),.10,1.2) if i else None
for i in range(1,14): s.thunk(L('fourteen',1)+3.4+i*.38+.42,.25,(i%7-3)*.2,130)
bk=L('blackout',1);s.city_amb(S('blackout'),bk+.3,.12);s.hum(S('blackout'),bk+.3,60,.03);s.power_down(bk+.3,.35);s.wind(bk+1,E('blackout'),.05,300);[s.heart(bk+2+k*1.05,.28) for k in range(5)]
s.room(S('woman'),E('woman'),.035);s.city_amb(S('woman'),E('city_end'),.07);s.paper(S('woman')+2.5,.06,.1);[s.gull(S('city_end')+2+k*2.4,.02,.3) for k in range(3)]
s.hum(S('reveal'),L('reveal',2),60,.012);s.data(L('reveal',2)+3.4,L('reveal',2)+8,.02,18);s.sea(S('ask'),D['dur'],.10,.6,.2);s.wind(S('ask'),D['dur'],.03,500)
B0.out(hall(2.6,8),'sfx_a.npz',.8);print('sfx',round(time.time()-t00))
