#!/bin/bash
# ck.sh out.jpg n shot... : n evenly spaced frames per shot, one row per shot
cd "$(dirname "$0")"; o=$1;n=$2;shift 2;a=();for s in "$@";do f="";for((i=0;i<n;i++));do f="$f:$(python3 -c "print(round(($i+.5)/$n,3))")";done;a+=("$s$f");done
SHN=1 ./sheet.sh /dev/null.jpg "${a[@]}" >/dev/null 2>&1
../venv/bin/python - $o $n "$@" <<'P'
import sys
from PIL import Image
n=int(sys.argv[2]);S=sys.argv[3:];w=2560//n;h=w*9//16;im=Image.new('RGB',(n*w,len(S)*h))
for r,s in enumerate(S):
    for i in range(n):
        p=f'st/{s}_{round((i+.5)/n,3)}.jpg'
        try: im.paste(Image.open(p).resize((w,h),Image.LANCZOS),(i*w,r*h))
        except Exception as e: print('missing',p)
im.save(sys.argv[1],quality=88)
P
