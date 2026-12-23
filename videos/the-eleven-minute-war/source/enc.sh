#!/bin/bash
# enc.sh dir name title start dur part: encode one time slice of the 1440p master (run 2 slices side by side)
cd $1; ffmpeg -y -loglevel error -f concat -safe 0 -i join/all.txt -vf "trim=start_frame=$4:end_frame=$5,setpts=PTS-STARTPTS,hqdn3d=1.0:0.8:2:2,scale=2560:1440:flags=lanczos,unsharp=5:5:0.35:5:5:0,format=yuv420p" -an -c:v libx265 -preset fast -tag:v hvc1 -b:v 3350k -maxrate 9000k -bufsize 14000k -x265-params "log-level=error:keyint=48:pools=2:colorprim=bt709:transfer=bt709:colormatrix=bt709:aq-mode=3" out/part$6.mp4
