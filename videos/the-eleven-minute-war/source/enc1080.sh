#!/bin/bash
# enc1080.sh dir list out kbps
cd $1; ffmpeg -y -loglevel error -f concat -safe 0 -i join/$2.txt -vf "hqdn3d=1.2:1:2.5:2.5,format=yuv420p" -an -c:v libx264 -preset veryfast -b:v ${4}k -maxrate 9000k -bufsize 14000k -g 48 -bf 2 -colorspace bt709 -color_primaries bt709 -color_trc bt709 out/$3.mp4 && echo "ENCODED $3"
