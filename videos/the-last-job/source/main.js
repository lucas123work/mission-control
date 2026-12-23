import {T,W,H,R,init,C,clamp,ss,type,V,draw} from './core.js';
import {S,mark} from './shots1.js';
import './shots2.js';
import {people,reset} from './person.js';
const D=window.TIMING;const CACHE={};
window.S=S;
window.boot=async()=>{const u='data:font/woff2;base64,'+window.FONT;const f=new FontFace('Archivo',`url(${u})`,{weight:'100 900',stretch:'62% 125%'});await f.load();document.fonts.add(f);init();return D.shots.map(s=>[s.name,!!S[s.name]])};
let cur=null,inst=null;
const dispose=()=>{if(!inst)return;for(const s of inst.scenes)s.traverse(o=>{o.geometry&&!o.geometry.keep&&o.geometry.dispose();if(o.material){for(const m of [].concat(o.material)){m.map&&m.map.dispose();m.dispose()}}if(o.shadow&&o.shadow.map)o.shadow.dispose()});inst=null};
window.frame=(t,q=.93)=>{let i=D.shots.findIndex(s=>t<s.end);if(i<0)i=D.shots.length-1;const sh=D.shots[i];
 if(cur!==i){dispose();reset();cur=i;const s=new T.Scene(),cam=new T.PerspectiveCamera(45,W/H,.05,2000);const scenes=[s];const x={s,cam,scenes,D:sh.end-sh.start,L:k=>sh.lines[k].s-sh.start,E:k=>sh.lines[k].e-sh.start,sub:()=>{const q={s:new T.Scene()};scenes.push(q.s);return q},env:lt=>D.env[clamp(Math.floor((sh.start+lt)*24),0,D.env.length-1)]||0};inst={x,scenes,a:S[sh.name](x)}}
 const lt=t-sh.start,x=inst.x,P={scene:x.s,exp:1,bloom:.6,br:.8,sat:1.05,sh:[.0,.004,.010],heat:0,shake:0,ca:.0016,vig:1,flash:0,fade:1,tint:null};
 x.cam.up.set(0,1,0);inst.a.u(lt,P);for(const p of people)p.idle(t,p.seed);x.cam.updateProjectionMatrix();x.cam.updateMatrixWorld();
 const g=R.g;g.clearRect(0,0,W,H);const SC={tower:.7,shared:.85,geneva:.7,bugs:.6,switchboard:.6,blackout:.75,crowd:.3,bug27:.4}[sh.name];if(SC){const q=g.createLinearGradient(0,560,0,H);q.addColorStop(0,'rgba(3,5,8,0)');q.addColorStop(1,`rgba(3,5,8,${SC})`);g.fillStyle=q;g.fillRect(0,560,W,H-560)} inst.a.o&&inst.a.o(g,lt);
 if(sh.tag!='-'&&!['act2','act3','redline','title'].includes(sh.name)){const a=clamp(lt*3-.2);const gd=g.createRadialGradient(150,60,30,150,60,600);gd.addColorStop(0,'rgba(0,0,0,.6)');gd.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gd;g.fillRect(0,0,760,670);g.save();g.globalAlpha=a;mark(g,92,86,12,sh.tag,a);const col=sh.tag=='R'?C.ice:C.amber;const lab=sh.tag=='R'?'RECORD':'FORECAST';type(g,lab,120,97,30,{b:800,c:col,a});g.fontStretch='expanded';g.font='800 30px Archivo';const w=g.measureText(lab).width;type(g,sh.tagText,120+w+22,97,30,{b:500,w:'normal',c:C.ink,a:a*.85});g.restore()}
 R.tex.needsUpdate=true;P.bloom*=.8;if(P.streak==null)P.streak=.22;R.bloom.strength=P.bloom;R.bloom.threshold=P.br;const f=R.fin.uniforms;f.time.value=(t*24%997)*.173;f.exp.value=P.exp;f.ca.value=P.ca;f.vig.value=P.vig;f.flash.value=P.flash;f.fade.value=P.fade*clamp(lt*5+.15)*clamp((x.D-lt)*7+.0)*(t<.5?t*2:1);f.sat.value=P.sat;f.heat.value=0;f.sh.value.set(...P.sh);f.tint.value.set(...(P.tint||[1,1,1]));draw(P.scene,x.cam,P);return R.r.domElement.toDataURL('image/jpeg',q)};
