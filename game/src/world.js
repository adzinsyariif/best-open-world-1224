// Saffron Vale — world.js
// Everything standing in the vale: saffron fields, village and windmill,
// lighthouse, marsh mirror towers, the four beacons, lanterns, shards and
// instanced vegetation. All primitives, all composed for this game.
'use strict';
var SV = window.SV;

function lam(color) { return new THREE.MeshLambertMaterial({ color: color }); }
function box(w, h, d, color, x, y, z) {
  var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lam(color));
  m.position.set(x || 0, y || 0, z || 0);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
function cyl(rt, rb, h, color, seg) {
  var m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 10), lam(color));
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
function cone(r, h, color, seg) {
  var m = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg || 9), lam(color));
  m.castShadow = true;
  return m;
}
SV.box = box; SV.cyl = cyl; SV.cone = cone; SV.lam = lam;

var glowTexWarm = null, glowTexCool = null;
SV.glowSprite = function (color, scale, opacity) {
  if (!glowTexWarm) {
    glowTexWarm = SV.glowTexture('rgba(255,244,214,1)', 'rgba(255,176,66,0.5)');
    glowTexCool = SV.glowTexture('rgba(235,250,255,1)', 'rgba(110,200,255,0.5)');
  }
  var s = new THREE.Sprite(new THREE.SpriteMaterial({
    map: color === 'cool' ? glowTexCool : glowTexWarm,
    transparent: true, opacity: opacity == null ? 0.8 : opacity,
    depthWrite: false, blending: THREE.AdditiveBlending
  }));
  s.scale.set(scale, scale, 1);
  return s;
};

// A translucent light shaft between two points (mirror beams, beacon pillars).
SV.beamBetween = function (a, b, radius, color, opacity) {
  var dir = new THREE.Vector3().subVectors(b, a);
  var len = dir.length();
  var geo = new THREE.CylinderGeometry(radius, radius * 1.6, len, 10, 1, true);
  var mat = new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: opacity,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  var mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(a).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return mesh;
};

var ROAD_LINES = [
  [[-404, 344], [-360, 296], [-312, 248], [-268, 202], [-230, 164], [-196, 128], [-164, 102]],
  [[-215, 156], [-140, 196], [-40, 258], [70, 316], [152, 352], [194, 368]],
  [[-186, 112], [-90, 44], [30, -34], [140, -92], [202, -120], [246, -180]],
  [[198, -118], [70, -196], [-60, -272], [-172, -352], [-252, -404], [-296, -424]]
];
var FIELD_CENTERS = [[-384, 202], [-300, 330], [-240, 248], [-392, 168], [-150, 252], [-120, 150]];
function segDist(x, z, a, b) {
  var vx = b[0] - a[0], vz = b[1] - a[1];
  var t = SV.clamp(((x - a[0]) * vx + (z - a[1]) * vz) / (vx * vx + vz * vz), 0, 1);
  var dx = x - (a[0] + vx * t), dz = z - (a[1] + vz * t);
  return Math.sqrt(dx * dx + dz * dz);
}
function scatterOK(x, z, opts) {
  var roadClear = opts.roadClear == null ? 9 : opts.roadClear;
  for (var r = 0; r < ROAD_LINES.length; r++) {
    for (var sI = 0; sI < ROAD_LINES[r].length - 1; sI++) {
      if (segDist(x, z, ROAD_LINES[r][sI], ROAD_LINES[r][sI + 1]) < roadClear) return false;
    }
  }
  if (opts.fieldClear) {
    for (var f = 0; f < FIELD_CENTERS.length; f++) {
      if (SV.dist2(x, z, FIELD_CENTERS[f][0], FIELD_CENTERS[f][1]) < opts.fieldClear * opts.fieldClear) return false;
    }
  }
  var h = SV.height(x, z);
  if (h < (opts.minH == null ? 2.2 : opts.minH) || h > (opts.maxH == null ? 92 : opts.maxH)) return false;
  if (SV.slope(x, z) > (opts.maxSlope || 0.75)) return false;
  var P = SV.PLACES;
  var keepClear = [P.village, P.depot, P.dock, P.camp, P.beacon1, P.beacon3];
  for (var i = 0; i < keepClear.length; i++) {
    if (SV.dist2(x, z, keepClear[i].x, keepClear[i].z) < (opts.clear || 26) * (opts.clear || 26)) return false;
  }
  return true;
}

SV.buildVegetation = function (scene) {
  var rnd = SV.rng(20261226);
  var dummy = new THREE.Object3D();
  function instanced(geo, mat, mats4, colors) {
    var im = new THREE.InstancedMesh(geo, mat, Math.max(mats4.length, 1));
    mats4.forEach(function (m, i) {
      im.setMatrixAt(i, m);
      if (colors) im.setColorAt(i, colors[i]);
    });
    im.count = mats4.length;
    im.castShadow = true;
    scene.add(im);
    return im;
  }
  function place(x, z, s, rotY, lift) {
    dummy.position.set(x, SV.height(x, z) + (lift || 0), z);
    dummy.rotation.set(0, rotY, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    return dummy.matrix.clone();
  }

  // Pine forest: trunks + two stacked foliage cones sharing transforms.
  var trunks = [], pinesLow = [], pinesHigh = [], pineCols = [];
  var tries = 0;
  while (trunks.length < 780 && tries++ < 9000) {
    var x = -600 + rnd() * 1200, z = -600 + rnd() * 1200;
    var marshD = Math.sqrt(SV.dist2(x, z, 350, -260));
    if (marshD < 215) continue;                       // marsh keeps its dead trees
    if (!scatterOK(x, z, { maxH: 92, fieldClear: 62 })) continue;
    var s = 0.62 + rnd() * 0.62;
    trunks.push(place(x, z, s, rnd() * 6.28, 1.6));
    pinesLow.push(place(x, z, s, rnd() * 6.28, 5.2));
    pinesHigh.push(place(x, z, s * 0.72, rnd() * 6.28, 8.6));
    var g = new THREE.Color().setHSL(0.33 + rnd() * 0.05, 0.5, 0.2 + rnd() * 0.13);
    pineCols.push(g);
  }
  instanced(new THREE.CylinderGeometry(0.32, 0.5, 3.4, 6), lam(0x6b4a2f), trunks);
  instanced(new THREE.ConeGeometry(2.9, 6.4, 8), new THREE.MeshLambertMaterial({ color: 0xffffff }), pinesLow, pineCols);
  instanced(new THREE.ConeGeometry(2.9, 6.4, 8), new THREE.MeshLambertMaterial({ color: 0xffffff }), pinesHigh, pineCols);

  // Round orchard trees near the village and meadows.
  var rTrunks = [], crowns = [], crownCols = [];
  tries = 0;
  while (crowns.length < 240 && tries++ < 5000) {
    var rx = -600 + rnd() * 1200, rz = -420 + rnd() * 900;
    if (Math.sqrt(SV.dist2(rx, rz, 350, -260)) < 230) continue;
    if (!scatterOK(rx, rz, { maxH: 46, fieldClear: 58 })) continue;
    var rs = 0.85 + rnd() * 0.8;
    rTrunks.push(place(rx, rz, rs, rnd() * 6.28, 1.7));
    dummy.position.set(rx, SV.height(rx, rz) + 4.6 * rs, rz);
    dummy.rotation.set(0, rnd() * 6.28, 0);
    dummy.scale.set(rs, rs * 0.82, rs);
    dummy.updateMatrix();
    crowns.push(dummy.matrix.clone());
    crownCols.push(new THREE.Color().setHSL(0.24 + rnd() * 0.09, 0.55, 0.3 + rnd() * 0.14));
  }
  instanced(new THREE.CylinderGeometry(0.3, 0.48, 3.6, 6), lam(0x755233), rTrunks);
  instanced(new THREE.IcosahedronGeometry(2.7, 1), new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }), crowns, crownCols);

  // Rocks everywhere, bigger on the peak shoulders and in the sea lane.
  var rocks = [], rockCols = [];
  tries = 0;
  while (rocks.length < 420 && tries++ < 7000) {
    var kx = -610 + rnd() * 1220, kz = -610 + rnd() * 1220;
    var kh = SV.height(kx, kz);
    if (kh < -3) continue;
    var ks = 0.5 + rnd() * (kh > 70 ? 3.4 : 1.7);
    dummy.position.set(kx, kh + ks * 0.25, kz);
    dummy.rotation.set(rnd() * 3, rnd() * 6.28, rnd() * 3);
    dummy.scale.set(ks, ks * (0.6 + rnd() * 0.6), ks);
    dummy.updateMatrix();
    rocks.push(dummy.matrix.clone());
    rockCols.push(new THREE.Color().setHSL(0.08, 0.08 + rnd() * 0.08, 0.34 + rnd() * 0.22));
  }
  instanced(new THREE.DodecahedronGeometry(1.5, 0),
    new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }), rocks, rockCols);

  // Grass tufts and meadow flowers.
  var tufts = [], tuftCols = [];
  tries = 0;
  while (tufts.length < 2600 && tries++ < 12000) {
    var gx = -600 + rnd() * 1200, gz = -600 + rnd() * 1200;
    if (!scatterOK(gx, gz, { maxH: 70, clear: 10, roadClear: 5, fieldClear: 52 })) continue;
    var gs = 0.7 + rnd() * 1.1;
    tufts.push(place(gx, gz, gs, rnd() * 6.28, 0.42));
    tuftCols.push(new THREE.Color().setHSL(0.26 + rnd() * 0.08, 0.6, 0.3 + rnd() * 0.16));
  }
  var tuftMesh = instanced(new THREE.ConeGeometry(0.55, 1.05, 5),
    new THREE.MeshLambertMaterial({ color: 0xffffff }), tufts, tuftCols);
  tuftMesh.castShadow = false;

  // Marsh: dead trees and reed beds.
  var dead = [], reeds = [], reedCols = [];
  tries = 0;
  while (dead.length < 110 && tries++ < 3000) {
    var mx = 350 + (rnd() - 0.5) * 460, mz = -260 + (rnd() - 0.5) * 460;
    if (SV.height(mx, mz) < 1.4) continue;
    dummy.position.set(mx, SV.height(mx, mz) + 2.6, mz);
    dummy.rotation.set((rnd() - 0.5) * 0.35, rnd() * 6.28, (rnd() - 0.5) * 0.35);
    var ms = 0.8 + rnd() * 1.1;
    dummy.scale.set(ms, ms, ms);
    dummy.updateMatrix();
    dead.push(dummy.matrix.clone());
  }
  instanced(new THREE.CylinderGeometry(0.09, 0.55, 6.4, 6), lam(0x3a3340), dead);
  tries = 0;
  while (reeds.length < 900 && tries++ < 6000) {
    var ex = 350 + (rnd() - 0.5) * 500, ez = -260 + (rnd() - 0.5) * 500;
    var eh = SV.height(ex, ez);
    if (eh < 0.6 || eh > 4.2) continue;
    reeds.push(place(ex, ez, 0.8 + rnd() * 0.9, rnd() * 6.28, 0.9));
    reedCols.push(new THREE.Color().setHSL(0.36, 0.4, 0.22 + rnd() * 0.14));
  }
  var reedMesh = instanced(new THREE.CylinderGeometry(0.05, 0.09, 2.1, 4),
    new THREE.MeshLambertMaterial({ color: 0xffffff }), reeds, reedCols);
  reedMesh.castShadow = false;
  // Still marsh pools catching the dusk sky.
  var poolMat = new THREE.MeshPhongMaterial({ color: 0x6fa8bc, shininess: 160,
    specular: 0xdff2ff, transparent: true, opacity: 0.92 });
  [[300, -200, 30], [410, -300, 36], [330, -355, 28], [462, -212, 26], [252, -302, 24],
   [382, -168, 22], [288, -262, 20], [438, -392, 24]].forEach(function (p) {
    var pool = new THREE.Mesh(new THREE.CircleGeometry(p[2], 22), poolMat);
    pool.rotation.x = -Math.PI / 2;
    pool.scale.set(1, 0.62, 1);
    pool.position.set(p[0], Math.max(SV.height(p[0], p[1]), 1.4) + 0.32, p[1]);
    scene.add(pool);
  });
};

// Saffron plots: tilled gold soil with rows of orange and violet flower heads.
SV.buildSaffronFields = function (scene) {
  var plots = [
    { x: -384, z: 202, w: 118, d: 74, rot: 0.5 },
    { x: -300, z: 330, w: 130, d: 66, rot: 0.5 },
    { x: -240, z: 248, w: 92, d: 58, rot: 0.5 },
    { x: -392, z: 168, w: 96, d: 62, rot: 0.5 },
    { x: -150, z: 252, w: 110, d: 64, rot: 0.42 },
    { x: -120, z: 150, w: 84, d: 54, rot: 0.42 }
  ];
  var rnd = SV.rng(31415);
  var heads = [], headCols = [], stems = [];
  var dummy = new THREE.Object3D();
  plots.forEach(function (p) {
    var soil = box(p.w, 0.35, p.d, 0xb08246, p.x, SV.height(p.x, p.z) - 0.08, p.z);
    soil.rotation.y = -p.rot;
    soil.castShadow = false;
    scene.add(soil);
    var cos = Math.cos(p.rot), sin = Math.sin(p.rot);
    for (var row = -p.d / 2 + 3; row < p.d / 2 - 2; row += 2.1) {
      for (var colI = -p.w / 2 + 3; colI < p.w / 2 - 2; colI += 1.9) {
        if (rnd() < 0.08) continue;
        var lx = colI + (rnd() - 0.5) * 1.4, lz = row + (rnd() - 0.5) * 1.2;
        var wx = p.x + lx * cos - lz * sin;
        var wz = p.z + lx * sin + lz * cos;
        var wy = SV.height(wx, wz);
        dummy.position.set(wx, wy + 0.95, wz);
        dummy.rotation.set(0, rnd() * 6.28, 0);
        var s = 0.8 + rnd() * 0.62;
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        heads.push(dummy.matrix.clone());
        headCols.push(rnd() < 0.62
          ? new THREE.Color().setHSL(0.075, 0.98, 0.5 + rnd() * 0.08)  // saffron orange
          : new THREE.Color().setHSL(0.78, 0.68, 0.46 + rnd() * 0.1)); // crocus violet
        dummy.position.y = wy + 0.45;
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        stems.push(dummy.matrix.clone());
      }
    }
  });
  var headMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.34, 0),
    new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x442200 }), Math.max(heads.length, 1));
  heads.forEach(function (m, i) { headMesh.setMatrixAt(i, m); headMesh.setColorAt(i, headCols[i]); });
  headMesh.count = heads.length;
  scene.add(headMesh);
  var stemMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.07, 0.95, 4),
    lam(0x4d7a35), Math.max(stems.length, 1));
  stems.forEach(function (m, i) { stemMesh.setMatrixAt(i, m); });
  stemMesh.count = stems.length;
  scene.add(stemMesh);
  return heads.length;
};

var windowMat = new THREE.MeshBasicMaterial({ color: 0xffd98a });
function house(x, z, rotY, wall, roof, scale) {
  var g = new THREE.Group();
  var w = 9 * scale, h = 6 * scale, d = 8 * scale;
  g.add(box(w, h, d, wall, 0, h / 2, 0));
  var roofMesh = cone(Math.max(w, d) * 0.78, 4.4 * scale, roof, 4);
  roofMesh.position.y = h + 2.2 * scale;
  roofMesh.rotation.y = Math.PI / 4;
  roofMesh.scale.set(1, 1, d / w);
  g.add(roofMesh);
  g.add(box(1.1 * scale, 2.6 * scale, 0.3, 0x5d3d22, 0, 1.3 * scale, d / 2 + 0.1));
  [[-w / 4, d / 2 + 0.06], [w / 4, d / 2 + 0.06]].forEach(function (p) {
    var win = new THREE.Mesh(new THREE.PlaneGeometry(1.5 * scale, 1.7 * scale), windowMat);
    win.position.set(p[0], h * 0.58, p[1]);
    g.add(win);
  });
  var chim = box(1, 2.4, 1, 0x8a7a6a, w * 0.28, h + 2.6 * scale, 0);
  g.add(chim);
  g.position.set(x, SV.height(x, z) - 0.2, z);
  g.rotation.y = rotY;
  return g;
}

SV.buildVillage = function (scene) {
  var P = SV.PLACES;
  var walls = [0xf3e2c2, 0xeed9b8, 0xf6ead2, 0xe8d3ae, 0xf1dfc0];
  var roofs = [0xb8563a, 0x9c4a34, 0x2e7d7b, 0xc06a3e, 0x8a4a5e];
  var spots = [
    [-248, 118], [-226, 104], [-196, 116], [-252, 152], [-258, 188],
    [-228, 196], [-192, 190], [-176, 162], [-206, 140], [-238, 172]
  ];
  spots.forEach(function (p, i) {
    var rot = Math.atan2(P.village.x - p[0], P.village.z - p[1]);
    scene.add(house(p[0], p[1], rot, walls[i % walls.length], roofs[i % roofs.length], 0.9 + (i % 3) * 0.16));
  });
  // Market stalls with striped canopies in the square.
  [[-222, 158, 0xd95436], [-206, 166, 0x2e8b8b], [-214, 146, 0xe0a83c]].forEach(function (s) {
    var g = new THREE.Group();
    g.add(box(5, 1.1, 2.6, 0x8a6238, 0, 1, 0));
    [[-2.3, -1.1], [2.3, -1.1], [-2.3, 1.1], [2.3, 1.1]].forEach(function (p) {
      g.add(box(0.22, 3.1, 0.22, 0x6b4a2f, p[0], 1.55, p[1]));
    });
    var canopy = box(5.8, 0.18, 3.6, s[2], 0, 3.3, 0);
    canopy.rotation.z = 0.1;
    g.add(canopy);
    for (var i = 0; i < 5; i++) {
      var crate = box(0.9, 0.9, 0.9, i % 2 ? 0xe07b2a : 0x9a6a34, -1.8 + i * 0.95, 2, 0);
      g.add(crate);
    }
    g.position.set(s[0], SV.height(s[0], s[1]), s[1]);
    g.rotation.y = s[0] * 0.01;
    scene.add(g);
  });
  // Windmill on the rise west of the village.
  var wm = new THREE.Group();
  var tower = cyl(2.6, 4.2, 17, 0xe9dcc0, 10);
  tower.position.y = 8.5;
  wm.add(tower);
  var cap = cone(3.6, 4, 0x9c4a34, 10);
  cap.position.y = 19;
  wm.add(cap);
  var blades = new THREE.Group();
  for (var b = 0; b < 4; b++) {
    var blade = box(0.5, 10.5, 1.7, 0xf6ead2, 0, 5.2, 0);
    var holder = new THREE.Group();
    holder.add(blade);
    holder.rotation.z = b * Math.PI / 2 + 0.4;
    blades.add(holder);
  }
  blades.position.set(0, 16.5, 3.4);
  wm.add(blades);
  wm.position.set(-306, SV.height(-306, 66), 66);
  wm.rotation.y = 0.7;
  scene.add(wm);

  // Oil depot shed, barrels and the crate the quest starts from.
  var depot = new THREE.Group();
  depot.add(house(0, 0, 0, 0xd9c39a, 0x7a5a3a, 1.15));
  for (var i = 0; i < 6; i++) {
    var barrel = cyl(0.85, 0.85, 2, i % 2 ? 0xd96a26 : 0xb8563a, 10);
    barrel.position.set(7 + (i % 3) * 2.1, 1, 4 - Math.floor(i / 3) * 2.2);
    depot.add(barrel);
  }
  depot.position.set(P.depot.x - 8, SV.height(P.depot.x - 8, P.depot.z - 6), P.depot.z - 6);
  depot.rotation.y = 0.9;
  scene.add(depot);
  var crate = new THREE.Group();
  crate.add(box(2.2, 2.2, 2.2, 0xa9743c, 0, 1.1, 0));
  crate.add(box(2.34, 0.4, 2.34, 0xd96a26, 0, 1.9, 0));
  var crateGlow = SV.glowSprite('warm', 7, 0.65);
  crateGlow.position.y = 2.6;
  crate.add(crateGlow);
  crate.position.set(P.depot.x + 4, SV.height(P.depot.x + 4, P.depot.z + 2), P.depot.z + 2);
  scene.add(crate);

  // Tobin's dock: planks reaching into the water, posts, crates, barrels.
  var dock = new THREE.Group();
  for (var dI = 0; dI < 9; dI++) {
    var plank = box(4.6, 0.35, 2.1, dI % 2 ? 0x9a7448 : 0x8a6238, 0, 0, dI * 2.15);
    dock.add(plank);
  }
  [[-2, 1], [2, 1], [-2, 9], [2, 9], [-2, 17], [2, 17]].forEach(function (p) {
    var post = cyl(0.24, 0.24, 4.6, 0x6b4a2f, 7);
    post.position.set(p[0], -1.6, p[1]);
    dock.add(post);
  });
  dock.add(box(1.6, 1.6, 1.6, 0xa9743c, -1.2, 1, 3));
  var dBarrel = cyl(0.8, 0.8, 1.9, 0x2e7d7b, 10);
  dBarrel.position.set(1.3, 1.1, 5.5);
  dock.add(dBarrel);
  dock.position.set(P.dock.x, 2.6, P.dock.z - 4);
  dock.rotation.y = 0.5;
  scene.add(dock);

  // Warden's camp in the marsh: tent, fire ring, the sun-shrine crystal.
  var camp = new THREE.Group();
  var tent = cone(4.6, 5.2, 0x51606e, 7);
  tent.position.set(-5, 2.6, -3);
  camp.add(tent);
  for (var f = 0; f < 7; f++) {
    var stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), lam(0x6a6f78));
    stone.position.set(Math.cos(f / 7 * 6.28) * 1.7, 0.3, 3 + Math.sin(f / 7 * 6.28) * 1.7);
    stone.castShadow = true;
    camp.add(stone);
  }
  var fire = cone(0.85, 2.1, 0xff8c3a, 7);
  fire.material = new THREE.MeshBasicMaterial({ color: 0xff9a44 });
  fire.position.set(0, 1.15, 3);
  camp.add(fire);
  var fireGlow = SV.glowSprite('warm', 9, 0.8);
  fireGlow.position.set(0, 1.8, 3);
  camp.add(fireGlow);
  camp.position.set(P.camp.x, SV.height(P.camp.x, P.camp.z), P.camp.z);
  scene.add(camp);

  return { windmillBlades: blades, crate: crate, fire: fire };
};

// One beacon per region, each with its own silhouette. The flame, glow,
// point light and sky pillar stay dark until the quest lights them.
SV.buildBeacons = function (scene) {
  var P = SV.PLACES;
  var defs = [
    { at: P.beacon1, kind: 'village', flame: 0xffb347 },
    { at: P.beacon2, kind: 'lighthouse', flame: 0xffd166 },
    { at: P.beacon3, kind: 'marsh', flame: 0x7df0d4 },
    { at: P.peak, kind: 'peak', flame: 0xa8c8ff }
  ];
  return defs.map(function (def) {
    var g = new THREE.Group();
    var baseY = SV.height(def.at.x, def.at.z);
    var lampY = 14;
    if (def.kind === 'village') {
      var tower = cyl(2.4, 3.9, 15, 0xcdbb96, 10); tower.position.y = 7.5; g.add(tower);
      var collar = cyl(3.3, 3.3, 1, 0x9c4a34, 10); collar.position.y = 15.2; g.add(collar);
      var cage = box(3.4, 3.6, 3.4, 0x5d4630, 0, 17.4, 0); g.add(cage);
      var roof = cone(3.6, 3.4, 0xb8563a, 4); roof.position.y = 20.8; roof.rotation.y = Math.PI / 4; g.add(roof);
      lampY = 17.4;
    } else if (def.kind === 'lighthouse') {
      for (var s = 0; s < 5; s++) {
        var seg = cyl(3.1 - s * 0.34, 3.45 - s * 0.34, 5.2, s % 2 ? 0xf3ead8 : 0xc8452e, 14);
        seg.position.y = 2.6 + s * 5.2;
        g.add(seg);
      }
      var gallery = cyl(3.5, 3.5, 0.8, 0x3c4654, 14); gallery.position.y = 26.4; g.add(gallery);
      var lampRoom = cyl(1.9, 1.9, 3.4, 0xffe9b0, 10);
      lampRoom.material = new THREE.MeshBasicMaterial({ color: 0x8a7a55 });
      lampRoom.position.y = 28.5; g.add(lampRoom);
      var cap = cone(2.7, 3, 0x3c4654, 10); cap.position.y = 31.6; g.add(cap);
      // Keeper's cottage at the foot of the tower.
      var cottage = house(11, 6, -0.7, 0xf3e2c2, 0xc8452e, 0.85);
      cottage.position.y = -0.4;
      g.add(cottage);
      lampY = 28.5;
      def.lampRoom = lampRoom;
    } else if (def.kind === 'marsh') {
      var obelisk = cyl(0.7, 2.6, 17, 0x39434e, 6); obelisk.position.y = 8.5; g.add(obelisk);
      for (var r = 0; r < 6; r++) {
        var shardRock = cone(1.1, 4.5, 0x2e3a42, 5);
        shardRock.position.set(Math.cos(r / 6 * 6.28) * 4.6, 1.6, Math.sin(r / 6 * 6.28) * 4.6);
        shardRock.rotation.z = Math.cos(r) * 0.3;
        g.add(shardRock);
      }
      lampY = 18.6;
    } else { // peak
      for (var k = 0; k < 8; k++) {
        var standing = box(1.5, 5.5 + (k % 3), 1.1, 0x8d99ad,
          Math.cos(k / 8 * 6.28) * 6.4, 2.4, Math.sin(k / 8 * 6.28) * 6.4);
        standing.rotation.y = -k / 8 * 6.28;
        standing.rotation.z = Math.sin(k * 2.3) * 0.08;
        g.add(standing);
      }
      var plinth = cyl(2.2, 3, 4.4, 0xaab6c9, 8); plinth.position.y = 2.2; g.add(plinth);
      lampY = 8.6;
    }
    var crystal = new THREE.Mesh(new THREE.OctahedronGeometry(def.kind === 'peak' ? 2.1 : 1.55, 0),
      new THREE.MeshBasicMaterial({ color: 0x4a4f5e }));
    crystal.position.y = lampY;
    crystal.scale.y = 1.7;
    g.add(crystal);
    var flame = cone(1.15, 3.4, def.flame, 8);
    flame.material = new THREE.MeshBasicMaterial({ color: def.flame, transparent: true, opacity: 0.92 });
    flame.position.y = lampY + 0.6;
    flame.visible = false;
    g.add(flame);
    var glow = SV.glowSprite(def.kind === 'marsh' || def.kind === 'peak' ? 'cool' : 'warm', 38, 0.9);
    glow.position.y = lampY + 0.6;
    glow.visible = false;
    g.add(glow);
    var beam = SV.beamBetween(
      new THREE.Vector3(0, lampY + 1, 0), new THREE.Vector3(0, lampY + 300, 0),
      def.kind === 'peak' ? 3.2 : 2.2, def.flame, 0.3);
    beam.visible = false;
    g.add(beam);
    var light = new THREE.PointLight(def.flame, 0, 90, 1.6);
    light.position.y = lampY + 1;
    g.add(light);
    g.position.set(def.at.x, baseY - 0.3, def.at.z);
    scene.add(g);
    return {
      group: g, def: def, baseY: baseY, lampY: lampY, crystal: crystal,
      flame: flame, glow: glow, beam: beam, light: light, lit: false,
      lampWorld: new THREE.Vector3(def.at.x, baseY - 0.3 + lampY, def.at.z)
    };
  });
};

SV.setBeaconLit = function (beacon, lit) {
  beacon.lit = lit;
  beacon.flame.visible = lit;
  beacon.glow.visible = lit;
  beacon.beam.visible = lit;
  beacon.light.intensity = lit ? 2600 : 0;
  beacon.crystal.material.color.set(lit ? beacon.def.flame : 0x4a4f5e);
  if (beacon.def.lampRoom) beacon.def.lampRoom.material.color.set(lit ? 0xffedb5 : 0x8a7a55);
};

// Marsh mirror towers plus the sun-shrine that feeds them a beam of light.
SV.buildMirrors = function (scene) {
  var P = SV.PLACES;
  var shrine = new THREE.Group();
  var pillar = cyl(0.8, 1.5, 7.5, 0x5a6672, 8); pillar.position.y = 3.75; shrine.add(pillar);
  var sunCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(1.25, 0),
    new THREE.MeshBasicMaterial({ color: 0xffd98a }));
  sunCrystal.position.y = 8.6; sunCrystal.scale.y = 1.6;
  shrine.add(sunCrystal);
  var shrineGlow = SV.glowSprite('warm', 15, 0.85);
  shrineGlow.position.y = 8.6;
  shrine.add(shrineGlow);
  var shrineY = SV.height(P.camp.x + 12, P.camp.z + 8);
  shrine.position.set(P.camp.x + 12, shrineY, P.camp.z + 8);
  scene.add(shrine);

  var mirrors = P.mirrors.map(function (at, i) {
    var g = new THREE.Group();
    var baseY = SV.height(at.x, at.z);
    var tower = cyl(1.1, 2.1, 9.5, 0x5d6d7a, 8); tower.position.y = 4.75; g.add(tower);
    var brace = box(3.4, 0.5, 0.5, 0x39434e, 0, 9.8, 0); g.add(brace);
    var pivot = new THREE.Group();
    pivot.position.y = 11.4;
    var disc = cyl(2.5, 2.5, 0.28, 0xdfe9f2, 24);
    disc.material = new THREE.MeshPhongMaterial({ color: 0xcfe2f2, shininess: 220, specular: 0xffffff });
    disc.rotation.x = Math.PI / 2;
    pivot.add(disc);
    var rim = new THREE.Mesh(new THREE.TorusGeometry(2.5, 0.2, 8, 28), lam(0xb8863a));
    pivot.add(rim);
    var hub = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xffd98a }));
    pivot.add(hub);
    g.add(pivot);
    var glow = SV.glowSprite('warm', 8, 0.0);
    glow.position.y = 11.4;
    g.add(glow);
    g.position.set(at.x, baseY - 0.2, at.z);
    scene.add(g);
    return {
      group: g, pivot: pivot, glow: glow, index: i, angleIdx: 0,
      correctIdx: [2, 5, 3][i],
      world: new THREE.Vector3(at.x, baseY - 0.2 + 11.4, at.z)
    };
  });
  return {
    mirrors: mirrors,
    shrinePoint: new THREE.Vector3(P.camp.x + 12, shrineY + 8.6, P.camp.z + 8),
    sunCrystal: sunCrystal
  };
};

// Lantern posts along a road curve; their glow is one shared material the
// main loop brightens at dusk and night.
SV.lanternGlowMat = null;
SV.buildLanterns = function (scene, curve, spacing) {
  if (!SV.lanternGlowMat) {
    SV.lanternGlowMat = new THREE.SpriteMaterial({
      map: SV.glowTexture('rgba(255,244,214,1)', 'rgba(255,176,66,0.5)'),
      transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending
    });
  }
  var length = curve.getLength();
  var count = Math.floor(length / spacing);
  for (var i = 0; i <= count; i++) {
    var t = i / Math.max(count, 1);
    var p = curve.getPoint(t), tan = curve.getTangent(t);
    var side = i % 2 ? 1 : -1;
    var x = p.x - tan.z * 4.6 * side, z = p.z + tan.x * 4.6 * side;
    var y = SV.height(x, z);
    if (y < 2) continue;
    var post = cyl(0.14, 0.2, 4.4, 0x4c3a28, 6);
    post.position.set(x, y + 2.2, z);
    scene.add(post);
    var head = box(0.85, 1.05, 0.85, 0xffca7a, x, y + 4.7, z);
    head.material = new THREE.MeshBasicMaterial({ color: 0xffca7a });
    scene.add(head);
    var cap = cone(0.85, 0.7, 0x6b4a2f, 4);
    cap.position.set(x, y + 5.55, z);
    cap.rotation.y = Math.PI / 4;
    scene.add(cap);
    var glow = new THREE.Sprite(SV.lanternGlowMat);
    glow.scale.set(7.5, 7.5, 1);
    glow.position.set(x, y + 4.7, z);
    scene.add(glow);
  }
};

// 24 collectible dawn shards tucked along routes and landmarks.
SV.buildShards = function (scene) {
  var spots = [
    [-372, 300], [-330, 262], [-286, 214], [-240, 168], [-196, 128], [-158, 110],
    [-96, 196], [-30, 258], [46, 318], [128, 352], [196, 388], [286, 448],
    [372, 492], [448, 452], [118, 96], [168, -30], [216, -112], [268, -206],
    [340, -286], [398, -352], [96, -212], [-40, -300], [-176, -372], [-282, -402]
  ];
  var geo = new THREE.OctahedronGeometry(0.85, 0);
  return spots.map(function (p, i) {
    var m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffd166 }));
    var y = Math.max(SV.height(p[0], p[1]), SV.WATER_Y) + 2.4;
    m.position.set(p[0], y, p[1]);
    m.scale.y = 1.8;
    var glow = SV.glowSprite('warm', 5, 0.5);
    m.add(glow);
    scene.add(m);
    return { mesh: m, x: p[0], z: p[1], y: y, taken: false, phase: i * 0.7 };
  });
};

// Signposts with coloured boards at the main junctions.
SV.buildSigns = function (scene) {
  var signs = [
    { x: -368, z: 318, boards: [0xe07b2a, 0x2e8b8b] },
    { x: -196, z: 176, boards: [0x3a7bd5, 0x51606e, 0xe0a83c] },
    { x: 188, z: 356, boards: [0xc8452e, 0x2e8b8b] },
    { x: 196, z: -104, boards: [0x7df0d4, 0xa8c8ff] },
    { x: -120, z: -286, boards: [0xa8c8ff, 0xe07b2a] }
  ];
  signs.forEach(function (s) {
    var g = new THREE.Group();
    var post = cyl(0.16, 0.22, 4.6, 0x6b4a2f, 6);
    post.position.y = 2.3;
    g.add(post);
    s.boards.forEach(function (color, i) {
      var board = box(3.4, 0.62, 0.16, color, 0.9, 4.1 - i * 0.85, 0);
      board.rotation.y = i * 1.15 - 0.5;
      g.add(board);
    });
    g.position.set(s.x, SV.height(s.x, s.z), s.z);
    scene.add(g);
  });
};
