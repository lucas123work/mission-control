import {T,W,H,R,init,C,clamp,ss,type,width,V,draw,rng} from './core.js';
import {S} from './sea.js';
import './land.js';
import './war.js';
import './rec.js';
import './home.js';
const D=window.TIMING;window.S=S;
window.boot=async()=>{const u='data:font/woff2;base64,'+window.FONT;const f=new FontFace('Archivo',`url(${u})`,{weight:'100 900',stretch:'62% 125%'});await f.load();document.fonts.add(f);init();return D.shots.filter(s=>!S[s.name]).map(s=>s.name)};
let cur=null,inst=null;
const dispose=()=>{if(!inst)return;for(const s of inst.scenes)s.traverse(o=>{o.geometry&&!o.geometry.keep&&o.geometry.dispose();if(o.material)for(const m of [].concat(o.material)){m.dispose()}if(o.shadow&&o.shadow.map)o.shadow.dispose()});inst=null};
const NAME={A:'MACHINE A',B:'MACHINE B',E:'ELIO',O:'DUTY OFFICER',P:'THE PRESIDENT',M:'MARA'},COL={A:'#ffd08a',B:'#ff8f78',E:'#f3efe6',O:'#f3efe6',P:'#f3efe6',M:'#f3efe6'};
// shots that fade up / down instead of cutting: [in,out] seconds
const FD={phone:[.9,.12],title:[.1,.25],strait:[.7,0],water:[1.6,.5],patriot:[.5,.6],flash:[.3,.3],blackout:[.1,0],wargame:[.3,0],claude:[0,.9],sub:[.8,.8],norad:[.5,0],gap:[.5,.2],climb:[.4,0],waiting:[.8,0],who:[0,.7],five:[.5,.2],rewind:[0,.1],again:[.3,0],peace:[0,.8],point:[.6,.3],ask:[.5,.4],endcard:[.6,1.6]};
const pad=n=>String(n).padStart(2,'0');
window.clockAt=t=>clamp(t-D.T0,0,660);
window.frame=(t,q=.94)=>{let i=D.shots.findIndex(s=>t<s.end);if(i<0)i=D.shots.length-1;const sh=D.shots[i];
 if(cur!==i){dispose();cur=i;const s=new T.Scene(),cam=new T.PerspectiveCamera(45,W/H,.08,3000);const scenes=[s];const x={s,cam,scenes,name:sh.name,lines:sh.lines,D:sh.end-sh.start,L:k=>sh.lines[k].s-sh.start,E:k=>sh.lines[k].e-sh.start,sub:()=>{const q=new T.Scene();scenes.push(q);return q},env:lt=>D.env[clamp(Math.floor((sh.start+lt)*24),0,D.env.length-1)]||0,clock:lt=>clamp(sh.start+lt-D.T0,0,660)};inst={x,scenes,a:S[sh.name](x)}}
 const lt=t-sh.start,x=inst.x,P={scene:x.s,exp:1,bloom:.5,br:.75,ca:.0014,vig:1,flash:0,fade:1,tint:[1,1,1],sat:1.05,sh:[.0,.006,.016],heat:0,shake:0};
 x.cam.up.set(0,1,0);inst.a.u(lt,P);if(P.shake){const r=rng(Math.floor(t*24));x.cam.position.add(V((r()-.5),(r()-.5),(r()-.5)*.4).multiplyScalar(P.shake));x.cam.rotation.z+=(r()-.5)*P.shake*.02}x.cam.updateProjectionMatrix();x.cam.updateMatrixWorld();
 const g=R.g;g.clearRect(0,0,W,H);const fd=FD[sh.name]||[0,0];const fa=(fd[0]?clamp(lt/fd[0]):1)*(fd[1]?clamp((x.D-lt)/fd[1]):1);const F=P.fade*fa*fa*(3-2*fa);
 g.save();g.globalAlpha=1;inst.a.o&&inst.a.o(g,lt);g.restore();
 const plain=['title','promise','endcard','ask','point'].includes(sh.name);
 if(sh.tag!='-'){const a=clamp(lt*3-.1)*(fd[1]>.5?clamp((x.D-lt)/fd[1]):1);const gd=g.createRadialGradient(150,60,30,150,60,560);gd.addColorStop(0,'rgba(0,0,0,.55)');gd.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gd;g.fillRect(0,0,720,640);const col=sh.tag=='R'?C.ice:C.amber,lab=sh.tag=='R'?'RECORD':'FORECAST';g.save();g.globalAlpha=a;if(sh.tag=='R'){g.fillStyle=col;g.fillRect(80,74,24,24)}else{g.strokeStyle=col;g.lineWidth=5.5;g.beginPath();g.arc(92,86,10.5,0,7);g.stroke()}g.restore();type(g,lab,120,97,30,{b:800,c:col,a});type(g,sh.tagText,120+width(g,lab,30,{b:800})+20,97,30,{b:500,w:'normal',a:a*.9})}
 const ct=t-D.T0,cs=inst.a.clock?inst.a.clock(lt):(ct>=0&&ct<660&&!inst.a.noclock?ct:null);if(cs!=null){const rec=sh.tag=='R',a=(inst.a.clock?1:clamp(ct*1.5))*(rec?.62:1);const s=`${pad(Math.floor(cs/60))}:${pad(Math.floor(cs%60))}`;const gd=g.createRadialGradient(W-170,80,30,W-170,80,520);gd.addColorStop(0,'rgba(0,0,0,.5)');gd.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gd;g.fillRect(W-700,0,700,620);const pulse=1-ss(0,.5,cs%1),c=rec?'#f3efe6':cs>600?'#ff4a36':'#ffd9a8';g.save();g.globalAlpha=a*(.35+.65*pulse);g.fillStyle='#ff4a36';g.beginPath();g.arc(W-292,85,8,0,7);g.fill();g.restore();[...s].forEach((ch,k)=>type(g,ch,W-262+[20,58,90,122,160][k],103,56,{b:800,c,a,al:'center'}))}
 const ln=x.lines.find(l=>l.who!='N'&&lt>=l.s-sh.start-.02&&lt<Math.min(x.D,l.e-sh.start+.35));if(ln&&!inst.a.nosub){const a=clamp((lt-(ln.s-sh.start))*9+.2)*clamp((ln.e-sh.start+.35-lt)*6),y=H-86,nm=NAME[ln.who],w1=width(g,nm,24,{b:800}),w2=width(g,ln.text,38,{b:600,w:'normal'}),tw=w1+22+w2,x0=W/2-tw/2;g.save();g.globalAlpha=a*.62;g.fillStyle='#03060a';g.beginPath();g.roundRect(x0-30,y-48,tw+60,74,6);g.fill();g.restore();type(g,nm,x0,y,24,{b:800,c:COL[ln.who],a,sh:0});type(g,ln.text,x0+w1+22,y+1,38,{b:600,w:'normal',a,sh:0})}
 R.tex.needsUpdate=true;R.bloom.strength=P.bloom;R.bloom.threshold=P.br;const f=R.fin.uniforms;f.time.value=(t*24%997)*.173;f.exp.value=P.exp;f.ca.value=P.ca;f.vig.value=P.vig;f.flash.value=P.flash;f.fade.value=F;f.sat.value=P.sat;f.heat.value=P.heat;f.tint.value.set(...P.tint);f.sh.value.set(...P.sh);
 draw(P.scene,x.cam,P);return R.r.domElement.toDataURL('image/jpeg',q)};
