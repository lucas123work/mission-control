#!/bin/bash
# sheet.sh out.jpg shot:frac... : stills, up to 4 browsers in parallel
cd "$(dirname "$0")"; o=$1;shift;rm -rf st;mkdir st;npx esbuild main.js --bundle --outfile=out.js --loader:.json=json --log-level=error||exit 1
n=$(( $# < 4 ? $# : 4 )); for ((i=0;i<n;i++)); do a=(); for ((j=i;j<$#;j+=n)); do k=$((j+1)); a+=("${!k}"); done; node run.cjs still "${a[@]}" & done | grep -vE "missing"; wait
../venv/bin/python - "$o" "$@" <<'P'
import sys
from PIL import Image
f=[f'st/{n}_{x}.jpg' for q in sys.argv[2:] for n,*r in [q.split(':')] for x in r]
c=1 if len(f)==1 else 2 if len(f)<=4 else 3 if len(f)<=12 else 4;w=1920 if c==1 else 960 if c<4 else 640;h=w*9//16
s=Image.new('RGB',(c*w,-(-len(f)//c)*h))
for i,x in enumerate(f):
    try: s.paste(Image.open(x).resize((w,h),Image.LANCZOS),(i%c*w,i//c*h))
    except Exception as e: print('no',x)
s.save(sys.argv[1],quality=90)
P
