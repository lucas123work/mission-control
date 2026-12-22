#!/bin/bash
# sheet.sh out name:fr:fr ...
o=$1;shift;rm -rf st;npx esbuild main.js --bundle --outfile=out.js --loader:.json=json --log-level=error||exit 1
node run.cjs still "$@"; cat $(ls -tr st/*.jpg) >/dev/null; ../venv/bin/python - "$o" <<'P'
import glob,os,sys
from PIL import Image
f=sorted(glob.glob('st/*.jpg'),key=os.path.getmtime);c=4;w,h=480,270
s=Image.new('RGB',(c*w,-(-len(f)//c)*h))
for i,x in enumerate(f): s.paste(Image.open(x).resize((w,h),Image.LANCZOS),(i%c*w,i//c*h))
s.save(sys.argv[1],quality=88)
P
