// The Lantern Road: a four-stage courier chain that pulls the player across
// the whole vale — coast village to tower, tower to mill, over Reed Bridge to
// the lake shrine, then up the switchbacks to the Frostcap beacon.
import { landmark } from './world-data.js';

export const QUESTS = [
  {
    stage: 1, targetId: 'tower', title: 'Parcel to Lantern Tower',
    hint: 'Amber road north-east', arriveRadius: 150, needsKey: true,
    banner: { kicker: 'STAGE 1 / 4 COMPLETE', title: 'The Lantern Tower is lit' },
    carrying: true, prompt: 'E — deliver the parcel',
  },
  {
    stage: 2, targetId: 'mill', title: 'Wake the Ember Mill',
    hint: 'Hill road west, or the pines', arriveRadius: 150, needsKey: true,
    prompt: 'E — wake the mill',
    banner: { kicker: 'STAGE 2 / 4 COMPLETE', title: 'Ember Mill turns again' },
    carrying: false,
  },
  {
    stage: 3, targetId: 'lake', title: 'Ring the Mirror Lake bell',
    hint: 'East over Reed Bridge', arriveRadius: 170, needsKey: true,
    prompt: 'E — ring the lake bell',
    banner: { kicker: 'STAGE 3 / 4 COMPLETE', title: 'The lake bell rings out' },
    carrying: false,
  },
  {
    stage: 4, targetId: 'peak', title: 'Light the Frostcap beacon',
    hint: 'Switchbacks north-east', arriveRadius: 190, needsKey: true,
    prompt: 'E — light the beacon',
    banner: { kicker: 'THE LANTERN ROAD IS LIT', title: 'Every lantern in the vale burns' },
    carrying: false,
  },
];

// Hand-authored road routes per stage (waypoints on the road network), so the
// amber route on the map is a real drivable line, not a straight guess.
export const QUEST_ROUTES = [
  [[860, 1960], [1180, 1780], [1420, 1580], [1500, 1420]],
  [[1330, 1180], [1120, 980], [980, 820]],
  [[1500, 760], [2020, 1120], [2240, 1300], [2380, 1500]],
  [[2580, 1120], [2820, 800], [3050, 520]],
];

export function questTarget(quest) { return quest ? landmark(quest.targetId) : null; }

// Which landmarks count as "lit" for sprite glow at each stage of progress.
export function litLandmarks(stageIndex) {
  const lit = new Set();
  if (stageIndex >= 1) lit.add('tower');
  if (stageIndex >= 2) lit.add('mill');
  if (stageIndex >= 3) lit.add('lake');
  if (stageIndex >= 4) lit.add('peak');
  return lit;
}
