#!/bin/bash
# sizes.sh <app dir> <size names...>: each size in two halves, four browsers at once
export APP_DIR=$1; shift; cd "$(dirname "$0")"; T=$(mktemp -d)
for s in "$@"; do for h in 0 1; do echo "$s $h"; done; done | xargs -P 4 -L1 sh -c 'HALF=$1 timeout 110 node --test size-$0.test.js > '"$T"'/$0-$1.log 2>&1'
for f in "$T"/*.log; do echo "== $(basename $f .log): $(grep -E '^# (pass|fail)' $f | tr '\n' ' ') $(grep -m1 duration_ms $f | grep -oE '[0-9]+' | head -1)ms"; grep FAULT $f | sed 's/^# //' | cut -c1-220; grep -E "error:|Error:" $f | grep -v faults | head -3 | cut -c1-200; done
