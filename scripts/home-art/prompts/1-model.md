# Job: build ONE 3D corner diorama for the TeachBox100 home hero (Blender → GLB)

Work only inside `/Users/huai/side_project/teachbox100-home-hero` (git worktree, branch feat/home-hero).
You may create ONLY these files:
- `scripts/home-art/plinth.py` (Blender script, run with `blender -b --factory-startup -P scripts/home-art/plinth.py`)
- `public/3d_model/home-plinth.glb` (its output)
- preview renders under `scripts/home-art/preview/` (PNG; these are for review, keep them small)
Do NOT edit any other file. Do NOT git commit. Do NOT touch components/quest, ladder, or the main checkout `/Users/huai/side_project/teachbox100`.

IMPORTANT: Blender crashes inside your sandbox, so do NOT run Blender. Write `scripts/home-art/plinth.py` carefully for Blender 5.2.5 LTS (bpy API of 5.x, engine name `BLENDER_EEVEE`, glTF exporter `bpy.ops.export_scene.gltf`). The script must, in one run: build the scene, export the GLB, and render all preview PNGs. I will run it outside the sandbox with `blender -b --factory-startup -P scripts/home-art/plinth.py` and send you the console output and the renders; you will then revise. Make the script fail loudly (raise) on any problem instead of silently skipping.

## What it is for

The home page hero is being redesigned in the spirit of the Brex homepage: a calm, almost empty near-white page; big left-aligned headline; and ONE premium-looking 3D object that sits in the bottom-right corner and is cropped by the right and bottom edges of the viewport (on Brex it is a white rounded plinth/table corner with a bank card and a phone lying on it, with thin orange line-art inlaid in the surface).

Our version: **a rounded, paper-white plinth corner carrying a few toy-like game pieces from TeachBox100's classroom games** — a mini castle (from the game 城堡戰 "castle battle"), a toy train on a curved track (鋪軌大作戰 "rail rush"), and a big die (教學大富翁 "classroom monopoly"). The feeling must be: quiet, expensive, designed, product-shot. Not cute-busy, not "AI-generated". Restraint is the whole point: a lot of plain white surface, three objects, one accent colour.

## Style rules (non-negotiable)

- Flat toon look, same family as the existing castle-battle art. Three.js will shade it with a 3-tone toon shader (top / left / right face colours) + soft shadows, so: **clean planar faces with small bevels**, no textures, no noise, no sculpted detail, no outlines baked in.
- Each mesh uses a named material with a plain base colour (Principled BSDF Base Color only). Name materials by role: `plinth_top`, `plinth_side`, `rail`, `sleeper`, `castle_wall`, `castle_roof`, `castle_flag`, `train_body`, `train_trim`, `train_window`, `wheel`, `die_body`, `die_pip`, `inlay`.
- Palette (from the existing art; use these, do not invent new saturated colours):
  - plinth top `#fbf8f1`, plinth side `#ece5d3` (very subtle warm greys — the plinth is the "white table")
  - accent / inlay / castle roof / train body `#e2583a` (brand red-orange) — the ONLY saturated colour family on the plinth surface
  - castle wall `#fff3dc`, wall shade detail `#e9dfc8`
  - navy for trims, windows, pips, wheels `#3b4560`
  - yellow flag `#f2b632`
  - rails `#3b4560`, sleepers `#b98255`
  - die body `#fffdf6`
- Bevel every box edge (about 2–4% of its size) so the toon shader catches a thin highlight; the plinth's corner radius is large and soft.
- Poly budget: whole GLB under ~60k triangles, file under 1.5 MB. Apply all modifiers before export.

## Geometry (Y-up in three.js; build in Blender Z-up and export with +Y up)

Units: 1 unit ≈ 1 decimetre. Origin = centre of the plinth top surface, at the top surface height (top surface is y = 0 in three.js).

1. `Plinth`: a rounded rectangular slab, 64 wide (x) × 44 deep (z) × 16 tall (goes down to y = −16). Vertical corner radius 7, top edge fillet radius ~1.2 (soft, like a premium white desk). Only the front-left corner (−x, +z) will be fully visible on screen; the other three sides run off-frame, but model them fully.
2. `Inlay` (part of the surface, very thin, raised 0.02 so it does not z-fight): a single thin line (width 0.18) in `inlay` colour that runs from the front-left area in a long gentle arc, plus a small grid of tiny "+" marks (each arm 0.6 long, width 0.12, spacing 3.2, about 5×4 of them) in the back-right quadrant of the top. This is the quiet graphic detail that makes the white surface feel designed. Keep it sparse.
3. `Track`: a curved toy rail track lying on the top surface, following a smooth S-ish arc that sweeps from off the right/back edge toward the front-centre and back out. Two thin rails (cross-section 0.25 × 0.25, gauge 1.6) on sleepers (2.4 × 0.25 × 0.55, spacing 1.1). Also export the centre line of the track as a separate mesh object named `TrackPath` that is just an ordered polyline of vertices (≥ 80 points, edges only, no faces) at rail-top height — three.js will move the train along it. The path should run off the plinth edges at both ends (it is fine to stop at the plinth edge).
4. `Train`: a 3-car toy train (locomotive + 2 wagons), each car its own object `Train0`, `Train1`, `Train2`, each with its origin at the centre of its wheelbase on the rail top and facing +x. Simple rounded-box bodies, chimney + cab on the locomotive, navy wheels (cylinders), a navy window band. Car length ~3.6, height ~2.6. Place them on the track for the preview; three.js will re-place them.
5. `Castle`: a small castle in the castle-battle look: square keep with crenellations, two round towers with cone roofs, a gate arch, a yellow flag on a thin pole. About 9 wide × 12 tall. Sits on the back-right part of the plinth top. Flag as its own object `Flag` (origin at pole top-attachment) so it can wave.
6. `Die`: a big rounded-cube die, 4.2 per side, corner radius ~0.8, pips as shallow round insets or raised discs (navy), correct opposite-face sums. Lying slightly rotated near the front-centre, between the track and the front edge. Own object named `Die`, origin at its centre.

Keep everything else EMPTY. No trees, no grass, no clouds, no characters, no extra props, no text.

## Composition check (do this, iterate until it looks like a premium product shot)

Render previews with EEVEE (`BLENDER_EEVEE` in Blender 5.x) at 1440×900, transparent film over a flat `#f6f4ef` world, one soft sun from the upper left (so shadows fall to the lower right), plus soft ambient. Camera: perspective, 30mm-ish feel (vertical FOV ~26°), elevated about 35–40°, looking from the front-left so the plinth's rounded front-left corner points toward the lower-left of the frame. Frame it so:
- the plinth occupies roughly the right 55% of the width and the bottom 60% of the height,
- it is cropped by the right edge and the bottom edge of the frame (like the Brex screenshot),
- the left 45% and the whole top 35% of the frame are empty background (that is where the headline goes).

Save `scripts/home-art/preview/hero.png` (this framing) and `scripts/home-art/preview/orbit-{front,left,top}.png` (full-object views). When you get the renders, look at them yourself and fix anything that looks cheap: lumpy bevels, z-fighting, objects floating above the surface, train off the rails, cluttered composition, over-saturated colours. Save the camera you used as an object named `HeroCamera` in the GLB (export cameras), so three.js can start from the same framing.

## Deliverable

Reply with: the triangle count, GLB size, the list of node names in the GLB, the HeroCamera position/target/fov in three.js (Y-up) coordinates, and the paths to the previews. Keep the reply short.
