#!/bin/bash
# run.sh <app dir> <test files...>: each file has its own browser, up to four at once
export APP_DIR=$1; shift; cd "$(dirname "$0")"; T=$(mktemp -d)
printf '%s\n' "$@" | xargs -P 4 -I{} sh -c 'timeout ${LIMIT:-110} node --test {} > '"$T"'/$(basename {}).log 2>&1'
for f in "$T"/*.log; do echo "== $(basename $f .log): $(grep -E '^# (pass|fail)' $f | tr '\n' ' ')"; grep -vE '^#|duration_ms|^ok|^\s+(---|\.\.\.)|type:|stack:|location|code:|name:|UtilityScript|node:internal|\[2m|TAP version|^1\.\.|^\s*$|operator' $f | cut -c1-240; done
