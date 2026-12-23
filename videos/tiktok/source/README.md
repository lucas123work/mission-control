# How the vertical clips are made

These files turn the two wide films into 1080 by 1920 clips. Each scene is drawn again for the tall frame, not cropped.

- `parts.json`: where each part starts and ends, and its headline.
- `caps.py`: times the captions to the recorded voice.
- `patch.py`, `gen.py`, `vert.js`: change the wide films' engine to the tall frame and draw the header, headline, captions and end card.
- `lay.py`: places the on-screen text for each scene.
- `jobs.py`, `one.sh`, `ep1.sh`, `ep2.sh`: draw the scenes in pieces, then build the clips.
- `make.py`: joins a part, levels the sound to -14 LUFS and checks the file.
- `look.sh`: runs the flashing test and makes a preview sheet.

`e1/` and `e2/` hold only the files that differ from the wide films. The rest comes from `../the-last-job/source` and `../the-eleven-minute-war/source`. The scripts use folder paths from the machine they were made on, so those need changing before a new run.
