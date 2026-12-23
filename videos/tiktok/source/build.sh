#!/bin/bash
cd "$(dirname "$0")"; python3 lay.py; cp vert.js e1/;cp vert.js e2/; python3 -W ignore gen.py; for e in e1 e2; do (cd $e; npx esbuild main.js --bundle --outfile=out.js --loader:.json=json --log-level=error)||exit 1; done
