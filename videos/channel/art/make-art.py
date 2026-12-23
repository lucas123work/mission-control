from PIL import Image,ImageDraw,ImageFont,ImageEnhance,ImageFilter
import numpy as np
CR,OR,BL,INK='#f3efe6','#ffb469','#7fd0ff','#0a0c10'
def F(s,w=900): f=ImageFont.truetype('../film2/archivo.ttf',s);f.set_variation_by_axes([w,100]);return f
def crop(p,l,t,w,size,br=1.15,ct=1.12,sat=1.1):
    im=Image.open(p).convert('RGB');W,H=im.size;h=w*W*size[1]/size[0]/H
    assert l>=0 and t>=0 and l+w<=1.0001 and t+h<=1.0001,(p,l,t,w,h)
    im=im.resize(size,Image.LANCZOS,box=(l*W,t*H,(l+w)*W,(t+h)*H))
    return ImageEnhance.Color(ImageEnhance.Brightness(ImageEnhance.Contrast(im).enhance(ct)).enhance(br)).enhance(sat)
def T(im,p,s,z,c,w=900,blur=14):
    sh=Image.new('RGBA',im.size,(0,0,0,0));ImageDraw.Draw(sh).text(p,s,font=F(z,w),fill=(0,0,0,220));b=sh.filter(ImageFilter.GaussianBlur(blur));im.paste(b,(0,0),b);ImageDraw.Draw(im).text(p,s,font=F(z,w),fill=c)
def shade(im,k=.75,e=.5):
    a=np.asarray(im).astype(float);x=np.linspace(0,1,im.width);a*=(1-k*np.clip((e-x)/.3,0,1))[None,:,None];return Image.fromarray(a.clip(0,255).astype('uint8'))
S=(1280,720)
# episode 1
a=crop('last_window_01.png',.19,.25,.40,S,1.25);T(a,(44,170),'LAST',200,CR);T(a,(44,365),'ONE',200,OR);a.save('ep1-thumbnail-b.png')
crop('city_open_01.png',.20,.17,.62,S,1.7,1.1,1.15).save('ep1-thumbnail-c.png')
# episode 2
b=shade(crop('pres2.png',.05,.19,.62,S,1.2),.6,.42);T(b,(44,70),"IT'S",200,CR);T(b,(44,262),'OVER',200,OR);b.save('ep2-thumbnail-b.png')
e=shade(crop('p3.png',.15,.27,.54,S,1.12,1.15),.80,.50);T(e,(40,70),'TOO',215,CR);T(e,(40,272),'LATE',215,OR);ImageDraw.Draw(e).rounded_rectangle((50,548,300,656),12,fill='#ff4a36');ImageDraw.Draw(e).text((74,560),'2041',font=F(74),fill=CR);e.save('ep2-thumbnail-main.png')
c=crop('b623.5.png',.05,.16,.80,S,1.05,1.1,1.1);T(c,(44,40),'11 MINUTES',150,CR);c.save('ep2-thumbnail-c.png')
# logo: what happened (blue square) inside what might (orange ring)
n=3200;i=Image.new('RGB',(n,n),INK);d=ImageDraw.Draw(i);d.ellipse((380,380,2820,2820),outline=OR,width=340);d.rounded_rectangle((1190,1190,2010,2010),40,fill=BL);i=i.resize((800,800),Image.LANCZOS);i.save('logo-800.png')
# banner, everything important inside the 1546x423 area every device shows
g=crop('last_window_00.png',.0,.12,.74,(2560,1440),1.25,1.05)
g=shade(g,.45,.62);x=540
T(g,(x,535),'TOMORROW',136,CR,blur=20);T(g,(x,668),'ON RECORD',136,OR,blur=20);T(g,(x+4,832),'True stories. Possible futures. You decide.',42,CR,600,16);g.save('banner-2560x1440.png')
q=g.copy();ImageDraw.Draw(q).rectangle((507,508,2053,931),outline='red',width=4);q.resize((1280,720)).save('chk_banner.jpg')
sheet=Image.new('RGB',(1940,1660),'#0f0f0f')
o='/home/user/mission-control/videos/';L=[o+'the-last-job/thumbnail.png','ep1-thumbnail-b.png','ep1-thumbnail-c.png','ep2-thumbnail-main.png','ep2-thumbnail-b.png','ep2-thumbnail-c.png']
for k,p in enumerate(L):
    t=Image.open(p).convert('RGB');sheet.paste(t.resize((636,358),Image.LANCZOS),(8+k%3*644,8+k//3*366));sheet.paste(t.resize((168,94),Image.LANCZOS),(8+k*180,750))
sheet.paste(q.resize((1280,720)),(8,880));sheet.paste(i.resize((400,400)),(1320,880));sheet.paste(i.resize((48,48)),(1320,1320));sheet.paste(i.resize((24,24)),(1390,1330));sheet.save('sheet.jpg',quality=90)
