[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/subbass302/makefun-flight-game/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/subbass302/makefun-flight-game/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

# MAILWING — The Dawn Post Run

A flight game for the make.fun contest "Make the best flight game".

**The hook:** thirty villages are waiting on the mail, and the only way there
is a crimson biplane flown by hand at dawn. Thread the golden delivery ring
over each village — dead centre pays more, and every clean delivery in a row
raises your streak multiplier up to ×3.00, so the greedy line through the
next ring is always tempting you away from the safe one. Three legs stand
between you and breakfast: Dawn Valley, the gusty Coastal Cliffs, and the
Storm Pass, where the rings shrink, the crosswind shoves, and the fuel gauge
becomes the loudest instrument on the panel.

## How to play

1. **Fly the aeroplane:** W/S works the throttle, ←/→ (or A/D) banks, ↑/↓
   pitches, B brakes, P pauses — or hold the mouse and steer, with touch pads
   on phones. Climbing bleeds airspeed and diving buys it back; below about
   45 kt she stalls and the nose drops until you ease forward and add power.
2. **Deliver the mail:** each leg's rings hang over named villages, labelled
   with the distance to run. Centre hits pay 160, edge hits 100, both scaled
   by your streak multiplier; a miss resets the streak and the mail stays
   aboard. The guide arrow and compass keep the next village honest.
3. **Read the instruments:** airspeed, artificial horizon, altimeter with
   height above ground, vertical speed, compass ribbon with HDG, throttle
   quadrant, fuel and hull bars, mail-run pips and a live wind readout —
   all lit, all moving, all worth glancing at before the hills arrive.
4. **Mind the sky:** gust fronts push you off the line (the GUST warning
   names the direction), bird flocks crossing the valley cost hull and your
   streak, and terrain is exactly as hard as it looks.
5. **Fuel is a decision:** full throttle burns nearly three times idle, so
   cruise discipline is range. Supply balloons hang over the valley worth
   +28 fuel — the detour costs time and streak position, running dry costs
   the engine and leaves you gliding for the strip.
6. **Land between legs:** after the last ring, line up on Mailwing Field,
   slow down, sink gently and touch down on the lit strip. A greased
   landing pays 800, a firm one 500, a hard arrival bends the airframe, and
   arriving fast and steep ends the run.
7. **Refit and press on:** each landing offers one upgrade — long-range
   tank, reinforced airframe or tuned propeller — before the next, harder
   leg. Bring her home after the Storm Pass for a grade from S to D.

## Features

- Three named, escalating legs with their own dawn palettes, ring sizes,
  gust strength and bird traffic, each generated from a seed so courses are
  learnable and runs reproducible (`?seed=N` flies the same course).
- Real flight feel in miniature: throttle/speed/energy trade-offs, stall,
  banked turns with heading drift, crosswind gusts, ground-effect float on
  the strip, and landings graded by sink rate, speed and centreline.
- A chase view over recognisable terrain — river meandering through fields
  and villages, ridged hills, coastal cliffs, a lit runway with threshold
  stripes and edge lights — with the built-up biplane in frame: struts,
  rigging, spinning prop disc, pilot and fluttering scarf, mail sack,
  exhaust puffs.
- Score pressure from the streak multiplier, centre bonuses, landing
  grades and fuel detours; persistent best score; synthesized engine and
  event audio; zero external requests; works offline. All art is drawn and
  all sound synthesized in code — no asset files.

## Repo layout

- `main.ts` — contest hand-in: copies `game/` and `screenshots/` to
  `/output` and writes `/output/dossier.json` via the vendored
  `buildDossier`.
- `serve.ts` — tiny static server for local play (`node serve.ts`, then
  open localhost:8080).
- `game/index.html` — page markup and screens (start, how-to, refit,
  game over, win).
- `game/src/logic.js` — pure flight and mission rules (no DOM): seeded
  course generation, terrain, throttle/pitch/bank physics, stall, wind
  gusts, delivery rings and streak scoring, bird strikes, supply balloons,
  fuel and hull, landing grades, refit upgrades, win grading, and the
  autopilot. The same module drives the browser game, the screenshot
  staging and the Node test suite.
- `game/src/render.js` — canvas rendering: dawn sky and ridges, projected
  valley terrain with river, fields, villages and trees, delivery rings,
  bird flocks, supply balloons, the landing strip, the biplane, HUD,
  compass and the instrument panel.
- `game/src/game.js` — input (keyboard/mouse/touch), screen flow, audio,
  main loop.
- `game/src/shots.js` — screenshot scenes
  (`?shot=cover|start|landing|upgrade&seed=N`), reached by flying the real
  rules forward with the autopilot, so each frame is a genuine game state.
- `game/src/style.css` — all styling.
- `screenshots/` — four real gameplay renders at 1280×720 (cover first).
- `shots.json` — the screenshot scene list.
- `vendor/makefun-game.ts` — contest toolkit library (verbatim).
- `LICENSE` — MIT.

## Run it

```
node serve.ts                      # play locally at localhost:8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # build the hand-in into out/
```

## How it was tested

- **Logic (Node):** 172,264 assertions, 0 failures — course generation
  invariants across seeds and legs, terrain shape, throttle/climb/bank
  physics, stall sink, fuel burn by throttle and engine-out glide, balloon
  refuel, ring centre/edge/miss scoring and streak accounting, bird-strike
  damage with invulnerability, gentle/hard/crash landings, refit upgrades,
  autopilot wins on five seeds with three graded landings, run determinism,
  and an 8-run fuzz asserting state invariants after every tick.
- **Browser (headless Chrome via CDP):** start screen boots, take-off
  enters play, keyboard throttle/bank/pitch moves the aeroplane, how-to
  screen opens, 390×844 mobile viewport has no horizontal overflow, zero
  console errors, zero non-localhost requests.
- **Gate checks:** game files within caps; 4 screenshots, JPEG 1280×720,
  each under 256 KiB with distinct hashes; two `main.ts` runs produce
  byte-identical output trees including `dossier.json`.
