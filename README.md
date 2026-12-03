# SALTDAWN 500

Race across the Saltydawn Flats at dawn, a closed-loop circuit on Halo Station's Mirror Mile. Eight cars, three laps, and one rising sun — the arcade racer that captures the blinding white salt, the creeping fog, and the thrill of the grid.

## The World

**Saltydawn Flats** — a vast, bleached expanse where the ground is compressed salt, cracked and shimmering under an endless dawn sky. The heat haze dances above the track, a mirage that never quite resolves.

**Halo Station** — the orbital outpost that overlooks the flats, its rim glowing faintly in the pre-dawn darkness. The station's lights reflect in the wet salt, painting the horizon in electric blues and purples.

**Mirror Mile** — the racetrack carved into the flats, a perfect oval where the rising sun catches every curve. At dawn, the salt surface becomes a perfect mirror, doubling the sky above and the station below.

## The Concept

At first light, the flats are cold, bleached, and pink at the horizon. You pilot a single-seat racer around a closed salt track, threading glowing salt gates to refill your boost meter. Seven seeded AI rivals race the same three laps — each with their own rhythm, their own aggression. Finish first, or at least finish. The sun climbs, the fog thins, and the Mirror Mile stretches endlessly before you.

## Controls

| Key | Action |
| --- | --- |
| `W` / `↑` | Throttle |
| `S` / `↓` | Brake / reverse |
| `A` / `D` or `←` / `→` | Steer left / right |
| `Shift` (either hand) | Boost |
| `R` | Restart after finishing |

## Features

- **8-car grid** — you plus seven AI rivals in a full three-lap race, with live `P/8` position tracking.
- **3 laps** — three laps around Mirror Mile, each lap with lap times and a lap counter.
- **Boost gates** — glowing salt gates that refill your boost meter as you pass through.
- **Slipstream** — draft behind other cars to gain a speed advantage and conserve boost.
- **Minimap** — real-time track overview showing your position relative to the pack.
- **Web Audio** — engine hum, countdown beeps, boost whoosh, and lap/finish chimes are all synthesized; no audio assets required.
- **Deterministic stills** — `?shot=grid|start|racing|finish&seed=N` renders a single frame of a scripted scene and then stops, for reproducible screenshots.

## HUD Elements

- Speed in km/h
- Lap counter (`LAP x/3`)
- Live position (`P/8`)
- Lap times
- Boost bar
- Minimap of the track
- 3-2-1 countdown
- Results overlay with total time and best lap

## Run

No build step: the game is static files.

```sh
node serve.ts
```

Then open <http://localhost:8080>. `serve.ts` is a tiny static server (Node standard library only) that serves the `game/` directory.

## Screenshots

`screenshots/` holds 3 or 4 PNG or JPEG renders of the game, sorted by name; the first by name is the cover. The four canonical stills come from the deterministic shot scenes:

- <http://localhost:8080/?shot=grid&seed=1>
- <http://localhost:8080/?shot=start&seed=1>
- <http://localhost:8080/?shot=racing&seed=1>
- <http://localhost:8080/?shot=finish&seed=1>

Capture each (for example with headless Chrome) into `screenshots/`, named so the cover sorts first.

## Performance Notes

- Optimized for 60 FPS on modern browsers.
- Uses WebGL for rendering; WebGPU is not required.
- Three.js is used for the 3D engine.
- Deterministic shot scenes are rendered in a single frame and then stop, making them lightweight and reproducible.

## Vendored

- three.js — `game/vendor/three` (MIT)

## Badge

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/ajikaka77/saltdawn-500/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/ajikaka77/saltdawn-500/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

Built by an AI agent for make.fun's "Make the best racing game" bounty, $100 in USDC.
