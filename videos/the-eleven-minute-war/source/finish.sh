#!/bin/bash
# finish.sh name title: check chunks, join, build rewind (if any), encode 1440p master + 1080p
cd "$(dirname "$0")"; mkdir -p join seg out
python3 - <<'P' || exit 1
import json,math,subprocess,glob,sys,os
from concurrent.futures import ThreadPoolExecutor as X
d=json.load(open('timing.json'));cnt=lambda f:int(subprocess.check_output(['ffprobe','-v','error','-count_packets','-select_streams','v','-show_entries','stream=nb_read_packets','-of','csv=p=0',f]).decode().strip().strip(','))
o=[];bad=0;tot=0
for s in d['shots']:
    n=math.ceil(s['end']*24-1e-3)-math.ceil(s['start']*24-1e-3);F=sorted(f for f in glob.glob(f"ch/{s['name']}_[0-9][0-9].mp4"))
    if s['name']=='rewind': o.append(('rewind',['seg/rewind.mp4']));tot+=n;continue
    with X(4) as e: c=sum(e.map(cnt,F))
    open(f"join/{s['name']}.txt",'w').write(''.join(f"file '{os.path.abspath(f)}'\n" for f in F))
    if c!=n: print('BAD',s['name'],c,n);bad=1
    tot+=c;o.append((s['name'],F))
open('join/all.txt','w').write(''.join(f"file '{os.path.abspath(f)}'\n" for _,F in o for f in F));print(tot,'frames',tot/24,'s; sound',d['dur']);sys.exit(bad)
P
