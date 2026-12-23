import * as T from 'three';
import {EffectComposer} from 'three/examples/jsm/postprocessing/EffectComposer.js';
import {TexturePass} from 'three/examples/jsm/postprocessing/TexturePass.js';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {ShaderPass} from 'three/examples/jsm/postprocessing/ShaderPass.js';
import {UnrealBloomPass} from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {feature} from 'topojson-client';
import land from './land.json';
export {T,mergeGeometries};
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
  const HF=T.HalfFloatType,mk=(w,h,o={})=>new T.WebGLRenderTarget(w,h,{type:HF,...o});
  R.A=mk(W,H,{samples:4});R.A.depthTexture=new T.DepthTexture(W,H,T.UnsignedIntType);R.B=mk(W,H);R.q1=mk(W/4,H/4);R.q2=mk(W/4,H/4);R.q3=mk(W/4,H/4);
  R.qs=new T.Scene();R.qc=new T.OrthographicCamera(-1,1,1,-1,0,1);R.qm=new T.Mesh(new T.PlaneGeometry(2,2));R.qm.frustumCulled=false;R.qs.add(R.qm);
  const vs=`varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}`,sm=(u,f)=>new T.ShaderMaterial({uniforms:u,vertexShader:vs,fragmentShader:f,depthTest:false,depthWrite:false});
  R.mDof=sm({t:{value:null},d:{value:null},nf:{value:new T.Vector2()},fo:{value:10},ap:{value:0}},`varying vec2 u;uniform sampler2D t,d;uniform vec2 nf;uniform float fo,ap;
   float z(vec2 p){float q=texture2D(d,p).x*2.-1.;return 2.*nf.x*nf.y/(nf.y+nf.x-q*(nf.y-nf.x));}float k1(float x){return x<24.&&x>=0.?x:(x>=24.?24.:0.);}vec3 cl(vec3 c){return vec3(k1(c.r),k1(c.g),k1(c.b));}float cc(float a){return clamp(ap*abs(a-fo)/a,0.,1.);}
   void main(){float z0=z(u),c0=cc(z0);vec3 s=cl(texture2D(t,u).rgb);float w=1.;for(int i=1;i<27;i++){float fi=float(i),r=sqrt(fi/27.),a=fi*2.39996;vec2 o=vec2(cos(a)*.5625,sin(a))*r*.017;vec2 p=u+o*max(c0,.55*ap/(ap+.6));float zz=z(p),c=cc(zz);float k=zz<z0?c:c0;vec3 q=min(cl(texture2D(t,p).rgb),vec3(14.));float ww=smoothstep(r*.6-.05,r*.6+.12,k)*(1.+.12*max(max(q.r,q.g),q.b));s+=q*ww;w+=ww;}gl_FragColor=vec4(s/w,1.);}`);
  R.mCl=sm({t:{value:null}},`varying vec2 u;uniform sampler2D t;float k(float x){return x<24.&&x>=0.?x:(x>=24.?24.:0.);}void main(){vec3 c=texture2D(t,u).rgb;gl_FragColor=vec4(k(c.r),k(c.g),k(c.b),1.);}`);
  R.mBr=sm({t:{value:null},th:{value:1.1}},`varying vec2 u;uniform sampler2D t;uniform float th;void main(){vec3 s=vec3(0.);for(int i=0;i<4;i++)s+=min(texture2D(t,u+(vec2(float(i%2),float(i/2))-.5)*vec2(2./1920.,2./1080.)).rgb,vec3(9.));s*=.25;float m=max(max(s.r,s.g),s.b);gl_FragColor=vec4(s*smoothstep(th,th*2.,m),1.);}`);
  R.mSt=sm({t:{value:null}},`varying vec2 u;uniform sampler2D t;void main(){vec3 s=vec3(0.);float w=0.;for(int i=-20;i<21;i++){float f=float(i),k=exp(-f*f/150.);s+=texture2D(t,u+vec2(f*2.6/480.,0.)).rgb*k;w+=k;}gl_FragColor=vec4(s/w*vec3(.75,.9,1.25),1.);}`);
  R.mRy=sm({t:{value:null},c:{value:new T.Vector2(.5,.5)}},`varying vec2 u;uniform sampler2D t;uniform vec2 c;float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}void main(){vec2 d=(c-u)/30.;vec2 p=u+d*h(gl_FragCoord.xy);vec3 s=vec3(0.);float k=1.;for(int i=0;i<30;i++){s+=texture2D(t,p).rgb*k;k*=.955;p+=d;}gl_FragColor=vec4(s/17.,1.);}`);
  const c=R.comp=new EffectComposer(r,mk(W,H));R.tp=new TexturePass(R.B.texture);c.addPass(R.tp);
  R.bloom=new UnrealBloomPass(new T.Vector2(W/2,H/2),.7,.6,.75);c.addPass(R.bloom);
  const cv=R.cv=document.createElement('canvas');cv.width=W;cv.height=H;R.g=cv.getContext('2d');
  R.tex=new T.CanvasTexture(cv);R.tex.generateMipmaps=false;R.tex.minFilter=T.LinearFilter;
  const U={tDiffuse:{value:null},ov:{value:null},st:{value:null},ry:{value:null},ks:{value:0},kr:{value:0},time:{value:0},fade:{value:1},exp:{value:1},tint:{value:new T.Vector3(1,1,1)},sh:{value:new T.Vector3(0,0,0)},ca:{value:.0016},vig:{value:1},flash:{value:0},sat:{value:1},heat:{value:0}};
  R.fin=new ShaderPass({uniforms:U,vertexShader:vs,
  fragmentShader:`varying vec2 u;uniform sampler2D tDiffuse,ov,st,ry;uniform float time,fade,exp,ca,vig,flash,sat,ks,kr,heat;uniform vec3 tint,sh;
  float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
  vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
  void main(){vec2 d=u-.5;float r2=dot(d,d);vec2 o=d*r2*ca*8.,w=u;w.x+=heat*(sin(u.y*38.+time*30.)+sin(u.y*71.-time*47.+u.x*20.))*.00022;
  vec3 c=vec3(texture2D(tDiffuse,w+o).r,texture2D(tDiffuse,w).g,texture2D(tDiffuse,w-o).b);
  c+=texture2D(st,u).rgb*ks+texture2D(ry,u).rgb*kr;
  c*=exp*tint;c*=1.-vig*smoothstep(.12,.62,r2)*.8;c=aces(c);c=pow(c,vec3(1./2.2));
  float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,sat);c+=sh*(1.-l)*(1.-l);c=mix(c,c*c*(3.-2.*c),.22);
  c+=flash;
  float g=h(gl_FragCoord.xy*.0131+fract(time*vec2(3.17,7.31)))-.5;c+=g*.028*(1.-.5*c.g);
  c*=fade;vec4 t=texture2D(ov,u);c=mix(c,t.rgb,t.a);
  gl_FragColor=vec4(c,1.);}`});R.fin.uniforms.ov.value=R.tex;c.addPass(R.fin);R.fin.material.toneMapped=false;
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
  if(p.y<1.)m*=.3;vec3 wc=mix(warm,cool,step(.8,h(id.yx+q*13.)));vec2 fw=fwidth(u)/cs;float lw=smoothstep(.22,.62,max(fw.x,fw.y));vec3 near=mix(c,c*.55,m*.5)+wc*m*on*wk*(.35+.9*h(id*1.7+q));float R2=length(w.xz);float od=inv>.5?step(rad,R2+7.):step(R2+7.,rad);vec3 fr=c*.88+mix(warm,cool,.2)*lit*od*wk*.27*(.6+.8*fl);c=mix(near,fr,lw);}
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
  g.ball=new T.Mesh(new T.SphereGeometry(1,64,48),new T.ShaderMaterial({uniforms:{c:{value:new T.Color(o.ball||'#07131f')},r:{value:new T.Color(o.rim||'#3f95d0')},sun:{value:o.sun||V(-1,.4,.6)},rk:{value:o.rk??1}},vertexShader:`varying vec3 n,v,w;void main(){n=normalize(normalMatrix*normal);w=normalize(mat3(modelMatrix)*normal);vec4 p=modelViewMatrix*vec4(position,1.);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}`,fragmentShader:`varying vec3 n,v,w;uniform vec3 c,r,sun;uniform float rk;void main(){float f=pow(1.-clamp(dot(n,v),0.,1.),3.2);float d=max(dot(w,normalize(sun)),0.);gl_FragColor=vec4(c*(.45+1.6*d)+r*f*(.25+1.2*d)*rk,1.);}`}));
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

// one frame through the pipeline
export function draw(scene,cam,P){const r=R.r,q=(m,to)=>{R.qm.material=m;r.setRenderTarget(to);r.render(R.qs,R.qc)};
 r.setRenderTarget(R.A);r.clear();r.render(scene,cam);let src=R.A.texture;
 if(P.dof){const u=R.mDof.uniforms;u.t.value=src;u.d.value=R.A.depthTexture;u.nf.value.set(cam.near,cam.far);u.fo.value=P.focus||10;u.ap.value=P.dof;q(R.mDof,R.B);src=R.B.texture}else{R.mCl.uniforms.t.value=src;q(R.mCl,R.B);src=R.B.texture}
 const f=R.fin.uniforms;f.ks.value=P.streak||0;f.kr.value=P.rays||0;
 if(P.streak||P.rays){R.mBr.uniforms.t.value=src;R.mBr.uniforms.th.value=P.th||1.1;q(R.mBr,R.q1);if(P.streak){R.mSt.uniforms.t.value=R.q1.texture;q(R.mSt,R.q2)}if(P.rays){R.mRy.uniforms.t.value=R.q1.texture;const p=proj(P.sunAt,cam);R.mRy.uniforms.c.value.set(p[0]/W,1-p[1]/H);q(R.mRy,R.q3)}}
 f.st.value=R.q2.texture;f.ry.value=R.q3.texture;R.tp.map=src;r.setRenderTarget(null);R.comp.render()}
export const NOISE=`float h2(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n2(p);p=p*2.03+17.1;a*=.5;}return s;}`;
// ---- sky with clouds and moon
export function sky2(s,o={}){const m=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{t:{value:new T.Color(o.top||'#02050b')},h:{value:new T.Color(o.hor||'#0a1a2b')},b:{value:new T.Color(o.bot||'#02060b')},cl:{value:new T.Color(o.cloud||'#16283a')},moon:{value:(o.moon||V(0,-1,0)).clone().normalize()},mk:{value:o.mk??1},ck:{value:o.ck??1},st:{value:o.stars??1},time:{value:0},sun:{value:o.sun||0},hh:{value:o.hh||.35}},
 vertexShader:`varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec3 d;uniform vec3 t,h,b,cl,moon;uniform float mk,ck,st,time,sun,hh;${NOISE}
 void main(){vec3 n=normalize(d);float y=n.y;vec3 c=mix(h,t,smoothstep(0.,hh,y));c=mix(b,c,smoothstep(-.06,.004,y));
 vec2 p=n.xz/(abs(y)+.12);float f=smoothstep(.42,.82,fbm(p*1.5+time*.012))*smoothstep(.0,.16,y)*ck;
 vec3 q=n*210.;vec3 iq=floor(q);float r=fract(sin(dot(iq,vec3(12.9898,78.233,37.719)))*43758.5453);vec3 fq=fract(q)-.5;float tw=.7+.3*sin(time*3.+r*400.);c+=st*step(.9955,r)*smoothstep(.02,.22,y)*smoothstep(.34,.05,length(fq))*(.35+1.8*fract(r*917.))*tw*(1.-f)*mix(vec3(1.,.85,.7),vec3(.75,.88,1.),fract(r*311.));
 float a=max(dot(n,moon),0.);float dk=smoothstep(.99955,.99968,a);vec3 mc=mix(vec3(1.,.97,.9),vec3(1.,.72,.42),sun);
 float g=pow(a,60.)*.10+pow(a,900.)*.5+pow(a,6.)*.03*(1.+sun*7.);c+=mk*mc*g*(1.+sun*1.6);c+=mk*mc*dk*(1.-f*.8)*(1.7+sun*8.)*(.82+.18*n2(n.xy*160.));
 vec3 cc=cl*(1.+mk*(pow(a,12.)*3.+pow(a,90.)*7.));c=mix(c,cc,f*.85);gl_FragColor=vec4(c,1.);}`});
 const k=new T.Mesh(new T.SphereGeometry(1500,48,32),m);k.renderOrder=-10;k.frustumCulled=false;s.add(k);k.u=m.uniforms;return k}
// ---- ocean
const WV=[[.9,.35,.030,1.0],[-.5,.85,.055,.55],[.75,-.6,.10,.30],[.2,1,.19,.15],[-.95,.2,.33,.08]];
export const wave=(x,z,t,amp=1)=>{let y=0,dx=0,dz=0;for(const[a,b,k,h]of WV){const l=Math.hypot(a,b),u=a/l,v=b/l,K=k*6.283,w=Math.sqrt(9.8*K)*.72,p=(x*u+z*v)*K-w*t;y+=h*Math.sin(p);const c=h*K*Math.cos(p);dx+=u*c;dz+=v*c}return[y*amp*.42,dx*amp*.42,dz*amp*.42]};
export function ocean(s,o={}){const NL=o.nl||14;const lp=[],lc=[];for(let i=0;i<NL;i++){lp.push(V(0,-999,0));lc.push(V(0,0,0))}
 const g=new T.PlaneGeometry(1,1,260,260);g.rotateX(-Math.PI/2);{const p=g.attributes.position;for(let i=0;i<p.count;i++){const f=v=>Math.sign(v)*Math.pow(Math.abs(v)*2,3.2)*900+v*60;p.setXYZ(i,f(p.getX(i)),0,f(p.getZ(i)))}}
 const wv=WV.map(([a,b,k,h])=>{const l=Math.hypot(a,b),K=k*6.283;return`{vec2 d=vec2(${(a/l).toFixed(4)},${(b/l).toFixed(4)});float K=${K.toFixed(4)},ph=dot(p,d)*K-${(Math.sqrt(9.8*K)*.72).toFixed(4)}*t;y+=${h.toFixed(3)}*sin(ph);g+=d*${(h*K).toFixed(5)}*cos(ph);}`}).join('');
 const m=new T.ShaderMaterial({uniforms:{t:{value:0},amp:{value:o.amp??1},deep:{value:new T.Color(o.deep||'#01060b')},hz:{value:new T.Color(o.hor||'#0a1a2b')},zn:{value:new T.Color(o.top||'#02050b')},moon:{value:(o.moon||V(0,-1,0)).clone().normalize()},mc:{value:new T.Color(o.mc||'#cfe2ff')},mk:{value:o.mk??1},lp:{value:lp},lc:{value:lc},tq:{value:new T.Color(o.tq||'#0fa08a')},fg:{value:o.fogD??.0035},foam:{value:o.foam??.5},off:{value:new T.Vector2()}},
 vertexShader:`uniform float t,amp;uniform vec2 off;varying vec3 w;varying float ht;void main(){vec3 q=position;q.xz+=off;vec2 p=q.xz;float y=0.;vec2 g=vec2(0.);${wv}float fa=exp(-length(position.xz)*.004);q.y=y*amp*.42*fa;ht=y;w=q;gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);}`,
 fragmentShader:`uniform float t,amp,mk,fg,foam;uniform vec3 deep,hz,zn,moon,mc,tq;uniform vec3 lp[${NL}],lc[${NL}];varying vec3 w;varying float ht;${NOISE}
 vec2 det(vec2 p){float e=.06;float a=n2(p),b=n2(p+vec2(e,0.)),c=n2(p+vec2(0.,e));return vec2(b-a,c-a)/e;}
 void main(){vec2 p=w.xz;float y=0.;vec2 g=vec2(0.);${wv}g*=amp*.42;float ds=distance(cameraPosition,w);float lod=exp(-ds*.012);
 g+=(det(p*1.3+t*vec2(.5,.3))*.11+det(p*3.7-t*vec2(.6,.8))*.075)*lod*(.45+.55*amp)+(det(p*.33+t*.12))*.10;
 vec3 n=normalize(vec3(-g.x,1.,-g.y)),v=normalize(cameraPosition-w);float nv=clamp(dot(n,v),.02,1.);float F=.02+.98*pow(1.-nv,5.);F*=mix(1.,.55,1.-lod);
 vec3 r=reflect(-v,n);r.y=abs(r.y);vec3 sk=mix(hz,zn,smoothstep(0.,.4,r.y));vec3 c=deep*(.7+.5*ht*amp);
 vec3 sp=vec3(0.),sc=vec3(0.);float gl=mix(26.,340.,lod);
 for(int i=0;i<${NL};i++){vec3 L=lp[i]-w;float d=length(L);vec3 l=L/d;vec3 h=normalize(l+v);sp+=lc[i]*pow(max(dot(n,h),0.),gl)*(6.+gl*.05)/(1.+d*.05);float hd=length(L.xz);sc+=lc[i]*(exp(-hd*.16)*1.0+exp(-hd*.045)*.16)*(.7+.5*n.x+.4*ht);}
 vec3 mh=normalize(moon+v);float ms=pow(max(dot(n,mh),0.),mix(70.,420.,lod));sk+=mc*mk*ms*mix(.8,2.6,lod);
 c+=sc*tq*.55;c=mix(c,sk,clamp(F,0.,1.))+min(sp*mix(.12,.42,F),vec3(2.6));
 float fo=smoothstep(.55,.9,n2(p*2.2+t*.2)*.6+n2(p*6.)*.4)*smoothstep(1.0,2.0,ht*amp)*foam;c+=fo*(hz*1.5+sc*.5+.015);
 c=mix(c,hz,1.-exp(-pow(ds*fg,1.5)));gl_FragColor=vec4(c,1.);}`});
 const k=new T.Mesh(g,m);k.frustumCulled=false;s.add(k);k.u=m.uniforms;k.light=(i,p,c,a)=>{lp[i].copy(p);lc[i].set(c.r*a,c.g*a,c.b*a)};k.at=(cam,t)=>{m.uniforms.t.value=t;m.uniforms.off.value.set(cam.position.x,cam.position.z)};return k}
export function floatOn(o,x,z,t,amp=1,k=1){const[y,dx,dz]=wave(x,z,t,amp);o.position.set(x,y,z);const ry=o.ry||0,c=Math.cos(ry),s=Math.sin(ry);o.rotation.order='YXZ';o.rotation.set((dx*s+dz*c)*-.8*k*-1,ry,(dx*c-dz*s)*-.8*k*-1)}
// ---- soft volumetric cone
export function beam(c,k=1,o={}){const len=o.len||30,r=o.r||4,g=new T.CylinderGeometry(o.r0||.12,r,len,40,1,true);g.translate(0,-len/2,0);const m=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,uniforms:{c:{value:new T.Color(c)},k:{value:k},t:{value:0},L:{value:len},p2:{value:o.p||2}},
 vertexShader:`varying vec3 n,v;varying float y;varying vec3 q;uniform float L;void main(){q=(modelMatrix*vec4(position,1.)).xyz;y=-position.y/L;n=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}`,
 fragmentShader:`varying vec3 n,v,q;varying float y;uniform vec3 c;uniform float k,t,p2;${NOISE}void main(){float f=pow(clamp(abs(dot(n,v)),0.001,1.),p2);float nz=.55+.9*fbm(q.xz*.35+q.y*.3+t*.25);gl_FragColor=vec4(c*k*f*nz*pow(1.-y,1.6)*smoothstep(0.,.02,y),1.);}`});const a=new T.Mesh(g,m);a.frustumCulled=false;a.u=m.uniforms;a.aim=(p,q)=>{a.position.copy(p);a.quaternion.setFromUnitVectors(V(0,-1,0),q.clone().sub(p).normalize())};return a}
// ---- puffs: smoke, spray, fire. particle i: [x,y,z,size,r,g,b,alpha,rot]
let PT,PT2;const softT=()=>{if(PT2)return PT2;const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d'),im=g.createImageData(128,128),rd=rng(5),N=[];for(let i=0;i<81;i++)N.push(rd());for(let y=0;y<128;y++)for(let x=0;x<128;x++){const X=x/34,Y=y/34,i=Math.floor(X),j=Math.floor(Y),f=ss(0,1,X-i),e=ss(0,1,Y-j),G=(a,b)=>N[(b%9)*9+a%9],v=lerp(lerp(G(i,j),G(i+1,j),f),lerp(G(i,j+1),G(i+1,j+1),f),e),d=Math.hypot(x-64,y-64)/64;const k=(y*128+x)*4;im.data[k]=im.data[k+1]=im.data[k+2]=255*(.62+.38*v);im.data[k+3]=255*Math.pow(clamp(1-d),1.7)*(.5+.5*v)}g.putImageData(im,0,0);return PT2=new T.CanvasTexture(c)};export function puffs(n,o={}){if(!PT){const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d'),im=g.createImageData(256,256),rd=rng(8),L=[];for(let k=0;k<4;k++){const s=8<<k,a=[];for(let i=0;i<s*s;i++)a.push(rd());L.push([s,a])}
  const nf=(s,a,x,y)=>{x*=s;y*=s;const i=Math.floor(x),j=Math.floor(y),f=x-i,e=y-j,u=f*f*(3-2*f),v=e*e*(3-2*e),G=(p,q)=>a[((q+s)%s)*s+(p+s)%s];return lerp(lerp(G(i,j),G(i+1,j),u),lerp(G(i,j+1),G(i+1,j+1),u),v)};
  for(let y=0;y<256;y++)for(let x=0;x<256;x++){let v=0,a=.5;for(const[s,A]of L){v+=a*nf(s/2,A.length?A:A,x/256,y/256);a*=.55}const d=Math.hypot(x-128,y-128)/128;const q=clamp((v*1.25-.15)*1.3-d*.75+.12)*ss(1,.7,d);const i=(y*256+x)*4;im.data[i]=im.data[i+1]=im.data[i+2]=clamp(v*1.1)*255;im.data[i+3]=q*255}g.putImageData(im,0,0);PT=new T.CanvasTexture(c)}
 const g=new T.BufferGeometry(),p=new Float32Array(n*3),c=new Float32Array(n*4),s=new Float32Array(n*2);g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('col',new T.BufferAttribute(c,4));g.setAttribute('s',new T.BufferAttribute(s,2));
 const m=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:o.add?T.AdditiveBlending:T.NormalBlending,uniforms:{m:{value:o.soft?softT():PT}},vertexShader:`attribute vec4 col;attribute vec2 s;varying vec4 c;varying float r;void main(){c=col;r=s.y;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=clamp(s.x*1300./-p.z,0.,900.);}`,fragmentShader:`uniform sampler2D m;varying vec4 c;varying float r;void main(){vec2 p=gl_PointCoord-.5;float a=cos(r),b=sin(r);p=mat2(a,b,-b,a)*p+.5;vec4 t=texture2D(m,p);gl_FragColor=vec4(c.rgb*(.45+.8*t.r),t.a*c.a);}`});
 const k=new T.Points(g,m);k.frustumCulled=false;k.renderOrder=o.ro||5;k.put=(i,x,y,z,sz,r,gg,b,a,ro=0)=>{p[i*3]=x;p[i*3+1]=y;p[i*3+2]=z;c[i*4]=r;c[i*4+1]=gg;c[i*4+2]=b;c[i*4+3]=a;s[i*2]=sz;s[i*2+1]=ro};k.done=()=>{for(const a of['position','col','s'])g.attributes[a].needsUpdate=true};k.n=n;return k}
// ---- explosion: call .at(age)
export function blast(s,pos,R0=6,seed=1,o={}){const rd=rng(seed),n=o.n||46,sm=puffs(n,{ro:6}),fi=puffs(n,{add:true,ro:7}),P=[];for(let i=0;i<n;i++){const a=rd()*6.28,e=Math.asin(rd()*(o.air?2:1)-(o.air?1:0));P.push([Math.cos(a)*Math.cos(e),Math.sin(e),Math.sin(a)*Math.cos(e),.35+rd()*.75,rd()*6.28,rd()])}
 const ns=o.sp||160,sp=new Float32Array(ns*3),sc=new Float32Array(ns*3),S=[];for(let i=0;i<ns;i++){const a=rd()*6.28,e=rd()*1.3+.1,v=(1.2+rd()*3.2)*R0;S.push([Math.cos(a)*Math.cos(e)*v,Math.sin(e)*v,Math.sin(a)*Math.cos(e)*v,.6+rd()*1.6]);sc.set([1,.62,.25],i*3)}const pt=points(sp,sc,.05*R0/6,{});
 const l=new T.PointLight('#ff9a48',0,0,1.5);l.position.copy(pos).add(V(0,R0*.5,0));s.add(sm,fi,pt,l);const g={l,heat:0,at(t){const on=t>0&&t<14;sm.visible=fi.visible=pt.visible=on;l.intensity=0;g.heat=0;if(!on)return;const e=1-Math.exp(-t*3.6);g.heat=Math.exp(-t*3.2);l.intensity=R0*R0*42*(Math.exp(-t*5)+.25*Math.exp(-t*1.1))*(.9+.1*Math.sin(t*50));
  for(let i=0;i<n;i++){const q=P[i],r=R0*q[3]*e*(1+t*.05),x=pos.x+q[0]*r,z=pos.z+q[2]*r,y=pos.y+q[1]*r*1.1+R0*(.10*t+.25*e)*(.6+q[5]*.8);const f=Math.exp(-t*(1.5+q[5]*1.6));sm.put(i,x+t*.25*R0*.12,y,z,R0*(.7+.55*e+t*.09)*(.7+q[5]*.6),.035+.65*f,.035+.22*f,.04+.05*f,.85*clamp(t*8)*Math.exp(-t*(o.fade||.26)),q[4]+t*.15*(q[5]-.5));fi.put(i,x,y,z,R0*(.45+.5*e)*(.7+q[5]*.5),5.5*f,2.1*f*f+.5*f,.5*f*f,f*.8,q[4]+t*.4)}sm.done();fi.done();
  for(let i=0;i<ns;i++){const v=S[i],k=clamp(1-t/v[3]);sp[i*3]=pos.x+v[0]*(1-Math.exp(-t*1.6))/1.6;sp[i*3+1]=pos.y+v[1]*t*Math.exp(-t*.5)-4.9*t*t;sp[i*3+2]=pos.z+v[2]*(1-Math.exp(-t*1.6))/1.6;sc[i*3]=3.2*k;sc[i*3+1]=1.7*k*k;sc[i*3+2]=.6*k*k*k}pt.geometry.attributes.position.needsUpdate=pt.geometry.attributes.color.needsUpdate=true}};g.at(-1);return g}
// ---- missile trail
export function trail(s,fn,n=60,o={}){const k=puffs(n,{ro:5,soft:1}),hd=points(new Float32Array(3),new Float32Array([6,3.6,1.6]),.8*(o.size||1),{}),rd=rng(o.seed||3),J=[];for(let i=0;i<n;i++)J.push([rd()-.5,rd()-.5,rd()-.5,rd()*6.28]);s.add(k,hd);const L=o.life||5,z=o.size||1;return{hd,at(t,T1=99){hd.visible=t>0&&t<T1;k.visible=t>0;if(t<=0)return;const p=fn(Math.min(t,T1));hd.geometry.attributes.position.setXYZ(0,p.x,p.y,p.z);hd.geometry.attributes.position.needsUpdate=true;for(let i=0;i<n;i++){const st=L/n,b=Math.floor(t/st)*st-i*st,a=t-b;if(b<0||b>T1){k.put(i,0,-999,0,0,0,0,0,0);continue}const q=fn(b),j=J[((Math.floor(b/st)%n)+n)%n],w=.25+a*.35,mn=q.distanceTo(fn(Math.max(0,b-st)))*1.7,f=Math.exp(-a*8),c=o.c||[.5,.52,.56];k.put(i,q.x+j[0]*w*z,q.y+j[1]*w*z,q.z+j[2]*w*z,Math.max(z*(.5+a*.55),mn),c[0]*.5+3*f,c[1]*.5+1.4*f,c[2]*.5+.4*f,.34*clamp(1-a/L)*(o.a||1),j[3])}k.done()}}}
