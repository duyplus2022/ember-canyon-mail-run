# Ember Canyon Mail Run

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/duyplus2022/ember-canyon-mail-run/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/duyplus2022/ember-canyon-mail-run/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)

A chase-view flight game: pilot a vintage biplane mail courier down a winding
river canyon at golden hour. Thread the gold delivery rings to build your
combo, scoop up mail parcels and fuel cans, dodge rock pillars and dust
devils — then line up on the runway strip at the end of each leg and put her
down gently. Each leg shifts the light (golden hour, dusk, dawn), densifies
the hazards, and from leg 2 the canyon wind starts pushing back. The whole
flight is one seeded simulation: the same `?seed=` always flies the same
canyon, which is what makes the staged screenshots repeatable.

## How to play

- **Steer:** arrow keys or WASD, or move the mouse / drag on touch — the
  plane banks and pitches toward your pointer.
- **Boost:** hold Shift. **Brake:** hold Space. **Pause:** P. **Mute:** M.
- Every leg starts with a takeoff roll. Thread a ring's centre for 100
  points plus 25 per combo step; a mail parcel is worth 150, a fuel can
  tops the tank up by 45.
- Rock pillars cost 18 hull, dust devils 6 and shove you sideways, and
  scraping the canyon wall grinds the hull down. At 0 hull — or 0 fuel —
  the flight ends.
- When the runway is 1,500 m out the approach begins: watch the glidepath
  and alignment aids, keep the sink rate gentle, and touch down on the
  strip. Perfect landings pay 500, Good 300, Rough 120 (and 10 hull).
  The ground crew patches 30 hull and refills the tank between legs.
- The HUD shows score, rings and parcels, a compass tape with heading, hull
  and fuel bars, a guidance marker to the next ring, and a lit instrument
  panel: airspeed and altimeter gauges, an artificial horizon, and digital
  altitude, speed, heading and vertical-speed readouts.
- Sound is synthesized live (engine, slipstream, ring chimes); press M to
  mute. Your best score persists in the browser between sessions.

## Run it

The game is static files under `game/` — no build step, no network:

```sh
node serve.ts        # then open http://localhost:8080
```

or serve `game/` with any static HTTP server and open `game/index.html`.
Everything is drawn with Canvas 2D and all sound is synthesized with
WebAudio; there are no image or audio assets. `?seed=N` fixes the canyon.

## Entry program

`main.ts` (Node 22) hands the game in: it copies `game/` and `screenshots/`
to `/output` (`MAKEFUN_OUTPUT_DIR` outside the grader) and writes
`/output/dossier.json` with the vendored make.fun library:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots in `screenshots/` are real renders of the game's own code,
staged with `?shot=start|play|land|end` (see `shots.json`): the title over
the canyon, a ring framed ahead mid-leg, the final approach with the strip
and its glidepath lights in view, and the flight-over panel.

## License

MIT — see `LICENSE`.
