# writes each film's main for the tall frame from the wide film's main
import re
A=open('../film1b/main.js').read();B=open('../film2/main.js').read()
FR='''
let cur=null,inst=null;
const make=(i)=>{dispose();RESET;cur=i;const sh=D.shots[i];MAKE};
const probeCv=()=>{const c=document.createElement('canvas');c.width=W/4;c.height=H/4;const g=c.getContext('2d',{willReadFrequently:true});patchG(g);g.wide(true);return g};
const step=(lt,P)=>{const x=inst.x,L=lay(x.name,lt);x.cam.up.set(0,1,0);inst.a.u(lt,P);IDLE return camera(x.cam,L)};
const PP=(x)=>({PDEF});
// lettering box every quarter second, and the times where the camera cuts
window.probe=(name)=>{const i=D.shots.findIndex(s=>s.name==name),sh=D.shots[i];make(i);const g=probeCv();g.skip=true;const G=R.g;R.g=g;R.M=[1,0,0];const B=[],cuts=[];const n=Math.round((sh.end-sh.start)*24);let pp=null,pd=null,pv=0;const d3=V(0,0,0);for(let k=0;k<n;k++){const lt=(k+.5)/24,P=PP(inst.x),re=step(lt,P),c=inst.x.cam;c.getWorldDirection(d3);if(pp){const v=pp.distanceTo(c.position),an=pd.angleTo(d3);if((v>.12*(1+pp.length()*.1)&&v>pv*6+.05)||an>.12)cuts.push(+(k/24).toFixed(3));pv=v}pp=c.position.clone();pd=d3.clone();if(k%6==0){g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,W/4,H/4);g.setTransform(.25,0,0,.25,0,0);g.save();inst.a.o&&inst.a.o(g,lt);g.restore();const d=g.getImageData(0,0,W/4,H/4).data;const b=[1e9,1e9,-1,-1];for(let y=0;y<H/4;y++)for(let q=0;q<W/4;q++)if(d[(y*480+q)*4+3]>110){b[0]=Math.min(b[0],q*4);b[2]=Math.max(b[2],q*4+4);b[1]=Math.min(b[1],y*4);b[3]=Math.max(b[3],y*4+4)}B.push(b[2]<0?null:b)}re()}R.g=G;return{b:B,cuts,D:sh.end-sh.start}};
const AN=[1,(VW-W)/2,(VH-H)/2];
const fit=(b,z,km,vy)=>{const k=Math.min(z[2]/(b[2]-b[0]),z[3]/(b[3]-b[1]),km||1.35),ch=(b[3]-b[1])*k,cy=vy??(b[1]+b[3])/2/H;return[k,z[0]+z[2]/2-(b[0]+b[2])/2*k,z[1]+(z[3]-ch)*clamp(cy)-b[1]*k]};
const segAt=(L,lt)=>{let s=null;for(const q of L.seg||[])if(lt>=q.t-1e-3)s=q;return s};
window.draw1=(t,o={})=>{let i=D.shots.findIndex(s=>t<s.end);if(i<0)i=D.shots.length-1;const sh=D.shots[i];if(cur!==i)make(i);
 const lt=t-sh.start,x=inst.x,P=PP(x),L=lay(sh.name,lt),re=step(lt,P);const g=R.g;g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,VW,VH);
 const pt=partAt(t),S0=t-pt.a<sh.end-sh.start&&sh.start==pt.a,S1=sh.end==pt.b;FADE
 if(!o.bare){const sg=segAt(L,lt),TL=L.raw?[{raw:1}]:sg?sg.tiles:[];const hk=L.hk===1?1:ss(3.0,3.5,t-pt.a);if(hk>0&&!L.no){if(sg&&sg.bg){g.fillStyle=sg.bg;g.fillRect(0,0,VW,VH)}for(const q of TL){const M=R.M=q.b&&!q.raw?fit(q.b,q.zone||[60,300,960,900],q.kmax,q.vy):AN;g.save();g.setTransform(M[0],0,0,M[0],M[1],M[2]);const c=q.clip||q.b;if(c){g.beginPath();g.rect(c[0],c[1],c[2]-c[0],c[3]-c[1]);g.clip()}g.wide(true);inst.a.o&&inst.a.o(g,lt);g.wide(false);g.restore()}}g.setTransform(1,0,0,1,0,0);if(hk<1&&hk>0){g.save();g.globalCompositeOperation='destination-in';g.fillStyle=`rgba(0,0,0,${hk})`;g.fillRect(0,0,VW,VH);g.restore()}
  if(!o.nohud){g.save();g.globalCompositeOperation='destination-over';backdrop(g,t);g.restore();if(L.top)topShade(g);CLOCK header(g,t,sh,cs,sh.tag=='R');hook(g,t);caption(g,t)}}
 FIN draw(P.scene,x.cam,P);re()};
const RWP=RWPLAN;
window.frame=(t,q=.94)=>{const s=D.shots.find(s=>t<s.end);if(s&&s.name=='rewind')return rew(t,s,q);draw1(t);return R.r.domElement.toDataURL('image/jpeg',q)};
let still=null;window.tail=(i,k,q=.94)=>{if(still!==i){draw1(PARTS[i].b-(TAILB[PARTS[i].n]||.35),{bare:1});const c=window.STILL=document.createElement('canvas');c.width=VW/12;c.height=VH/12;const a=c.getContext('2d');a.filter='blur(1.5px)';a.drawImage(R.r.domElement,0,0,c.width,c.height);still=i}
 const c=window.TC||(window.TC=document.createElement('canvas'));c.width=VW;c.height=VH;const g=c.getContext('2d');g.imageSmoothingQuality='high';tail(g,STILL,i,k);return c.toDataURL('image/jpeg',q)};
'''
RW='''
// the rewind: this film's own shots run backwards on a tape that slows to a stop
const PLAN=[['waiting',.80,10,5],['climb',.90,11,5],['climb',.45,11,5],['notice',.6,10,5],['blackout',.75,11,5],['bridge',.6,11,4],['water',.7,11,4],['answer',.93,12,4],['answer',.55,12,4],['strike',.80,0,3.2],['deck',.93,22,1.2]];
let rwc=null,rwp=null;const rew=(t,s,q)=>{const n=Math.round((s.end-s.start)*24),k=Math.min(n-1,Math.round((t-s.start)*24-.1));if(!rwc){rwc=document.createElement('canvas');rwc.width=VW;rwc.height=VH;rwp=document.createElement('canvas');rwp.width=VW;rwp.height=VH;const u=PLAN.reduce((a,p)=>a+p[2],0);PLAN[9][2]=n-u}
 let j=k,i=0;while(j>=PLAN[i][2]&&i<PLAN.length-1){j-=PLAN[i][2];i++}const[nm,f,c,st]=PLAN[i],ez=nm=='strike'||nm=='deck',src=D.shots.find(z=>z.name==nm);let pos=0;for(let a=0;a<=j;a++)pos+=ez?st*(1-.65*a/(c-1)):st;const L=Math.floor((src.end-src.start)*24),tt=src.start+Math.max(0,f*L-pos)/24;draw1(tt,{nohud:1,bare:1});
 const g=rwc.getContext('2d');if(i>0&&j<4){g.globalAlpha=1;if(j==0)rwp.getContext('2d').drawImage(rwc,0,0);g.drawImage(rwp,0,0);g.globalAlpha=(j+1)/5}g.drawImage(R.r.domElement,0,0);g.globalAlpha=1;
 const am=Math.pow(1-k/n,.8),o=window.RO||(window.RO=document.createElement('canvas'));o.width=VW;o.height=VH;const h=o.getContext('2d');h.filter=`grayscale(${.35*am})`;h.drawImage(rwc,0,0);h.filter='none';const bd=((k*37)%(VH+240))-120;for(let y=Math.max(0,bd);y<Math.min(VH,bd+90);y+=3)h.drawImage(rwc,0,y,VW,3,Math.round(14*am*Math.sin(y*.35+k)),y,VW,3);h.fillStyle=`rgba(0,0,0,${.13*am})`;for(let y=0;y<VH;y+=4)h.fillRect(0,y,VW,2);
 const G=R.g;G.setTransform(1,0,0,1,0,0);G.clearRect(0,0,VW,VH);backdrop(G,t);header(G,t,{tag:'-'},clockAt(tt),false);caption(G,t);h.drawImage(R.cv,0,0);return o.toDataURL('image/jpeg',q)};
'''
def common(s,imp):
    s=re.sub(r"import \{[^}]*\} from './core.js';","import {T,W,H,VW,VH,R,init,C,clamp,ss,type,width,V,draw,rng} from './core.js';\nimport {PARTS,partAt,patchG,lay,camera,backdrop,topShade,header,hook,caption,tail} from './vert.js';",s,1)
    return s.replace("init();return","init();patchG(R.g);return",1)
# film 2
hd=B[:B.index('let cur=null')];disp=re.search(r"const dispose=.*",B)[0];fd=re.search(r"const FD=.*",B)[0]
b=common(hd,0)+disp+'\n'+fd+"\nwindow.clockAt=t=>clamp(t-D.T0,0,660);\nconst TAILB={};"
mk=re.search(r"const s=new T\.Scene\(\),cam=.*?inst=\{x,scenes,a:S\[sh\.name\]\(x\)\}",B)[0]
f=FR.replace('RESET;','').replace('MAKE',mk).replace('IDLE ',"if(P.shake){const r=rng(Math.floor((lt+D.shots[cur].start)*24));x.cam.position.add(V((r()-.5),(r()-.5),(r()-.5)*.4).multiplyScalar(P.shake));x.cam.rotation.z+=(r()-.5)*P.shake*.02}")
f=f.replace('PDEF',re.search(r"P=\{(scene:.*?shake:0)\}",B)[1])
f=f.replace('FADE',"const fd=FD[sh.name]||[0,0],f0=S0||o.nohud?0:fd[0],f1=S1||o.nohud?0:fd[1],fa=(f0?clamp(lt/f0):1)*(f1?clamp((x.D-lt)/f1):1),F=(S0||S1?Math.max(P.fade,S0?.9:0):P.fade)*fa*fa*(3-2*fa);")
f=f.replace('CLOCK',"const ct=t-D.T0,cs=inst.a.clock?inst.a.clock(lt):(ct>=0&&ct<660&&!inst.a.noclock?ct:null);")
f=f.replace('FIN',re.search(r"R\.tex\.needsUpdate=true;R\.bloom.*?P\.sh\);",B)[0]).replace('const RWP=RWPLAN;',RW)
open('e2/main.js','w').write(b+f)
# film 1
hd=A[:A.index('let cur=null')];disp=re.search(r"const dispose=.*",A)[0]
a=common(hd,0)+disp+"\nconst TAILB={};\n"
mk=re.search(r"const s=new T\.Scene\(\),cam=.*?inst=\{x,scenes,a:S\[sh\.name\]\(x\)\}",A)[0].replace("x={s,cam,","x={s,cam,name:sh.name,")
f=FR.replace('RESET','reset()').replace('MAKE',mk).replace('IDLE ',"for(const p of people)p.idle(lt+D.shots[cur].start,p.seed);").replace('PDEF',re.search(r"P=\{(scene:.*?tint:null)\}",A)[1])
f=f.replace('FADE',"const F=P.fade*(S0?1:clamp(lt*5+.15))*(S1?1:clamp((x.D-lt)*7));").replace('CLOCK','const cs=null;')
fin=re.search(r"R\.tex\.needsUpdate=true;.*?\(P\.tint\|\|\[1,1,1\]\)\);",A)[0];fin=re.sub(r"f\.fade\.value=.*?;","f.fade.value=F;",fin)
f=f.replace('FIN',fin).replace('const RWP=RWPLAN;','const rew=null;')
open('e1/main.js','w').write(a+f)

for f in('e1/shots1.js','e2/rec.js','e1/shots2.js'):
    q=open(f).read()
    if f.endswith('shots2.js'):
        if 'VERT' not in q:
            q=q.replace("const TX=['SEE THE HARM','CATCH CHEATS','HAVE ANOTHER WAY']","const TX=[['SEE','THE HARM'],['CATCH','CHEATS'],['ANOTHER','WAY']]/*VERT*/")
            q=q.replace("rise(g,TX[i],p[0],p[1]+88,44,(t-at[i])/.4,{al:'center',b:800,a:i==0?1-.3*f:1-.75*f})","TX[i].forEach((w,z)=>rise(g,w,p[0],p[1]+62+z*46,42,(t-at[i])/.4,{al:'center',b:800,a:i==0?1-.3*f:1-.75*f}))")
            open(f,'w').write(q)
        continue
    q=q.replace("u=uv*2.-1.;u.x*=1.7778;","u=uv*2.-1.;u.y*=1.7778;")
    if 'S.sight' in q and 'VERT' not in q:
        def r(a,b):
            global q
            assert a in q,a; q=q.replace(a,b)
        r("p.font='italic 58px","p.font='italic 38px");r("p.fillText(l,W/2,300+i*125)","p.fillText(l,W/2,270+i*78)")
        r("lo=mk(150),mid=mk(420),bl=mk(W,'blur(9px)')","lo=mk(210),mid=mk(560),bl=mk(W,'blur(6px)')/*VERT*/")
        r("W/2,H/2,300,W/2,H/2,640+20*Math.sin(t*2)","W/2,H/2-90,150,W/2,H/2-90,330+10*Math.sin(t*2)")
        i=q.index("g.fillStyle='rgba(0,0,0,.28)';g.fillRect(0,0,W,150)");j=q.index("}}};",q.index("'27 OF 32'"))
        q=q[:i]+"""g.setTransform(1,0,0,1,0,0);['Illustration. The implant gives back useful sight,','not natural sight.'].forEach((s,i)=>type(g,s,70,276+i*32,24,{b:600,w:'normal'}));
    if(t>l1){g.fillStyle='rgba(12,10,8,.72)';g.beginPath();g.roundRect(70,1000,940,210,10);g.fill();for(let i=0;i<32;i++){const k=out((t-l1-.8-i*.04)*3);g.save();g.globalAlpha=clamp(k);g.fillStyle=i<27?C.ink:'rgba(243,239,230,.25)';g.beginPath();g.arc(118+(i%16)*28,1078+Math.floor(i/16)*50,10*k,0,7);g.fill();g.restore()}if(t>l1+1.5)type(g,'27 of 32',985,1130,84,{al:'right',b:900,a:(t-l1-1.5)*3})}"""+q[j:]
    open(f,'w').write(q)
