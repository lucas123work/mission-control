# How episode two was made

Everything is code. three.js draws each frame in a headless browser, Python makes the voices, score and sound.

1. `voice.py` turns `script.txt` into voices and `timing.json` (needs kokoro-onnx).
2. `music.py a..e` and `sfx.py a..h` build the score and effects. The score uses recorded notes from the tonejs-instrument packages on npm, in `../smp/x/`.
3. `mix.py` treats each character's voice, ducks the music and masters to -14 LUFS.
4. `chunks.sh` renders the shots in 5-second chunks and can be stopped and restarted. `rewind.py` builds the rewind out of finished footage.
5. `finish.sh` checks and joins the chunks, then `enc.sh` encodes.

`sheet.sh` and `ck.sh` make contact sheets for checking pictures. Never run more than two of the Python sound jobs next to a render: memory runs out.
