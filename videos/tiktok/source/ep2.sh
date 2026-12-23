#!/bin/bash
# waits for the main render, fills any gap, then builds and checks the 9 Eleven-Minute War clips
cd /tmp/claude-0/s/025067676425/scratchpad/tt
while pgrep -f "xargs -P 4 -L 1 ./one.sh" >/dev/null; do sleep 5; done
grep "^e2 " jobs.txt | xargs -P 4 -L 1 ./one.sh > redo2.log 2>&1; grep FAILED redo2.log
n=0; while read e name a b; do [ -s $e/ch/$name.mp4 ] && n=$((n+1)) || echo "missing $e $name"; done < jobs.txt; echo "pieces $n"
printf 'e2 %s\n' 1 2 3 4 5 6 7 8 9 | xargs -P 2 -L 1 ../venv/bin/python make.py > make2.log 2>&1
cat make2.log; echo EP2MADE
