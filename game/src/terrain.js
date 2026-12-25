// Saffron Vale — terrain.js
// Analytic heightfield shared by the mesh and gameplay, vertex-coloured ground,
// animated water, shore foam and the dirt roads that stitch the four regions.
'use strict';
var SV = window.SV = window.SV || {};

// Deterministic RNG so scatter and screenshots are stable between loads.
SV.rng = function (seed) {
  var s = (seed >>> 0) || 1;
  return function () {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
};
SV.clamp = function (v, a, b) { return v < a ? a : (v > b ? b : v); };
SV.lerp = function (a, b, t) { return a + (b - a) * t; };
SV.smooth = function (a, b, v) {
  var t = SV.clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
SV.dist2 = function (x1, z1, x2, z2) { var dx = x1 - x2, dz = z1 - z2; return dx * dx + dz * dz; };

// Landmarks. World is 1200 x 1200 metres; x east, z south.
SV.PLACES = {
  depot:    { x: -398, z: 338, name: 'Oil Depot' },
  village:  { x: -215, z: 150, name: 'Saffron Village' },
  beacon1:  { x: -158, z: 96,  name: 'Village Beacon' },
  dock:     { x: 196,  z: 372, name: 'Tobin\'s Dock' },
  beacon2:  { x: 472,  z: 468, name: 'Lighthouse Beacon' },
  camp:     { x: 206,  z: -128, name: 'Warden\'s Camp' },
  beacon3:  { x: 438,  z: -336, name: 'Marsh Beacon' },
  peak:     { x: -300, z: -428, name: 'Aurora Peak' },
  mirrors: [
    { x: 252, z: -186 },
    { x: 348, z: -252 },
    { x: 372, z: -372 }
  ]
};
SV.WATER_Y = 1.1;

function gauss(x, z, cx, cz, sigma, amp) {
  var d2 = SV.dist2(x, z, cx, cz);
  return amp * Math.exp(-d2 / (2 * sigma * sigma));
}

// The one height function: mesh, feet, wheels and hull all read this.
SV.height = function (x, z) {
  var h = 11
    + 4.5 * Math.sin(x * 0.011 + 1.7) * Math.cos(z * 0.009 - 0.6)
    + 2.6 * Math.sin(x * 0.023 - z * 0.017)
    + 1.4 * Math.sin(x * 0.055 + z * 0.041);
  // Aurora Peak, visible from everywhere, plus its northern shoulder ridge.
  h += gauss(x, z, -300, -428, 172, 194);
  h += gauss(x, z, -520, -330, 190, 62);
  h += gauss(x, z, -80, -520, 230, 58);
  h += gauss(x, z, 120, -470, 200, 34);
  // Eastern hills rolling down to the marsh.
  h += gauss(x, z, 540, -60, 210, 30);
  h += gauss(x, z, 60, 60, 260, 12);
  // The sea takes the south and south-east.
  h -= SV.smooth(250, 560, z) * 34;
  h -= SV.smooth(300, 620, x) * SV.smooth(60, 420, z) * 22;
  // Lighthouse island.
  h += gauss(x, z, 472, 468, 86, 30);
  h += gauss(x, z, 330, 520, 60, 9);   // sailing rocks with a little land
  h += gauss(x, z, 560, 330, 55, 8);
  // Marsh basin: low, flat, wet.
  var marsh = 1 - SV.smooth(150, 300, Math.sqrt(SV.dist2(x, z, 350, -260)));
  h = SV.lerp(h, 2.6 + 0.7 * Math.sin(x * 0.05) * Math.cos(z * 0.045), marsh * 0.92);
  // Village plateau and saffron flats.
  var vil = 1 - SV.smooth(120, 250, Math.sqrt(SV.dist2(x, z, -240, 180)));
  h = SV.lerp(h, 13.5 + 0.5 * Math.sin(x * 0.03), vil * 0.9);
  var depot = 1 - SV.smooth(60, 150, Math.sqrt(SV.dist2(x, z, -400, 340)));
  h = SV.lerp(h, 12.5, depot * 0.85);
  // Dock shore shelf so the boat sits in water beside walkable land.
  var dock = 1 - SV.smooth(50, 140, Math.sqrt(SV.dist2(x, z, 196, 372)));
  h = SV.lerp(h, 3.2, dock * 0.8);
  // Peak summit pad for the final beacon.
  var summit = 1 - SV.smooth(14, 60, Math.sqrt(SV.dist2(x, z, -300, -428)));
  h = SV.lerp(h, 186, summit * 0.75);
  return h;
};
SV.slope = function (x, z) {
  var e = 2.2;
  var dx = SV.height(x + e, z) - SV.height(x - e, z);
  var dz = SV.height(x, z + e) - SV.height(x, z - e);
  return Math.sqrt(dx * dx + dz * dz) / (2 * e);
};

var C = function (hex) { return new THREE.Color(hex); };
SV.groundColor = function (x, z, h, slope, out) {
  // Region tints first, then height/slope overrides.
  var marsh = 1 - SV.smooth(150, 300, Math.sqrt(SV.dist2(x, z, 350, -260)));
  var fields = 1 - SV.smooth(90, 230, Math.sqrt(SV.dist2(x, z, -320, 270)));
  out.copy(C(0x69a84f));                                   // meadow green
  out.lerp(C(0x8fbf57), 0.5 + 0.5 * Math.sin(x * 0.021 + z * 0.013));
  out.lerp(C(0xd9a441), fields * 0.55);                    // saffron gold earth
  out.lerp(C(0x477a66), marsh * 0.85);                     // marsh teal mud
  out.lerp(C(0xe6cf9a), SV.smooth(4.5, 1.8, h) * 0.9);     // sand at the shore
  out.lerp(C(0x2e5d63), SV.smooth(1.6, -2, h) * 0.8);      // seabed
  out.lerp(C(0x7a7268), SV.smooth(0.55, 1.05, slope));     // bare rock
  out.lerp(C(0xf4f7ff), SV.smooth(102, 148, h));            // snowline
  out.lerp(C(0xffffff), SV.smooth(150, 185, h));
  var n = 0.94 + 0.1 * Math.sin(x * 0.31 + z * 0.27) * Math.sin(x * 0.07 - z * 0.11);
  out.multiplyScalar(n);
  return out;
};

SV.buildTerrain = function (scene) {
  var SIZE = 1500, SEG = 220;
  var geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
  geo.rotateX(-Math.PI / 2);
  var pos = geo.attributes.position;
  var colors = new Float32Array(pos.count * 3);
  var col = new THREE.Color();
  for (var i = 0; i < pos.count; i++) {
    var x = pos.getX(i), z = pos.getZ(i);
    var h = SV.height(x, z);
    // Beyond the playable vale the land falls away into sea and haze.
    var rim = Math.max(Math.abs(x), Math.abs(z));
    if (rim > 610) h = SV.lerp(h, -14, SV.smooth(610, 740, rim));
    pos.setY(i, h);
    SV.groundColor(x, z, h, SV.slope(x, z), col);
    colors[i * 3] = col.r; colors[i * 3 + 1] = col.g; colors[i * 3 + 2] = col.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  var mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  var mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
};

SV.buildWater = function (scene) {
  // Canvas wave texture, scrolled in two directions for a living surface.
  var cv = document.createElement('canvas'); cv.width = cv.height = 256;
  var g = cv.getContext('2d');
  g.fillStyle = '#1d6f8e'; g.fillRect(0, 0, 256, 256);
  var rnd = SV.rng(77);
  for (var i = 0; i < 260; i++) {
    g.strokeStyle = 'rgba(190,240,255,' + (0.05 + rnd() * 0.16) + ')';
    g.lineWidth = 1 + rnd() * 2;
    var y = rnd() * 256, x = rnd() * 256, len = 14 + rnd() * 46;
    g.beginPath(); g.moveTo(x, y);
    g.quadraticCurveTo(x + len / 2, y - 3 - rnd() * 4, x + len, y);
    g.stroke();
  }
  var tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(46, 46);
  var mat = new THREE.MeshPhongMaterial({
    map: tex, color: 0x6fa9c4, transparent: true, opacity: 0.9,
    shininess: 140, specular: 0xbfeaff
  });
  var water = new THREE.Mesh(new THREE.PlaneGeometry(2600, 2600), mat);
  water.rotation.x = -Math.PI / 2;
  water.position.y = SV.WATER_Y;
  scene.add(water);

  // Shore foam: flattened white ellipses wherever the land meets the water.
  var foamGeo = new THREE.CircleGeometry(2.6, 10);
  foamGeo.rotateX(-Math.PI / 2);
  var foamMat = new THREE.MeshBasicMaterial({ color: 0xf4fbff, transparent: true, opacity: 0.5, depthWrite: false });
  var spots = [];
  var r2 = SV.rng(1234);
  for (var k = 0; k < 9000 && spots.length < 700; k++) {
    var fx = -620 + r2() * 1240, fz = 120 + r2() * 520;
    var fh = SV.height(fx, fz);
    if (fh > 0.2 && fh < 2.4) spots.push([fx, fz]);
  }
  var foam = new THREE.InstancedMesh(foamGeo, foamMat, Math.max(spots.length, 1));
  var m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  spots.forEach(function (p, idx) {
    e.set(0, r2() * Math.PI, 0); q.setFromEuler(e);
    v.set(p[0], SV.WATER_Y + 0.06, p[1]);
    sc.set(0.7 + r2() * 1.6, 1, 0.35 + r2() * 0.6);
    m.compose(v, q, sc);
    foam.setMatrixAt(idx, m);
  });
  foam.count = spots.length;
  scene.add(foam);
  return { water: water, tex: tex, foam: foam };
};

// A dirt road ribbon draped over the heightfield through the given waypoints.
SV.buildRoad = function (scene, points, width, color) {
  var curve = new THREE.CatmullRomCurve3(points.map(function (p) {
    return new THREE.Vector3(p[0], 0, p[1]);
  }));
  var N = Math.max(24, points.length * 22);
  var verts = [], idx = [];
  for (var i = 0; i <= N; i++) {
    var t = i / N;
    var p = curve.getPoint(t), tan = curve.getTangent(t);
    var nx = -tan.z, nz = tan.x;
    var nl = Math.sqrt(nx * nx + nz * nz) || 1; nx /= nl; nz /= nl;
    var w = width / 2;
    var lx = p.x + nx * w, lz = p.z + nz * w, rx = p.x - nx * w, rz = p.z - nz * w;
    verts.push(lx, SV.height(lx, lz) + 0.32, lz, rx, SV.height(rx, rz) + 0.32, rz);
    if (i < N) {
      var a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  var geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  var mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: color, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1 }));
  mesh.receiveShadow = true;
  scene.add(mesh);
  return curve;
};
