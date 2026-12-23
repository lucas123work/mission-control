from PIL import Image,ImageDraw,ImageFont,ImageEnhance,ImageFilter
import numpy as np,sys
im=Image.open(sys.argv[1]).convert('RGB');x0,y0,w=[int(v) for v in sys.argv[2:5]];im=im.crop((x0,y0,x0+w,y0+w*9//16)).resize((1280,720),Image.LANCZOS)
im=ImageEnhance.Brightness(ImageEnhance.Contrast(im).enhance(1.15)).enhance(1.12)
a=np.asarray(im).astype(float);x=np.linspace(0,1,1280);a*=(1-.80*np.clip((.50-x)/.30,0,1))[None,:,None];im=Image.fromarray(a.clip(0,255).astype('uint8'))
d=ImageDraw.Draw(im)
def F(s,w=900): f=ImageFont.truetype('archivo.ttf',s);f.set_variation_by_axes([w,100]);return f
def T(p,s,z,c):
    sh=Image.new('RGBA',im.size,(0,0,0,0));ImageDraw.Draw(sh).text(p,s,font=F(z),fill=(0,0,0,220));b=sh.filter(ImageFilter.GaussianBlur(14));im.paste(b,(0,0),b);ImageDraw.Draw(im).text(p,s,font=F(z),fill=c)
T((40,60),'TOO',215,'#f3efe6');T((40,262),'LATE',215,'#ffb469')
d=ImageDraw.Draw(im);d.rounded_rectangle((50,548,578,656),12,fill='#f3efe6');d.text((76,560),'11 MINUTES',font=F(72),fill='#0a0c10')
im.save('out/thumbnail.png');im.resize((320,180),Image.LANCZOS).save('th/small.png')
