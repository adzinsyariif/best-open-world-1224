// Saffron Vale — main.js
// Game loop and glue: movement on foot, by buggy, by boat and by glider;
// interactions, dialogue, lantern pulse vs wisps, mirror beams, shards,
// saving, camera, and the deterministic screenshot poses (?shot=cover etc).
'use strict';
var SV = window.SV;
var P = SV.PLACES;
var params = new URLSearchParams(location.search);
var SHOT = params.get('shot');

var renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('game'), antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;

var scene = new THREE.Scene();
var camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 5200);

SV.buildTerrain(scene);
var waterParts = SV.buildWater(scene);
var roadVillage = SV.buildRoad(scene,
  [[-404, 344], [-360, 296], [-312, 248], [-268, 202], [-230, 164], [-196, 128], [-164, 102]], 7.6, 0xc7a06b);
var roadDock = SV.buildRoad(scene,
  [[-215, 156], [-140, 196], [-40, 258], [70, 316], [152, 352], [194, 368]], 6.4, 0xd9bd8a);
var roadMarsh = SV.buildRoad(scene,
  [[-186, 112], [-90, 44], [30, -34], [140, -92], [202, -120], [246, -180]], 6, 0xcbb489);
var roadPeak = SV.buildRoad(scene,
  [[198, -118], [70, -196], [-60, -272], [-172, -352], [-252, -404], [-296, -424]], 5.6, 0xd8dce8);
SV.buildLanterns(scene, roadVillage, 46);
SV.buildLanterns(scene, roadDock, 58);
SV.buildLanterns(scene, roadMarsh, 64);
SV.buildVegetation(scene);
SV.buildSaffronFields(scene);
var villageParts = SV.buildVillage(scene);
var beacons = SV.buildBeacons(scene);
var mirrorParts = SV.buildMirrors(scene);
var shards = SV.buildShards(scene);
SV.buildSigns(scene);
var weather = new SV.Weather(scene, renderer);
var hud = new SV.Hud();
var audio = new SV.Audio();

var playerActor = SV.buildCharacter({});
scene.add(playerActor.group);
var glider = SV.buildGlider();
scene.add(glider);
var buggyActor = SV.buildBuggy();
scene.add(buggyActor.group);
var boatActor = SV.buildBoat();
scene.add(boatActor.group);
var npcs = SV.NPCS.map(function (def) {
  var actor = SV.buildCharacter({ cloak: def.cloak, trim: def.trim, hat: def.hat });
  actor.group.position.set(def.at.x, SV.height(def.at.x, def.at.z), def.at.z);
  scene.add(actor.group);
  return { def: def, actor: actor };
});
var wisps = [];
for (var wi = 0; wi < 9; wi++) {
  var wisp = SV.buildWisp();
  var home = { x: 300 + (wi % 3) * 62, z: -330 + Math.floor(wi / 3) * 78 };
  wisp.group.position.set(home.x, SV.height(home.x, home.z) + 3.4, home.z);
  scene.add(wisp.group);
  wisps.push({ actor: wisp, home: home, x: home.x, z: home.z, vx: 0, vz: 0, stun: 0, phase: wi * 1.37 });
}

// Mirror beam segments: shrine -> mirror 1 -> 2 -> 3 -> marsh beacon.
var beamPoints = [mirrorParts.shrinePoint]
  .concat(mirrorParts.mirrors.map(function (m) { return m.world; }))
  .concat([beacons[2].lampWorld]);
var beamSegs = [];
for (var bi = 0; bi < 4; bi++) {
  var seg = SV.beamBetween(beamPoints[bi], beamPoints[bi + 1], 0.17, 0xffd98a, 0.55);
  seg.visible = false;
  scene.add(seg);
  beamSegs.push(seg);
}

// Objective marker: a bobbing gold diamond over a thin light column.
var marker = new THREE.Group();
var markerGem = new THREE.Mesh(new THREE.OctahedronGeometry(1.15, 0),
  new THREE.MeshBasicMaterial({ color: 0xffd166 }));
markerGem.scale.y = 1.7;
marker.add(markerGem);
var markerGlow = SV.glowSprite('warm', 11, 0.85);
marker.add(markerGlow);
var markerBeam = SV.beamBetween(new THREE.Vector3(0, -26, 0), new THREE.Vector3(0, 0, 0), 0.32, 0xffd166, 0.4);
marker.add(markerBeam);
scene.add(marker);

// Lantern pulse ring.
var pulseRing = new THREE.Mesh(new THREE.RingGeometry(0.92, 1, 48),
  new THREE.MeshBasicMaterial({ color: 0xffe2a8, transparent: true, opacity: 0,
    side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
pulseRing.rotation.x = -Math.PI / 2;
pulseRing.visible = false;
scene.add(pulseRing);

// One particle pool for dust, wake and sparkles.
var PMAX = 700;
var pGeo = new THREE.BufferGeometry();
var pPos = new Float32Array(PMAX * 3), pCol = new Float32Array(PMAX * 3);
pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
var particles = new THREE.Points(pGeo, new THREE.PointsMaterial({
  size: 1.6, vertexColors: true, transparent: true, opacity: 0.8, depthWrite: false,
  map: SV.glowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0.35)')
}));
particles.frustumCulled = false;
scene.add(particles);
var pData = [];
for (var pi = 0; pi < PMAX; pi++) pData.push({ life: 0, vx: 0, vy: 0, vz: 0 });
var pCursor = 0;
var _pc = new THREE.Color();
function spawnParticle(x, y, z, vx, vy, vz, life, colorHex) {
  var i = pCursor; pCursor = (pCursor + 1) % PMAX;
  pPos[i * 3] = x; pPos[i * 3 + 1] = y; pPos[i * 3 + 2] = z;
  _pc.set(colorHex);
  pCol[i * 3] = _pc.r; pCol[i * 3 + 1] = _pc.g; pCol[i * 3 + 2] = _pc.b;
  pData[i] = { life: life, vx: vx, vy: vy, vz: vz };
}
function updateParticles(dt) {
  for (var i = 0; i < PMAX; i++) {
    var d = pData[i];
    if (d.life <= 0) { pPos[i * 3 + 1] = -100; continue; }
    d.life -= dt;
    pPos[i * 3] += d.vx * dt; pPos[i * 3 + 1] += d.vy * dt; pPos[i * 3 + 2] += d.vz * dt;
    d.vy -= dt * 1.6;
  }
  pGeo.attributes.position.needsUpdate = true;
  pGeo.attributes.color.needsUpdate = true;
}

// ---- Game state -----------------------------------------------------------
var G = {
  stage: 0, mode: 'foot', started: false,
  player: { x: -390, z: 332, y: 0, heading: 2.35, vx: 0, vz: 0, vy: 0, grounded: true, gliding: false, slow: 0 },
  buggy: { x: -380, z: 320, heading: 2.35, speed: 0 },
  boat: { x: 246, z: 440, heading: 0.75, speed: 0 },
  boatUnlocked: false, gliderUnlocked: false, hooksUnlocked: false,
  crateLoaded: false, shardCount: 0,
  beacons: beacons, mirrors: mirrorParts.mirrors,
  dialogue: null, pulseCd: 0, pulseAnim: 0, beamTimer: 0
};
G.player.y = SV.height(G.player.x, G.player.z);

function save() {
  if (SHOT) return;
  try {
    localStorage.setItem('saffron-vale-save', JSON.stringify({
      stage: G.stage,
      shards: shards.map(function (s, i) { return s.taken ? i : -1; }).filter(function (i) { return i >= 0; })
    }));
  } catch (e) { /* private mode: play on without saving */ }
}
function applyStage(stage) {
  G.stage = stage;
  G.crateLoaded = stage === 1;
  buggyActor.crate.visible = G.crateLoaded;
  villageParts.crate.visible = stage === 0;
  G.boatUnlocked = stage >= 2;
  G.gliderUnlocked = stage >= 3;
  G.hooksUnlocked = stage >= 4;
  SV.setBeaconLit(beacons[0], stage >= 2);
  SV.setBeaconLit(beacons[1], stage >= 3);
  SV.setBeaconLit(beacons[2], stage >= 4);
  SV.setBeaconLit(beacons[3], stage >= 5);
  if (stage >= 4) wisps.forEach(function (w) { w.actor.group.visible = false; });
  updateBeams();
}
function load() {
  if (SHOT) return;
  try {
    var raw = localStorage.getItem('saffron-vale-save');
    if (!raw) return;
    var data = JSON.parse(raw);
    (data.shards || []).forEach(function (i) {
      if (shards[i]) { shards[i].taken = true; shards[i].mesh.visible = false; G.shardCount++; }
    });
    hud.setShards(G.shardCount);
    applyStage(SV.clamp(data.stage || 0, 0, 6));
    var spawns = [[-390, 332], [-386, 330], [-196, 132], [188, 354], [196, -112], [-252, -392], [-215, 150]];
    var sp = spawns[G.stage];
    G.player.x = sp[0]; G.player.z = sp[1];
    G.player.y = SV.height(sp[0], sp[1]);
    if (G.stage >= 2) { G.buggy.x = -176; G.buggy.z = 122; }
  } catch (e) { /* corrupted save: start fresh */ }
}

function updateBeams() {
  var reach = G.stage >= 3 ? 1 : 0;
  for (var i = 0; i < 3; i++) {
    if (reach === i + 1 && G.mirrors[i].angleIdx === G.mirrors[i].correctIdx) reach = i + 2;
  }
  beamSegs.forEach(function (seg, i) { seg.visible = i < reach; });
  G.mirrors.forEach(function (m, i) { m.glow.material.opacity = i < reach ? 0.85 : 0; });
  return reach;
}

function lightBeacon(index, toastTitle, toastSub, nextStage) {
  SV.setBeaconLit(beacons[index], true);
  audio.beacon();
  hud.toast(toastTitle, toastSub);
  for (var i = 0; i < 46; i++) {
    var a = Math.random() * 6.28, r = 2 + Math.random() * 7;
    spawnParticle(beacons[index].def.at.x + Math.cos(a) * r,
      beacons[index].lampWorld.y + Math.random() * 6,
      beacons[index].def.at.z + Math.sin(a) * r,
      Math.cos(a) * 3, 4 + Math.random() * 5, Math.sin(a) * 3,
      1.4 + Math.random(), 0xffd98a);
  }
  applyStage(nextStage);
  save();
}

// ---- Input ----------------------------------------------------------------
var keys = {};
var camYaw = 2.35, camPitch = 0.42, camDist = 24;
var dragging = false, lastMX = 0, lastMY = 0;
window.addEventListener('keydown', function (ev) {
  audio.ensure();
  if (['Space', 'ArrowUp', 'ArrowDown'].indexOf(ev.code) >= 0) ev.preventDefault();
  if (ev.repeat) return;
  keys[ev.code] = true;
  beginPlay();
  if (ev.code === 'KeyE') interact();
  if (ev.code === 'KeyF') lanternPulse();
  if (ev.code === 'KeyG') tryGlide();
  if (ev.code === 'Space') jumpOrGlide();
  if (ev.code === 'KeyM') hud.toggleMap(G);
  if (ev.code === 'KeyH') hud.toggleHelp();
  if (ev.code === 'Escape') {
    if (hud.mapOpen) hud.toggleMap(G);
    if (hud.helpOpen) hud.toggleHelp();
  }
  if (ev.code === 'KeyN') hud.toast(audio.toggleMute() ? 'Sound off' : 'Sound on');
});
window.addEventListener('keyup', function (ev) { keys[ev.code] = false; });
var canvas = renderer.domElement;
canvas.addEventListener('pointerdown', function (ev) {
  audio.ensure(); beginPlay();
  dragging = true; lastMX = ev.clientX; lastMY = ev.clientY;
});
window.addEventListener('pointerup', function () { dragging = false; });
window.addEventListener('pointermove', function (ev) {
  if (!dragging) return;
  camYaw -= (ev.clientX - lastMX) * 0.0052;
  camPitch = SV.clamp(camPitch + (ev.clientY - lastMY) * 0.004, 0.06, 1.25);
  lastMX = ev.clientX; lastMY = ev.clientY;
});
window.addEventListener('wheel', function (ev) {
  camDist = SV.clamp(camDist + ev.deltaY * 0.03, 11, 46);
}, { passive: true });
window.addEventListener('resize', function () {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
function beginPlay() {
  if (!G.started) { G.started = true; hud.hideTitle(); }
}

function jumpOrGlide() {
  if (G.mode !== 'foot' || G.dialogue || hud.mapOpen) return;
  if (G.player.grounded) {
    G.player.vy = 11.5;
    G.player.grounded = false;
  } else tryGlide();
}
function tryGlide() {
  if (G.mode !== 'foot' || G.player.grounded || G.player.gliding) return;
  if (!G.gliderUnlocked) { hud.toast('No glider yet', 'Light the lighthouse beacon first'); return; }
  G.player.gliding = true;
  glider.visible = true;
  audio.click();
}
function lanternPulse() {
  if (G.mode !== 'foot' || G.pulseCd > 0 || G.dialogue) return;
  G.pulseCd = 2.2;
  G.pulseAnim = 0.0001;
  audio.pulse();
  wisps.forEach(function (w) {
    var dx = w.x - G.player.x, dz = w.z - G.player.z;
    var d = Math.sqrt(dx * dx + dz * dz);
    if (d < 27 && d > 0.01) {
      w.vx = dx / d * 26; w.vz = dz / d * 26; w.stun = 4.5;
    }
  });
}

// ---- Interactions ---------------------------------------------------------
function distTo(x, z) {
  return Math.sqrt(SV.dist2(G.player.x, G.player.z, x, z));
}
function currentAction() {
  if (G.dialogue) return { key: 'E', label: 'Continue', run: advanceDialogue };
  var options = [];
  if (G.mode === 'buggy') {
    options.push({ d: 0, key: 'E', label: 'Step out of the buggy', run: exitBuggy });
  } else if (G.mode === 'boat') {
    options.push({ d: 0, key: 'E', label: 'Step ashore', run: exitBoat });
  } else {
    npcs.forEach(function (n) {
      var d = distTo(n.def.at.x, n.def.at.z);
      if (d < 7) options.push({ d: d, key: 'E', label: 'Talk to ' + n.def.name.split(',')[0],
        run: function () { talkTo(n); } });
    });
    if (G.stage === 0) {
      var dc = distTo(P.depot.x + 4, P.depot.z + 2);
      if (dc < 7) options.push({ d: dc, key: 'E', label: 'Load the lamp oil crate', run: loadOil });
    }
    var db = distTo(G.buggy.x, G.buggy.z);
    if (db < 8) options.push({ d: db, key: 'E', label: 'Drive the buggy', run: enterBuggy });
    var dbo = distTo(G.boat.x, G.boat.z);
    if (dbo < 10) options.push({ d: dbo, key: 'E',
      label: G.boatUnlocked ? 'Sail the boat' : 'The boat is tied up (light the village beacon)',
      run: enterBoat });
    G.mirrors.forEach(function (m, i) {
      var d = distTo(m.world.x, m.world.z);
      if (d < 8) options.push({ d: d, key: 'E', label: 'Turn mirror ' + (i + 1), run: function () { turnMirror(m); } });
    });
    if (G.stage === 2 && distTo(P.beacon2.x, P.beacon2.z) < 13) {
      options.push({ d: 1, key: 'E', label: 'Light the lighthouse beacon', run: lightLighthouse });
    }
    if (G.stage === 4 && distTo(P.peak.x, P.peak.z) < 13) {
      options.push({ d: 1, key: 'E', label: 'Light the peak beacon', run: lightPeak });
    }
  }
  options.sort(function (a, b) { return a.d - b.d; });
  return options[0] || null;
}
function interact() {
  if (hud.mapOpen || hud.helpOpen) return;
  var action = currentAction();
  if (action) action.run();
}
function talkTo(npc) {
  var lines = npc.def.lines(G.stage);
  G.dialogue = { npc: npc.def, lines: lines, idx: 0, after: null };
  if (npc.def.id === 'mara' && G.stage === 1) {
    G.dialogue.after = function () {
      lightBeacon(0, 'Village beacon lit!', 'Tobin\'s boat is yours — sail to the lighthouse', 2);
    };
  }
  hud.dialogue(npc.def, lines[0]);
  audio.click();
}
function advanceDialogue() {
  var d = G.dialogue;
  if (!d) return;
  d.idx++;
  if (d.idx >= d.lines.length) {
    G.dialogue = null;
    hud.dialogue(null);
    if (d.after) d.after();
  } else {
    hud.dialogue(d.npc, d.lines[d.idx]);
    audio.click();
  }
}
function loadOil() {
  applyStage(1);
  hud.toast('Lamp oil loaded', 'Drive north-east through the saffron fields to Mara');
  audio.thud();
  save();
}
function enterBuggy() {
  G.mode = 'buggy';
  G.player.x = G.buggy.x; G.player.z = G.buggy.z;
  audio.click();
}
function exitBuggy() {
  G.mode = 'foot';
  var side = G.buggy.heading + Math.PI / 2;
  G.player.x = G.buggy.x + Math.sin(side) * 3.4;
  G.player.z = G.buggy.z + Math.cos(side) * 3.4;
  G.player.y = SV.height(G.player.x, G.player.z);
  G.player.vy = 0; G.player.grounded = true;
}
function enterBoat() {
  if (!G.boatUnlocked) {
    hud.toast('Tied up tight', 'Tobin lends the boat once the village beacon burns');
    return;
  }
  G.mode = 'boat';
  G.player.x = G.boat.x; G.player.z = G.boat.z;
  audio.splash();
}
function exitBoat() {
  // Step ashore toward the nearest walkable ground.
  var best = null;
  for (var a = 0; a < 12; a++) {
    var ang = a / 12 * Math.PI * 2;
    var x = G.boat.x + Math.sin(ang) * 8, z = G.boat.z + Math.cos(ang) * 8;
    var h = SV.height(x, z);
    if (h > 1.9 && (!best || h > best.h)) best = { x: x, z: z, h: h };
  }
  if (!best) { hud.toast('Too deep here', 'Sail closer to shore to step off'); return; }
  G.mode = 'foot';
  G.player.x = best.x; G.player.z = best.z; G.player.y = best.h;
  G.player.vy = 0; G.player.grounded = true;
  audio.splash();
}
function turnMirror(m) {
  m.angleIdx = (m.angleIdx + 1) % 8;
  audio.click();
  var reach = updateBeams();
  if (reach >= 4 && G.stage === 3) {
    G.beamTimer = 0.9;
    hud.toast('The beam walks the mirrors!', 'Shrine light reaches the marsh beacon');
  } else if (m.angleIdx === m.correctIdx) {
    hud.toast('Mirror ' + (m.index + 1) + ' catches the beam', 'The light walks on');
  }
}
function lightLighthouse() {
  lightBeacon(1, 'Lighthouse beacon lit!', 'Glider unlocked — Space in mid-air. Next: the marsh mirrors', 3);
}
function lightPeak() {
  lightBeacon(3, 'The peak beacon burns!', 'All four beacons lit — leap and glide home to the village', 5);
  beacons.forEach(function (b) { b.beam.material.opacity = 0.5; });
}

// ---- Movement -------------------------------------------------------------
function moveFoot(dt) {
  var p = G.player;
  var fwd = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
  var strafe = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
  var groundH = SV.height(p.x, p.z);
  var swimming = groundH < SV.WATER_Y - 0.6 && p.y < SV.WATER_Y + 0.6;

  if (p.gliding) {
    var steer = (keys.KeyA ? 1 : 0) - (keys.KeyD ? 1 : 0);
    p.heading += steer * dt * 1.05;
    var dive = keys.KeyW ? 1 : (keys.KeyS ? -1 : 0);
    var speed = 27 + dive * 9;
    p.x += Math.sin(p.heading) * speed * dt;
    p.z += Math.cos(p.heading) * speed * dt;
    p.y -= (4.6 - dive * 2.4) * dt;
    p.vx = Math.sin(p.heading) * speed; p.vz = Math.cos(p.heading) * speed;
    var gh = Math.max(SV.height(p.x, p.z), SV.WATER_Y);
    if (p.y <= gh + 0.1) {
      p.y = gh; p.gliding = false; glider.visible = false; p.grounded = true; p.vy = 0;
      audio.thud();
      checkGlideHome();
    }
    return;
  }

  var speedCap = swimming ? 5.5 : (keys.ShiftLeft || keys.ShiftRight ? 15.5 : 9.5);
  if (p.slow > 0) { speedCap *= 0.45; p.slow -= dt; }
  if (!G.hooksUnlocked && groundH > 88 && SV.slope(p.x, p.z) > 0.42) speedCap *= 0.55;
  var mx = 0, mz = 0;
  if ((fwd || strafe) && !G.dialogue && !hud.mapOpen) {
    var sin = Math.sin(camYaw), cos = Math.cos(camYaw);
    mx = sin * fwd + cos * strafe;
    mz = cos * fwd - sin * strafe;
    var ml = Math.sqrt(mx * mx + mz * mz);
    mx /= ml; mz /= ml;
    var targetHeading = Math.atan2(mx, mz);
    var dh = targetHeading - p.heading;
    while (dh > Math.PI) dh -= Math.PI * 2;
    while (dh < -Math.PI) dh += Math.PI * 2;
    p.heading += dh * Math.min(1, dt * 10);
  }
  var accel = p.grounded || swimming ? 7 : 2.2;
  p.vx += (mx * speedCap - p.vx) * Math.min(1, dt * accel);
  p.vz += (mz * speedCap - p.vz) * Math.min(1, dt * accel);
  p.x = SV.clamp(p.x + p.vx * dt, -615, 615);
  p.z = SV.clamp(p.z + p.vz * dt, -615, 615);

  if (swimming && p.vy <= 0) {
    p.y = SV.lerp(p.y, SV.WATER_Y + 0.25, Math.min(1, dt * 6));
    p.grounded = true; p.vy = 0;
    if (Math.random() < dt * 6) {
      spawnParticle(p.x, SV.WATER_Y + 0.2, p.z, (Math.random() - 0.5) * 2, 1.2,
        (Math.random() - 0.5) * 2, 0.7, 0xdff4ff);
    }
  } else {
    p.vy -= 30 * dt;
    p.y += p.vy * dt;
    var floor = Math.max(SV.height(p.x, p.z), SV.WATER_Y - 0.4);
    if (p.y <= floor) {
      if (!p.grounded && p.vy < -14) audio.thud();
      p.y = floor; p.vy = 0; p.grounded = true;
    } else p.grounded = false;
  }
}
function checkGlideHome() {
  if (G.stage === 5 && distTo(P.village.x, P.village.z) < 90) {
    applyStage(6);
    hud.toast('Home under four lit beacons', 'The vale is yours — free roam, shards and all');
    audio.beacon();
    save();
  }
}
function moveBuggy(dt) {
  var b = G.buggy;
  var throttle = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0);
  if (G.dialogue || hud.mapOpen) throttle = 0;
  b.speed += throttle * (throttle > 0 ? 15 : 19) * dt;
  b.speed -= b.speed * dt * (throttle ? 0.24 : 0.85);
  b.speed = SV.clamp(b.speed, -10, 27);
  var steer = (keys.KeyA ? 1 : 0) - (keys.KeyD ? 1 : 0);
  b.heading += steer * dt * 1.5 * SV.clamp(b.speed / 13, -1, 1);
  var nx = b.x + Math.sin(b.heading) * b.speed * dt;
  var nz = b.z + Math.cos(b.heading) * b.speed * dt;
  if (SV.height(nx, nz) < 1.15) {
    if (Math.abs(b.speed) > 4) hud.toast('Too deep for wheels', 'The buggy needs dry land');
    b.speed = 0;
  } else {
    b.x = SV.clamp(nx, -615, 615);
    b.z = SV.clamp(nz, -615, 615);
  }
  G.player.x = b.x; G.player.z = b.z;
  G.player.y = SV.height(b.x, b.z);
  G.player.heading = b.heading;
  if (Math.abs(b.speed) > 7 && Math.random() < dt * 26) {
    var back = b.heading + Math.PI;
    spawnParticle(b.x + Math.sin(back) * 2.4 + (Math.random() - 0.5) * 2,
      G.player.y + 0.7, b.z + Math.cos(back) * 2.4 + (Math.random() - 0.5) * 2,
      Math.sin(back) * 3, 1.6 + Math.random() * 1.6, Math.cos(back) * 3,
      0.9, 0xd9bd8a);
  }
}
function moveBoat(dt, t) {
  var b = G.boat;
  var throttle = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0);
  if (G.dialogue || hud.mapOpen) throttle = 0;
  b.speed += throttle * 7.5 * dt;
  b.speed -= b.speed * dt * 0.32;
  b.speed = SV.clamp(b.speed, -4, 17.5);
  var steer = (keys.KeyA ? 1 : 0) - (keys.KeyD ? 1 : 0);
  b.heading += steer * dt * 0.85 * SV.clamp(Math.abs(b.speed) / 8 + 0.25, 0, 1) * (b.speed < 0 ? -1 : 1);
  var nx = b.x + Math.sin(b.heading) * b.speed * dt;
  var nz = b.z + Math.cos(b.heading) * b.speed * dt;
  if (SV.height(nx, nz) > 0.95) {
    if (Math.abs(b.speed) > 5) { hud.toast('Shallows!', 'Steer back to deep water'); audio.thud(); }
    b.speed *= -0.18;
  } else {
    b.x = SV.clamp(nx, -625, 625);
    b.z = SV.clamp(nz, -625, 625);
  }
  G.player.x = b.x; G.player.z = b.z;
  G.player.y = SV.WATER_Y + 0.5 + Math.sin(t * 1.4) * 0.14;
  G.player.heading = b.heading;
  if (Math.abs(b.speed) > 3.5 && Math.random() < dt * 30) {
    var back = b.heading + Math.PI;
    spawnParticle(b.x + Math.sin(back) * 4.4 + (Math.random() - 0.5) * 2.4,
      SV.WATER_Y + 0.25, b.z + Math.cos(back) * 4.4 + (Math.random() - 0.5) * 2.4,
      Math.sin(back) * 2, 0.7, Math.cos(back) * 2, 1.15, 0xeaf7ff);
  }
}

// ---- Screenshot poses -----------------------------------------------------
function poseShot(name) {
  hud.hideTitle();
  G.started = true;
  if (name === 'cover') {
    applyStage(1);
    SV.setBeaconLit(beacons[3], true);
    weather.forced = 'cover';
    G.player.x = -298; G.player.z = 234; G.player.heading = 2.02;
    G.player.y = SV.height(G.player.x, G.player.z);
    G.buggy.x = -287; G.buggy.z = 224; G.buggy.heading = 2.42;
    G.frozenPose = 'stride';
    camYaw = 2.42; camPitch = 0.3; camDist = 19;
    G.shotCam = { pos: new THREE.Vector3(-308.5, G.player.y + 6.5, 246.5),
                  look: new THREE.Vector3(-242, 27, 92) };
  } else if (name === 'boat') {
    applyStage(2);
    weather.forced = 'coast';
    G.mode = 'boat';
    G.boat.x = 322; G.boat.z = 488; G.boat.heading = 1.45; G.boat.speed = 12;
    G.player.x = G.boat.x; G.player.z = G.boat.z; G.player.heading = 1.45;
    G.player.y = SV.WATER_Y + 0.5;
    for (var wi2 = 0; wi2 < 46; wi2++) {
      var back2 = G.boat.heading + Math.PI;
      spawnParticle(G.boat.x + Math.sin(back2) * (4 + wi2 * 0.55) + (Math.random() - 0.5) * (1.5 + wi2 * 0.09),
        SV.WATER_Y + 0.3, G.boat.z + Math.cos(back2) * (4 + wi2 * 0.55) + (Math.random() - 0.5) * (1.5 + wi2 * 0.09),
        Math.sin(back2) * 1.2, 0.5, Math.cos(back2) * 1.2, 2.6, 0xeaf7ff);
    }
    G.shotCam = { pos: new THREE.Vector3(295, 12.5, 523),
                  look: new THREE.Vector3(428, 15, 452) };
  } else if (name === 'marsh') {
    applyStage(3);
    weather.forced = 'marsh';
    G.mirrors[0].angleIdx = G.mirrors[0].correctIdx;
    G.mirrors[1].angleIdx = (G.mirrors[1].correctIdx + 3) % 8;
    G.mirrors[2].angleIdx = 0;
    updateBeams();
    G.player.x = 332; G.player.z = -230; G.player.heading = 0.85;
    G.player.y = SV.height(G.player.x, G.player.z);
    G.pulseAnim = 0.42;
    var wispSpots = [[-13, -6], [-8, 9], [4, -15], [14, -9], [17, 4], [-17, 3], [8, 13], [-4, -19], [20, -16]];
    wisps.forEach(function (w, i) {
      w.x = G.player.x + wispSpots[i][0];
      w.z = G.player.z + wispSpots[i][1];
      w.stun = 3;
    });
    G.shotCam = { pos: new THREE.Vector3(319, G.player.y + 6, -211),
                  look: new THREE.Vector3(372, 12, -300) };
  } else if (name === 'glide') {
    applyStage(5);
    weather.forced = 'peak';
    G.player.x = -282; G.player.z = -292; G.player.heading = 0.16;
    G.player.y = SV.height(G.player.x, G.player.z) + 52;
    G.player.gliding = true;
    glider.visible = true;
    G.shotCam = { pos: new THREE.Vector3(-291, G.player.y + 7, -313),
                  look: new THREE.Vector3(-216, 46, 150) };
  } else if (name === 'map') {
    applyStage(2);
    weather.forced = 'village';
    G.player.x = -215; G.player.z = 150; G.player.heading = 0.6;
    G.player.y = SV.height(G.player.x, G.player.z);
    hud.toggleMap(G);
    G.shotCam = { pos: new THREE.Vector3(-262, G.player.y + 26, 214),
                  look: new THREE.Vector3(-180, 18, 80) };
  }
}

// ---- Main loop ------------------------------------------------------------
load();
if (SHOT) poseShot(SHOT);
hud.setShards(G.shardCount);
var clock = new THREE.Clock();
var elapsed = 0;
var minimapTimer = 0;
var walkPhase = 0;
var camPos = new THREE.Vector3(G.player.x - 20, G.player.y + 14, G.player.z + 20);

function syncActors(dt, t) {
  var p = G.player;
  var speed2d = Math.sqrt(p.vx * p.vx + p.vz * p.vz);
  if (G.mode === 'buggy') {
    playerActor.group.position.set(G.buggy.x - Math.sin(G.buggy.heading) * 0.4,
      SV.height(G.buggy.x, G.buggy.z) + 1.15, G.buggy.z - Math.cos(G.buggy.heading) * 0.4);
    playerActor.group.rotation.y = G.buggy.heading;
    playerActor.legL.rotation.x = -1.25; playerActor.legR.rotation.x = -1.25;
    playerActor.armL.rotation.x = -0.95; playerActor.armR.rotation.x = -0.95;
  } else if (G.mode === 'boat') {
    playerActor.group.position.set(G.boat.x, p.y + 1.2, G.boat.z - 0.5);
    playerActor.group.rotation.y = G.boat.heading;
    playerActor.legL.rotation.x = 0.12; playerActor.legR.rotation.x = -0.12;
    playerActor.armL.rotation.x = Math.sin(t * 1.4) * 0.14;
    playerActor.armR.rotation.x = -Math.sin(t * 1.4) * 0.14;
  } else {
    playerActor.group.position.set(p.x, p.y, p.z);
    playerActor.group.rotation.y = p.heading;
    if (p.gliding) {
      playerActor.legL.rotation.x = 0.5; playerActor.legR.rotation.x = 0.62;
      playerActor.armL.rotation.z = 1.25; playerActor.armR.rotation.z = -1.25;
      playerActor.armL.rotation.x = 0; playerActor.armR.rotation.x = 0;
    } else {
      playerActor.armL.rotation.z = 0.12; playerActor.armR.rotation.z = -0.12;
      if (speed2d > 0.6 && p.grounded) {
        walkPhase += dt * speed2d * 1.55;
        var swing = Math.sin(walkPhase) * Math.min(1, speed2d / 9) * 0.85;
        playerActor.legL.rotation.x = swing;
        playerActor.legR.rotation.x = -swing;
        playerActor.armL.rotation.x = -swing * 0.8;
        playerActor.armR.rotation.x = swing * 0.55 - 0.35;
        playerActor.group.position.y += Math.abs(Math.sin(walkPhase)) * 0.14;
      } else if (!p.grounded) {
        playerActor.legL.rotation.x = 0.45; playerActor.legR.rotation.x = -0.3;
        playerActor.armL.rotation.x = -0.7; playerActor.armR.rotation.x = -0.5;
      } else if (G.frozenPose === 'stride') {
        playerActor.legL.rotation.x = 0.72; playerActor.legR.rotation.x = -0.58;
        playerActor.armL.rotation.x = -0.62; playerActor.armR.rotation.x = 0.28;
        playerActor.group.position.y += 0.1;
      } else {
        var idle = Math.sin(t * 1.8) * 0.05;
        playerActor.legL.rotation.x = idle; playerActor.legR.rotation.x = -idle;
        playerActor.armL.rotation.x = idle;
        playerActor.armR.rotation.x = -0.35 + Math.sin(t * 2.2) * 0.06;
      }
    }
  }
  // Cape flutter, stronger with speed and wind.
  var capePos = playerActor.cape.geometry.attributes.position;
  var flutter = 0.14 + Math.min(speed2d, 28) * 0.012 + (p.gliding ? 0.3 : 0);
  for (var ci = 0; ci < capePos.count; ci++) {
    var cy = capePos.getY(ci);
    var hang = (1.05 - cy) / 2.1;
    capePos.setZ(ci, -hang * hang * (0.5 + flutter * 2.2) +
      Math.sin(t * 7 + cy * 3 + capePos.getX(ci) * 2) * flutter * hang);
  }
  capePos.needsUpdate = true;
  playerActor.lampGlow.material.opacity = 0.7 + Math.sin(t * 9) * 0.12 + (G.pulseAnim > 0 ? 0.3 : 0);

  glider.position.set(p.x, p.y + 4.35, p.z);
  glider.rotation.y = p.heading;
  glider.rotation.z = p.gliding ? Math.sin(t * 1.6) * 0.07 : 0;

  // Buggy placement with terrain pitch and roll.
  var b = G.buggy;
  var bGround = SV.height(b.x, b.z);
  buggyActor.group.position.set(b.x, bGround + 0.12, b.z);
  buggyActor.group.rotation.y = b.heading;
  var ahead = SV.height(b.x + Math.sin(b.heading) * 3, b.z + Math.cos(b.heading) * 3);
  var behind = SV.height(b.x - Math.sin(b.heading) * 3, b.z - Math.cos(b.heading) * 3);
  var leftH = SV.height(b.x + Math.cos(b.heading) * 2, b.z - Math.sin(b.heading) * 2);
  var rightH = SV.height(b.x - Math.cos(b.heading) * 2, b.z + Math.sin(b.heading) * 2);
  buggyActor.group.rotation.x = Math.atan2(behind - ahead, 6) * 0.85;
  buggyActor.group.rotation.z = Math.atan2(rightH - leftH, 4) * 0.8 +
    (G.mode === 'buggy' ? -((keys.KeyA ? 1 : 0) - (keys.KeyD ? 1 : 0)) * Math.min(Math.abs(b.speed), 24) * 0.0035 : 0);
  buggyActor.wheels.forEach(function (w) { w.rotation.x += b.speed * dt / 0.78; });
  buggyActor.pennant.rotation.y = Math.sin(t * 6) * 0.35;

  var bt = G.boat;
  boatActor.group.position.set(bt.x, SV.WATER_Y - 0.25 + Math.sin(t * 1.25 + bt.x * 0.02) * 0.16, bt.z);
  boatActor.group.rotation.y = bt.heading;
  boatActor.group.rotation.z = Math.sin(t * 1.1) * 0.035 +
    (G.mode === 'boat' ? -((keys.KeyA ? 1 : 0) - (keys.KeyD ? 1 : 0)) * 0.05 : 0);
  boatActor.group.rotation.x = Math.sin(t * 0.9 + 1) * 0.025;
  boatActor.sail.rotation.y = Math.sin(t * 1.8) * 0.045;
  boatActor.stripe.rotation.y = boatActor.sail.rotation.y;

  npcs.forEach(function (n, i) {
    var d = distTo(n.def.at.x, n.def.at.z);
    if (d < 26) {
      var target = Math.atan2(G.player.x - n.def.at.x, G.player.z - n.def.at.z);
      var dh = target - n.actor.group.rotation.y;
      while (dh > Math.PI) dh -= Math.PI * 2;
      while (dh < -Math.PI) dh += Math.PI * 2;
      n.actor.group.rotation.y += dh * Math.min(1, dt * 3.5);
    }
    n.actor.group.position.y = SV.height(n.def.at.x, n.def.at.z) + Math.sin(t * 1.7 + i * 2.1) * 0.05;
    n.actor.armL.rotation.x = Math.sin(t * 1.5 + i) * 0.12;
    n.actor.armR.rotation.x = -0.35 + Math.cos(t * 1.3 + i) * 0.12;
  });
}

function updateWorld(dt, t) {
  villageParts.windmillBlades.rotation.z += dt * 0.85;
  villageParts.fire.scale.set(1 + Math.sin(t * 11) * 0.16, 1 + Math.sin(t * 13.7) * 0.24, 1);
  waterParts.tex.offset.x = (t * 0.008) % 1;
  waterParts.tex.offset.y = (t * 0.005) % 1;
  waterParts.foam.material.opacity = 0.38 + Math.sin(t * 1.6) * 0.14;
  beacons.forEach(function (b, i) {
    b.crystal.rotation.y += dt * (b.lit ? 1.4 : 0.25);
    if (b.lit) {
      b.flame.scale.set(1 + Math.sin(t * 10 + i * 2) * 0.14, 1 + Math.sin(t * 12.3 + i) * 0.2, 1);
      b.glow.material.opacity = 0.8 + Math.sin(t * 7 + i * 1.7) * 0.14;
      b.beam.material.opacity = (G.stage >= 5 ? 0.46 : 0.3) + Math.sin(t * 2.4 + i) * 0.06;
    }
  });
  mirrorParts.sunCrystal.rotation.y += dt * 1.1;
  G.mirrors.forEach(function (m) {
    var target = m.angleIdx * Math.PI / 4;
    var cur = m.pivot.rotation.y;
    var dh = target - cur;
    while (dh > Math.PI) dh -= Math.PI * 2;
    while (dh < -Math.PI) dh += Math.PI * 2;
    m.pivot.rotation.y = cur + dh * Math.min(1, dt * 7);
  });
  if (G.beamTimer > 0) {
    G.beamTimer -= dt;
    if (G.beamTimer <= 0 && G.stage === 3) {
      lightBeacon(2, 'Marsh beacon lit!', 'Climbing hooks unlocked. Last: Aurora Peak, north-west', 4);
    }
  }
  shards.forEach(function (s) {
    if (s.taken) return;
    s.mesh.rotation.y += dt * 2.2;
    s.mesh.position.y = s.y + Math.sin(t * 2 + s.phase) * 0.35;
    var dx = s.x - G.player.x, dz = s.z - G.player.z;
    if (dx * dx + dz * dz < 17 && Math.abs(s.y - G.player.y) < 7) {
      s.taken = true;
      s.mesh.visible = false;
      G.shardCount++;
      hud.setShards(G.shardCount);
      audio.shard();
      hud.toast('Dawn shard ' + G.shardCount + ' / 24');
      for (var i = 0; i < 14; i++) {
        spawnParticle(s.x, s.y, s.z, (Math.random() - 0.5) * 5, 2.5 + Math.random() * 3,
          (Math.random() - 0.5) * 5, 0.9, 0xffd98a);
      }
      save();
    }
  });
  // Wisps drift toward the lantern; the pulse scatters them.
  var marshActive = G.stage < 4 &&
    SV.dist2(G.player.x, G.player.z, 350, -260) < 340 * 340;
  wisps.forEach(function (w) {
    if (!w.actor.group.visible) return;
    var dx = G.player.x - w.x, dz = G.player.z - w.z;
    var d = Math.sqrt(dx * dx + dz * dz) || 1;
    if (w.stun > 0) {
      w.stun -= dt;
      w.x += w.vx * dt; w.z += w.vz * dt;
      w.vx *= Math.pow(0.12, dt); w.vz *= Math.pow(0.12, dt);
    } else if (marshActive && d < 78 && G.mode === 'foot') {
      var sp = d < 16 ? 4.6 : 3.1;
      w.x += dx / d * sp * dt + Math.sin(t * 2.1 + w.phase) * dt * 1.6;
      w.z += dz / d * sp * dt + Math.cos(t * 1.8 + w.phase) * dt * 1.6;
      if (d < 2.7 && G.player.slow <= 0) {
        G.player.slow = 1.3;
        w.vx = -dx / d * 17; w.vz = -dz / d * 17; w.stun = 2.6;
        hud.toast('A wisp brushes your lantern!', 'F — pulse them away');
        audio.thud();
      }
    } else {
      w.x += (w.home.x + Math.sin(t * 0.4 + w.phase) * 9 - w.x) * dt * 0.35;
      w.z += (w.home.z + Math.cos(t * 0.33 + w.phase) * 9 - w.z) * dt * 0.35;
    }
    w.actor.group.position.set(w.x,
      Math.max(SV.height(w.x, w.z), SV.WATER_Y) + 3.1 + Math.sin(t * 2.3 + w.phase) * 0.55, w.z);
    w.actor.group.rotation.y = Math.atan2(dx, dz);
    w.actor.glow.material.opacity = w.stun > 0 ? 0.85 : 0.45 + Math.sin(t * 3 + w.phase) * 0.14;
  });
  if (G.pulseCd > 0) G.pulseCd -= dt;
  if (G.pulseAnim > 0) {
    G.pulseAnim += dt * 1.7;
    var pr = G.pulseAnim * 27;
    pulseRing.visible = G.pulseAnim < 1;
    pulseRing.position.set(G.player.x, G.player.y + 1.6, G.player.z);
    pulseRing.scale.set(pr, pr, 1);
    pulseRing.material.opacity = Math.max(0, 0.85 * (1 - G.pulseAnim));
    if (G.pulseAnim >= 1) { G.pulseAnim = 0; pulseRing.visible = false; }
  }
  var obj = SV.objective(G);
  var objY = Math.max(SV.height(obj.x, obj.z), SV.WATER_Y);
  marker.position.set(obj.x, objY + 9.5 + Math.sin(t * 2.2) * 0.8, obj.z);
  markerGem.rotation.y += dt * 2.4;
  marker.visible = G.stage < 6 && !hud.mapOpen;
}

function animate() {
  requestAnimationFrame(animate);
  var dt = Math.min(clock.getDelta(), 0.05);
  elapsed += dt;
  var t = elapsed;
  if (!SHOT || SHOT === 'map') {
    if (G.mode === 'foot') moveFoot(dt);
    else if (G.mode === 'buggy') moveBuggy(dt);
    else moveBoat(dt, t);
  }
  syncActors(dt, t);
  updateWorld(dt, t);
  updateParticles(dt);
  hud.update(dt);

  var focus = new THREE.Vector3(G.player.x, G.player.y + 3, G.player.z);
  if (G.shotCam) {
    camera.position.copy(G.shotCam.pos);
    camera.lookAt(G.shotCam.look);
  } else {
    var back = new THREE.Vector3(
      -Math.sin(camYaw) * Math.cos(camPitch),
      Math.sin(camPitch),
      -Math.cos(camYaw) * Math.cos(camPitch));
    var desired = focus.clone().addScaledVector(back, camDist);
    desired.y = Math.max(desired.y, SV.height(desired.x, desired.z) + 2.2, SV.WATER_Y + 1.6);
    camPos.lerp(desired, Math.min(1, dt * 5.5));
    camera.position.copy(camPos);
    camera.lookAt(focus.x + Math.sin(camYaw) * 7, focus.y + 1.2, focus.z + Math.cos(camYaw) * 7);
  }
  var weights = weather.update(dt, t, focus, camera);
  if (SV.lanternGlowMat) {
    SV.lanternGlowMat.opacity = 0.28 + (weights.marsh || 0) * 0.5 +
      (weights.peak || 0) * 0.55 + (weights.coast || 0) * 0.3;
  }
  var speedNow = G.mode === 'buggy' ? Math.abs(G.buggy.speed)
    : G.mode === 'boat' ? Math.abs(G.boat.speed)
    : Math.sqrt(G.player.vx * G.player.vx + G.player.vz * G.player.vz);
  audio.update(dt, weights, speedNow);

  var obj = SV.objective(G);
  hud.setObjective(obj.text, distTo(obj.x, obj.z));
  var action = SHOT ? null : currentAction();
  if (action) hud.prompt(action.key, action.label);
  else hud.prompt(null);
  minimapTimer -= dt;
  if (minimapTimer <= 0) { minimapTimer = 0.25; hud.drawMinimap(G); }

  renderer.render(scene, camera);
  window.__shotReady = true;
}
window.SV.game = G;
animate();
