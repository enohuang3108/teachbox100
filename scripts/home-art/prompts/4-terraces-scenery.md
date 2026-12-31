# Job: dress the terraced home-page world with scenery (three.js, existing block kit)

Work only inside `/Users/huai/side_project/teachbox100-home-hero` (git worktree, branch feat/home-hero).
You may create ONLY these files:
- `components/home/islands/scenery.js` (the deliverable)
- `scripts/home-art/concept-terraces.png` (one concept image, see step 1)
Do NOT edit any other file. Do NOT git commit. Do NOT start a dev server or a browser, and do NOT run Blender:
I render the page outside your sandbox and send you screenshots; you then revise.

## What exists

The home page is now one continuous 3D world: four grass terraces stepping down toward the camera, a toy
train zig-zagging across them and riding wooden trestle ramps down from one terrace to the next. Scrolling
the page moves the train. The attached screenshots show the current grey-box: the structure is right but the
grass is empty and the big brown cliff walls are bare. Your job is the scenery that makes it feel like a
finished toy diorama.

Read these first (do not change them):
- `components/home/islands/world.js`: terraces, track route (`PIECES`), slopes, the rail-tier tunnel and station
- `components/home/islands/valley.js`: the hero corner (top terrace); this is THE style reference. `terraces()`
  builds a raised grass block, `bridge()` a plank bridge
- `components/home/islands/models.js`: `kit()` (the part builders you must use), `toyTrain`, `tunnel`, the
  monopoly and gacha models
- `components/home/islands/castle.js`: how a detailed prop is built from kit parts
- `components/cannon/toon.js`: the 3-tone flat shader behind `K.m()`

## Style rules (non-negotiable)

- Same block language as the hero corner in screenshot 1: flat 3-tone toon colour, no outlines, no textures,
  chunky readable shapes, small bevels only through `K.rbox`. The user rejected a soft clay look and a
  low-detail look before; "original block style, with enough detail" is the brief.
- Build everything with the kit: `K.box`, `K.rbox`, `K.cyl`, `K.mesh(geometry, K.m(color, opts), parent, x, y, z)`,
  `K.slab`, `K.pine`, `K.rock`, `K.round` (round lilac tree), and `terraces(K, group, 0.7)` from valley.js for
  raised grass blocks. Materials only through `K.m(hex, { top, right })` so they are cached and shaded like the rest.
- Palette: reuse hexes already in valley.js / models.js / castle.js (grass `#5fb088`/`#80cba7`, earth `#a66a4a`,
  earth band `#c58a5f`, deep earth `#74452f`, wood `#a8744c` `#935d40` `#c58a5f`, navy `#3b4560`, red `#e2583a`,
  yellow `#f2c14e`, blue `#4a86c9` `#3f6fc4`, cream `#fff3dc` `#f5dcb0`, lilac rock `#b9b1d4` `#cdc6dd`,
  water `#7fc4e8`). Do not invent new saturated colours.
- Repeated decorations must not be identical copies: vary size, rotation and composition.
- No characters, no animals, no text, no emoji, no sparkles or glow.

## Coordinates

`dress(K, tiers)` receives `tiers = [g0, g1, g2, g3]`: one THREE.Group per terrace, top to bottom. In each
group y = 0 is that terrace's grass surface, +y is up, and x / z are in land units where ONE GRID CELL = 5 units
(the grass checker). +x is screen right, +z is toward the camera (screen down). The camera looks from the
front at 38 degrees elevation and never rotates, so tall things near the front (+z) edge of a terrace hide what
is behind them: keep tall props toward the back (low z) or the sides, and keep the track visible.

Everything below is in CELLS (multiply by 5). The river runs along x = 0 (channel x -0.5..0.5) on g1..g3.
The wall behind each terrace (at its north edge) is the cliff of the terrace above, 13 units tall; the terrace's
own front cliff drops 13 units at its south edge.

- g0 (hero terrace): only the east extension x 9.5..12.5, z -14..-4 is yours. Track: arc from (9.5,-9.5) to (11,-8),
  then straight south along x = 11 off the front edge. The hero itself (x -4.5..9.5) is finished, do not add to it.
- g1 (castle terrace) x -12.5..12.5, z -4..7.5. Occupied: two castle plateaus x -7.4..7.4, z -2.9..2.9 (they are
  1.5 units higher than the grass, cannonballs fly between them, keep the air above them clear); track along x = 11
  (z -4..3, on a descending trestle, so nothing under it taller than 1 unit), track along z = 4.5 (x -9.5..9.5), and
  the west hairpin (-9.5,4.5) -> (-11,6) -> south along x = -11.
- g2 (rail terrace) x -12.5..12.5, z 7.5..18.5. Occupied: track x = -11 (z 7.5..14, descending trestle), then
  (-9.5,15.5) -> (-7,15.5) -> (-5.5,14) -> (-5.5,12.5) -> (-4,11) -> east along z = 11 to (4,11) -> (5.5,12.5) ->
  (5.5,14) -> (7,15.5) -> (9.5,15.5) -> (11,17) -> south along x = 11. Purple tunnel mountain x 1..4, z 9.6..12.4.
  Station building at (8.3, 13.6), about 2.2 x 0.7 cells. On this terrace the track is laid piece by piece as the
  train arrives, so do not put anything within 0.9 cells of the route.
- g3 (bottom terrace) x -18.5..12.5, z 18.5..31. Occupied: monopoly board plateau x 0.9..9.1, z 19.1..27.3; gacha
  machine plateau x -14.9..-7.1, z 20.6..27.8; track x = 11 (z 18.5..27, descending trestle), then west along
  z = 28.5 from x 9.5 to the buffer stop at x -16.5.

Keep 0.9 cells clear on both sides of every track centre line, 0.3 cells clear of the river channel and of the
plateaus, and stay inside each terrace by 0.4 cells.

## What to add

Think of each terrace as a place the train visits, and of the empty grass as a model-railway layout:
1. Raised grass blocks (1 to 3 cells, 1.7 to 4.4 units high, stacked like in the hero corner) to break the flat plain,
   mostly along the back wall and in corners, with pines and rocks on top.
2. Cliff walls: each terrace's back wall is a 13-unit-tall bare brown face, very visible. Give it strata: a lighter
   band, a few protruding earth ledges with a grass cap, embedded lilac rocks, hanging vines. These are children of
   the LOWER terrace's group, placed just in front of the wall (the wall face is at that terrace's north edge z).
   Keep them shallow (under 1.5 units deep) and away from the river waterfall (x -0.8..0.8) and the trestles.
3. Railway furniture: a small platform with a canopy and a signal post where the train stops on g1 (around x 0..3,
   z 5.6..6.4, front side of the track), a level-crossing sign or two, a water tower and a stack of sleepers and
   rails on g2 (the rail terrace is a construction site: a hand cart, a pile of rails, survey flags), a terminus
   building beside the buffer stop on g3 (around x -17.5, z 26.5..29).
4. Life: clusters of pines / round trees / rocks, two or three small houses in the hero style, a pond, fences,
   haystacks, a windmill (blades may spin), lamp posts, flower dots. Density similar to the hero corner, clustered,
   with open grass left between clusters.

## API

```js
// components/home/islands/scenery.js
import * as THREE from "three";
import { terraces } from "./valley";

/**
 * @param K kit from models.js
 * @param {THREE.Group[]} tiers four groups, top to bottom; y = 0 is the grass
 * @returns {{ moving: THREE.Object3D[], tick(t: number, dt: number): void }}
 *   moving: objects that animate (they are excluded when static parts are merged per material)
 */
export function dress(K, tiers) { ... }
```

- Pure function of its inputs, deterministic (use a small seeded RNG, not Math.random).
- Budget: under 900 meshes before merging and under 60k triangles in total; prefer few chunky parts.
- `tick` must be cheap (a windmill, flags); it is skipped under prefers-reduced-motion.
- No imports besides `three` and files in `components/home/islands/`.
- Must pass `pnpm exec oxlint components/home/islands/scenery.js` and `node --check`-level syntax.

## Steps

1. First generate ONE concept image of the whole dressed world from the screenshot-2 angle (four terraces, trestle
   ramps, waterfall, train) in the hero-corner style and save it to `scripts/home-art/concept-terraces.png`. Use it
   as your target.
2. Write `scenery.js`.
3. Reply briefly: what you placed on each terrace, mesh count estimate, and anything you were unsure about.
