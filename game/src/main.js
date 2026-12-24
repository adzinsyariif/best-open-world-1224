// Saffron Vale — The Lantern Road. A pseudo-3D open world: the painted vale
// texture is projected as a Mode-7 ground plane under a sky with fog, and
// landmarks, trees, houses, the courier and the buggy are billboards sorted
// far-to-near. Cross the vale on foot or by buggy, light four lanterns,
// discover nine landmarks, gather lantern shards. Keyboard + mouse, offline.
import { WORLD, LANDMARKS, landmark, scatterWorld, clamp, lerp, distToRoads, isWater, isSea, elevation, makeRng } from './world-data.js';
import { paintTerrain, PAINT_SCALE } from './terrain.js';
import { drawTree, drawHouse, drawRock, drawShard, drawTower, drawMill, drawArch, drawRuins, drawBeacon, drawSignpost, drawCourier, drawBuggy, drawDeer, drawSheep, drawVillager, drawBird } from './sprites.js';
import { panel, text, drawMinimap, drawBigMap, drawCompass, drawObjectivePanel, drawBanner } from './hud.js';
import { QUESTS, QUEST_ROUTES, questTarget, litLandmarks } from './quests.js';
import { ValeAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let W = 1280, H = 720;
function resize() {
  W = canvas.width = Math.floor(window.innerWidth);
  H = canvas.height = Math.floor(window.innerHeight);
}
window.addEventListener('resize', resize); resize();

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 1);
const shot = params.get('shot');
const paint = paintTerrain(seed);
const scatter = scatterWorld(seed);
const audio = new ValeAudio();

const SIGNPOSTS = [
  { x: 1252, y: 1736, arms: 3 }, { x: 1500, y: 1520, arms: 3 }, { x: 2020, y: 1030, arms: 2 },
  { x: 2380, y: 1760, arms: 3 }, { x: 980, y: 920, arms: 2 }, { x: 1345, y: 2025, arms: 3 },
];

const game = {
  mode: shot ? 'play' : 'title', // title | play | help
  time: 0, dayT: 0.34, // morning
  player: { x: 560, y: 1980 }, heading: Math.atan2(1420 - 1980, 1500 - 560), camHeading: 0,
  buggy: { x: 650, y: 2060, heading: -0.6, speed: 0, wheel: 0 },
  driving: false, speed: 0, stride: 0, moving: false, stamina: 1,
  camBack: 215, camBackTarget: 215,
  stageIndex: 0, quest: QUESTS[0], objective: questTarget(QUESTS[0]), routePts: [...QUEST_ROUTES[0]],
  discovered: new Set(['port']), shards: scatter.shards, shardsTaken: 0,
  banner: null, bannerT: 0, toast: null, toastT: 0,
  bigMap: false, prompt: null, particles: [],
  animals: [], villagers: [], clouds: [],
};
game.camHeading = game.heading;

{ // ambient life + clouds, deterministic from the seed
  const rng = makeRng(seed + 500);
  for (let i = 0; i < 7; i++) game.animals.push({ kind: 'deer', x: 900 + rng() * 1600, y: 600 + rng() * 900, a: rng() * 6.28, phase: rng() * 6.28, flee: false });
  for (let i = 0; i < 8; i++) game.animals.push({ kind: 'sheep', x: 1050 + rng() * 500, y: 1750 + rng() * 420, a: rng() * 6.28, phase: rng() * 6.28 });
  for (let i = 0; i < 6; i++) game.villagers.push({ x: 430 + rng() * 220, y: 1950 + rng() * 200, tx: 520, ty: 2050, phase: rng() * 6.28, hue: i, wait: rng() * 3 });
  for (let i = 0; i < 16; i++) game.clouds.push({ bearing: rng() * 6.28, elev: 0.06 + rng() * 0.3, scale: 0.6 + rng() * 1.3, drift: 0.002 + rng() * 0.004 });
}

function setQuest(i) {
  game.stageIndex = i;
  game.quest = QUESTS[i] || null;
  game.objective = questTarget(game.quest);
  game.routePts = game.quest ? [...QUEST_ROUTES[i]] : [];
}
function showBanner(kicker, title, dur = 4.2) { game.banner = { kicker, title }; game.bannerT = dur; }
function showToast(msg) { game.toast = msg; game.toastT = 3; }

// ---------- curated screenshot scenes (real game state, posed) ----------
function poseShot(name) {
  const face = (tx, ty) => { game.heading = Math.atan2(ty - game.player.y, tx - game.player.x); game.camHeading = game.heading; };
  if (name === 'cover') {
    game.player = { x: 1096, y: 1872 }; face(1500, 1420);
    const r = { x: -Math.sin(game.heading), y: Math.cos(game.heading) };
    game.buggy = { x: game.player.x + r.x * 105 + Math.cos(game.heading) * 26, y: game.player.y + r.y * 105 + Math.sin(game.heading) * 26, heading: game.heading, speed: 0, wheel: 1.2 };
    setQuest(0); game.routePts = [[1180, 1780], [1420, 1580], [1500, 1420]];
    game.discovered = new Set(['port', 'orchard']); markShards(3); game.camBack = game.camBackTarget = 222;
  } else if (name === 'drive') {
    game.player = { x: 1768, y: 1252 }; face(2380, 1500);
    game.driving = true; game.buggy = { x: game.player.x, y: game.player.y, heading: game.heading, speed: 305, wheel: 4 };
    game.speed = 305; setQuest(2); game.routePts = [[2020, 1120], [2240, 1300], [2380, 1500]];
    game.discovered = new Set(['port', 'orchard', 'tower', 'mill', 'bridge']); markShards(7);
    game.camBack = game.camBackTarget = 305;
    const rp = { x: -Math.sin(game.heading), y: Math.cos(game.heading) };
    for (let i = 0; i < 30; i++) {
      const back = 24 + i * 6.5, sideOff = (i % 2 ? 1 : -1) * (26 + (i % 5) * 9);
      spawnDust(game.player.x - Math.cos(game.heading) * back + rp.x * sideOff,
        game.player.y - Math.sin(game.heading) * back + rp.y * sideOff, 15 + i * 1.5);
    }
  } else if (name === 'map') {
    game.player = { x: 1668, y: 1662 }; face(2020, 1120);
    game.buggy = { x: 1660, y: 1640, heading: game.heading, speed: 0, wheel: 0 };
    setQuest(2); game.routePts = [[2020, 1120], [2240, 1300], [2380, 1500]]; game.bigMap = true;
    game.discovered = new Set(['port', 'orchard', 'tower', 'mill', 'pine', 'bridge', 'lake', 'ruins']); markShards(9);
  } else if (name === 'task') {
    game.player = { x: 905, y: 1025 }; face(1090, 800);
    const r = { x: -Math.sin(game.heading), y: Math.cos(game.heading) };
    game.buggy = { x: game.player.x + r.x * 110, y: game.player.y + r.y * 110, heading: game.heading, speed: 0, wheel: 2 };
    setQuest(1); game.routePts = [[1120, 980], [980, 820]];
    game.discovered = new Set(['port', 'orchard', 'tower', 'mill']); markShards(6);
    game.camBack = game.camBackTarget = 225;
    showBanner('QUEST STAGE 2 / 4', 'Wake the Ember Mill', 99);
    game.prompt = 'E — wake the mill';
  }
  game.dayT = 0.36;
}
function markShards(n) { game.shards.slice(0, n).forEach(s => s.taken = true); game.shardsTaken = n; }
if (shot) poseShot(shot);

// ---------- input ----------
const keys = new Set();
let dragging = false, lastMouseX = 0;
window.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  keys.add(k); audio.ensure();
  if (game.mode === 'title' && (k === 'enter' || k === ' ')) startPlay();
  else if (k === 'm') game.bigMap = !game.bigMap;
  else if (k === 'h' || k === 'p') game.mode = game.mode === 'help' ? 'play' : 'help';
  else if (k === 'escape') { if (game.bigMap) game.bigMap = false; else game.mode = game.mode === 'help' ? 'play' : 'help'; }
  else if (k === 'n') showToast(audio.toggleMute() ? 'Sound off' : 'Sound on');
  else if (k === 'e') interact();
});
window.addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
canvas.addEventListener('pointerdown', e => { dragging = true; lastMouseX = e.clientX; audio.ensure(); if (game.mode === 'title') startPlay(); });
window.addEventListener('pointerup', () => dragging = false);
window.addEventListener('pointermove', e => {
  if (!dragging || game.mode !== 'play') return;
  game.camHeading += (e.clientX - lastMouseX) * 0.005;
  if (!game.driving) game.heading = game.camHeading;
  lastMouseX = e.clientX;
});
canvas.addEventListener('wheel', e => {
  game.camBackTarget = clamp(game.camBackTarget + Math.sign(e.deltaY) * 26, 150, 360);
}, { passive: true });
function startPlay() { if (game.mode === 'title') { game.mode = 'play'; showBanner('THE LANTERN ROAD', 'Deliver the parcel to Lantern Tower'); } }

function interact() {
  if (game.mode !== 'play' || game.bigMap) return;
  const p = game.player;
  if (!game.driving && Math.hypot(p.x - game.buggy.x, p.y - game.buggy.y) < 95) {
    game.driving = true; game.heading = game.buggy.heading; game.camHeading = game.heading;
    showToast('Driving — W throttle · A/D steer · Space brake · E get out'); audio.ensure(); return;
  }
  if (game.driving) {
    game.driving = false; game.buggy.speed = 0; game.speed = 0;
    const r = { x: -Math.sin(game.heading), y: Math.cos(game.heading) };
    game.player = { x: game.buggy.x + r.x * 62, y: game.buggy.y + r.y * 62 };
    return;
  }
  if (game.quest && game.objective) {
    const d = Math.hypot(p.x - game.objective.x, p.y - game.objective.y);
    if (d < game.quest.arriveRadius) completeQuest();
  }
}
function completeQuest() {
  const q = game.quest;
  if (q.targetId === 'lake') audio.bell(); else audio.chime(true);
  burst(game.objective.x, game.objective.y, '#ffcf5e', 42);
  setQuest(game.stageIndex + 1);
  showBanner(q.banner.kicker, q.banner.title, 5);
  if (!game.quest) showToast('Free roam: find every landmark and shard');
}

// ---------- particles ----------
function spawnDust(x, y, size) {
  game.particles.push({ x, y, vx: (Math.random() - 0.5) * 24, vy: -14 - Math.random() * 20, life: 0.9 + Math.random() * 0.7, max: 1.6, size, color: 'rgba(222,196,150,', rise: true });
}
function burst(x, y, color, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.28, sp = 40 + Math.random() * 130;
    game.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 70, life: 1 + Math.random() * 0.8, max: 1.8, size: 5 + Math.random() * 7, color: color === '#ffcf5e' ? 'rgba(255,207,94,' : 'rgba(255,255,255,', rise: false });
  }
}

// ---------- simulation ----------
function angleLerp(a, b, t) {
  let d = b - a; while (d > Math.PI) d -= 6.284; while (d < -Math.PI) d += 6.284;
  return a + d * clamp(t, 0, 1);
}
function collide(pos, radius) {
  for (const list of [scatter.trees, scatter.houses, scatter.rocks]) {
    for (const o of list) {
      const dx = pos.x - o.x, dy = pos.y - o.y, rr = radius + (o.w ? o.w * 0.42 : 20);
      const d2 = dx * dx + dy * dy;
      if (d2 < rr * rr && d2 > 0.01) { const d = Math.sqrt(d2); pos.x = o.x + dx / d * rr; pos.y = o.y + dy / d * rr; }
    }
  }
  for (const id of ['tower', 'mill']) {
    const l = landmark(id), dx = pos.x - l.x, dy = pos.y - l.y, d = Math.hypot(dx, dy);
    if (d < radius + 46 && d > 0.01) { pos.x = l.x + dx / d * (radius + 46); pos.y = l.y + dy / d * (radius + 46); }
  }
  pos.x = clamp(pos.x, 55, WORLD.w - 55); pos.y = clamp(pos.y, 55, WORLD.h - 55);
}
const onBridge = (x, y) => Math.hypot(x - 2020, y - 1120) < 150;

function update(dt) {
  game.time += dt;
  if (!shot) game.dayT = (game.dayT + dt / 420) % 1;
  if (game.bannerT > 0) game.bannerT -= dt;
  if (game.toastT > 0) game.toastT -= dt;
  game.camBack = lerp(game.camBack, game.camBackTarget + (game.driving ? Math.abs(game.speed) * 0.16 : 0), dt * 3);

  if (game.mode === 'title') { // slow orbit facing the tower over the live vale
    game.camHeading = game.heading - 0.4 + Math.sin(game.time * 0.11) * 0.13;
    updateAmbient(dt); return;
  }
  if (game.mode !== 'play' || game.bigMap || shot) { updateAmbient(dt * (shot ? 1 : 0.4)); return; }

  const fwd = (keys.has('w') || keys.has('arrowup') ? 1 : 0) - (keys.has('s') || keys.has('arrowdown') ? 1 : 0);
  const side = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
  const boost = keys.has('shift') && game.stamina > 0.02;
  game.stamina = clamp(game.stamina + (boost && (fwd || side) ? -dt * 0.24 : dt * 0.15), 0, 1);

  if (game.driving) {
    const b = game.buggy, elev = elevation(b.x, b.y);
    const onRoad = distToRoads(b.x, b.y) < 34;
    const maxSpeed = (boost ? 395 : 305) * (onRoad ? 1 : 0.72) * clamp(1.15 - elev, 0.32, 1);
    if (fwd > 0) b.speed += 235 * dt * (1 - Math.max(0, b.speed) / (maxSpeed + 60));
    else if (fwd < 0) b.speed -= (b.speed > 8 ? 420 : 150) * dt;
    else b.speed -= b.speed * dt * 0.55;
    if (keys.has(' ')) b.speed -= b.speed * dt * 3.2;
    b.speed = clamp(b.speed, -95, maxSpeed);
    const steer = side * clamp(Math.abs(b.speed) / 150, 0, 1) * (b.speed < 0 ? -1 : 1);
    b.heading += steer * dt * 1.55;
    game.heading = b.heading;
    game.camHeading = angleLerp(game.camHeading, b.heading, dt * 2.6);
    const nx = b.x + Math.cos(b.heading) * b.speed * dt;
    const ny = b.y + Math.sin(b.heading) * b.speed * dt;
    if (isWater(nx, ny) && !onBridge(nx, ny)) { b.speed *= 0.25; showToast('Too deep for the buggy — wade on foot'); }
    else { b.x = nx; b.y = ny; }
    collide(b, 34);
    game.player = { x: b.x, y: b.y };
    game.speed = b.speed; game.moving = Math.abs(b.speed) > 6;
    b.wheel += b.speed * dt / 26;
    if (Math.abs(b.speed) > 120 && Math.random() < dt * 26)
      spawnDust(b.x - Math.cos(b.heading) * 55 + (Math.random() - 0.5) * 40, b.y - Math.sin(b.heading) * 55 + (Math.random() - 0.5) * 40, 13 + Math.random() * 15);
    audio.setEngine(b.speed / 395, true);
  } else {
    audio.setEngine(0, false);
    game.moving = !!(fwd || side);
    if (game.moving) {
      const desired = fwd === 0 ? game.camHeading + side * Math.PI / 2 : game.camHeading + Math.atan2(side, fwd);
      game.heading = angleLerp(game.heading, desired, dt * 9);
      if (!dragging) game.camHeading = angleLerp(game.camHeading, game.heading, dt * 1.15);
      const elev = elevation(game.player.x, game.player.y);
      let sp = boost ? 205 : 128;
      if (isWater(game.player.x, game.player.y) && !onBridge(game.player.x, game.player.y)) { sp *= 0.46; if (Math.random() < dt * 3) audio.splash(); }
      sp *= clamp(1.12 - elev * 0.55, 0.5, 1);
      if (distToRoads(game.player.x, game.player.y) > 40) sp *= 0.88;
      game.speed = sp;
      game.player.x += Math.cos(game.heading) * sp * dt;
      game.player.y += Math.sin(game.heading) * sp * dt;
      if (isSea(game.player.x, game.player.y)) game.player.y -= sp * dt * 1.4;
      collide(game.player, 22);
      const prevStride = game.stride;
      game.stride += dt * (boost ? 11.5 : 8.2);
      if (Math.floor(prevStride / Math.PI) !== Math.floor(game.stride / Math.PI)) audio.step();
      if (boost && Math.random() < dt * 8) spawnDust(game.player.x, game.player.y, 7);
    } else game.speed = 0;
  }

  // route waypoints tick off as the player passes them
  while (game.routePts.length > 1 && Math.hypot(game.player.x - game.routePts[0][0], game.player.y - game.routePts[0][1]) < 105)
    game.routePts.shift();

  // discovery + shards
  for (const l of LANDMARKS) {
    if (!game.discovered.has(l.id) && Math.hypot(game.player.x - l.x, game.player.y - l.y) < 300) {
      game.discovered.add(l.id);
      showBanner('LANDMARK DISCOVERED', `${l.name} — ${game.discovered.size} / 9`);
      audio.chime(false);
    }
  }
  for (const sh of game.shards) {
    if (!sh.taken && Math.hypot(game.player.x - sh.x, game.player.y - sh.y) < (game.driving ? 78 : 58)) {
      sh.taken = true; game.shardsTaken++;
      burst(sh.x, sh.y, '#ffcf5e', 16); audio.chime(false);
      showToast(`Lantern shard ${game.shardsTaken} / ${game.shards.length}`);
    }
  }

  // context prompt
  game.prompt = null;
  if (!game.driving && Math.hypot(game.player.x - game.buggy.x, game.player.y - game.buggy.y) < 95)
    game.prompt = 'E — drive the buggy';
  else if (game.quest && game.objective && Math.hypot(game.player.x - game.objective.x, game.player.y - game.objective.y) < game.quest.arriveRadius)
    game.prompt = game.driving ? 'E — get out, then light it on foot' : game.quest.prompt;
  if (game.driving && game.quest && game.objective &&
      Math.hypot(game.player.x - game.objective.x, game.player.y - game.objective.y) < game.quest.arriveRadius && keys.has('e')) { /* handled in interact */ }
  updateAmbient(dt);
}

function updateAmbient(dt) {
  for (const a of game.animals) {
    const dPlayer = Math.hypot(a.x - game.player.x, a.y - game.player.y);
    a.flee = a.kind === 'deer' && dPlayer < 270;
    if (a.flee) a.a = Math.atan2(a.y - game.player.y, a.x - game.player.x);
    else if (Math.random() < dt * 0.25) a.a += (Math.random() - 0.5) * 1.6;
    const sp = a.flee ? 185 : a.kind === 'deer' ? 26 : 13;
    a.x = clamp(a.x + Math.cos(a.a) * sp * dt, 80, WORLD.w - 80);
    a.y = clamp(a.y + Math.sin(a.a) * sp * dt, 80, WORLD.h - 160);
    if (isWater(a.x, a.y)) a.a += Math.PI * dt * 2;
  }
  for (const v of game.villagers) {
    if (v.wait > 0) { v.wait -= dt; continue; }
    const dx = v.tx - v.x, dy = v.ty - v.y, d = Math.hypot(dx, dy);
    if (d < 16) { v.tx = 380 + Math.random() * 300; v.ty = 1920 + Math.random() * 260; v.wait = 1 + Math.random() * 3; }
    else { v.x += dx / d * 44 * dt; v.y += dy / d * 44 * dt; }
  }
  for (const c of game.clouds) c.bearing += c.drift * dt;
  for (const p of game.particles) { if (!shot) p.life -= dt; p.x += p.vx * dt * (shot ? 0.12 : 1); p.y += p.vy * dt * (shot ? 0.12 : 1); if (!p.rise && !shot) p.vy += 130 * dt; }
  game.particles = game.particles.filter(p => p.life > 0);
}

// ---------- pseudo-3D projection ----------
const FOCAL = () => W * 0.62;
const HORIZON = () => H * 0.355;
const D0 = 178; // ground distance that lands on the bottom edge
function camera() {
  const back = game.camBack;
  return {
    x: game.player.x - Math.cos(game.camHeading) * back,
    y: game.player.y - Math.sin(game.camHeading) * back,
    fx: Math.cos(game.camHeading), fy: Math.sin(game.camHeading),
    rx: -Math.sin(game.camHeading), ry: Math.cos(game.camHeading),
  };
}
function project(cam, wx, wy) {
  const dx = wx - cam.x, dy = wy - cam.y;
  const depth = dx * cam.fx + dy * cam.fy;
  if (depth < 24) return null;
  const side = dx * cam.rx + dy * cam.ry;
  const x = W / 2 + side / depth * FOCAL();
  const y = HORIZON() + (H - HORIZON()) * D0 / depth;
  return { x, y, depth, scale: FOCAL() / depth };
}

function drawSky(cam) {
  const horizon = HORIZON();
  const sky = ctx.createLinearGradient(0, 0, 0, horizon + 60);
  sky.addColorStop(0, '#3d8fd1'); sky.addColorStop(0.55, '#79bfe4'); sky.addColorStop(0.88, '#cfe9ef'); sky.addColorStop(1, '#f6e7bd');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, horizon + 2);
  // sun toward the north-east, where Frostcap stands
  let sunRel = Math.atan2(-0.82, 0.57) - game.camHeading;
  while (sunRel > Math.PI) sunRel -= 6.284; while (sunRel < -Math.PI) sunRel += 6.284;
  if (Math.abs(sunRel) < 1.5) {
    const sx = W / 2 + Math.tan(sunRel) * FOCAL(), sy = horizon * 0.34;
    const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, 190);
    glow.addColorStop(0, 'rgba(255,244,190,.95)'); glow.addColorStop(0.22, 'rgba(255,226,150,.55)'); glow.addColorStop(1, 'rgba(255,226,150,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(sx, sy, 190, 0, 6.284); ctx.fill();
    ctx.fillStyle = '#fff7d6'; ctx.beginPath(); ctx.arc(sx, sy, 34, 0, 6.284); ctx.fill();
  }
  // clouds drifting over the vale
  for (const c of game.clouds) {
    let rel = c.bearing - game.camHeading;
    while (rel > Math.PI) rel -= 6.284; while (rel < -Math.PI) rel += 6.284;
    if (Math.abs(rel) > 1.35) continue;
    const cx = W / 2 + Math.tan(rel) * FOCAL(), cy = horizon - c.elev * H * 0.9, s = c.scale;
    ctx.fillStyle = 'rgba(255,255,255,.88)';
    for (const [ox, oy, r] of [[0, 0, 46], [-44, 8, 32], [46, 9, 36], [-16, -14, 34], [22, -12, 30]]) {
      ctx.beginPath(); ctx.ellipse(cx + ox * s, cy + oy * s, r * s, r * 0.52 * s, 0, 0, 6.284); ctx.fill();
    }
    ctx.fillStyle = 'rgba(190,215,235,.5)';
    ctx.beginPath(); ctx.ellipse(cx, cy + 16 * s, 62 * s, 15 * s, 0, 0, 6.284); ctx.fill();
  }
  // far ridge silhouettes: the vale wall on the horizon, parallax with heading
  for (const [amp, base, col, freq] of [[46, 6, 'rgba(96,140,150,.55)', 0.004], [30, 2, 'rgba(74,122,105,.75)', 0.0063]]) {
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, horizon + 4);
    for (let x = 0; x <= W; x += 16) {
      const a = game.camHeading + (x - W / 2) / FOCAL();
      const y = horizon - base - amp * (0.55 + 0.45 * Math.sin(a * 7 + freq * 900) * Math.sin(a * 3.1 + 2));
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, horizon + 4); ctx.closePath(); ctx.fill();
  }
}

function drawGround(cam) {
  const horizon = HORIZON(), step = 3;
  // haze band where the ground runs out to the horizon
  const haze = ctx.createLinearGradient(0, horizon, 0, horizon + 90);
  haze.addColorStop(0, '#b9d6c2'); haze.addColorStop(1, 'rgba(185,214,194,0)');
  ctx.fillStyle = haze; ctx.fillRect(0, horizon, W, 92);
  const S = PAINT_SCALE;
  for (let y = horizon + 6; y < H; y += step) {
    const t = (y - horizon) / (H - horizon);
    const d = D0 / t;
    if (d > 2900) continue;
    const tNext = (y + step - horizon) / (H - horizon);
    const dNext = D0 / tNext;
    const px = cam.x + cam.fx * d, py = cam.y + cam.fy * d;
    const k = FOCAL() / d;                       // px per world unit sideways
    const m = step / Math.max(1, d - dNext);     // px per world unit forward
    ctx.save();
    ctx.beginPath(); ctx.rect(0, y, W, step + 1.2); ctx.clip();
    ctx.setTransform(
      cam.rx * k / S, -cam.fx * m / S,
      cam.ry * k / S, -cam.fy * m / S,
      W / 2 - (px * cam.rx + py * cam.ry) * k,
      y + (px * cam.fx + py * cam.fy) * m,
    );
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(paint, 0, 0);
    ctx.restore();
    // distance fog per strip, strongest at the horizon
    const fog = clamp((d - 900) / 1900, 0, 0.62);
    if (fog > 0.02) { ctx.fillStyle = `rgba(205,228,232,${fog})`; ctx.fillRect(0, y, W, step + 1.2); }
  }
}

function drawRouteDots(cam) {
  if (!game.objective) return;
  const dot = (wx, wy, r, col) => {
    const p = project(cam, wx, wy);
    if (!p || p.depth > 1900 || p.x < -40 || p.x > W + 40) return;
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, Math.max(2.2, r * p.scale * 0.42), Math.max(1.2, r * p.scale * 0.16), 0, 0, 6.284); ctx.fill();
  };
  // shortcut: small white dashes straight at the objective
  const o = game.objective, total = Math.hypot(o.x - game.player.x, o.y - game.player.y);
  for (let d = 90; d < total; d += 95) {
    const t = d / total;
    if (Math.floor(d / 95) % 2) continue;
    dot(lerp(game.player.x, o.x, t), lerp(game.player.y, o.y, t), 9, 'rgba(255,255,255,.75)');
  }
  // road route: fat amber breadcrumbs along the drivable line
  let prev = { x: game.player.x, y: game.player.y };
  for (const [qx, qy] of game.routePts) {
    const seg = Math.hypot(qx - prev.x, qy - prev.y);
    for (let d = 46; d < seg; d += 58) {
      const t = d / seg, pulse = 0.82 + 0.3 * Math.sin(game.time * 4 - d * 0.02);
      dot(lerp(prev.x, qx, t), lerp(prev.y, qy, t), 21 * pulse, 'rgba(255,255,255,.9)');
      dot(lerp(prev.x, qx, t), lerp(prev.y, qy, t), 15 * pulse, 'rgba(255,150,26,.96)');
    }
    prev = { x: qx, y: qy };
  }
  // objective beacon: pillar of light + diamond + distance, readable anywhere
  const p = project(cam, o.x, o.y);
  if (p && p.depth < 3200) {
    const bx = clamp(p.x, 60, W - 60);
    const topY = Math.max(128, p.y - 340 * clamp(p.scale, 0.24, 1));
    const grad = ctx.createLinearGradient(0, topY, 0, p.y);
    grad.addColorStop(0, 'rgba(255,190,70,0)'); grad.addColorStop(1, 'rgba(255,190,70,.5)');
    ctx.fillStyle = grad;
    const bw = clamp(26 * p.scale, 7, 30);
    ctx.fillRect(bx - bw / 2, topY, bw, p.y - topY);
    const bob = Math.sin(game.time * 3) * 5;
    ctx.fillStyle = '#ffb02e'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(bx, topY - 26 + bob); ctx.lineTo(bx + 15, topY - 6 + bob); ctx.lineTo(bx, topY + 14 + bob); ctx.lineTo(bx - 15, topY - 6 + bob);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    text(ctx, `${Math.round(total / 10)} m`, bx, topY - 44 + bob, 19, '#ffe9a8', 'center', 800);
  }
}

function drawWorld() {
  const cam = camera();
  drawSky(cam);
  drawGround(cam);
  drawRouteDots(cam);
  const lit = litLandmarks(game.stageIndex);
  const items = [];
  const add = (wx, wy, kind, data, scaleMul) => {
    const p = project(cam, wx, wy);
    if (!p || p.depth > 2500 || p.x < -360 || p.x > W + 360 || p.y < HORIZON() - 420) return;
    if ((kind === 'tree' || kind === 'rock' || kind === 'house') && p.depth < 338) return;
    if ((kind === 'villager' || kind === 'deer' || kind === 'sheep') && p.depth < 248) return;
    items.push({ ...p, kind, data, s: p.scale * scaleMul });
  };
  for (const t of scatter.trees) add(t.x, t.y, 'tree', t, 0.72);
  for (const r of scatter.rocks) add(r.x, r.y, 'rock', r, 0.62);
  for (const h of scatter.houses) add(h.x, h.y, 'house', h, 0.82);
  for (const sh of game.shards) if (!sh.taken) add(sh.x, sh.y, 'shard', sh, 0.72);
  for (const sp of SIGNPOSTS) add(sp.x, sp.y, 'sign', sp, 0.54);
  for (const a of game.animals) add(a.x, a.y, a.kind, a, 0.5);
  for (const v of game.villagers) add(v.x, v.y, 'villager', v, 0.46);
  for (const l of LANDMARKS) {
    if (l.kind === 'tower') add(l.x, l.y, 'tower', l, 0.9);
    else if (l.kind === 'mill') add(l.x, l.y, 'mill', l, 1.0);
    else if (l.kind === 'lake') add(l.x, l.y, 'arch', l, 0.95);
    else if (l.kind === 'ruins') add(l.x, l.y, 'ruins', l, 0.95);
    else if (l.kind === 'peak') add(l.x, l.y, 'beacon', l, 1.0);
  }
  add(game.buggy.x, game.buggy.y, 'buggy', null, 0.46);
  if (!game.driving) add(game.player.x, game.player.y, 'courier', null, 0.47);
  for (const p of game.particles) add(p.x, p.y, 'particle', p, 0.5);
  // flowers as near-ground sparkle
  for (const f of scatter.flowers) {
    const p = project(cam, f.x, f.y);
    if (!p || p.depth > 780 || p.x < 0 || p.x > W) continue;
    items.push({ ...p, kind: 'flower', data: f, s: p.scale });
  }
  items.sort((a, b) => b.depth - a.depth);
  const flowerCols = ['#fff3f6', '#ffd873', '#c9a7eb', '#ff9a7a'];
  for (const it of items) {
    ctx.save();
    ctx.globalAlpha = clamp(1.12 - Math.max(0, it.depth - 1350) / 1500, 0.3, 1);
    if ((it.kind === 'tree' || it.kind === 'rock' || it.kind === 'house') && it.depth < 500) ctx.globalAlpha *= clamp((it.depth - 338) / 162, 0, 1);
    const t = game.time;
    switch (it.kind) {
      case 'tree': drawTree(ctx, it.x, it.y, it.s, t, it.data); break;
      case 'rock': drawRock(ctx, it.x, it.y, it.s, t, it.data); break;
      case 'house': drawHouse(ctx, it.x, it.y, it.s, t, it.data); break;
      case 'shard': drawShard(ctx, it.x, it.y, it.s, t, it.data); break;
      case 'sign': drawSignpost(ctx, it.x, it.y, it.s, t, it.data.arms); break;
      case 'deer': drawDeer(ctx, it.x, it.y, it.s, t, it.data.phase, it.data.flee); break;
      case 'sheep': drawSheep(ctx, it.x, it.y, it.s, t, it.data.phase); break;
      case 'villager': drawVillager(ctx, it.x, it.y, it.s, t, it.data.phase, it.data.hue); break;
      case 'tower': drawTower(ctx, it.x, it.y, it.s, t, lit.has('tower') || game.stageIndex === 0); break;
      case 'mill': drawMill(ctx, it.x, it.y, it.s, t, lit.has('mill')); break;
      case 'arch': drawArch(ctx, it.x, it.y, it.s, t, lit.has('lake')); break;
      case 'ruins': drawRuins(ctx, it.x, it.y, it.s, t); break;
      case 'beacon': drawBeacon(ctx, it.x, it.y, it.s, t, lit.has('peak')); break;
      case 'buggy': drawBuggy(ctx, it.x, it.y, it.s, t, game.buggy.wheel, game.driving ? (keys.has('a') ? -1 : keys.has('d') ? 1 : 0) : 0, game.driving); break;
      case 'courier': drawCourier(ctx, it.x, it.y, it.s, t, game.stride, game.moving, !!(game.quest && game.quest.carrying)); break;
      case 'flower': {
        const th = clamp(17 * it.s * 0.42, 3, 26);
        ctx.strokeStyle = 'rgba(62,122,62,.85)'; ctx.lineWidth = Math.max(1, th * 0.09); ctx.lineCap = 'round';
        for (const lean of [-0.32, -0.1, 0.14, 0.36]) {
          ctx.beginPath(); ctx.moveTo(it.x, it.y);
          ctx.quadraticCurveTo(it.x + lean * th * 0.4, it.y - th * 0.6, it.x + lean * th, it.y - th);
          ctx.stroke();
        }
        ctx.fillStyle = flowerCols[it.data.c];
        const r = clamp(3.6 * it.s * 0.42, 1.2, 5);
        ctx.beginPath(); ctx.arc(it.x, it.y - th - r * 0.4, r, 0, 6.284); ctx.fill();
        break;
      }
      case 'particle': {
        const p = it.data, a = clamp(p.life / p.max, 0, 1) * 0.55;
        ctx.fillStyle = p.color + a + ')';
        ctx.beginPath(); ctx.arc(it.x, it.y - Math.min(30, it.s * 16), clamp(p.size * it.s * 0.34, 2, 24), 0, 6.284); ctx.fill();
        break;
      }
    }
    // landmark name plates at readable range
    if (['tower', 'mill', 'arch', 'ruins', 'beacon'].includes(it.kind) && it.depth < 1180 && it.x < W - 250) {
      const heights = { tower: 372, mill: 300, arch: 196, ruins: 205, beacon: 205 };
      const ly = it.y - heights[it.kind] * it.s;
      if (ly > 64) {
        const label = `${it.data.name} · ${Math.round(it.depth / 10)}m`;
        ctx.font = `800 ${clamp(19 * it.s, 13, 21)}px system-ui, sans-serif`;
        const tw = ctx.measureText(label).width;
        panel(ctx, it.x - tw / 2 - 12, ly - 17, tw + 24, 34, 10);
        text(ctx, label, it.x, ly + 1, clamp(19 * it.s, 13, 21), '#ffe9a8', 'center', 800);
      }
    }
    ctx.restore();
  }
  // gulls over the coast and lake
  for (let i = 0; i < 7; i++) {
    const a = game.time * 0.14 + i * 0.9;
    const gx = 2380 + Math.cos(a) * 520, gy = 1500 + Math.sin(a) * 380;
    const p = project(cam, gx, gy);
    if (p && p.depth < 2200 && p.x > 0 && p.x < W) drawBird(ctx, p.x, p.y - 190 * p.scale * 0.5 - i * 9, clamp(p.scale, 0.2, 1), game.time, i * 1.7);
  }
  // gentle day tint: golden at the edges of the day, never dark
  const dusk = Math.pow(Math.abs(game.dayT - 0.5) * 2, 3);
  if (dusk > 0.04) { ctx.fillStyle = `rgba(255,150,70,${dusk * 0.13})`; ctx.fillRect(0, 0, W, H); }
}

function drawHUD() {
  if (game.bigMap) { drawBigMap(ctx, paint, game, W, H); return; }
  drawCompass(ctx, game, W);
  drawObjectivePanel(ctx, game, 16, 16);
  const mapSize = Math.min(196, W * 0.17);
  drawMinimap(ctx, paint, game, W - mapSize - 16, 16, mapSize);
  // counters under the minimap
  const cy = 16 + mapSize + 30;
  panel(ctx, W - mapSize - 22, cy - 19, mapSize + 12, 38, 11);
  text(ctx, `◆ ${game.shardsTaken}/${game.shards.length}`, W - mapSize - 8, cy, 16, '#ffcf5e', 'left', 800);
  text(ctx, `⌂ ${game.discovered.size}/9 places`, W - 24, cy, 15, '#cfe8dd', 'right', 800);
  // stamina / speed, big and legible
  const bw = 300, bx = 18, by = H - 64;
  panel(ctx, bx - 6, by - 30, bw + 12, 76, 14);
  text(ctx, game.driving ? `BUGGY ${Math.abs(Math.round(game.speed / 10))} m/s` : (game.moving ? (keys.has('shift') ? 'SPRINTING' : 'ON FOOT') : 'ON FOOT'), bx + 8, by - 12, 16, '#ffe9a8', 'left', 800);
  text(ctx, game.driving ? 'boost' : 'stamina', bx + bw - 2, by - 12, 13, '#cfe8dd', 'right', 700);
  ctx.fillStyle = 'rgba(255,246,224,.22)';
  ctx.beginPath(); ctx.roundRect(bx + 8, by + 2, bw - 16, 17, 8); ctx.fill();
  ctx.fillStyle = game.stamina > 0.28 ? '#7ed492' : '#ffb02e';
  ctx.beginPath(); ctx.roundRect(bx + 8, by + 2, Math.max(10, (bw - 16) * game.stamina), 17, 8); ctx.fill();
  text(ctx, game.driving ? 'W drive · A/D steer · Space brake · E exit' : 'WASD move · Shift sprint · E interact · drag look · wheel zoom',
    bx + 8, by + 33, 13.5, '#cfe8dd', 'left', 600);
  text(ctx, 'M map · H help · N sound', W - 18, H - 22, 14, 'rgba(255,246,224,.85)', 'right', 700);
  if (game.prompt && game.mode === 'play') {
    ctx.font = '800 19px system-ui, sans-serif';
    const tw = ctx.measureText(game.prompt).width;
    panel(ctx, W / 2 - tw / 2 - 20, H - 118, tw + 40, 46, 14);
    text(ctx, game.prompt, W / 2, H - 94, 19, '#ffe9a8', 'center', 800);
  }
  if (game.toast && game.toastT > 0) {
    ctx.font = '700 16px system-ui, sans-serif';
    const tw = ctx.measureText(game.toast).width;
    panel(ctx, W / 2 - tw / 2 - 16, H - 168, tw + 32, 38, 12);
    text(ctx, game.toast, W / 2, H - 148, 16, '#fff6e0', 'center', 700);
  }
  const alpha = game.bannerT > 90 ? 1 : clamp(game.bannerT / 0.8, 0, 1) * clamp((4.6 - game.bannerT) / 0.4, 0, 1);
  drawBanner(ctx, W, game.banner, game.bannerT > 0 ? Math.max(alpha, game.bannerT > 0.8 ? 1 : alpha) : 0);
}

function drawTitle() {
  const pw = Math.min(560, W * 0.46), px = 44, py = H * 0.16;
  panel(ctx, px, py, pw, 430, 22);
  text(ctx, 'SAFFRON VALE', px + 36, py + 62, 52, '#ffe9a8', 'left', 900);
  text(ctx, 'THE LANTERN ROAD', px + 38, py + 104, 24, '#7ed492', 'left', 800);
  const lines = [
    'One valley, coast to snow peak. You are the',
    'courier: cross it on foot or in the orange',
    'buggy and light all four lanterns — tower,',
    'mill, lake bell, Frostcap beacon.',
    '',
    'Roads are fast; shortcuts are rough. Nine',
    'landmarks and 24 lantern shards hide off',
    'the amber route.',
  ];
  lines.forEach((l, i) => text(ctx, l, px + 38, py + 148 + i * 27, 19, '#fff6e0', 'left', 600));
  ctx.fillStyle = '#ffb02e';
  ctx.beginPath(); ctx.roundRect(px + 36, py + 356, 250, 50, 14); ctx.fill();
  text(ctx, '▶  ENTER — EXPLORE', px + 161, py + 382, 19, '#3a2a10', 'center', 900);
  text(ctx, 'WASD move · E buggy/interact · M map · drag look', px + 38, py + 472 > H ? py + 424 : py + 472, 15, 'rgba(255,246,224,.9)', 'left', 700);
}
function drawHelp() {
  ctx.fillStyle = 'rgba(10,24,28,.68)'; ctx.fillRect(0, 0, W, H);
  const pw = 620, px = (W - pw) / 2, py = H * 0.14;
  panel(ctx, px, py, pw, 470, 20);
  text(ctx, 'HOW TO CROSS THE VALE', W / 2, py + 44, 28, '#ffe9a8', 'center', 900);
  const rows = [
    ['W A S D / arrows', 'walk (camera follows) or drive + steer'],
    ['Shift', 'sprint on foot / boost in the buggy (stamina)'],
    ['E', 'get in or out of the buggy; light a lantern'],
    ['Space', 'buggy handbrake'],
    ['Mouse drag / wheel', 'look around / camera distance'],
    ['M', 'full map: amber road route vs dashed shortcut'],
    ['H / P / Esc', 'this help · N sound on/off'],
    ['', ''],
    ['The amber breadcrumbs follow real roads — fast'],
    ['and flat. The white dashes cut straight across:'],
    ['shorter, but rough ground, rivers and snow slow'],
    ['you down. The buggy cannot swim; you can wade.'],
  ];
  rows.forEach((r, i) => {
    if (r.length === 2 && r[0]) { text(ctx, r[0], px + 40, py + 96 + i * 31, 18, '#ffcf5e', 'left', 800); text(ctx, r[1], px + 250, py + 96 + i * 31, 18, '#fff6e0', 'left', 600); }
    else if (r[0]) text(ctx, r[0], px + 40, py + 96 + i * 31, 18, '#cfe8dd', 'left', 600);
  });
}

let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05); last = now;
  update(dt);
  drawWorld();
  if (game.mode === 'title') { drawCompass(ctx, game, W); drawTitle(); }
  else { drawHUD(); if (game.mode === 'help') drawHelp(); }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
// Deterministic first paint for headless screenshots even before rAF ticks.
update(0.016); drawWorld();
if (game.mode === 'title') { drawCompass(ctx, game, W); drawTitle(); } else drawHUD();
