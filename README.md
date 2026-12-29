# Cockpit shorts

Realistic vertical "how to operate it" videos for any vehicle, made with three.js and rendered on GitHub Actions. Nothing heavy is installed on your PC.

## Make a video

1. Copy `vehicles/airliner.json`, rename it, and change the panels, controls, colours and captions. Add `"on": true` to a control that starts switched on.
2. Push, then open **Actions > Render > Run workflow** and type the file name.
3. Try stills first: put `5,70,175` in **frames**.
4. Download `video` from the finished run.

## Make a full video

1. Write `videos/<name>.json`: the narration, which control or outside camera each shot shows, and `{control:value}` in front of the word that should trigger it.
2. Push. **Make narration** records the voice and the time of every word.
3. Set `videos/render-request.json` to `"mode": "stills"` and push for a contact sheet, then to `"mode": "full"` for the video. Both appear under **Releases**.

`src/cockpit.js`, `src/aircraft.js`, `src/world.js` and `src/outside.js` hold the airliner's cockpit, body, airport and outside cameras.

## Render on your PC (much faster)

GitHub's free machines have no graphics card, so a frame takes about half a minute there. Even an old PC graphics chip takes about 2 seconds.

1. Run `node serve.mjs`.
2. Open `http://localhost:5173/?vehicle=airliner&w=720&samples=24&save=1` and leave the tab in front until the title says it is done.
3. Run `node join.mjs airliner`. It needs ffmpeg and writes `out/airliner.mp4`.

## Preview on your PC

Run `node serve.mjs`, then open `http://localhost:5173/?vehicle=airliner&w=480&samples=8&frame=70`.

## What is in it

| File | Job |
|---|---|
| `vehicles/*.json` | one file per vehicle |
| `src/parts.js` | toggle, knob, button, lever, panel, screen |
| `src/materials.js` | clean, near-new paint, metal, plastic; sky |
| `src/camera.js` | snap zoom with wind-up and overshoot |
| `src/panel.js` | cockpit light and the highlighted control |
| `src/turbofan.js` | jet engine exterior |
| `src/main.js` | averages many renders per frame for motion blur, focus blur and soft shadows |
| `audio.mjs` | generated whoosh, click and engine sound |

## Status

- `airliner`: full video and a short test shot.
- `metro_train`: cockpit panel only, no exterior yet.
- Each new exterior (ship, train, excavator) needs its own file like `turbofan.js`.
- Narration: [Kokoro](https://github.com/hexgrad/kokoro), an open voice model.

See `docs/breakdown.md` for how the reference videos work.
