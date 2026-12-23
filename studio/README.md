# Studio

A personal AI command centre that runs as a private Claude page on a phone or laptop. No build step: `index.html` loads the files below as they are.

| File | What it does |
| --- | --- |
| `scene.js` | Drawing kit for the animations: skies, hills, sea, cities, characters, titles |
| `looks.js` | Ten ready-made animations, colour sets and the map helper |
| `player.js` | Plays a scene, exports it as an MP4, tests scenes Claude writes in a sandboxed worker, edits photos |
| `make.js` | Animation, photo and website tools |
| `plan.js` | Trip, fitness, build, study, data, goal and chat tools |
| `store.js` | Saves to the page's database, or to the device when there is none |
| `core.js` | Page helpers, asking Claude, files, connected apps |
| `app.js` | Screens: home, projects, explore, library, automations, you |

Projects and personal details live only in the page's own database, never in this repo.

`mp4-muxer.js` is [mp4-muxer](https://github.com/Vanilagy/mp4-muxer) 5.2.1 (MIT).
