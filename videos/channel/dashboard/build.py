"""Puts the posting plan into the dashboard page. Usage: python3 build.py plan.json"""
import json,pathlib,sys
d=pathlib.Path(__file__).parent;p=json.loads(pathlib.Path(sys.argv[1]).read_text())
s=(d/'index.src.html').read_text().replace('/*PLAN*/',json.dumps(p,ensure_ascii=False).replace('<','\\u003c'));(d/'index.html').write_text(s)
