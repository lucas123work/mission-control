import * as T from 'three';
import {EffectComposer} from 'three/examples/jsm/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/examples/jsm/postprocessing/RenderPass.js';
import {ShaderPass} from 'three/examples/jsm/postprocessing/ShaderPass.js';
import {UnrealBloomPass} from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {feature} from 'topojson-client';
import land from './land.json';
export {T};
export const W=1920,H=1080;
export const C={ice:'#8fd8ff',amber:'#ffb469',red:'#ff4a36',ink:'#f3efe6',dim:'rgba(243,239,230,.62)'};
export const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
export const lerp=(a,b,t)=>a+(b-a)*t;
export const ss=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)};
export const out=x=>1-Math.pow(1-clamp(x),3);
export const expo=x=>{x=clamp(x);return x>=1?1:1-Math.pow(2,-10*x)};
export const rng=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
export const V=(x,y,z)=>new T.Vector3(x,y,z);
export const nz=(t,s=0)=>(Math.sin(t*1.1+s*7.3)+Math.sin(t*.63+s*3.1)*.8+Math.sin(t*1.9+s*1.7)*.35)/2.15;
export const R={};
export function init(){
  const r=R.r=new T.WebGLRenderer({preserveDrawingBuffer:true,antialias:false});r.setSize(W,H,false);
  r.toneMapping=T.NoToneMapping;r.outputColorSpace=T.LinearSRGBColorSpace;r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;r.shadowMap.autoUpdate=true;
  document.body.append(r.domElement);
  const rt=new T.WebGLRenderTarget(W,H,{type:T.HalfFloatType,samples:4});
  const c=R.comp=new EffectComposer(r,rt);
  R.rp=new RenderPass(new T.Scene(),new T.PerspectiveCamera());c.addPass(R.rp);
  R.bloom=new UnrealBloomPass(new T.Vector2(W/2,H/2),.7,.6,.75);c.addPass(R.bloom);
  const cv=R.cv=document.createElement('canvas');cv.width=W;cv.height=H;R.g=cv.getContext('2d');
  R.tex=new T.CanvasTexture(cv);R.tex.generateMipmaps=false;R.tex.minFilter=T.LinearFilter;
  R.fin=new ShaderPass({uniforms:{tDiffuse:{value:null},ov:{value:R.tex},time:{value:0},fade:{value:1},exp:{value:1},tint:{value:new T.Vector3(1,1,1)},ca:{value:.0016},vig:{value:1},flash:{value:0}},
  vertexShader:`varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`varying vec2 u;uniform sampler2D tDiffuse,ov;uniform float time,fade,exp,ca,vig,flash;uniform vec3 tint;
  float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
  vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
  void main(){vec2 d=u-.5;float r2=dot(d,d);vec2 o=d*r2*ca*8.;
  vec3 c=vec3(texture2D(tDiffuse,u+o).r,texture2D(tDiffuse,u).g,texture2D(tDiffuse,u-o).b);
  c*=exp*tint;c*=1.-vig*smoothstep(.12,.62,r2)*.8;c=aces(c);c=pow(c,vec3(1./2.2));
  c+=flash;
  vec4 t=texture2D(ov,u);c=mix(c,t.rgb/max(t.a,.001),t.a);
  float g=h(gl_FragCoord.xy*.0131+fract(time*vec2(3.17,7.31)))-.5;c+=g*.035*(1.-.5*c.g);
  gl_FragColor=vec4(c*fade,1.);}`});R.fin.uniforms.ov.value=R.tex;c.addPass(R.fin);R.fin.material.toneMapped=false;
  R.env=new T.PMREMGenerator(r).fromScene(new RoomEnvironment(),.04).texture;
  // land raster
  const m=document.createElement('canvas');m.width=1440;m.height=720;const g=m.getContext('2d');g.fillStyle='#fff';
  const f=feature(land,land.objects.land);const fs=f.features||[f];
  for(const ft of fs){const ps=ft.geometry.type=='Polygon'?[ft.geometry.coordinates]:ft.geometry.coordinates;for(const p of ps){g.beginPath();for(const ring of p){ring.forEach(([a,b],i)=>{const x=(a+180)*4,y=(90-b)*4;i?g.lineTo(x,y):g.moveTo(x,y)});g.closePath()}g.fill('evenodd')}}
  R.landCv=m;R.land=g.getImageData(0,0,1440,720).data;
}
export const isLand=(lat,lon)=>{const x=Math.floor((lon+180)*4)%1440,y=clamp(Math.floor((90-lat)*4),0,719);return R.land[(y*1440+x)*4+3]>128};
export const ll=(lat,lon,r=1)=>{const a=(90-lat)*Math.PI/180,b=(lon+180)*Math.PI/180;return V(-r*Math.sin(a)*Math.cos(b),r*Math.cos(a),r*Math.sin(a)*Math.sin(b))};
export const std=(c,o={})=>new T.MeshStandardMaterial({color:c,roughness:.7,metalness:0,...o});
export const glow=(c,k=1,o={})=>{const m=new T.MeshBasicMaterial({color:c,...o});m.color.multiplyScalar(k);return m};
export const mesh=(g,m,x=0,y=0,z=0)=>{const a=new T.Mesh(g,m);a.position.set(x,y,z);a.castShadow=a.receiveShadow=true;return a};
export const box=(w,h,d,m,x,y,z)=>mesh(new T.BoxGeometry(w,h,d),m,x,y,z);
export const spot=(s,c,k,p,tg,ang=.5,pen=.6,sh=false)=>{const l=new T.SpotLight(c,k,0,ang,pen,1.4);l.position.copy(p);l.target.position.copy(tg);s.add(l,l.target);if(sh){l.castShadow=true;l.shadow.mapSize.set(1024,1024);l.shadow.bias=-.0006;l.shadow.normalBias=.03;l.shadow.radius=5}return l};
export function tube(pts,r,m,seg=60){return mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts),seg,r,6),m)}
export const prog=(ms,p)=>{const g=ms.geometry;g.setDrawRange(0,Math.floor(g.index.count*clamp(p)/3)*3);ms.visible=p>.001};
// soft round points
export function points(pos,col,size=1,o={}){
  const n=pos.length/3,g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('color',new T.BufferAttribute(col,3));
  const sz=o.sizes||new Float32Array(n).fill(1);g.setAttribute('s',new T.BufferAttribute(sz,1));
  const m=new T.ShaderMaterial({uniforms:{k:{value:size},a:{value:o.a??1},fogN:{value:o.fog??0}},transparent:true,depthWrite:false,blending:o.normal?T.NormalBlending:T.AdditiveBlending,
  vertexShader:`attribute float s;attribute vec3 color;uniform float k,fogN;varying vec3 c;varying float f;void main(){c=color;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=clamp(k*s*900./-p.z,1.2,90.);f=exp(-fogN*-p.z);}`,
  fragmentShader:`uniform float a;varying vec3 c;varying float f;void main(){float d=length(gl_PointCoord-.5);float x=smoothstep(.5,.12,d);gl_FragColor=vec4(c,x*a*f);}`});
  const p=new T.Points(g,m);p.frustumCulled=false;return p}
export function sky(s,top,bot,hor,o={}){const m=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,uniforms:{t:{value:new T.Color(top)},b:{value:new T.Color(bot)},h:{value:new T.Color(hor)},sun:{value:o.sun||V(0,-1,0)},sk:{value:o.sk||0},st:{value:o.stars??1}},
  vertexShader:`varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec3 d;uniform vec3 t,b,h,sun;uniform float sk,st;float hs(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
  void main(){vec3 n=normalize(d);float y=n.y;vec3 c=mix(h,t,smoothstep(0.,.45,y));c=mix(b,c,smoothstep(-.12,.02,y));vec3 q=floor(n*170.);float r=hs(q);c+=st*step(.9965,r)*smoothstep(.08,.4,y)*.8*smoothstep(.5,.1,length(fract(n*170.)-.5));
  float a=max(dot(n,normalize(sun)),0.);c+=sk*(pow(a,900.)*vec3(9.,6.5,4.)+pow(a,40.)*vec3(.9,.45,.18)+pow(a,6.)*vec3(.35,.14,.05));gl_FragColor=vec4(c,1.);}`});
  const k=new T.Mesh(new T.SphereGeometry(900,40,24),m);k.renderOrder=-10;k.frustumCulled=false;s.add(k);return k}
// people: smooth mannequin
const G={};
export function person(m,o={}){const g=new T.Group();
  const cap=(r,l)=>{const k=r+'_'+l;return G[k]||(G[k]=new T.CapsuleGeometry(r,l,6,14))};
  if(!G.torso){const p=[[0,0],[.145,.0],[.155,.08],[.128,.26],[.165,.46],[.178,.54],[.13,.61],[.06,.645],[.052,.72],[0,.73]].map(a=>new T.Vector2(...a));G.torso=new T.LatheGeometry(new T.SplineCurve(p).getPoints(30),22);G.torso.scale(1.12,1,.72);G.head=new T.SphereGeometry(.105,20,16);G.head.scale(.88,1.18,1);G.hair=new T.SphereGeometry(.122,20,16,0,7,0,1.75);G.bun=new T.SphereGeometry(.055,12,10)}
  const add=(ge,x,y,z,rx=0,rz=0,par=g)=>{const a=mesh(ge,m,x,y,z);a.rotation.set(rx,0,rz);par.add(a);return a};
  const hip=o.sit?.5:.88;
  add(G.torso,0,hip,0);const hd=new T.Group();hd.position.set(0,hip+.83,.015);g.add(hd);add(G.head,0,0,0,0,0,hd);if(o.hair){const h=add(G.hair,0,.02,-.018,-.35,0,hd);if(o.bun)add(G.bun,0,.06,-.13,0,0,hd)}g.head=hd;
  const leg=x=>{if(o.sit){add(cap(.07,.36),x,hip+.02,.22,Math.PI/2);add(cap(.055,.36),x,.26,.45)}else{add(cap(.075,.34),x,.66,0,0,x*.12);add(cap(.056,.36),x*1.05,.25,-.01)}};leg(-.09);leg(.09);
  if(o.skirt&&!o.sit){const s=mesh(new T.CylinderGeometry(.15,.27,.5,22),m,0,.72,0);g.add(s)}
  const arm=(sx,up,bend)=>{const a=new T.Group();a.position.set(sx*.205,hip+.53,0);a.rotation.set(up,0,sx*.1);const u=mesh(cap(.043,.22),m,0,-.14,0);const f=new T.Group();f.position.y=-.29;f.rotation.x=bend;f.add(mesh(cap(.035,.23),m,0,-.13,0));a.add(u,f);g.add(a);a.fore=f;return a};
  g.L=arm(-1,o.lu??(o.sit?-.7:.05),o.lb??(o.sit?-.9:-.15));g.R=arm(1,o.ru??(o.sit?-.7:.05),o.rb??(o.sit?-.9:-.15));
  return g}
// cheap instanced figure
export function figGeo(){if(G.fig)return G.fig;const p=[[0,0],[.1,0],[.13,.35],[.12,.75],[.17,1.0],[.21,1.28],[.17,1.4],[.06,1.46],[.055,1.5],[.1,1.56],[.115,1.64],[.09,1.74],[0,1.78]].map(a=>new T.Vector2(...a));G.fig=new T.LatheGeometry(new T.SplineCurve(p).getPoints(26),16);G.fig.scale(1,1,.7);return G.fig}
export function crowd(n,mat){const m=new T.InstancedMesh(figGeo(),mat,n);m.frustumCulled=false;m.castShadow=true;m.o=new T.Object3D();m.put=(i,x,y,z,s=1,col,ry=0)=>{const o=m.o;o.position.set(x,y,z);o.rotation.set(0,ry,0);o.scale.setScalar(Math.max(s,.0001));o.updateMatrix();m.setMatrixAt(i,o.matrix);if(col)m.setColorAt(i,col)};m.done=()=>{m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true};return m}
// city
export function city(s,o={}){const rd=rng(o.seed||5),N=o.n||34,sp=7,it=[];
  for(let i=-N;i<=N;i++)for(let j=-N;j<=N;j++){const x=i*sp+(i%5==0?1.2:0),z=j*sp;const d=Math.hypot(x,z)/(N*sp);if(d>1||(o.clear&&Math.hypot(x,z)<o.clear))continue;if(o.keep&&!o.keep(x,z))continue;if(rd()<.07)continue;const h=2.5+rd()*5+Math.pow(rd(),4)*38*Math.exp(-d*d*4)+Math.pow(rd(),9)*30;it.push([x+rd()*.8,z+rd()*.8,3.4+rd()*2.2,h,3.4+rd()*2.2,rd()])}
  const g=new T.BoxGeometry(1,1,1);g.translate(0,.5,0);
  const mt=new T.ShaderMaterial({uniforms:{lit:{value:.4},rad:{value:9999},inv:{value:0},fogC:{value:new T.Color(o.fog||'#0a1420')},fogD:{value:o.fogD??.0062},base:{value:new T.Color(o.base||'#0d141d')},skyC:{value:new T.Color(o.sky||'#1b2c40')},sunD:{value:o.sunD||V(0,1,0)},sunC:{value:new T.Color(o.sunC||'#000')},warm:{value:new T.Color(o.warm||'#ffb163')},cool:{value:new T.Color(o.cool||'#a9d2ff')},wk:{value:o.wk??1.6},wire:{value:0}},
  vertexShader:`attribute float sd;varying vec3 p,n,w,sc;flat varying float q;varying float vz;void main(){sc=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));p=position*sc;n=normal;vec4 a=instanceMatrix*vec4(position,1.);w=a.xyz;q=sd;vec4 v=modelViewMatrix*a;vz=-v.z;gl_Position=projectionMatrix*v;}`,
  fragmentShader:`varying vec3 p,n,w,sc;flat varying float q;varying float vz;uniform float lit,rad,inv,fogD,wk,wire;uniform vec3 fogC,base,skyC,sunD,sunC,warm,cool;float h(vec2 a){a=fract(a*vec2(123.34,345.45));a+=dot(a,a+34.345);return fract(a.x*a.y);}
  void main(){vec3 c=base*(.6+.8*q);c+=skyC*(.10+.35*max(n.y,0.)+.12*abs(n.x));c+=sunC*max(dot(n,normalize(sunD)),0.);float hh=clamp(w.y/30.,0.,1.);c*=.55+.6*hh;
  if(abs(n.y)<.5){vec2 u=abs(n.x)>.5?p.zy:p.xy;u.x+=20.;vec2 cs=vec2(.62,.78);vec2 id=floor(u/cs),f=fract(u/cs);float aa=clamp(fwidth(u.y)*1.2,0.,.6);float m=smoothstep(.16-aa*.3,.2+aa*.3,f.x)*smoothstep(.84+aa*.3,.8-aa*.3,f.x)*smoothstep(.24-aa*.3,.3+aa*.3,f.y)*smoothstep(.82+aa*.3,.76-aa*.3,f.y);
  float r=h(id+q*91.7+n.x*3.+n.z*7.);float fl=h(vec2(id.y,q*57.));float R=length(w.xz);float on=step(mix(r,fl,.25),lit);on*=inv>.5?step(rad,R+r*14.):step(R+r*14.,rad);
  if(p.y<1.)m*=.3;vec3 wc=mix(warm,cool,step(.8,h(id.yx+q*13.)));c=mix(c,c*.55,m*.5);c+=wc*m*on*wk*(.35+.9*h(id*1.7+q));}
  if(wire>.0){vec3 e=min(p-vec3(-.5*sc.x,0.,-.5*sc.z),vec3(.5*sc.x,sc.y,.5*sc.z)-p);float a=min(max(e.x,e.y),min(max(e.y,e.z),max(e.x,e.z)));float l=1.-smoothstep(0.,fwidth(a)*1.6+.02,a);c=mix(c,vec3(.25,.8,1.)*l*1.3+vec3(.0,.012,.02),wire);}
  float fg=1.-exp(-pow(vz*fogD,1.6));c=mix(c,fogC,fg);gl_FragColor=vec4(c,1.);}`});
  const m=new T.InstancedMesh(g,mt,it.length),ob=new T.Object3D(),sd=new Float32Array(it.length);it.forEach((a,i)=>{ob.position.set(a[0],0,a[1]);ob.scale.set(a[2],a[3],a[4]);ob.updateMatrix();m.setMatrixAt(i,ob.matrix);sd[i]=a[5]});g.setAttribute('sd',new T.InstancedBufferAttribute(sd,1));m.frustumCulled=false;s.add(m);
  const gr=new T.Mesh(new T.PlaneGeometry(2400,2400),new T.MeshBasicMaterial({color:o.ground||'#05080c'}));gr.rotation.x=-Math.PI/2;s.add(gr);s.fog=new T.FogExp2(o.fog||'#0a1420',(o.fogD??.0062)*.9);
  // traffic
  const n=o.traffic??2600,ps=new Float32Array(n*3),cs=new Float32Array(n*3),tr=[];for(let i=0;i<n;i++){const ax=rd()<.5,l=(Math.floor(rd()*2*N)-N+.5)*sp+(rd()<.5?-.35:.35)+.4;const dir=l*10%1>0?1:-1;tr.push([ax,l,rd()*2*N*sp,(2+rd()*3)*dir]);const c=dir>0?[1,.75,.45]:[1,.16,.08];cs.set(c.map(v=>v*.9),i*3)}
  const tp=points(ps,cs,.16,{fog:.008});s.add(tp);
  const api={m,mt,u:mt.uniforms,tp,cars(t){for(let i=0;i<n;i++){const a=tr[i],L=N*sp;const v=((a[2]+t*a[3])%(2*L)+2*L)%(2*L)-L;ps[i*3]=a[0]?v:a[1];ps[i*3+1]=.25;ps[i*3+2]=a[0]?a[1]:v}tp.geometry.attributes.position.needsUpdate=true}};return api}
// globe of dots
export function globe(o={}){const g=new T.Group(),n=o.n||42000,ps=[],cs=[],col=new T.Color(o.col||'#5fa9d6'),rd=rng(3);
  for(let i=0;i<n;i++){const y=1-2*(i+.5)/n,lat=Math.asin(y)*180/Math.PI,lon=((i*137.50776)%360)-180;if(!isLand(lat,lon))continue;const p=ll(lat,lon,1.002);ps.push(p.x,p.y,p.z);const k=.45+.5*rd();cs.push(col.r*k,col.g*k,col.b*k)}
  g.dots=points(new Float32Array(ps),new Float32Array(cs),.0085,{normal:true});
  g.ball=new T.Mesh(new T.SphereGeometry(1,64,48),new T.ShaderMaterial({uniforms:{c:{value:new T.Color(o.ball||'#07131f')},r:{value:new T.Color(o.rim||'#3f95d0')},sun:{value:o.sun||V(-1,.4,.6)},rk:{value:o.rk??1}},vertexShader:`varying vec3 n,v,w;void main(){n=normalize(normalMatrix*normal);w=normalize(mat3(modelMatrix)*normal);vec4 p=modelViewMatrix*vec4(position,1.);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}`,fragmentShader:`varying vec3 n,v,w;uniform vec3 c,r,sun;uniform float rk;void main(){float f=pow(1.-max(dot(n,v),0.),3.2);float d=max(dot(w,normalize(sun)),0.);gl_FragColor=vec4(c*(.45+1.6*d)+r*f*(.25+1.2*d)*rk,1.);}`}));
  g.add(g.ball,g.dots);return g}
export function arc(a,b,h,m,r=.0035){const p=[];for(let i=0;i<=24;i++){const k=i/24,v=a.clone().lerp(b,k).normalize().multiplyScalar(1.004+h*Math.sin(Math.PI*k));p.push(v)}return tube(p,r,m,48)}
export function dust(s,n=500,r=12,c='#9fb8cc',a=.35,seed=9){const rd=rng(seed),p=new Float32Array(n*3),k=new Float32Array(n*3),q=new T.Color(c);for(let i=0;i<n;i++){p.set([(rd()-.5)*2*r,(rd()-.5)*r*1.2,(rd()-.5)*2*r],i*3);const b=rd();k.set([q.r*b,q.g*b,q.b*b],i*3)}const d=points(p,k,.028*r/12,{a});s.add(d);return d}
// ---------- type
export const type=(g,s,x,y,px,o={})=>{g.save();g.globalAlpha=clamp(o.a??1);g.fontStretch=o.w||'expanded';g.font=`${o.b||800} ${px}px Archivo`;g.letterSpacing=(o.ls??0)+'px';g.textAlign=o.al||'left';g.textBaseline='alphabetic';if(o.sh!==0){g.shadowColor='rgba(0,0,0,.55)';g.shadowBlur=o.shb??28}g.fillStyle=o.c||C.ink;g.fillText(s,x+((o.al=='center')?(o.ls||0)/2:0),y);g.restore()};
export const width=(g,s,px,o={})=>{g.save();g.fontStretch=o.w||'expanded';g.font=`${o.b||800} ${px}px Archivo`;g.letterSpacing=(o.ls??0)+'px';const w=g.measureText(s).width;g.restore();return w};
// masked rise reveal
export const rise=(g,s,x,y,px,p,o={})=>{if(p<=0)return;const e=expo(p);g.save();g.beginPath();g.rect(0,y-px*1.02,W,px*1.32);g.clip();type(g,s,x,y+(1-e)*px*1.1,px,{...o,a:(o.a??1)*clamp(p*4)});g.restore()};
export const proj=(v,cam)=>{const p=v.clone().project(cam);return[(p.x*.5+.5)*W,(-p.y*.5+.5)*H,p.z<1]};
export const rule=(g,x,y,w,c=C.ink,h=3)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
