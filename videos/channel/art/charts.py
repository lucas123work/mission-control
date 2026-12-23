from PIL import Image,ImageDraw,ImageFont,ImageFilter
import numpy as np
CR,OR,BL,RD='#f3efe6','#ffb469','#7fd0ff','#ff4a36';K=2;W,H=1280*K,720*K
def F(s,w=900): f=ImageFont.truetype('../film2/archivo.ttf',s*K);f.set_variation_by_axes([w,100]);return f
def base():
    i=Image.new('RGB',(W,H),'#0a0c10');d=ImageDraw.Draw(i)
    for x in range(0,W,64*K): d.line((x,0,x,H),fill='#12161d',width=K)
    for y in range(0,H,64*K): d.line((0,y,W,y),fill='#12161d',width=K)
    return i
def line(i,P,c,w=16,glow=1):
    P=[(x*K,y*K) for x,y in P];g=Image.new('RGB',i.size);ImageDraw.Draw(g).line(P,fill=c,width=w*2*K,joint='curve');g=g.filter(ImageFilter.GaussianBlur(26*K))
    i=Image.fromarray(np.clip(np.asarray(i).astype(int)+(np.asarray(g)*glow).astype(int),0,255).astype('uint8'));d=ImageDraw.Draw(i);d.line(P,fill=c,width=w*K,joint='curve')
    for x,y in(P[0],P[-1]): d.ellipse((x-w*K/2,y-w*K/2,x+w*K/2,y+w*K/2),fill=c)
    return i
def fill(i,P,yb,c,a):
    m=Image.new('L',i.size);ImageDraw.Draw(m).polygon([(x*K,y*K) for x,y in P]+[(P[-1][0]*K,yb*K),(P[0][0]*K,yb*K)],fill=a);i.paste(c,(0,0),m);return i
def arrow(d,a,b,c=CR,w=9):
    a,b=np.array(a,float)*K,np.array(b,float)*K;u=(b-a)/np.linalg.norm(b-a);n=np.array([-u[1],u[0]]);d.line([tuple(a),tuple(b-u*20*K)],fill=c,width=w*K);d.polygon([tuple(b),tuple(b-u*38*K+n*22*K),tuple(b-u*38*K-n*22*K)],fill=c)
def text(d,p,s,z,c,an='la'): d.text((p[0]*K,p[1]*K),s,font=F(z),fill=c,anchor=an)
# episode 1: every job, falling to one
x=np.linspace(-20,1090,300);y=150+455/(1+np.exp(-(x-640)/85));P=list(zip(x,y))
i=base();i=fill(i,P,720,RD,46);i=line(i,P,RD);d=ImageDraw.Draw(i)
d.ellipse([v*K for v in(1062,577,1118,633)],fill=OR,outline=CR,width=7*K)
text(d,(48,240),'HUMAN',100,CR);text(d,(48,335),'JOBS',100,CR);text(d,(1232,300),'HER',150,OR,'ra');arrow(d,(1092,445),(1091,558));text(d,(48,610),'2051',70,CR)
i.resize((1280,720),Image.LANCZOS).save('ep1-thumbnail-c.png')
# episode 2: the war is a spike, the president wakes up after it
y0=560;Q=[(-20,y0),(330,y0),(385,470),(430,500),(500,230),(545,300),(600,120),(650,190),(700,340),(735,300),(790,y0),(1300,y0)]
Q=[(a+(46 if 300<a<800 else 0),b) for a,b in Q];i=base();i=fill(i,Q[1:-1],y0,RD,120);i=line(i,Q,CR,10,.25);i=line(i,Q[1:-1],RD,14)
d=ImageDraw.Draw(i);text(d,(44,60),'AI WAR',108,CR);text(d,(44,176),'11 MIN',108,RD)
text(d,(1244,205),'PRESIDENT',66,OR,'ra');text(d,(1244,277),'WAKES UP',66,OR,'ra');arrow(d,(1050,365),(1026,532),OR);d.ellipse([v*K for v in(1002,539,1044,581)],fill=OR)
text(d,(44,610),'2041',70,CR)
i.resize((1280,720),Image.LANCZOS).save('ep2-thumbnail-c.png')
