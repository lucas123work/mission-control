#!/bin/bash
# all.sh [shot names...]  -> renders seg/<shot>.mp4
cd "$(dirname "$0")"
python3 - "$@" <<'P' | xargs -P 4 -L 1 sh -c 'node run.cjs r $1 $2 seg/$0.part.mp4 >seg/$0.log 2>&1 && mv seg/$0.part.mp4 seg/$0.mp4 && echo ok $0'
import json,math,sys
d=json.load(open('timing.json'));L=[]
for s in d['shots']:
    if len(sys.argv)>1 and s['name'] not in sys.argv[1:]: continue
    a,b=math.ceil(s['start']*24-1e-3),math.ceil(s['end']*24-1e-3);L.append((b-a,s['name'],a,b))
for n,k,a,b in sorted(L,reverse=True): print(k,a,b)
P
