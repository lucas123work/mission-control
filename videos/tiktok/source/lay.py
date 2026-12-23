# lay.json: where each shot's lettering goes in the tall frame. Automatic (one box per stretch of lettering) unless set by hand here.
import json
TT={e:{s['name']:s for s in json.load(open(e+'/timing.json'))['shots']} for e in('e1','e2')}
def L(e,n,k): s=TT[e][n];return s['lines'][k]['s']-s['start']
def E(e,n,k): s=TT[e][n];return s['lines'][k]['e']-s['start']
A={};Z=lambda *b:list(b)
def tile(b,zone=None,kmax=None,vy=None): return {k:v for k,v in dict(b=b,zone=zone,kmax=kmax,vy=vy).items() if v is not None}
AN=lambda *c:dict(clip=list(c)) if c else dict(raw=1)
LOW=[60,960,960,250]
_p=json.load(open('e2/probe.json'))['flash']['b'];_c=next(i/4 for i,b in enumerate(_p) if i/4>25 and b and b[0]<130)
FL=[dict(t=0,tiles=[tile([82,820,862,1038])]),dict(t=24,tiles=[tile([350,850,1570,1000],LOW)]),dict(t=_c-.24,tiles=[tile([82,820,862,1038])])]
c1='e1';sv=L(c1,'survey',1);cv=L(c1,'curve',3)
OV={'e1':{
 'years':dict(seg=[dict(t=0,tiles=[tile([466,390,1458,690],[60,330,960,420])]),dict(t=2.76,tiles=[tile([214,270,600,545],[60,300,455,330]),tile([1320,270,1706,545],[565,300,455,330])])]),
 'rule':dict(seg=[dict(t=0,tiles=[tile([330,425,1590,670],[60,600,960,300])]),dict(t=L('e1','rule',1),tiles=[tile([300,306,748,768],[60,300,960,430],1.0),tile([1108,306,1688,768],[60,770,960,430],1.0)])]),
 'title':dict(kmax=1),
 'bugs':dict(seg=[dict(t=0,tiles=[tile([110,690,1374,912])]),dict(t=11.7,tiles=[tile([110,650,1466,806],[60,820,960,130]),tile([110,806,1130,950],[60,970,960,160])])]),
 'protein':dict(zones={0:LOW,1:[60,1080,960,120],2:[60,1080,960,120]}),
 'sight':dict(top=1,seg=[dict(t=0,tiles=[dict(b=[656,0,1264,1080],zone=[0,0,1080,1920],kmax=1.7778,clip=[0,0,1920,1080])])]),
 'chip':dict(z=2.0,dy=-.12,seg=[dict(t=0,tiles=[AN()])]),
 'curve':dict(cam=[[0,1.778,0,0],[cv+1.9,2.6,.0,-.24,0,2.0]],seg=[dict(t=0,tiles=[tile([130,486,1794,902])]),dict(t=10,tiles=[AN()]),dict(t=cv+1.9,tiles=[AN(),tile([1330,524,1850,612],[60,1130,960,90],1.1)])]),
 'canary':dict(cam=[[0,1.778],[6.417,2.95,0,-.05],[19,1.778]],seg=[dict(t=0,tiles=[tile([178,750,686,962],[60,990,465,210]),tile([1180,750,1746,962],[555,990,465,210])])]),
 'crowd':dict(cam=[[0,2.95,0,-.05],[11.4,1.778,0,0,0,1.6]],seg=[dict(t=0,tiles=[tile([178,792,720,990],[60,985,465,215],.72),tile([1080,792,1730,990],[555,985,465,215],.72),tile([1360,70,1846,106],[60,300,960,60],1.25)])]),
 'survey':dict(cam=[[0,1.778],[sv+1.5,2.95,0,-.06,0,1.8]],seg=[dict(t=0,tiles=[tile([206,490,1714,634])]),dict(t=6.6,tiles=[AN(0,160,1920,1080),tile([1640,70,1850,110],[60,300,960,60],1.4)])]),
 'keynes':dict(z=2.3),'geneva':dict(z=2.0),
 'act2':dict(no=1),'act3':dict(no=1),'redline':dict(no=1),'laser':dict(z=2.5,dx=.12,zones={0:LOW}),'bunker':dict(zones={1:LOW}),'woman':dict(zones={0:LOW,1:LOW}),
 'fourteen':dict(z=2.0,zones={0:[560,300,460,330]}),
 'why':dict(z=2.6,dy=-.08,seg=[dict(t=0,tiles=[AN()])]),
 'lock_crack':dict(cam=[[0,1.778],[8.667,1.95,0,.28]],zones={0:[60,300,960,460]}),
 'dna':dict(z=1.9),
},'e2':{
 'rule':dict(seg=[dict(t=0,tiles=[tile([300,270,754,734],[60,300,960,430],1.0),tile([1112,270,1690,734],[60,770,960,430],1.0)]),dict(t=5.6,tiles=[tile([522,410,1398,798])])]),
 'ghosts':dict(cam=[[0,2.3],[15.208,1.778]],seg=[dict(t=0,tiles=[tile([1380,950,1838,1000],LOW)]),dict(t=10.12,tiles=[tile([82,814,482,1030],LOW)]),dict(t=15.208,tiles=[AN()])]),
 'vision':dict(seg=[dict(t=0,tiles=[AN(0,0,1920,725),tile([80,790,440,1034],LOW)]),dict(t=L('e2','vision',2)+3,tiles=[AN(0,0,1920,725),tile([82,735,1182,920],LOW)])]),
 'patriot':dict(cam=[[0,1.9],[8.208,1.778]],seg=[dict(t=0,tiles=[]),dict(t=8.2,bg='#010503',tiles=[tile([362,156,1173,968],[90,290,900,500]),tile([1180,310,1818,768],[60,820,960,400])]),dict(t=18.6,tiles=[tile([650,882,1270,994])])]),
 'flash':dict(z=2.0,seg=FL),
 'lamps':dict(zones={1:LOW}),'geneva':dict(z=1.9,dy=.2),
 'gap':dict(seg=[dict(t=0,tiles=[tile([782,896,1138,1040])]),dict(t=7.51,tiles=[tile([130,484,520,580],[60,1010,275,110]),tile([1350,484,1826,580],[745,1010,275,110])]),dict(t=13.01,tiles=[tile([482,440,1450,696])])]),
 'notice':dict(cam=[[0,1.778],[8.833,2.7]]),
 'peace':dict(cam=[[0,1.778],[8.417,2.0,.25],[9.75,1.778]]),
 'bridge':dict(cam=[[0,1.778],[4.708,2.3,.22]],zones={0:LOW}),
 'real':dict(z=2.1,seg=[dict(t=0,tiles=[tile([82,806,560,1034],[60,980,455,230]),tile([1100,806,1838,1034],[555,980,465,230])])]),
 'jet':dict(cam=[[0,3.0,.05],[9.917,2.0]],seg=[dict(t=0,tiles=[AN(0,0,1920,1080)]),dict(t=11,tiles=[AN(0,0,1920,800),tile([440,905,1480,1000],LOW)])]),
 'switch':dict(cam=[[0,2.3,-.3],[12.25,3.1]],seg=[dict(t=0,tiles=[tile([178,890,960,990],[60,1040,470,170]),tile([960,890,1738,990],[550,1040,470,170])])]),
 'officer':dict(seg=[dict(t=0,tiles=[tile([1400,834,1838,974],[560,1000,460,210]),tile([78,834,900,964],[60,860,960,130])])]),
 'policy':dict(cam=[[0,2.5],[9,3.0,0,0,0,1.5]]),
 'wargame':dict(cam=[[0,2.6],[10.708,3.0,0,-.14],[17.5,1.95],[30.458,1.778]],seg=[dict(t=0,tiles=[tile([690,94,1234,160],[60,330,960,90]),tile([690,860,1234,1024],[60,1040,960,170])]),dict(t=19,tiles=[tile([78,934,846,1014],LOW)]),dict(t=28.4,tiles=[tile([1526,666,1802,1038])]),dict(t=33,tiles=[tile([686,902,1238,990],LOW)])]),
 'sub':dict(zones={1:LOW,2:LOW},cam=[[0,2.6],[22.125,1.85,0,-.2]]),
 'waiting':dict(zones={0:[60,330,960,150]}),
 'norad':dict(cam=[[0,2.0],[10.833,2.1],[23.167,1.778]]),
 'who':dict(seg=[dict(t=0,tiles=[tile([80,205,450,886],[60,300,465,680]),tile([1475,205,1845,886],[555,300,465,680]),tile([440,870,1480,1020],[60,1050,960,160])]),dict(t=21.7,tiles=[tile([80,890,1180,980],[60,1010,960,90]),tile([1180,890,1840,980],[60,1110,960,100])])]),
 'sixty':dict(cam=[[0,1.778],[9.75,2.75,0,-.15]],seg=[dict(t=0,tiles=[tile([76,790,900,1010],LOW)]),dict(t=6.75,tiles=[tile([650,206,1270,980])]),dict(t=9.75,tiles=[AN()])]),
 'hold':dict(seg=[dict(t=0,tiles=[tile([1666,740,1874,990],[720,300,300,260])]),dict(t=7.4,tiles=[AN(0,0,1920,725),tile([82,735,1182,920],LOW)])]),
 'again':dict(z=1.778),
}}
for e in('e1','e2'):
    P=json.load(open(e+'/probe.json'));o={}
    for n,p in P.items():
        d=dict(OV[e].get(n,{}));ks=d.pop('kmax',None);zo=d.pop('zones',{});vy=d.pop('vy',{})
        if 'seg' not in d:
            R=[];cur=None
            for i,b in enumerate(p['b']):
                if b is None: cur=None;continue
                if cur and not(b[0]>cur[1][2] or b[2]<cur[1][0] or b[1]>cur[1][3] or b[3]<cur[1][1]): u=cur[1];cur[1]=[min(u[0],b[0]),min(u[1],b[1]),max(u[2],b[2]),max(u[3],b[3])]
                else: cur=[i/4,b];R.append(cur)
            d['seg']=[dict(t=0 if i==0 else max(0,t-.24),tiles=[tile([b[0]-14,b[1]-12,b[2]+14,b[3]+16],zo.get(i),ks,vy.get(i))]) for i,(t,b) in enumerate(R)]
        o[n]=d
    json.dump(o,open(e+'/lay.json','w'),indent=0)
