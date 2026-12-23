#!/bin/bash
o=ch/$1.mp4; [ -s $o ] && exit 0
for k in 1 2 3; do node run.cjs r $2 $3 ch/$1.part.mp4 >ch/$1.log 2>&1; n=$(ffprobe -v error -count_packets -select_streams v -show_entries stream=nb_read_packets -of csv=p=0 ch/$1.part.mp4 2>/dev/null)
if [ "$n" = "$(($3-$2))" ] && ! grep -qE "ERR|TypeError" ch/$1.log; then mv ch/$1.part.mp4 $o; rm ch/$1.log; echo "ok $1"; exit 0; fi; echo "retry $1 ($n)"; done; echo "FAILED $1"
