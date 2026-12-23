#!/bin/bash
# enc.sh dir list out kbps: encode one stretch of the 1440p master
cd $1; ffmpeg -y -loglevel error -f concat -safe 0 -i join/$2.txt -vf "hqdn3d=1.0:0.8:2:2,scale=2560:1440:flags=lanczos,unsharp=5:5:0.35:5:5:0,format=yuv420p" -an -c:v libx265 -preset veryfast -tag:v hvc1 -b:v ${4}k -maxrate 9000k -bufsize 14000k -x265-params "log-level=error:keyint=48:colorprim=bt709:transfer=bt709:colormatrix=bt709:aq-mode=3" out/$3.mp4 && echo "ENCODED $3"
