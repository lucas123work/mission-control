import {T,V,rng,clamp,lerp,mergeGeometries} from './core.js';
import {human} from './people.js';
const SK=['#c08a66','#8a5a3c','#d9ab86','#6b4630','#b98567','#e0b592'],HR=['#201813','#2c1d14','#15110e','#4a3526','#5a4a3c'];let n=0;
export const people=[];
export const reset=()=>{people.length=0;n=0};
// same call as the old mannequin, new person: face, hair, hands, clothes in the old colour
export function person(m,o={}){const c=m.color||new T.Color('#333'),lum=c.r*.3+c.g*.6+c.b*.1,flat=m.isMeshBasicMaterial||m.transparent||lum<.0035;const i=n++;
 const g=human({mat:m,collar:'#'+c.clone().multiplyScalar(.7).getHexString(),legs:'#'+c.clone().multiplyScalar(.35).lerp(new T.Color('#12161a'),.5).getHexString(),skin:SK[(i*5+(o.hair?0:1))%6],hair:HR[(i*3)%5],sit:o.sit,cut:o.man?'part':o.hair?(o.bun?'part':'long'):(i%2?'part':'short'),bun:!!o.bun});
 if(flat)g.traverse(q=>{if(q.isMesh)q.material=m});
 g.L=g.AL;g.R=g.AR;const A=(a,sx,u,b)=>{a.rotation.set(u,0,sx*.1);a.fore.rotation.set(b,0,0)};A(g.L,-1,o.lu??(o.sit?-.7:.05),o.lb??(o.sit?-.9:-.15));A(g.R,1,o.ru??(o.sit?-.7:.05),o.rb??(o.sit?-.9:-.15));
 g.seed=i;if(!flat)people.push(g);return g}
let FG;export function figGeo(){if(FG)return FG;const a=[],add=(g,x,y,z,rz=0,rx=0)=>{g.rotateZ(rz);g.rotateX(rx);g.translate(x,y,z);a.push(g.index?g:g)};
 const t=new T.LatheGeometry(new T.SplineCurve([[.0,.62],[.165,.63],[.17,.8],[.15,1.02],[.175,1.24],[.185,1.36],[.15,1.44],[.07,1.485],[.05,1.52],[0,1.55]].map(p=>new T.Vector2(...p))).getPoints(18),16);t.scale(1.15,1,.75);a.push(t);
 const h=new T.SphereGeometry(.105,14,12);h.scale(.82,1.16,.98);add(h,0,1.64,.012);const hr=new T.SphereGeometry(.112,14,8,0,7,0,1.5);hr.scale(.86,1.12,1);add(hr,0,1.655,-.004,0,-.2);
 for(const k of[-1,1]){add(new T.CapsuleGeometry(.048,.46,4,8),k*.235,1.13,.0,k*.07);add(new T.CapsuleGeometry(.074,.66,4,8),k*.088,.42,0);const s=new T.SphereGeometry(.06,8,6);s.scale(.8,.6,1.7);add(s,k*.09,.035,.045)}
 FG=mergeGeometries(a.map(g=>{const q=g.toNonIndexed();return q}));FG.keep=true;return FG}
export function crowd(n,mat){const m=new T.InstancedMesh(figGeo(),mat,n);m.frustumCulled=false;m.castShadow=true;m.o=new T.Object3D();m.put=(i,x,y,z,s=1,col,ry=0)=>{const o=m.o;o.position.set(x,y,z);o.rotation.set(0,ry,0);o.scale.setScalar(Math.max(s,.0001));o.updateMatrix();m.setMatrixAt(i,o.matrix);if(col)m.setColorAt(i,col)};m.done=()=>{m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true};return m}
