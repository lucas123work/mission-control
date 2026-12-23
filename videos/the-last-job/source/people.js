import {T,std,mesh,box,glow,V,clamp,ss,nz,rng,mergeGeometries} from './core.js';
const g2=(a,s)=>Math.exp(-(a*a)/(s*s));
// a sculpted head: direction -> point; "off" grows a shell over it for hair, beard and caps
const headPt=(d)=>{const{x,y,z}=d;let X=x*.080*(1-.20*ss(0,-1,y))*(1+.03*g2(y-.2,.3)),Y=y*.120,Z=z*(z<0?.108:.094)*(1+.05*clamp(y)*(z<0?1:0));
 if(z<0)Z*=1-.18*ss(-.3,-1,y);
 if(z>0){const f=ss(0,.35,z),ax=Math.abs(X);Z+=f*(.005*g2(Y-.031,.012)*g2(X,.05)-.0115*g2(ax-.030,.0155)*g2(Y-.011,.0125)+.005*g2(ax-.046,.018)*g2(Y+.016,.018)-.004*g2(ax-.046,.014)*g2(Y+.055,.02));
  const np=Y>-.026?clamp((.026-Y)/.052):clamp(1-(-.026-Y)/.0085);Z+=f*.0235*np*g2(X,.0085+.0055*np)+f*.0075*g2(ax-.0125,.0062)*g2(Y+.0235,.0062);
  Z+=f*(.0055*g2(X,.024)*g2(Y+.0475,.006)+.0055*g2(X,.021)*g2(Y+.0585,.006)-.0045*g2(X,.026)*g2(Y+.0532,.0028)-.003*g2(X,.03)*g2(Y+.071,.007)+.009*g2(X,.02)*g2(Y+.092,.015));}
 return[X,Y,Z]};
const headGeo=(off,ws=84,hs=70)=>{const g=new T.SphereGeometry(1,ws,hs),p=g.attributes.position,d=V();for(let i=0;i<p.count;i++){d.set(p.getX(i),p.getY(i),p.getZ(i));const q=headPt(d);if(off){const o=off(d,q);q[0]+=d.x*o;q[1]+=d.y*o;q[2]+=d.z*o}p.setXYZ(i,...q)}g.computeVertexNormals();
 // weld the seam normal
 const n=g.attributes.normal;for(let j=0;j<=hs;j++){const a=j*(ws+1),b=a+ws;const v=V(n.getX(a)+n.getX(b),n.getY(a)+n.getY(b),n.getZ(a)+n.getZ(b)).normalize();n.setXYZ(a,v.x,v.y,v.z);n.setXYZ(b,v.x,v.y,v.z)}g.keep=true;return g};
const wob=(d,k)=>Math.sin(d.x*k+d.y*k*.7)*.5+Math.sin(d.z*k*1.3-d.y*k*.4)*.5;
const line=(d,q)=>{const a=Math.atan2(Math.abs(q[0])/.08,q[2]/.095);return a<.95?.062-.012*a*a:a<1.35?.062-.011-.06*(a-.95)/.4*1.0:a<1.75?-.012:-.045};
const G={};const get=(k,f)=>G[k]||(G[k]=f());
const HAIR={short:()=>headGeo((d,q)=>{const e=(q[1]-line(d,q))/.012;return e<0?-.012:Math.min(1,e)*(.0085+.0025*wob(d,34)+.004*clamp(d.y)+ (d.z>0?.004*clamp(d.y*1.3-.6):0))}),
 long:()=>headGeo((d,q)=>{const a=Math.atan2(Math.abs(q[0])/.08,q[2]/.095);const l=a<.62?.058:a<1.05?.058-.19*(a-.62)/.43:-.2;const e=(q[1]-l)/.01;return e<0?-.012:Math.min(1,e)*(.012+.002*wob(d,40)+.018*ss(.3,-1,d.y)*ss(1,2.2,a))}),
 part:()=>headGeo((d,q)=>{const s=clamp(1-Math.abs(d.x-.28)*16)*clamp(d.z+.4)*(d.y>.4?1:0);const e=(q[1]-line(d,q)+.004)/.012;return e<0?-.012:Math.min(1,e)*(.012+.0015*wob(d,46)+.006*clamp(d.y)-.007*s)})};
const BEARD=()=>headGeo((d,q)=>{if(d.z<-.12)return-.012;const ax=Math.abs(q[0]);const top=-.030-.35*Math.max(0,.03-ax)*0+(ax>.05?(ax-.05)*2.6:0);const mouth=g2(q[0],.020)*g2(q[1]+.0535,.0075);const e=(top-q[1])/.01;if(e<0)return-.012;return Math.min(1,e)*(.0105+.003*wob(d,60)+.012*g2(q[0],.03)*ss(-.06,-.1,q[1]))*(1-1.3*mouth)});
const STUB=()=>headGeo((d,q)=>{const e=(-.036-q[1]+(Math.abs(q[0])>.05?(Math.abs(q[0])-.05)*2:0))/.01;return d.z<-.1||e<0?-.012:Math.min(1,e)*.0012*(1-2*g2(q[0],.022)*g2(q[1]+.0535,.008))});
const CAP=()=>headGeo((d,q)=>{const e=(q[1]-(.050-.02*clamp(-d.z)))/.004;return e<0?-.012:Math.min(1,e)*(.013+.007*clamp(d.y))});
const cap=(r0,r1,l)=>get(['c',r0,r1,l].join(),()=>{const p=[];for(let i=0;i<=8;i++){const a=i/8*Math.PI/2;p.push(new T.Vector2(Math.sin(a)*r1,-l-Math.cos(a)*r1*.9))}for(let i=0;i<=8;i++){const a=i/8*Math.PI/2;p.push(new T.Vector2(Math.cos(a)*r0,Math.sin(a)*r0*.9))}const g=new T.LatheGeometry(p,20);g.keep=true;return g});
const HAND=s=>get('h'+s,()=>{const a=[],c=(r,l,x,y,z,rx,rz)=>{const g=new T.CapsuleGeometry(r,l,4,8);g.translate(0,-l/2,0);g.rotateX(rx);g.rotateZ(rz);g.translate(x,y,z);a.push(g)};const p=new T.SphereGeometry(.04,14,12);p.scale(.42,1.05,.85);a.push(p);for(let i=0;i<4;i++){const z=.026-i*.0165;c(.0082,.034,0,-.032,z,(i-1.5)*.04,-.18*s);c(.0076,.026,-.007*s,-.066,z+(i-1.5)*-.001,0,-.55*s)}c(.0095,.034,-.006*s,-.004,.032,-.75,-.25*s);const g=mergeGeometries(a);g.keep=true;return g});
const lathe=(k,p,sx,sz)=>get(k,()=>{const q=new T.LatheGeometry(new T.SplineCurve(p.map(a=>new T.Vector2(...a))).getPoints(40),36);q.scale(sx,1,sz);const v=q.attributes.position;for(let i=0;i<v.count;i++){const y=v.getY(i),x=v.getX(i);if(y>.42)v.setZ(i,v.getZ(i)-.02*ss(.42,.7,y));v.setY(i,y-.0)}q.computeVertexNormals();q.keep=true;return q});
export function human(o={}){const g=new T.Group(),M=(c,x={})=>std(c,{roughness:.85,...x});const skin=M(o.skin||'#b98567',{roughness:.58}),coat=o.mat||M(o.coat||'#2b3a45'),leg=M(o.legs||'#1b2126'),hr=M(o.hair||'#201813',{roughness:.65});
 const hip=o.sit?.5:.92,up=new T.Group();up.position.y=hip;g.add(up);g.up=up;
 up.add(mesh(lathe('coat',[[.185,-.26],[.18,-.1],[.166,.06],[.156,.2],[.172,.36],[.186,.47],[.172,.545],[.12,.595],[.078,.625],[.066,.66]],1.16,.80),coat));
 const col=mesh(get('col',()=>{const q=new T.CylinderGeometry(.064,.083,.06,28,1,true,.35,5.58);q.keep=true;return q}),M(o.collar||o.coat||'#2b3a45',{side:T.DoubleSide}),0,.655,-.012);col.rotation.x=.12;up.add(col);
 const dark=M('#0f1214');if(o.zip!==false){const z=box(.008,.62,.006,dark,0,.24,.146);z.rotation.x=.015;up.add(z);z.visible=false}
 if(o.vest){const v=mesh(lathe('vest',[[.17,.02],[.186,.05],[.19,.2],[.202,.36],[.205,.46],[.185,.52],[.14,.56]],1.17,.92),M(o.vest,{roughness:.75}));up.add(v);for(const y of[.14,.32]){const b=mesh(lathe('band'+y,[[.193+y*.05,y-.018],[.198+y*.05,y],[.193+y*.05,y+.018]],1.17,.93),M('#d8d4c4',{roughness:.4}));up.add(b)}}
 up.add(mesh(get('neck',()=>{const q=new T.CylinderGeometry(.045,.055,.14,20);q.keep=true;return q}),skin,0,.69,-.012));
 const hd=new T.Group();hd.position.set(0,.80,.01);up.add(hd);g.head=hd;hd.add(mesh(get('head',()=>headGeo()),skin));
 for(const k of[-1,1]){const e=mesh(get('ear',()=>{const q=new T.SphereGeometry(.02,12,10);q.scale(.38,1.3,.8);q.keep=true;return q}),skin,k*.080,-.006,-.012);e.rotation.y=k*.35;hd.add(e)}
 const iris=M(o.eye||'#2a1c12',{roughness:.12}),wh=M('#cfc8bb',{roughness:.25});g.lids=[];for(const k of[-1,1]){const e=new T.Group();e.position.set(k*.030,.0105,.0745);hd.add(e);e.add(mesh(get('eb',()=>{const q=new T.SphereGeometry(.0128,18,14);q.keep=true;return q}),wh));const ir=mesh(get('ir',()=>{const q=new T.SphereGeometry(.0085,14,12);q.scale(1,1,.55);q.keep=true;return q}),iris,0,0,.0093);e.add(ir);const l=mesh(get('lid',()=>{const q=new T.SphereGeometry(.0141,20,10,0,7,0,1.5);q.keep=true;return q}),skin);l.rotation.x=-.12;e.add(l);const lo=mesh(G.lid,skin);lo.rotation.x=Math.PI-.62;e.add(lo);g.lids.push(l,ir);
  const b=mesh(get('br'+k,()=>{const c=new T.CatmullRomCurve3([V(-k*.016,-.001,.002),V(0,.004,.003),V(k*.018,-.003,-.009)]);const q=new T.TubeGeometry(c,10,.0032,6);q.keep=true;return q}),M(o.brow||o.beard||o.hair||'#201813'),0,.0215,.0135);e.add(b)}
 g.eyes=(x,y)=>{for(let i=1;i<4;i+=2)g.lids[i].position.set(x*.004,y*.003,.0093)};g.blink=k=>{g.lids[0].rotation.x=g.lids[2].rotation.x=-.12+(o.sleepy||0)+k*1.25};g.blink(0);
 if(o.cap){hd.add(mesh(get('cap',CAP),M(o.cap)));const b=mesh(get('brim',()=>{const q=new T.CylinderGeometry(.078,.082,.006,28,1,false,-1.35,2.7);q.scale(1,1,1.05);q.keep=true;return q}),M(o.cap),0,.052,.055);b.rotation.x=.16;if(o.brim!==false)hd.add(b);if(o.badge)hd.add(mesh(new T.SphereGeometry(.012,10,8),M(o.badge,{metalness:.9,roughness:.3}),0,.078,.104))}
 if(!o.bald)hd.add(mesh(get('hr'+(o.cut||(o.longhair?'long':'short'))+(o.cap?'c':''),()=>{const f=HAIR[o.cut||(o.longhair?'long':'short')];return f()}),hr));if(o.cap)hd.children[hd.children.length-1].scale.set(.985,.93,.985);
 if(o.bun)hd.add(mesh(get('bun',()=>{const q=new T.SphereGeometry(.043,18,14);q.keep=true;return q}),hr,0,.045,-.118));if(o.longhair){const t=mesh(cap(.056,.02,.12),hr,0,-.075,-.085);t.scale.set(1.35,1,.62);hd.add(t)}
 if(o.beard)hd.add(mesh(get('beard',BEARD),M(o.beard)));if(o.stubble)hd.add(mesh(get('stub',STUB),M(o.stubble)));
 if(o.headset){const h=mesh(new T.TorusGeometry(.099,.006,8,30,Math.PI),dark,0,.012,-.01);hd.add(h);for(const k of[-1,1]){const c=mesh(new T.CylinderGeometry(.03,.03,.022,18),dark,k*.095,-.004,-.01);c.rotation.z=Math.PI/2;hd.add(c)}const mc=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([V(.095,-.02,0),V(.08,-.06,.06),V(.03,-.066,.105)]),14,.0035,6),dark);hd.add(mc)}
 const lim=(par,x,y,r0,r1,r2,l1,l2,m1,m2,end)=>{const a=new T.Group();a.position.set(x,y,0);a.add(mesh(cap(r0,r1,l1),m1));const f=new T.Group();f.position.y=-l1;f.add(mesh(cap(r1,r2,l2),m2));f.add(end);a.add(f);a.fore=f;a.end=end;par.add(a);return a};
 const sh=()=>mesh(get('shoe',()=>{const q=new T.SphereGeometry(.06,16,12);q.scale(.75,.6,1.7);q.keep=true;return q}),M('#0f1113'),0,-.43,.045);
 g.LL=lim(g,-.088,hip,.09,.066,.052,.42,.40,leg,leg,sh());g.LR=lim(g,.088,hip,.09,.066,.052,.42,.40,leg,leg,sh());
 const hnd=s=>{const h=mesh(HAND(s),skin,0,-.31,0);return h};
 g.AL=lim(up,-.196,.505,.070,.050,.040,.28,.24,coat,coat,hnd(-1));g.AR=lim(up,.196,.505,.070,.050,.040,.28,.24,coat,coat,hnd(1));
 if(o.sit)for(const a of[g.LL,g.LR]){a.rotation.x=-1.5;a.fore.rotation.x=1.45}
 g.pose=q=>{const S=(a,v)=>{if(v){a.rotation.x=v[0];a.rotation.z=v[1]||0;a.fore.rotation.x=v[2]||0;a.fore.rotation.z=v[3]||0}};S(g.AL,q.al);S(g.AR,q.ar);S(g.LL,q.ll);S(g.LR,q.lr);if(q.lean!=null)up.rotation.x=q.lean;if(q.turn!=null)up.rotation.y=q.turn;if(q.hx!=null)hd.rotation.x=q.hx;if(q.hy!=null)hd.rotation.y=q.hy;if(q.hz!=null)hd.rotation.z=q.hz;return g};g.pose({al:[.04,-.10,-.18],ar:[.04,.10,-.18]});
 // two-bone reach: hand to a point given in the space of the upper body
 g.reach=(side,tx,ty,tz,px=side*.6,py=-.7,pz=.3)=>{const a=side<0?g.AL:g.AR,S=V(side*.196,.505,0),T0=V(tx,ty,tz).sub(S),l1=.28,l2=.30,d=clamp(T0.length(),.08,l1+l2-.004),u=T0.clone().normalize(),x=(l1*l1-l2*l2+d*d)/(2*d),h=Math.sqrt(Math.max(0,l1*l1-x*x)),pl=V(px,py,pz);pl.addScaledVector(u,-pl.dot(u)).normalize();const E=u.clone().multiplyScalar(x).addScaledVector(pl,h),F=u.clone().multiplyScalar(d).sub(E);const q=new T.Quaternion().setFromUnitVectors(V(0,-1,0),E.clone().normalize()),r=new T.Quaternion().setFromUnitVectors(V(0,-1,0),F.normalize());a.quaternion.copy(q);a.fore.quaternion.copy(q.invert().multiply(r))};
 g.idle=(t,s=0)=>{up.scale.set(1+.005*Math.sin(t*1.5+s),1,1+.018*Math.sin(t*1.5+s));up.rotation.z=.010*nz(t*.7,s);const P=3.3+(s%1.7),k=(t+s*1.37)%P;g.blink(k<.16?Math.sin(k/.16*Math.PI):0);g.eyes(.6*Math.sign(nz(t*.5,s+4))*Math.min(1,Math.abs(nz(t*.5,s+4))*3)*.6,0)};
 g.walk=(t,k=1)=>{const a=Math.sin(t*5.4),b=Math.cos(t*5.4);g.LL.rotation.x=a*.48*k;g.LR.rotation.x=-a*.48*k;g.LL.fore.rotation.x=.12+.55*k*clamp(-b);g.LR.fore.rotation.x=.12+.55*k*clamp(b);g.AL.rotation.x=-a*.38*k;g.AR.rotation.x=a*.38*k;up.position.y=hip+Math.abs(b)*.02*k;up.rotation.x=.05};
 return g}
