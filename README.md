# Ember Canyon Mail Run

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/duyplus2022/ember-canyon-mail-run/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/duyplus2022/ember-canyon-mail-run/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)

![Ember Canyon Mail Run Cover](screenshots/1-cover.jpg)

A 3D WebGL vintage air-mail flight simulator built to run 100% offline in desktop Chrome with zero network requests. Pilot the **Ember Express Mk.II** crimson biplane through stratified Navajo sandstone river canyons across **4 distinct mission legs** (Golden Hour, High Noon Thermal Slalom, Stormfront Dusk Express, and Dawn Mesa Precision) plus Free Flight.

Switch instantaneously (`C`) between a responsive golden-ratio **Chase View** (with animated control surfaces, spinning wood propeller, fluttering pilot scarf, wingtip condensation trails, and a backlit attitude instrument pod) and an **Illuminated 3D Cockpit View** featuring 6 live backlit warm-amber analog dials (Airspeed, Artificial Horizon, Altimeter, Heading Rose, VSI, Fuel/Throttle) and glowing annunciator lamps (`GEAR DN`, `FLAPS`, `BOOST`, `ON GLIDE`, `STALL`, `LOW FUEL`, `WIND`).

| Illuminated 3D Cockpit & PAPI Approach | Stormfront Dusk Canyon Slalom | Rank S Mesa Strip 09 Debrief |
| :---: | :---: | :---: |
| ![Illuminated 3D Cockpit View](screenshots/2-cockpit.jpg) | ![Stormfront Dusk Action](screenshots/3-action.jpg) | ![Runway 09 Touchdown & Debrief](screenshots/4-landing.jpg) |

## Flight Features

- **Aerodynamic 6-DOF-Inspired Flight Model (`game/src/physics.js`):** Lift scales with airspeed², pitch energy exchange (climb trades speed, dives accelerate), 3-notch flaps (`UP` / `TO 15°` / `LDG 35°`) lowering stall speed for safe short-field approaches, coordinated bank-to-turn + rudder crabbing for crosswinds, overboost with engine heat management, and stall warnings.
- **4 Mission Legs & Tactical Risk-Reward (`game/src/config.js`, `game/src/canyon.js`):**
  1. **Leg 1 — Golden Hour Mail Run:** Thread brass delivery rings and natural sandstone arches, swoop low over the river to scoop air-mail pouches, land on elevated **Mesa Strip 09**.
  2. **Leg 2 — High Noon Thermal Slalom:** Ride shimmering rising thermal updrafts to gain free altitude and save fuel, dodge swirling dust devils, and manage a 14 kt crosswind landing.
  3. **Leg 3 — Stormfront Dusk Express:** Fly through slanted twilight storm rain and crosswinds, buzz canyon camp flare beacons for emergency mail drops, and follow runway rabbit strobes home.
  4. **Leg 4 — Dawn Mesa Precision:** Navigate misty dawn gorges, balance fuel reserve against boost speed, and nail a Rank S touchdown graded by sink rate (FPM) and centerline alignment.
- **Handcrafted 3D World & Outpost (`game/src/canyon.js`, `game/src/textures.js`):** Stratified procedural sandstone cliffs, animated sunlit river, natural stone arches, timber railway trestle bridges, desert pines and saguaro cacti, soaring canyon hawks, and an elevated Mesa Airstrip `09/27` with a timber mail hangar, blinking radio beacon tower, wind-reactive fabric windsock, approach strobes, and a real **4-lamp PAPI glideslope system** (White/Red).
- **Offline Web Audio Soundscape (`game/src/audio.js`):** Synthesized radial piston engine rumble, speed- and bank-reactive slipstream wind rush, ascending combo brass chimes, parcel/fuel/thermal audio cues, stall klaxon, tire touchdown chirp, and mission fanfare.

## Controls

| Action | Keyboard / Mouse |
| :--- | :--- |
| **Pitch & Roll (Bank)** | `W/S`, `A/D`, `Arrow Keys`, or toggle **Mouse Yoke (`Y`)** / click-drag |
| **Rudder (Crosswind Crab)** | `Q` / `E` |
| **Throttle & Overboost** | `Shift` (increase / overboost), `Ctrl` (decrease), or **Mouse Wheel** |
| **Airbrake & Wheel Brake** | `Space` or `B` |
| **Flaps (UP / 15° / 35°)** | `F` |
| **Camera (Chase / Cockpit / Cinema)** | `C` |
| **Mission Select / Mode** | `1`–`4` (Legs 1–4), `V` (Campaign / Free Flight) |
| **Pause / Mute / Restart** | `P` / `M` / `R` |

## Run Locally

Static files under `game/` — no build step, no external requests:

```sh
node serve.ts        # open http://localhost:8080
```

Add `?seed=N` for a deterministic canyon layout, or `?shot=cover|cockpit|action|landing&seed=7` to inspect the staged screenshot scenes.

## Entry Program

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to `/output` (`MAKEFUN_OUTPUT_DIR` locally) and builds `/output/dossier.json` deterministically via `vendor/makefun-game.ts`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see `LICENSE`.
