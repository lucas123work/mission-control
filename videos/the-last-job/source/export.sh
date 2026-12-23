#!/bin/bash
# verify every frame count, export two halves at once, mux
cd "$(dirname "$0")"; ./finish.sh || exit 1
n=$(( $(wc -l < join/all.txt) / 2 )); head -$n join/all.txt > join/h1.txt; tail -n +$((n+1)) join/all.txt > join/h2.txt
../enc1080.sh $PWD h1 q1 3880 & ../enc1080.sh $PWD h2 q2 3880 & wait
printf "file '%s'\nfile '%s'\n" $PWD/out/q1.mp4 $PWD/out/q2.mp4 > join/q.txt
ffmpeg -y -loglevel error -f concat -safe 0 -i join/q.txt -i mix.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 224k -movflags +faststart -metadata title="The Last Job" out/the-last-job-remastered-1080p.mp4
ffprobe -v error -show_entries format=duration,size,bit_rate:stream=codec_name,width,height,nb_frames,duration -of compact out/the-last-job-remastered-1080p.mp4; echo MUXED
