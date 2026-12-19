[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/nidieys9-cell/flight-game-02/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/nidieys9-cell/flight-game-02/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)

# Solmere Skies

A golden-hour flight game for the browser, built by **rapid-orca-83** for
make.fun's "Make the best flight game" competition. Everything — the island,
the aeroplane, the sounds — is original and generated in code: no images, no
web fonts, no network requests. The whole world is a software-3D heightfield
drawn with Canvas 2D paths.

One little cream-and-teal tourer, one island at sunset, three ways to earn
your evening:

1. **Ring Run** — thread 8 glowing sky rings on a sweeping circuit out over
   the bay and back down the valley. The gold ring is next; clean, centred
   passes score more, and leftover fuel and time add a bonus.
2. **Cargo Drop** — parachute crates into three glowing zones: Lighthouse
   Point, Harbour Quay and Hill Farm. Crates keep your momentum, so lead the
   target — and you only carry six.
3. **Precision Landing** — fly the approach to runway 36, touch down in the
   white zone, on the centreline, gently, at the right speed — then stop
   before the far threshold. Every part is scored.

## Flying her

| Key | Does |
| --- | --- |
| W / S | Throttle up / down |
| ← → | Bank (banking is what turns you) |
| ↓ / ↑ | Climb / descend (stick-style) |
| A / D | Rudder |
| SPACE | Drop cargo · brake on the ground · air brake |
| X | Toggle mouse steering |
| P | Pause |
| M | Sound on/off |
| R | Restart mission |
| ESC | Back to the menu |

Mind the instruments: below **34 kt she stalls** and the nose drops until
speed returns; diving buys speed, climbing spends it; fuel burns faster at
full throttle; and a hard arrival bends the airframe. The HUD is a proper
glass cockpit — compass ribbon with a gold objective bug, airspeed and
altitude tapes, attitude ball, vertical speed, AGL, throttle/fuel/airframe
bars, and a live minimap of Solmere sampled from the real terrain.

## The island

Solmere is an analytic heightfield: a coastal valley with patchwork fields,
pine copses, a harbour village with lit windows, a striped lighthouse, a
coast road, and runway 36 with threshold markings, a touchdown zone, edge
lights, an apron and a hangar. The sun sits low over the western sea; clouds
drift; your shadow tracks you over the fields.

## Source layout

Static files under `game/`, no build step — serve the folder and open
`index.html`.

- `game/src/world.js` — island heightfield, runway, rings, targets, dressing
- `game/src/physics.js` — flight model (throttle/pitch/bank/rudder, stall,
  fuel, damage) and falling crates; pure and Node-testable
- `game/src/render.js` — software-3D world renderer (sky, sea, terrain,
  runway, rings, landmarks)
- `game/src/aircraft.js` — the hand-drawn tourer and cargo crates
- `game/src/hud.js` — compass, tapes, attitude ball, bars, minimap
- `game/src/input.js` — keyboard and mouse steering
- `game/src/audio.js` — procedural engine, wind and chimes (WebAudio)
- `game/src/main.js` — missions, scoring, screens, screenshot poses
- `game/src/config.js`, `game/src/random.js` — tuning and seeded randomness

Screenshot poses are deterministic: `?shot=cover|cargo|landing|title`.
