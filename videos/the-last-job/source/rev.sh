#!/bin/bash
# rev.sh out.jpg shots...: one frame a second of finished footage
o=$1; shift; T=rv/t_$(basename $o .jpg); rm -rf $T; mkdir -p $T; i=100
for s in "$@"; do ls ch/${s}_[0-9][0-9].mp4 | sed "s|^|file '$PWD/|;s|$|'|" > rv/$s.txt; ffmpeg -y -loglevel error -threads 1 -f concat -safe 0 -i rv/$s.txt -vf "fps=1/1.5,scale=256:-2,tile=10x1" -frames:v 6 $T/${i}_%d.jpg; i=$((i+1)); done
convert $T/*.jpg -append -quality 86 $o; identify -format "%wx%h" $o
