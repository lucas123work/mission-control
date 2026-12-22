from PIL import Image,ImageDraw,ImageFont,ImageEnhance,ImageFilter
im=Image.open('st/last_window_.8.jpg').crop((170,225,1370,900)).resize((1280,720),Image.LANCZOS)
im=ImageEnhance.Brightness(ImageEnhance.Contrast(im).enhance(1.12)).enhance(1.15)
import numpy as np
a=np.asarray(im).astype(float);x=np.linspace(0,1,1280);g=np.clip(1-.8*np.clip((.52-x)/.4,0,1),0,1);a*=g[None,:,None];im=Image.fromarray(a.clip(0,255).astype('uint8'))
d=ImageDraw.Draw(im)
def F(s): 
    f=ImageFont.truetype('archivo.ttf',s);f.set_variation_by_axes(AX);return f
from fontTools.ttLib import TTFont
t=TTFont('archivo.woff2');t.flavor=None;t.save('archivo.ttf');AX=[{'wght':900,'wdth':100}[a.axisTag] for a in t['fvar'].axes]
f=F(196);y=36
for i,w in enumerate(['THE','LAST','JOB']):
    d.text((44,y),w,font=f,fill='#f3efe6' if i<2 else '#ffb469');y+=178
b=F(74);d.rounded_rectangle((50,602,290,692),8,fill='#ff4a36');d.text((68,604),'2051',font=b,fill='#fff')
im.save('out/thumbnail.png')
