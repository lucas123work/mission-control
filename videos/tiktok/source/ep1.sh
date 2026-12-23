#!/bin/bash
# finish the redone Last Job pieces, then build and check its 8 clips while the other film renders
cd /tmp/claude-0/s/025067676425/scratchpad/tt
grep "^e1 " jobs.txt | xargs -P 3 -L 1 ./one.sh > redo1.log 2>&1; grep FAILED redo1.log
printf 'e1 %s\n' 1 2 3 4 5 6 7 8 | xargs -P 2 -L 1 ../venv/bin/python make.py > make1.log 2>&1
cat make1.log; echo EP1MADE
