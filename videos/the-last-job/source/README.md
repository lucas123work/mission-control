# Rebuilding the film (remastered version)

1. `npm install`, then put the Kokoro model files (`kokoro-v1.0.onnx`, `voices-v1.0.bin`, from the kokoro-onnx GitHub release) in `../dl/`, and install `numpy scipy pillow soundfile kokoro-onnx fonttools brotli` in `../venv`.
2. `voice.py` reads `script.txt` and writes the narration and `timing.json`, which every shot is timed from.
3. `s_music.py` plays the score with recorded instruments (tonejs-instrument npm packages). `s_sfx.py` makes the effects. `mix.py` balances both under the voice.
4. `sheet.sh out.jpg shot:0.5` previews stills. `chunks.sh` renders the film in pieces to `ch/`. `export.sh` checks every frame count, joins the pieces and exports 1080p.
