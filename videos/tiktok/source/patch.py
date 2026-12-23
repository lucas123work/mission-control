import re
for e in('e1','e2'):
    p=e+'/core.js';s=open(p).read()
    def r(a,b,n=1):
        global s
        assert s.count(a)>=1,(a,s.count(a)); s=s.replace(a,b)
    r("export const W=1920,H=1080;","export const W=1920,H=1080,VW=1080,VH=1920;")
    r("r.setSize(W,H,false)","r.setSize(VW,VH,false)")
    r("R.A=mk(W,H,{samples:4});R.A.depthTexture=new T.DepthTexture(W,H,","R.A=mk(VW,VH,{samples:4});R.A.depthTexture=new T.DepthTexture(VW,VH,")
    r("R.B=mk(W,H)","R.B=mk(VW,VH)")
    for q in('q1','q2','q3'): r(f"R.{q}=mk(W/4,H/4)",f"R.{q}=mk(VW/4,VH/4)")
    r("vec2(cos(a)*.5625,sin(a))*r*.017","vec2(cos(a),sin(a)*.5625)*r*.017")
    r("vec2(2./1920.,2./1080.)","vec2(2./1080.,2./1920.)")
    r("vec2(f*2.6/480.,0.)","vec2(f*2.6/270.,0.)")
    r("new EffectComposer(r,mk(W,H))","new EffectComposer(r,mk(VW,VH))")
    r("new T.Vector2(W/2,H/2)","new T.Vector2(VW/2,VH/2)")
    r("cv.width=W;cv.height=H;R.g=cv.getContext('2d');","cv.width=VW;cv.height=VH;R.g=cv.getContext('2d');R.M=[1,-420,420];")
    r("const p=v.clone().project(cam);return[(p.x*.5+.5)*W,(-p.y*.5+.5)*H,p.z<1]};","const p=v.clone().project(cam),[k,ox,oy]=R.M;return[((p.x*.5+.5)*VW-ox)/k,((-p.y*.5+.5)*VH-oy)/k,p.z<1]};")
    r("const p=proj(P.sunAt,cam);R.mRy.uniforms.c.value.set(p[0]/W,1-p[1]/H)","const p=P.sunAt.clone().project(cam);R.mRy.uniforms.c.value.set(p.x*.5+.5,p.y*.5+.5)")
    r("g.rect(0,y-px*1.02,W,px*1.32)","g.rect(-4000,y-px*1.02,9920,px*1.32)")
    open(p,'w').write(s)
