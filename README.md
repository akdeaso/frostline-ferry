# Frostline Ferry

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/akdeaso/frostline-ferry/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/akdeaso/frostline-ferry/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)

An original flight game for the browser, made for the make.fun bounty
[Make the best flight game](https://make.fun/bounty/best-flight-game-20261220-1200).

**Every litre burned melting ice off the wings is a litre that cannot
fly you home.** Frostline Ferry flies polar deliveries on one 380-litre
tank that must do two jobs at once: turn the propeller and power the
de-ice heater. Ice left on the wing is drag, weight, sluggish controls
and a higher stall speed; heat left running is an empty tank short of
the strip. The cockpit panel shows the dilemma as two burn bars —
ENGINE and DE-ICE — draining the same fuel gauge, with running totals
of litres burned flying versus litres burned melting ice.

The manifest holds **180 contracts: 15 named valleys × 4 weather fronts
× 3 cargoes**, generated as a full cross product in `game/src/world.js`
(no sampling, no repeats; the count and uniqueness are asserted where
they are generated). Each contract seeds its own valley route — brass
rings to thread, a frozen river, pine forest, a lit village and an ice
strip whose lamps sequence toward the far end. Clear Cold barely ices
you; Freezing Fog coats the wings in minutes; a Storm Front adds
whiteout and crosswind. Cargo weight (mail, clinic crates, generator
parts) changes drag, stall speed and pay.

![Cockpit, ring 3 of 8 ahead, ENGINE and DE-ICE bars draining one tank](screenshots/1-cover.jpg)

| Chase view, ice on the leading edges | Whiteout, heater flat out | Final approach, 57 L left |
| --- | --- | --- |
| ![Chase view banking over the pine valley](screenshots/2-chase.jpg) | ![Whiteout with ICE lamp lit and frost on the windshield](screenshots/3-whiteout.jpg) | ![Ice strip lamps ahead on final](screenshots/4-approach.jpg) |

## Play

Open `game/index.html` in a desktop browser (or `node serve.ts` and open
the printed address). No network, no build step, no assets to load.

- **Enter** fly · **[ ]** choose contract on the title screen
- **Arrow keys / WASD** pitch and roll · **hold mouse** steer
- **Shift / Ctrl** throttle · **H** de-ice heater off/half/full ·
  **mouse wheel** heater trim
- **C** cockpit/chase camera · **P** pause · **M** mute · **R** refly

Lit instruments throughout: airspeed, attitude, altimeter, the one big
fuel gauge, ENGINE/DE-ICE burn bars, wing-ice meter, ICE / LOW FUEL /
STALL / DE-ICE lamps, compass tape, and a manifest card that always
shows the contract number out of 180. Frost creeps over the windshield
corners and the cowling as wing ice grows. Synthesized WebAudio engine,
wind, heater hiss and ring chimes; no audio files.

## How it is built

Plain ES modules under `game/src/`, one job each: `world.js` (the honest
15 × 4 × 3 contract generator and seeded route builder), `render.js`
(pseudo-3D valley, cockpit, HUD), `main.js` (flight model where engine
and heater drink from the same tank), `sound.js` (WebAudio synthesis),
`shots.js` (deterministic screenshot states of contract #047).
`main.ts` hands the game in with the kit's `vendor/makefun-game.ts`.
