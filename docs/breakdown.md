# How the three videos are made

| | A380 | A-10 | F-35B |
|---|---|---|---|
| File starts with | `tkozwtem_1797950701` | `tkozwtem_1798130776` | `tkozwtem_1798375223` |
| Length | 176.5 s | 177.6 s | 179.6 s |
| Words (machine transcript) | 665, 226 wpm | 699, 234 wpm | 675, 228 wpm |
| Shots, approx. | 57 | 63 | 47, plus whip pans |
| Median shot | 1.9 s | 2.1 s | 2.9 s |
| Captions | white serif, lowercase | white bold italic, capitals | white bold italic, capitals |

All three are 720x1280, 30 fps.

## Picture: a real-time style 3D render

Every shot is 3D rendered. No live footage or AI-video shots turned up in the frames checked (one every 3 s, plus close strips).

Evidence:
- Labels such as `ENGINE SYS` and `PARK BRK` stay sharp and identical from every angle.
- The same controls keep the same shape and position across the whole video.
- Controls change state correctly: grey, then coloured, then moved.
- Low-polygon canopy edges, hard shadows, flat ground and simple tiled terrain.

The exact software cannot be proven from the file. A browser engine (Three.js), Unity or Blender's fast renderer would all fit.

## The repeated script structure

| Section | A380 | A-10 | F-35B |
|---|---|---|---|
| Hook: "never too many skills... today..." | 0:00 | 0:00 | 0:00 |
| Get in | 0:06 | 0:05 | 0:05 |
| Tour of every control | 0:09 | 0:18 | 0:17 |
| "Get this airborne": strap in, start up | 0:57 | 0:53 | 0:43 |
| Taxi and take off | 1:15 | 1:19 | 1:09 |
| Flying, plus the one special feature | 1:46, fly-by-wire | 1:52, the cannon | 1:42, helmet targeting |
| Landing | 2:11 | 2:21 | 2:11 |
| Shut down | 2:40 | 2:44 | 2:41 |
| Sign-off: "skills from your couch... got it down?" | 2:50 | 2:52 | 2:49 |

Why it works: each control is introduced once in the tour, then used in the procedure. The viewer recognises it the second time and feels they have learned something.

## The basic beat

1. The voice names a control.
2. The camera is already on it, or whips to it.
3. The control turns from grey to its own bright colour, in roughly 0.25 to 0.5 s.
4. It moves when the verb is spoken.
5. Cut outside to see the result.

A380 colours: red thrust levers and parking brake, green engine masters, magenta ignition, yellow flaps, violet speed brake, blue sidestick, teal tiller and reversers, light blue gear lever.

## Camera

- Close-ups drift slowly all the time. They are almost never still.
- Moves between controls take about 0.6 to 1.0 s. Examples: A-10 at 0:54 (wide to electrical panel), F-35B at 1:22 (stick to throttle), F-35B at 2:43 (throttle to engine switch).
- Exterior shots use a slow orbit or push.

## Why they look like a game

| Reference | Realistic version |
|---|---|
| No motion blur in the whips | 180-degree shutter blur |
| Everything in focus | shallow focus on the control |
| One flat roughness per material | clean, with fine grain and tiny gloss variation |
| Whole control painted neon | real material, tinted rim light, rest of panel dimmed |
| Even, flat light | low sun through the windows, glowing displays |
| Smooth 0.6 to 1.0 s moves | 0.3 s snap zoom with small overshoot |
| Captions sit over the controls | captions in the lower third |
| Empty grey ground | real tarmac with joints and haze |

## Sound

- One fast narrator, about 230 words a minute.
- I measured the audio but could not listen to it. Whether the voice is AI, and what music and effects are used, is unconfirmed. Cuts do not line up with extra sharp sounds, so there is no sign of a hit on every cut.

## Limits of this breakdown

- The `rea-video` program was not installed, so this was done with ffmpeg, a local speech model and looking at frames. There is no automatic per-shot report.
- The transcript is automatic and has errors ("Wardhog", "side step" for sidestick).
- The flying procedures were not fact-checked.

## Making yours

- **Model:** the cockpit is the biggest job. Buy or license a detailed one; free ones rarely have separate, movable switches.
- **Software:** three.js. See `realistic-build-prompt.md` and the README.
- **Rendering:** this PC (2-core Pentium G2030, Intel HD Graphics, 8 GB RAM) can prepare scenes and low-quality previews at best. One video is about 5,300 frames, so rendering runs on GitHub Actions.
- **AI video:** useful for exterior beauty shots only. It tends to garble labels and move switches between shots.
- **Originality:** the A380 video carries an "@ORIGINATED BY SMART BUNNY" watermark. Reuse the format, but write your own script and use your own models.
