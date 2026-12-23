#!/usr/bin/env python3
"""Packs the dashboard's rows into one backup file, in the same format as its own "Save a copy" button, so its restore button can read it.
  python3 hub/backup.py OUT.json ventures=FILE leads=FILE ... player/main=FILE
Each FILE is what db_list or db_get saves with as_file: one JSON document per line. Nothing is sent anywhere.
Refuses to write a backup that looks cut short, so a bad night can never replace a good copy: pass --was N (rows last time)."""
import datetime, json, pathlib, sys

LIMIT = 256000                                              # the dashboard skips bigger documents when it restores


def rows(path):
    p = pathlib.Path(path)
    if not p.exists():
        raise SystemExit(f'missing file: {p}')
    for n, line in enumerate(p.read_text().splitlines(), 1):
        if not line.strip().startswith('{'):
            continue
        try:
            d = json.loads(line)
        except ValueError:
            raise SystemExit(f'{p}, line {n}: not a whole row')
        if isinstance(d.get('data'), dict):
            yield d.get('id'), d['data']


def pack(sources, now=None):
    docs = {}
    for name, path in sources:
        for i, data in rows(path):
            key = name if '/' in name else f'{name}/{i}'
            if len(json.dumps(data, ensure_ascii=False)) < LIMIT:
                docs[key] = data
    return {'app': 'hq-backup', 'version': 2, 'saved': (now or datetime.datetime.now(datetime.timezone.utc)).isoformat(), 'docs': docs}


def main(args):
    was = 0
    if '--was' in args:
        i = args.index('--was')
        was = int(args[i + 1])
        del args[i:i + 2]
    out, sources = args[0], [a.split('=', 1) for a in args[1:]]
    o = pack(sources)
    n = len(o['docs'])
    if not n or n < was * .8:
        raise SystemExit(f'only {n} rows, {was} last time: not saved')
    pathlib.Path(out).write_text(json.dumps(o, ensure_ascii=False))
    print(n)


if __name__ == '__main__':
    main(sys.argv[1:])
