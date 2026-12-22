# Rebuilding the film

1. `npm install`, then put the Kokoro model files (`kokoro-v1.0.onnx`, `voices-v1.0.bin`, from the kokoro-onnx GitHub release) in `../dl/`, and install `numpy scipy pillow soundfile kokoro-onnx fonttools brotli` in `../venv`.
2. `voice.py` reads `script.txt` and writes the narration and `timing.json`, which every shot is timed from.
3. `score.py` composes the music and effects. `mix.py` balances them under the voice.
4. `npx esbuild main.js --bundle --outfile=out.js`, then `all.sh` renders each shot to `seg/`. `all.sh name` redoes one shot. `sheet.sh out.jpg shot:0.5` previews stills.

`fix.py` swapped one narration line after the first take. `script.txt` already has the new line, so a full rebuild does not need it.
