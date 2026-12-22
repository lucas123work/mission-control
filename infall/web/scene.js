/* scene.js: the living black hole behind the app.
   Light is traced through curved space (Schwarzschild metric, units where the horizon radius is 1),
   so the bent disc, the photon ring and the Einstein ring round the companion star all come out of the physics.
   createScene(canvas) returns the handle that app.js drives. Raw WebGL2, no library. */
(function () {
  "use strict";

  /* ---------- the nine looks, one for each real black hole on the ladder ----------
     Small holes have hotter, bluer discs; big ones run cooler and gold. */
  const hex = h => [1, 3, 5].map(i => Math.pow(parseInt(h.substr(i, 2), 16) / 255, 2.2));
  const L = (o) => Object.assign({
    hot: "#ffffff", mid: "#ffb066", cool: "#7a1f0c", rin: 2.7, rout: 9, bri: 1, den: 1, dop: .75, jet: 0, jetC: "#9cc4ff",
    spin: 1.5, spots: 0, starC: "#ffe9c4", starR: 0, starO: 9.6, cluster: 0, wave: 0, nebA: "#2b4a8f", nebB: "#5a2a4a", neb: .6
  }, o);
  const LOOKS = [
    /* Gaia BH1: quiet hole, a Sun-like star in orbit */
    L({ hot: "#f3f7ff", mid: "#86a9ff", cool: "#18307d", rin: 2.9, rout: 6.4, bri: .72, den: .72, starC: "#ffe2a8", starR: .95, starO: 9.4, nebA: "#16325f", nebB: "#1c2140", neb: .45 }),
    /* Cygnus X-1: feeding on a blue supergiant */
    L({ hot: "#ffffff", mid: "#7fd0ff", cool: "#0d3f86", rin: 2.6, rout: 7.6, bri: 1.05, den: .9, starC: "#a9c8ff", starR: 1.65, starO: 10.2, nebA: "#0f4a7a", nebB: "#2a2f6b", neb: .6 }),
    /* GW150914: two holes became one, space still ringing */
    L({ hot: "#ffffff", mid: "#a7b4ff", cool: "#2c1f86", rin: 2.6, rout: 8.2, bri: 1.05, den: .92, wave: .8, nebA: "#1d2f86", nebB: "#4a1f6b", neb: .62 }),
    /* GW190521: the impossible merger */
    L({ hot: "#fff6ff", mid: "#e29bff", cool: "#4a1470", rin: 2.6, rout: 8.6, bri: 1.05, den: .95, wave: 1.1, nebA: "#3a1f7a", nebB: "#7a1f5a", neb: .66 }),
    /* HLX-1: ringed by young blue stars */
    L({ hot: "#f2fff9", mid: "#58e0c0", cool: "#0b4f5e", rin: 2.6, rout: 8.8, bri: 1.05, den: .95, cluster: 1, nebA: "#0b5a58", nebB: "#123a6b", neb: .7 }),
    /* Sagittarius A*: hot spots racing round the middle of our galaxy */
    L({ hot: "#fff0cf", mid: "#ff8f3c", cool: "#7d1d08", rin: 2.5, rout: 8.2, bri: 1.1, den: .92, spots: 1, cluster: .8, nebA: "#6b2f12", nebB: "#7a4a1a", neb: .85 }),
    /* M31*: Andromeda */
    L({ hot: "#fff4ea", mid: "#ff7f8e", cool: "#7a1238", rin: 2.5, rout: 9, bri: 1.12, den: .96, cluster: .5, nebA: "#6b1f3f", nebB: "#2f2a7a", neb: .8 }),
    /* M87*: the first one photographed, with its jet */
    L({ hot: "#fff6dd", mid: "#ffa541", cool: "#8a260a", rin: 2.5, rout: 9.6, bri: 1.2, den: 1, jet: 1, jetC: "#8fb8ff", nebA: "#5a2f1a", nebB: "#1f2f6b", neb: .75 }),
    /* TON 618 */
    L({ hot: "#ffffff", mid: "#ffcf86", cool: "#b5380f", rin: 2.45, rout: 11.4, bri: 1.55, den: 1, dop: .62, jet: 1.35, jetC: "#bcd4ff", spin: 1.9, nebA: "#7a3a16", nebB: "#2a3f8a", neb: .95 })
  ].map(o => { for (const k of ["hot", "mid", "cool", "jetC", "starC", "nebA", "nebB"]) o[k] = hex(o[k]); return o; });
  const mix = (a, b, t) => a + (b - a) * t;
  function blend(f) {
    const i = Math.max(0, Math.min(LOOKS.length - 1, Math.floor(f))), j = Math.min(LOOKS.length - 1, i + 1), t = f - i, a = LOOKS[i], b = LOOKS[j], o = {};
    for (const k in a) o[k] = Array.isArray(a[k]) ? a[k].map((v, n) => mix(v, b[k][n], t)) : mix(a[k], b[k], t);
    return o;
  }

  /* ---------- shaders ---------- */
  const VS = `#version 300 es
in vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`;

  const HOLE = `#version 300 es
precision highp float;
layout(location=0) out vec4 oC;layout(location=1) out vec4 oD;
uniform vec2 uC;uniform float uF,uT,uRin,uRout,uBri,uDen,uDop,uJet,uSpin,uSpots,uFlare,uStarR,uSteps;
uniform vec3 uRo,uHot,uMid,uCool,uJetC,uStarC,uStarP;uniform mat3 uM;uniform sampler2D uN;
const float RB=13.;
vec3 ramp(float k){vec3 c=mix(uCool*.7,uMid,smoothstep(.34,1.02,k));return mix(c,uHot,smoothstep(.86,1.55,k));}
float streak(float a,float r,float s){
  float u=a*.15915494+.21*log(r);
  return texture(uN,vec2(u*2.+s,r*.19+s*1.7)).r*.44+texture(uN,vec2(u*5.-s,r*.61+s)).g*.34+texture(uN,vec2(u*9.+s*2.,r*1.9)).b*.22;}
vec4 disk(vec3 c,vec3 v){
  float r=length(c.xz);if(r<uRin||r>uRout)return vec4(0.);
  float x=(r-uRin)/(uRout-uRin),a=atan(c.z,c.x),om=uSpin*pow(r,-1.5);
  float TF=22.,f1=fract(uT/TF),f2=fract(uT/TF+.5),s1=floor(uT/TF)*.37,s2=floor(uT/TF+.5)*.53+.11;
  float n=mix(streak(a-om*f1*TF,r,s1),streak(a-om*f2*TF,r,s2),abs(2.*f1-1.));
  n=clamp((n-.5)*1.9+.5,0.,1.);
  float edge=smoothstep(0.,.045,x)*(1.-smoothstep(.42,1.,x));
  float d=smoothstep(.2,.86,n);
  float q=uRin/r,tf=pow(q,.75)*pow(max(1.-sqrt(q)*.985,0.),.25)*2.05;
  float be=sqrt(.5/(r-1.)),cs=dot(vec3(-c.z,0.,c.x)/r,-v);
  float g=sqrt(1.-be*be)/(1.-be*cs)*sqrt(1.-1./r);
  float k=tf*mix(1.,g*1.18,uDop);
  float I=.62*uBri*(1.+uFlare*1.8)*pow(k,2.1)*(.1+1.75*d*d+.3*d);
  if(uSpots>0.){for(int i=0;i<3;i++){float fi=float(i),rs=uRin*1.25+fi*.95,an=uSpin*1.2*pow(rs,-1.5)*uT+fi*2.3;
    vec2 e=c.xz-rs*vec2(cos(an),sin(an));I+=uSpots*2.6*exp(-dot(e,e)*(3.4-fi*.7))*k;}}
  float al=clamp(edge*(.1+1.05*d)*uDen,0.,1.);
  return vec4(ramp(k)*I*edge,al);}
void main(){
  vec2 px=(gl_FragCoord.xy-uC)/uF;vec3 rd=normalize(uM*vec3(px,1.));
  oC=vec4(0.,0.,0.,1.);oD=vec4(rd,0.);
  float tc=-dot(uRo,rd),b2=dot(uRo,uRo)-tc*tc;
  if(b2>RB*RB||tc<0.)return;
  vec3 p=uRo+rd*(tc-sqrt(RB*RB-b2)),v=rd,Lm=cross(p,v);float h2=dot(Lm,Lm),r2=dot(p,p);
  vec3 col=vec3(0.),acc=-1.5*h2*p/(r2*r2*sqrt(r2));float T=1.;bool cap=false;int nx=0;
  for(int i=0;i<120;i++){
    if(float(i)>uSteps){cap=r2<9.;break;}
    float r=sqrt(r2),dt=(.082*r+.012)*(110./uSteps);
    vec3 pn=p+v*dt+.5*acc*dt*dt;float rn2=dot(pn,pn);
    vec3 an=-1.5*h2*pn/(rn2*rn2*sqrt(rn2)),vn=v+.5*(acc+an)*dt;
    if(uJet>0.){float ay=abs(pn.y),w=.1+.058*ay,rr=dot(pn.xz,pn.xz),f=exp(-rr/(w*w));
      if(f>.002){float n=texture(uN,vec2(ay*.05-uT*.03,sign(pn.y)*.25+.3)).r*.6+texture(uN,vec2(ay*.21-uT*.09,sign(pn.y)*.4+.1)).g*.4;
        col+=T*mix(uHot,uJetC,smoothstep(1.,5.,ay))*uJet*f*smoothstep(1.,2.6,ay)*exp(-ay*.3)*smoothstep(12.5,5.5,ay)*(.45+.9*n)*1.35*dt;}}
    if(p.y*pn.y<0.&&nx<2){nx++;float s=p.y/(p.y-pn.y);vec4 k=disk(mix(p,pn,s),normalize(v));col+=T*k.rgb;T*=1.-k.a;}
    if(uStarR>0.){vec3 sg=pn-p;float s=clamp(dot(uStarP-p,sg)/dot(sg,sg),0.,1.);vec3 q=p+sg*s-uStarP;float d2=dot(q,q),R2=uStarR*uStarR;
      col+=T*uStarC*dt*.10*exp(-max(sqrt(d2)-uStarR,0.)*2.1);
      if(d2<R2){float m=sqrt(1.-d2/R2);vec3 nn=q/uStarR;float gr=texture(uN,nn.xy*.55+vec2(uT*.004,0.)).g;
        col+=T*uStarC*(.5+1.35*m)*(.72+.6*gr)*1.9;T=0.;cap=true;break;}}
    p=pn;v=vn;acc=an;r2=rn2;
    if(rn2<1.02||(h2<6.6&&rn2<5.6)){cap=true;break;}
    if(rn2>RB*RB&&dot(p,v)>0.)break;
    if(T<.015){cap=true;break;}
  }
  float bb=sqrt(max(b2,0.)),p1=(bb-2.655)/.034,p2=(bb-2.67)/.12,pr=exp(-p1*p1)+.3*exp(-p2*p2);
  vec3 sd=normalize(cross(vec3(1e-4,1.,0.),uRo));float side=.62+.38*dot(normalize(uM*vec3(px+vec2(1e-5,2e-5),0.)),sd);
  col+=T*mix(uMid,uHot,.45)*pr*uBri*(.1+.62*side*side)*(1.+uFlare);
  oC=vec4(col,cap?0.:T);oD=vec4(normalize(mix(normalize(v),rd,smoothstep(RB*.8,RB,bb))),1.);
}`;

  const DOWN = `#version 300 es
precision highp float;out vec4 o;uniform sampler2D uS;uniform vec2 uP;uniform float uFirst;
void main(){vec2 u=gl_FragCoord.xy*2.*uP;
  vec4 c=texture(uS,u)*4.+texture(uS,u+uP*vec2(1.,1.))+texture(uS,u+uP*vec2(-1.,1.))+texture(uS,u+uP*vec2(1.,-1.))+texture(uS,u+uP*vec2(-1.,-1.));
  c/=8.;if(uFirst>.5){float l=max(c.r,max(c.g,c.b));c.rgb*=smoothstep(.12,1.1,l);c.rgb=min(c.rgb,vec3(6.));}o=vec4(c.rgb,1.);}`;
  const UP = `#version 300 es
precision highp float;out vec4 o;uniform sampler2D uS;uniform vec2 uP,uR;
void main(){vec2 u=gl_FragCoord.xy/uR;vec3 c=texture(uS,u).rgb*4.;
  c+=(texture(uS,u+uP*vec2(1.,0.)).rgb+texture(uS,u-uP*vec2(1.,0.)).rgb+texture(uS,u+uP*vec2(0.,1.)).rgb+texture(uS,u-uP*vec2(0.,1.)).rgb)*2.;
  c+=texture(uS,u+uP).rgb+texture(uS,u-uP).rgb+texture(uS,u+uP*vec2(1.,-1.)).rgb+texture(uS,u+uP*vec2(-1.,1.)).rgb;o=vec4(c/16.,1.);}`;

  const NEB = `#version 300 es
precision highp float;out vec4 o;uniform vec2 uR;
float h(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float n(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*n(p);p=p*2.03+7.1;a*=.5;}return s;}
void main(){vec2 u=gl_FragCoord.xy/uR;float ph=(u.x-.5)*6.2831853,th=u.y*3.14159265;
  vec3 d=vec3(sin(th)*cos(ph),cos(th),sin(th)*sin(ph));
  vec3 w=vec3(fb(d*2.1+3.),fb(d*2.1+11.),fb(d*2.1+23.));
  float a=fb(d*2.6+w*2.2),b=fb(d*3.4+w*1.7+40.),c=fb(d*7.+w*3.+80.);
  float bd=dot(d,normalize(vec3(.35,.86,.36)))*2.7,band=exp(-bd*bd);
  o=vec4(pow(smoothstep(.36,.86,a),1.6)*(.35+.9*band),pow(smoothstep(.4,.88,b),1.7)*(.4+.8*band),band*(.35+.65*smoothstep(.3,.75,c)),1.);}`;

  const COMP = `#version 300 es
precision highp float;out vec4 o;
uniform vec2 uR,uC;uniform float uF,uT,uNeb,uDim,uWarp,uFlare,uCluster,uBloom,uExp,uWave,uDpr,uSh;
uniform vec4 uRip[3];uniform vec3 uNebA,uNebB,uFwd,uDisc;uniform mat3 uM;uniform sampler2D uS,uD,uB,uNb;
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec3 layer(vec3 d,float n,float th,float sz,float tw){
  vec3 a=abs(d);float m=max(a.x,max(a.y,a.z)),f;vec2 u;
  if(a.x==m){u=d.yz/a.x;f=d.x>0.?0.:1.;}else if(a.y==m){u=d.xz/a.y;f=d.y>0.?2.:3.;}else{u=d.xy/a.z;f=d.z>0.?4.:5.;}
  u*=n;vec2 id=floor(u),g=fract(u)-.5;id+=f*vec2(71.3,37.7);
  float r=h1(id);if(r<th)return vec3(0.);
  float r2=h1(id+7.7),r3=h1(id+3.3);vec2 e=(g-(vec2(r2,r3)-.5)*.66)/n;
  float b=(r-th)/(1.-th);b=.18+.82*b*b*b;
  float dd=length(e)*(.8+.2*m),c=exp(-dd*dd/(sz*sz))+.16*b*exp(-dd/(sz*3.2));
  float tk=1.-tw*.45*(.5+.5*sin(uT*(1.2+r2*2.6)+r3*40.));
  vec3 tint=mix(vec3(1.,.72,.5),vec3(.62,.77,1.),smoothstep(.15,.7,r3));tint=mix(tint,vec3(1.),.45);
  return tint*c*b*tk*smoothstep(0.,.15,.5-max(abs(g.x),abs(g.y)));}
vec3 stars(vec3 d,float px){
  vec3 c=layer(d,13.,.86,px*1.25,1.)*1.5;c+=layer(d.zxy,29.,.8,px*.92,1.)*.85;c+=layer(d.yzx,61.,.76,px*.72,.4)*.42;return c;}
void main(){
  vec2 px=gl_FragCoord.xy;float pa=1./uF;
  for(int i=0;i<3;i++){vec4 k=uRip[i];if(k.w>0.){vec2 e=px-k.xy;float d=length(e)+1.,x=(d-k.z)/(70.*uDpr);px+=e/d*sin(x*5.2)*exp(-x*x)*k.w*uDpr;}}
  if(uWave>0.){vec2 e=px-uC;float d=length(e)+1.,w=d*pa*.0918/uSh;px+=e/d*sin(w*46.-uT*3.1)*uWave*uDpr*1.7*smoothstep(.13,.3,w)*exp(-w*1.6);}
  vec2 uv=px/uR,q=(px-uC)/uF;vec4 s=texture(uS,uv),D=texture(uD,uv);
  vec3 rd=normalize(uM*vec3(q,1.)),dir=normalize(mix(rd,D.xyz,clamp(D.w,0.,1.)));
  float st=length(fwidth(dir))*uF*.7,sk=smoothstep(26.,5.,st);
  vec3 sc=stars(dir,pa*uDpr*.62)*sk;
  if(uWarp>.004){float j=h1(gl_FragCoord.xy*.37+uT);for(int i=0;i<14;i++){float f=(float(i)+j)/14.,z=1.-uWarp*f*.3;sc+=(layer(normalize(uM*vec3(q*z,1.)),13.,.86,pa*uDpr*1.1,0.)*2.+layer(normalize(uM*vec3(q*z,1.)).zxy,29.,.8,pa*uDpr*.8,0.))*sk*(1.-f)*.34*min(1.,uWarp*3.);}}
  if(uCluster>0.){float ac=acos(clamp(dot(dir,uFwd),-1.,1.))/.34,w=exp(-ac*ac);sc+=(layer(dir.yxz,44.,.72,pa*uDpr*.95,1.)*1.5+layer(dir.xzy,80.,.7,pa*uDpr*.7,1.)*.7)*w*uCluster*sk*vec3(.75,.9,1.15);}
  vec2 eq=vec2(atan(dir.z,dir.x)*.15915494+.5,acos(clamp(dir.y,-1.,1.))*.31830989);
  vec3 nb=textureLod(uNb,eq,0.).rgb;
  vec3 bg=sc+(uNebA*nb.r*.62+uNebB*nb.g*.55+mix(uNebA,vec3(.5),.35)*nb.b*.16)*uNeb*.55;
  vec3 c=bg*s.a+s.rgb;
  c+=texture(uB,uv).rgb*uBloom;
  float dc=length(q);c+=uDisc*uFlare*(.2*exp(-dc*6.)+.05*exp(-dc*2.))*smoothstep(uSh*.86,uSh*1.7,dc);
  c*=uExp*(1.-uDim);
  c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);
  c=pow(clamp(c,0.,1.),vec3(1./2.2));
  c+=(h1(gl_FragCoord.xy+fract(uT)*61.)-.5)/200.;
  o=vec4(c,1.);}`;

  /* ---------- helpers ---------- */
  function noiseTex() {
    const N = 256, out = new Uint8Array(N * N * 4);
    let seed = 618; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let ch = 0; ch < 3; ch++) {
      const acc = new Float32Array(N * N); let amp = .5, tot = 0;
      for (let o = 0; o < 5; o++) {
        const P = 4 << o, g = Float32Array.from({ length: P * P }, rnd), st = N / P;
        for (let y = 0; y < N; y++) {
          const fy = y / st, y0 = fy | 0, ty = fy - y0, sy = ty * ty * (3 - 2 * ty), a = (y0 % P) * P, b = ((y0 + 1) % P) * P;
          for (let x = 0; x < N; x++) {
            const fx = x / st, x0 = fx | 0, tx = fx - x0, sx = tx * tx * (3 - 2 * tx), x1 = (x0 + 1) % P;
            const u = g[a + x0] + (g[a + x1] - g[a + x0]) * sx, v = g[b + x0] + (g[b + x1] - g[b + x0]) * sx;
            acc[y * N + x] += (u + (v - u) * sy) * amp;
          }
        }
        tot += amp; amp *= .55;
      }
      let lo = 9, hi = -9; for (const v of acc) { if (v < lo) lo = v; if (v > hi) hi = v; }
      for (let i = 0; i < N * N; i++) out[i * 4 + ch] = (acc[i] - lo) / (hi - lo) * 255;
    }
    for (let i = 0; i < N * N; i++) out[i * 4 + 3] = 255;
    return out;
  }
  let NOISE = null;

  const SHADOW = .0918;            // tan of the shadow's angular radius seen from distance D
  const D = 28, NEAR = 42;

  function createScene(canvas, opt = {}) {
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "high-performance", preserveDrawingBuffer: !!opt.keep });
    if (!gl) return null;
    let half = gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float");
    gl.getExtension("OES_texture_float_linear");
    if (!half) return null;

    const progs = {};
    function prog(name, fs) {
      const mk = (t, s) => { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); return sh; };
      const p = gl.createProgram(), v = mk(gl.VERTEX_SHADER, VS), f = mk(gl.FRAGMENT_SHADER, fs);
      gl.attachShader(p, v); gl.attachShader(p, f); gl.bindAttribLocation(p, 0, "a"); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(name + ": " + (gl.getShaderInfoLog(f) || gl.getProgramInfoLog(p)));
      const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n.replace("[0]", "")] = gl.getUniformLocation(p, n); }
      return progs[name] = { p, u };
    }
    function tex(w, h, fmt, type, data, wrap, inner) {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, inner, w, h, 0, fmt, type, data);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap); return t;
    }
    const target = (w, h, n = 1) => {
      const f = gl.createFramebuffer(), ts = []; gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      for (let i = 0; i < n; i++) { const t = tex(w, h, gl.RGBA, gl.HALF_FLOAT, null, gl.CLAMP_TO_EDGE, gl.RGBA16F); ts.push(t); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0); }
      if (n > 1) gl.drawBuffers(ts.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error("target");
      return { f, t: ts, w, h };
    };
    const drop = t => { if (t) { t.t.forEach(x => gl.deleteTexture(x)); gl.deleteFramebuffer(t.f); } };

    let noise, neb, holeT, chain = [], W = 0, H = 0, dpr = 1, q = opt.q || 1, ready = false;
    function boot() {
      const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      prog("hole", HOLE); prog("down", DOWN); prog("up", UP); prog("neb", NEB); prog("comp", COMP);
      NOISE = NOISE || noiseTex(); noise = tex(256, 256, gl.RGBA, gl.UNSIGNED_BYTE, NOISE, gl.REPEAT, gl.RGBA);
      const nw = 1024, nh = 512; neb = tex(nw, nh, gl.RGBA, gl.UNSIGNED_BYTE, null, gl.CLAMP_TO_EDGE, gl.RGBA);
      gl.bindTexture(gl.TEXTURE_2D, neb); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, neb, 0);
      gl.viewport(0, 0, nw, nh); gl.useProgram(progs.neb.p); gl.uniform2f(progs.neb.u.uR, nw, nh); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.deleteFramebuffer(f);
      ready = true;
    }
    function size(w, h, d) {
      W = w; H = h; dpr = d; canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); alloc();
    }
    function alloc() {
      if (!ready || !W) return; drop(holeT); chain.forEach(drop); chain = [];
      const w = Math.max(64, Math.round(W * q)), h = Math.max(64, Math.round(H * q)); holeT = target(w, h, 2);
      let cw = w, ch = h; for (let i = 0; i < 6 && Math.min(cw, ch) > 8; i++) { cw = Math.max(2, cw >> 1); ch = Math.max(2, ch >> 1); chain.push(target(cw, ch)); }
    }
    const bindT = (u, t, n) => { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u, n); };

    /* camera: a = {cx, cy, R, inc, roll, az} in CSS px and radians */
    function camera(a) {
      /* small on screen means further away, not a wider lens, so the stars keep their size */
      const R = Math.max(2.5, a.R), far = R < NEAR ? D * NEAR / R : D, si = Math.sin(a.inc), ci = Math.cos(a.inc), sa = Math.sin(a.az || 0), ca = Math.cos(a.az || 0);
      const ro = [far * si * ca, far * ci, far * si * sa], f = [-si * ca, -ci, -si * sa];
      let r = [sa, 0, -ca], u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
      if (u[1] < 0) { r = r.map(x => -x); u = u.map(x => -x); }
      const cr = Math.cos(a.roll), sr = Math.sin(a.roll);
      const R2 = r.map((x, i) => x * cr + u[i] * sr), U2 = u.map((x, i) => u[i] * cr - r[i] * sr);
      return { ro, f, r: R2, u: U2, focal: Math.max(NEAR, R) / SHADOW, dist: far, gone: a.R < 2.5 ? Math.max(0, (a.R - 1) / 1.5) : 1 };
    }
    /* where a point of the disc plane lands on screen (no light bending) */
    function project(a, x, y, z) {
      const c = camera(a), v = [x - c.ro[0], y - c.ro[1], z - c.ro[2]], dot = (m, n) => m[0] * n[0] + m[1] * n[1] + m[2] * n[2], d = dot(v, c.f);
      return { x: a.cx + dot(v, c.r) / d * c.focal, y: a.cy - dot(v, c.u) / d * c.focal, d };
    }

    function draw(a, look, t, fx = {}) {
      if (!ready || !holeT) return;
      const c = camera(a), k = holeT.w / W, M = [...c.r, ...c.u, ...c.f];
      const starA = t * .16 + .6, so = look.starO;
      /* the companion's orbit holds the line of sight, so once a lap it passes right behind the hole */
      const e1 = c.f, e2 = c.r, tilt = .16, star = [0, 1, 2].map(i => so * (Math.cos(starA) * e1[i] + Math.sin(starA) * (e2[i] * Math.cos(tilt) + c.u[i] * Math.sin(tilt) * .7)));
      gl.disable(gl.BLEND);
      gl.bindFramebuffer(gl.FRAMEBUFFER, holeT.f); gl.viewport(0, 0, holeT.w, holeT.h);
      gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 1]); gl.clearBufferfv(gl.COLOR, 1, [0, 0, 0, 0]);
      const X = a.cx * k, Y = (H - a.cy) * k, S = 13 / c.dist * c.focal * k * 1.1 + 2;
      const x0 = Math.max(0, Math.floor(X - S)), y0 = Math.max(0, Math.floor(Y - S)), x1 = Math.min(holeT.w, Math.ceil(X + S)), y1 = Math.min(holeT.h, Math.ceil(Y + S));
      if (x1 > x0 && y1 > y0 && !(fx.empty)) {
        gl.enable(gl.SCISSOR_TEST); gl.scissor(x0, y0, x1 - x0, y1 - y0);
        const { p, u } = progs.hole; gl.useProgram(p);
        gl.uniform2f(u.uC, X, Y); gl.uniform1f(u.uF, c.focal * k); gl.uniform1f(u.uT, t); gl.uniform3fv(u.uRo, c.ro); gl.uniformMatrix3fv(u.uM, false, M);
        gl.uniform1f(u.uRin, look.rin); gl.uniform1f(u.uRout, look.rout); gl.uniform1f(u.uBri, look.bri * (fx.bri ?? 1) * c.gone); gl.uniform1f(u.uDen, look.den); gl.uniform1f(u.uDop, look.dop);
        gl.uniform1f(u.uJet, look.jet); gl.uniform1f(u.uSpin, look.spin); gl.uniform1f(u.uSpots, look.spots); gl.uniform1f(u.uFlare, fx.flare || 0); gl.uniform1f(u.uSteps, fx.steps || 110);
        gl.uniform3fv(u.uHot, look.hot); gl.uniform3fv(u.uMid, look.mid); gl.uniform3fv(u.uCool, look.cool); gl.uniform3fv(u.uJetC, look.jetC);
        gl.uniform3fv(u.uStarC, look.starC); gl.uniform3fv(u.uStarP, star); gl.uniform1f(u.uStarR, look.starR < .05 ? 0 : look.starR);
        bindT(u.uN, noise, 0); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.SCISSOR_TEST);
      }
      /* bloom */
      { const { p, u } = progs.down; gl.useProgram(p); let src = holeT;
        chain.forEach((d, i) => { gl.bindFramebuffer(gl.FRAMEBUFFER, d.f); gl.viewport(0, 0, d.w, d.h); gl.uniform2f(u.uP, 1 / src.w, 1 / src.h); gl.uniform1f(u.uFirst, i ? 0 : 1); bindT(u.uS, src.t[0], 0); gl.drawArrays(gl.TRIANGLES, 0, 3); src = d; }); }
      { const { p, u } = progs.up; gl.useProgram(p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
        for (let i = chain.length - 1; i > 0; i--) { const s = chain[i], d = chain[i - 1]; gl.bindFramebuffer(gl.FRAMEBUFFER, d.f); gl.viewport(0, 0, d.w, d.h); gl.uniform2f(u.uP, 1 / s.w, 1 / s.h); gl.uniform2f(u.uR, d.w, d.h); bindT(u.uS, s.t[0], 0); gl.drawArrays(gl.TRIANGLES, 0, 3); }
        gl.disable(gl.BLEND); }
      /* final picture, stars at full sharpness */
      { const { p, u } = progs.comp; gl.useProgram(p); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height);
        gl.uniform2f(u.uR, canvas.width, canvas.height); gl.uniform2f(u.uC, a.cx * dpr, (H - a.cy) * dpr); gl.uniform1f(u.uF, c.focal * dpr); gl.uniform1f(u.uT, t); gl.uniform1f(u.uDpr, dpr);
        gl.uniformMatrix3fv(u.uM, false, M); gl.uniform3fv(u.uFwd, c.f); gl.uniform1f(u.uNeb, look.neb * (fx.neb ?? 1)); gl.uniform3fv(u.uNebA, look.nebA); gl.uniform3fv(u.uNebB, look.nebB); gl.uniform3fv(u.uDisc, look.mid);
        gl.uniform1f(u.uDim, fx.dim || 0); gl.uniform1f(u.uWarp, fx.warp || 0); gl.uniform1f(u.uFlare, fx.flare || 0); gl.uniform1f(u.uSh, a.R / c.focal); gl.uniform1f(u.uCluster, look.cluster); gl.uniform1f(u.uBloom, .16); gl.uniform1f(u.uExp, fx.exp ?? 1.02); gl.uniform1f(u.uWave, look.wave * (fx.still ? 0 : 1));
        const rip = new Float32Array(12); (fx.rip || []).slice(0, 3).forEach((r, i) => rip.set([r.x * dpr, (H - r.y) * dpr, r.r * dpr, r.a], i * 4)); gl.uniform4fv(u.uRip, rip);
        bindT(u.uS, holeT.t[0], 0); bindT(u.uD, holeT.t[1], 1); bindT(u.uB, chain[0].t[0], 2); bindT(u.uNb, neb, 3); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    }
    try { boot(); } catch (e) { console.error("scene", e.message); return null; }
    canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); ready = false; holeT = null; chain = []; });
    canvas.addEventListener("webglcontextrestored", () => { try { half = gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"); boot(); alloc(); } catch (e) { } });
    return {
      gl, size, draw, project, camera, get q() { return q; }, set q(v) { q = v; alloc(); }, finish() { gl.finish(); },
      destroy() { drop(holeT); chain.forEach(drop); const x = gl.getExtension("WEBGL_lose_context"); if (x) x.loseContext(); }
    };
  }

  window.Hole = { createScene, LOOKS, blend, SHADOW, D };
})();
