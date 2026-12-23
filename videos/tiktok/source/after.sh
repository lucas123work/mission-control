#!/bin/bash
cd /tmp/claude-0/s/025067676425/scratchpad/tt
until grep -q RENDERDONE /tmp/claude-0/-home-user-mission-control/42d193de-0fc8-5a0b-b051-e2524ece6def/tasks/b7klz2m1n.output; do pgrep -f "xargs -P 4 -L 1 ./one.sh" >/dev/null || break; sleep 5; done
xargs -P 4 -L 1 ./one.sh < jobs.txt > render2.log 2>&1; grep FAILED render2.log
n=0; while read e name a b; do [ -s $e/ch/$name.mp4 ] && n=$((n+1)) || echo "missing $e $name"; done < jobs.txt; echo "pieces $n"
printf '%s\n' "e1 "{1..8} "e2 "{1..9} | xargs -P 2 -L 1 ../venv/bin/python make.py > make.log 2>&1
echo ALLMADE; cat make.log
