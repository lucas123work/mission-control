#!/bin/bash
# look.sh log ep slug parts... : waits for each clip, runs the flash test, makes its preview sheet
cd /tmp/claude-0/s/025067676425/scratchpad/tt; L=$1; e=$2; s=$3; shift 3
for p in "$@"; do until grep -qE "^$e $p (OK|BAD)" $L 2>/dev/null; do sleep 6; done; echo "part $p $(../venv/bin/python ../film2/flash.py out/$s-part-$p.mp4)"
nice -n 5 ffmpeg -y -loglevel error -i out/$s-part-$p.mp4 -vf "fps=1/2.5,scale=150:-1,tile=13x4" -frames:v 1 -q:v 3 c${e#e}_$p.jpg; done; grep -E "OK|BAD" $L
