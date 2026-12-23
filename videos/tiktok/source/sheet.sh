#!/bin/bash
# sheet.sh ep out.jpg cols shot:frac...
cd "$(dirname "$0")"; e=$1;o=$2;c=$3;shift 3; ./build.sh||exit 1; rm -rf $e/st;mkdir $e/st
n=$(( $# < 4 ? $# : 4 )); for ((i=0;i<n;i++)); do a=(); for ((j=i;j<$#;j+=n)); do k=$((j+1)); a+=("${!k}"); done; node run.cjs $e still "${a[@]}" & done; wait
../venv/bin/python - $e $o $c "$@" <<'Q'
import sys
from PIL import Image,ImageDraw
e,o,c=sys.argv[1],sys.argv[2],int(sys.argv[3]);f=[(f'{e}/st/{n}_{x}.jpg',n+' '+x) for q in sys.argv[4:] for n,*r in [q.split(':')] for x in r];w=[1080,540,540,480,400,330,280][min(c,7)-1] if c<8 else 240;h=w*16//9
s=Image.new('RGB',(c*(w+6),-(-len(f)//c)*(h+6)))
for i,(x,n) in enumerate(f):
    try: im=Image.open(x).resize((w,h),Image.LANCZOS);ImageDraw.Draw(im).text((4,h-14),n,fill=(255,255,0));s.paste(im,(i%c*(w+6),i//c*(h+6)))
    except Exception as z: print('no',x)
s.save(o,quality=88)
Q
