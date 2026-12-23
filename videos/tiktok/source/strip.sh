#!/bin/bash
# strip.sh out.jpg files... : one frame every ~1.7 s from rendered pieces
o=$1; shift; rm -f str_*.jpg; i=0; for f in "$@"; do n=$(basename $f .mp4); ffmpeg -y -loglevel error -i $f -vf "select='eq(mod(n,41),15)',scale=150:-1" -vsync 0 str_$(printf %04d $i)_%02d_$n.jpg; i=$((i+1)); done
../venv/bin/python - $o <<'P'
import sys,glob
from PIL import Image,ImageDraw
f=sorted(glob.glob('str_*.jpg'));c=13;s=Image.new('RGB',(c*153,-(-len(f)//c)*270))
for i,x in enumerate(f): im=Image.open(x);ImageDraw.Draw(im).text((3,255),x[12:-4],fill=(255,255,0));s.paste(im,(i%c*153,i//c*270))
s.save(sys.argv[1],quality=88);print(len(f),s.size)
P
