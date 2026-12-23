#!/bin/bash
# one.sh ep name f0 f1 | ep tail_i i n : renders one piece, checks its frame count, retries
cd "$(dirname "$0")"; e=$1; o=$PWD/$e/ch/$2.mp4; p=$PWD/$e/ch/$2.part.mp4; [ -s $o ] && exit 0
for k in 1 2 3; do if [[ $2 == tail_* ]]; then w=$4; OUTJS=out_render.js node run.cjs $e tail $3 $p $w >$e/ch/$2.log 2>&1; else w=$(($4-$3)); OUTJS=out_render.js node run.cjs $e r $3 $4 $p >$e/ch/$2.log 2>&1; fi
n=$(ffprobe -v error -count_packets -select_streams v -show_entries stream=nb_read_packets -of csv=p=0 $p 2>/dev/null)
if [ "$n" = "$w" ] && ! grep -qE "ERR|Error" $e/ch/$2.log; then mv $p $o; rm $e/ch/$2.log; echo "ok $e $2"; exit 0; fi; echo "retry $e $2 ($n)"; done; echo "FAILED $e $2"
