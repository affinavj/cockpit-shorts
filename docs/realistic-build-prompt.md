# Realistic cockpit explainer: build prompt

Fill in the three brackets, then give this whole file to Claude Code.

---

Build a vertical 3D explainer: "[HOW TO FLY / OPERATE X]". Use this repo's three.js kit, rendered on GitHub Actions, so every shot can be re-rendered from code.

- Machine: [AIRCRAFT / VEHICLE / MACHINE]
- Voiceover file with word timestamps: [PATH]
- Output: 1080x1920, 30 fps, about 175 s

## 1. Model

- Use a licensed exterior and cockpit model, or model the cockpit from reference photos. Record each asset's licence.
- Every control named in the script is a separate object with its pivot at the real hinge, and has `rest` and `active` poses.
- Bevel every hard edge (0.3 to 1 mm, 3 segments). Unbevelled edges are the main thing that makes CG look fake.
- Engrave or decal the labels onto the panel. Do not float text above it.
- Add small detail near the controls: screws, panel gaps, switch guards, knurling, cable boots, stitched seams.

## 2. Materials (MeshPhysicalMaterial)

| Part | Base | Roughness | Metallic | Extra |
|---|---|---|---|---|
| Painted panel | dark blue-grey | 0.45-0.6 | 0 | fine noise bump, clean edges |
| Switch bats, screws | steel | 0.2-0.35 | 1 | polished, very light brushing |
| Lever heads | moulded plastic | 0.35-0.5 | 0 | fine grain bump |
| Rubber boots, pedals | near-black | 0.7-0.85 | 0 | clean |
| Displays | black glass over emissive image | 0.05-0.1 | 0 | clean, sharp reflections |
| Canopy, windows | glass | 0-0.03 | 0 | slight tint, clean |
| Seat fabric, harness | woven | 0.8-0.95 | 0 | sheen, real weave normal map |

Vehicles look well kept to brand new: no dirt, rust or scratches. Realism comes from small roughness variation, bevels, reflections and light.

## 3. Lighting

- Outdoor HDRI with a clear sun, plus a matching sun lamp (angular size 0.5 degrees) so shadows cross the panel.
- Low sun, 15 to 30 degrees, entering through the windows. Avoid flat midday light.
- Emissive displays, backlit legends and annunciators that light nearby surfaces.
- One soft, weak fill so blacks keep detail.
- AgX view transform. Expose for the cockpit and let the sky go bright.
- Thin volumetric haze only for the wide cockpit shots.

## 4. Highlighting the active control

The reference videos recolour the whole control in flat bright paint. Do this instead:

- Keep the real material. Fade a tinted rim light and a low emissive tint onto the control over 8 frames.
- Darken the rest of the panel by about 35% over the same frames.
- Give each control one colour and keep that colour for the whole video.
- Remove the highlight about 0.5 s after the control has moved.

## 5. Camera: the fast zooms

Named camera anchors: `WIDE`, `PANEL_x`, `MACRO_x` (one macro per control).

Each control beat, at 30 fps, with frame 0 = first frame of the control's spoken name:

| Frames | Action |
|---|---|
| -14 to -10 | small pull back (3-4% of the distance) as wind-up |
| -10 to 0 | snap zoom from PANEL to MACRO, strong ease-out |
| 0 to 4 | overshoot 2-3%, then settle |
| 4 to 12 | highlight fades in |
| on the verb | control moves: 4-6 frames, 1 small bounce, click sound on the contact frame |
| after | slow push of 1-2% per second so the frame is never frozen |

- Mix the move types: snap zoom, whip pan between two controls (8-12 frames), and a straight cut to macro. Never use the same one three times in a row.
- Lens: 24 mm for WIDE, 50 mm for PANEL, 90-100 mm for MACRO.
- Depth of field: f/2.8 to f/4 on MACRO, focus locked to the control. f/8 or higher on WIDE.
- Motion blur on, 180-degree shutter. The references have none.
- Handheld noise: at most 0.15 degrees rotation, and lower on MACRO.
- Keep the camera path clear of geometry. Test it before rendering.

## 6. Edit

- Alternate: control moves, then the machine reacts outside (lever, then engine; gear handle, then wheels).
- Median shot 2 to 3 s. Cut on the word, not on a fixed grid.
- Captions: one word at a time, white, soft shadow, placed in the lower third so they do not cover the control.
- Sound: a separate click, clunk or whirr for each control, whoosh on snap zooms, engine bed that follows the throttle, voice clearly on top.

## 7. Order of work

1. Grey-box animatic of the whole video with the voiceover, low resolution. Stop for approval.
2. One finished 6 to 8 s hero beat: snap zoom, switch flips, exterior reaction. Stop for approval.
3. Lookdev on every control, one still each.
4. Render to PNG or EXR sequences, one folder per shot, so a failed shot can be redone alone.
5. Denoise, light grain, slight bloom, small vignette, then captions and audio in ffmpeg.

## 8. Checks before the final render

- Every control moves the right way, checked against the real procedure.
- Labels are readable at phone size.
- No clipping, no flicker, no camera passing through geometry.
- Every asset licence is recorded, and no other creator's watermark, script or model is used.
