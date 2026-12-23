#!/bin/bash
# chunks.sh [shots...]: render every shot in 120-frame chunks into ch/, 4 at a time, resumable; then join into seg/
cd "$(dirname "$0")"; export OUTJS=out_render.js
cat > one.sh <<'X'
#!/bin/bash
o=ch/$1.mp4; [ -s $o ] && exit 0
for k in 1 2 3; do node run.cjs r $2 $3 ch/$1.part.mp4 >ch/$1.log 2>&1; n=$(ffprobe -v error -count_packets -select_streams v -show_entries stream=nb_read_packets -of csv=p=0 ch/$1.part.mp4 2>/dev/null)
if [ "$n" = "$(($3-$2))" ] && ! grep -qE "ERR|TypeError" ch/$1.log; then mv ch/$1.part.mp4 $o; rm ch/$1.log; echo "ok $1"; exit 0; fi; echo "retry $1 ($n)"; done; echo "FAILED $1"
X
chmod +x one.sh
python3 - "$@" <<'P' | xargs -P 4 -L 1 ./one.sh
import json,math,sys
d=json.load(open('timing.json'))
for s in d['shots']:
    n=s['name']
    if n=='rewind' or (len(sys.argv)>1 and n not in sys.argv[1:]): continue
    a,b=math.ceil(s['start']*24-1e-3),math.ceil(s['end']*24-1e-3);i=0
    while a<b: e=min(b,a+120);e=b if b-e<30 else e;print(f'{n}_{i:02d}',a,e);a=e;i+=1
P
echo ALLDONE
