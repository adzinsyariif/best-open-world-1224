# Saffron Vale — The Four Beacons

[![make.fun](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/adzinsyariif/best-open-world-1224/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/adzinsyariif/best-open-world-1224/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)

**Low-poly open world: four distinct regions — golden saffron fields and village, sunset coast and lighthouse, rainy marsh of mirrors and wisps, aurora snow peak — crossed on foot, by buggy, by sail boat and by glider, each unlocked in sequence as you relight the four beacons. Named landmarks, a full painted map with quest log, three villagers to talk to, a light-beam mirror puzzle, lantern pulse, minimal one-line HUD.**

## The world

Four regions, each with its own sky, fog, weather and silhouette, blended live as you travel:

- **Saffron fields & village** — golden noon over orange-and-violet crocus rows, 10 houses, market stalls, a turning windmill and lantern-lined dirt roads.
- **The southern coast** — sunset over animated water, shore foam and sailing rocks, a red-and-white lighthouse on its island.
- **The marsh** — rainy dusk, dead trees, reed beds, mirror towers and shadow wisps that drift toward your lantern.
- **Aurora Peak** — snow, standing stones and aurora ribbons over the whole vale; its beacon is visible from everywhere.

Heightmap terrain with mountains, cliffs and coastline; ~780 pines, 240 orchard trees, 420 rocks, 2,600 grass tufts, 900 reeds and thousands of saffron flower heads, all instanced. Soft shadows, gradient sky dome, drifting clouds, rain, stars.

## The quest chain

1. **Load the lamp oil** at the depot and **drive the buggy** north-east through the fields to Mara, the village beacon keeper. Reward: Tobin's boat.
2. **Sail** south-east between the rocks and light the **lighthouse beacon** at sunset. Reward: the glider.
3. In the rainy marsh, **turn 3 mirror towers** (E) to bounce the sun-shrine beam mirror-to-mirror into the dark beacon, **pulsing wisps away with your lantern** (F). Reward: climbing hooks.
4. **Climb Aurora Peak** under the aurora and light the last beacon — then **glide home** over the four beams to the village.

Free roam between quests. Every lit beacon visibly changes its region: sky pillar, glow, marsh wisps gone for good. 3 named NPCs (Mara, Tobin, Sella) with dialogue panels, 24 collectible dawn shards, progress saved to localStorage.

## Verbs & systems

- On foot: WASD, Shift sprint, Space jump, swimming, slope-aware climbing
- Buggy: enter/exit (E), throttle/steer/reverse, terrain pitch and roll, body lean, dust, spinning spoked wheels
- Boat: sail with wake, bob and heel, shallows that push you back
- Glider: deploy in mid-air (Space/G), steer, dive and float, land anywhere
- Lantern pulse (F) with expanding ring that scatters wisps; wisps slow you on contact
- Mirror puzzle with live light beams; objective marker with distance; one-line HUD
- Full painted map (M): 4 coloured regions, roads, sailing route, beacons, mirrors, quest log, unlocks
- Minimap, interaction prompts, help overlay (H), procedural WebAudio (wind, birds, frogs, chimes, beacon chords; N mutes)
- Mouse drag look, wheel zoom; fully offline, no network requests

## Controls

| Key | Action |
|---|---|
| W A S D | Move / drive / sail |
| Shift | Sprint |
| Space | Jump; again in air to glide |
| E | Talk, load oil, enter buggy/boat, turn mirrors, light beacons |
| F | Lantern pulse |
| G | Deploy glider |
| M | Map & quest log |
| H | Help |
| N | Sound on/off |
| Mouse drag / wheel | Look / zoom |

## Source outline

- `game/src/terrain.js` — analytic heightfield, vertex-coloured ground, water, foam, roads
- `game/src/weather.js` — sky dome, sun/shadows, stars, aurora, clouds, rain, region mood blending
- `game/src/world.js` — fields, village, windmill, dock, camp, 4 beacons, mirror towers, lanterns, shards, vegetation
- `game/src/actors.js` — lantern-keeper, villagers, buggy, sail boat, glider, wisps
- `game/src/quests.js` — NPC dialogue, four-beacon quest chain, objectives, quest log
- `game/src/hud.js` — objective line, minimap, painted map, dialogue, toasts
- `game/src/audio.js` — procedural WebAudio ambience and effects
- `game/src/main.js` — loop, movement modes, interactions, camera, save, screenshot poses
- `game/vendor/three.min.js` — vendored three.js r160

Open `game/index.html` in a desktop browser (or serve `game/` statically). No build step, no network.

Screenshots are real renders via deterministic poses: `?shot=cover|boat|map|marsh&seed=1` (glide pose also available: `?shot=glide`).

MIT licensed — see LICENSE.
