#!/bin/bash
cd "$(dirname "$0")"
python3 - <<'P' || exit 1
import json,math,subprocess,sys
d=json.load(open('timing.json'));bad=0;o=open('list.txt','w');tot=0
for s in d['shots']:
    n=math.ceil(s['end']*24-1e-3)-math.ceil(s['start']*24-1e-3)
    c=int(subprocess.check_output(['ffprobe','-v','error','-count_packets','-select_streams','v','-show_entries','stream=nb_read_packets','-of','csv=p=0',f"seg/{s['name']}.mp4"]).decode().strip().strip(','))
    if c!=n: print('BAD',s['name'],c,n);bad=1
    tot+=c;o.write(f"file 'seg/{s['name']}.mp4'\n")
print(tot,tot/24,d['dur']);sys.exit(bad)
P
ffmpeg -y -loglevel error -f concat -safe 0 -i list.txt -i mix.wav -map 0:v -map 1:a -vf "hqdn3d=1.2:1.0:2.5:2.5" -c:v libx264 -preset medium -crf 21 -maxrate 9M -bufsize 18M -pix_fmt yuv420p -g 48 -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a aac -b:a 256k -movflags +faststart -metadata title="The Last Job" out/the-last-job-1080p.mp4
ffmpeg -y -loglevel error -i out/the-last-job-1080p.mp4 -vf "hqdn3d=2:2:5:5,scale=1280:720:flags=lanczos" -c:v libx264 -preset medium -b:v 850k -maxrate 2200k -bufsize 4400k -c:a aac -b:a 128k -movflags +faststart out/the-last-job-preview-720p.mp4
ls -la out; for f in out/*.mp4; do ffprobe -v error -show_entries format=duration,bit_rate:stream=codec_name,width,height,r_frame_rate -of compact $f; done
