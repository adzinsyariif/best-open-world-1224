# Saffron Vale — The Lantern Road

[![make.fun bounty](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/adzinsyariif/best-open-world-1224/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/adzinsyariif/best-open-world-1224/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)

An original open-world courier game in one valley, coast to snow peak. You are
the courier of Saffron Vale: cross the world on foot or in the orange buggy and
light all four lanterns of the Lantern Road — the Lantern Tower, the Ember
Mill, the Mirror Lake bell and the Frostcap beacon.

The vale is a pseudo-3D world rendered in plain canvas: the painted terrain is
projected as a ground plane under sky and fog, and every landmark, tree,
house, deer and the buggy itself is a billboard sorted far-to-near, so the
horizon always shows real places pulling you forward — a lighthouse tower, a
turning windmill, a stone arch on a lake islet, broken ruins, a snow peak.

## The world

- **Nine named landmarks** to discover (counter in the HUD): Port Saffron,
  Cider Orchard, Lantern Tower, Ember Mill, Pinewatch, Reed Bridge,
  Mirror Lake, Sunken Ruins, Frostcap Peak — each with its own silhouette.
- **Route choice everywhere**: amber breadcrumbs follow the real road network
  (fast, flat), white dashes cut straight across (shorter, but rough ground,
  rivers and snow slow you; the buggy cannot swim, you can wade). The map and
  objective panel show both distances.
- **A four-stage quest chain** that pulls you across the whole map, plus
  **24 lantern shards** hidden off the road.
- Living vale: deer that flee, grazing sheep, villagers, gulls over the lake,
  drifting clouds, a gentle day cycle, dust behind the buggy, and procedural
  WebAudio (wind, engine, footsteps, bells and chimes). No image or audio
  files — everything is drawn and synthesized in code.
- Compass strip naming the landmarks on your horizon with distances, a
  minimap painted from the same terrain as the world, and a full map
  (**M**) with shaped landmark icons and both routes drawn.

## How to play

Open `game/index.html` in desktop Chrome (or serve `game/` with any static
server). It plays fully offline; no network requests, no libraries.

| Input | Action |
|---|---|
| Enter / click | start from the title |
| W A S D / arrows | walk (camera follows) · drive and steer in the buggy |
| Shift | sprint on foot / boost in the buggy (stamina bar) |
| E | get in or out of the buggy; light a lantern at the objective |
| Space | buggy handbrake |
| Mouse drag / wheel | look around / camera distance |
| M | full map with road route vs shortcut |
| H / P / Esc | help · N toggles sound |

Tip: the buggy is fast on roads and helpless in water and snow. Park it at
the shore or the switchbacks and finish the last stretch on foot.

## Screenshots

Real renders of the game itself, posed through its deterministic shot modes
(`?shot=cover|drive|map|task&seed=1`): the courier and buggy under the
Lantern Tower, driving for Reed Bridge, the full vale map, and waking the
Ember Mill.

## Source layout

- `game/src/world-data.js` — the vale: landmarks, road network, river, lake, scatter
- `game/src/terrain.js` — paints the whole valley once; minimap reuses the painting
- `game/src/sprites.js` — billboard painters: tower, mill, arch, ruins, beacon, courier, buggy, animals
- `game/src/hud.js` — compass, minimap, full map, objective panel, banners
- `game/src/quests.js` — the four-stage Lantern Road chain and its road routes
- `game/src/audio.js` — procedural wind, engine, footsteps, bells, chimes
- `game/src/main.js` — pseudo-3D projection renderer, simulation, input, shot modes
- `main.ts` — copies `game/` + `screenshots/` to the output and writes `dossier.json`

MIT licensed. All names, art and sounds are original to this entry.
