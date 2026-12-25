// Saffron Vale — actors.js
// The lantern-keeper you play, three named villagers, the buggy, the sail
// boat, the glider wing and the marsh wisps. Primitives with silhouettes
// that read at screenshot distance.
'use strict';
var SV = window.SV;

// A cloaked traveller: hood, scarf, swinging limbs, fluttering cape and a
// hand lantern whose glow the pulse ability flares.
SV.buildCharacter = function (opts) {
  opts = opts || {};
  var cloak = opts.cloak == null ? 0x1f6f6b : opts.cloak;
  var trim = opts.trim == null ? 0xe07b2a : opts.trim;
  var skin = opts.skin == null ? 0xf0c297 : opts.skin;
  var g = new THREE.Group();

  var body = SV.cone(0.78, 2.1, cloak, 10);
  body.position.y = 1.55;
  g.add(body);
  var belt = SV.cyl(0.52, 0.6, 0.34, trim, 10);
  belt.position.y = 1.62;
  g.add(belt);
  var chest = SV.box(0.92, 0.95, 0.62, cloak, 0, 2.28, 0);
  g.add(chest);
  var scarf = SV.cyl(0.42, 0.5, 0.42, trim, 10);
  scarf.position.y = 2.86;
  g.add(scarf);
  var head = new THREE.Mesh(new THREE.SphereGeometry(0.46, 14, 12), SV.lam(skin));
  head.position.y = 3.32;
  head.castShadow = true;
  g.add(head);
  var hood = SV.cone(0.62, 1.05, cloak, 10);
  hood.position.set(0, 3.62, -0.1);
  hood.rotation.x = -0.22;
  g.add(hood);
  if (opts.hat === 'wide') {
    var brim = SV.cyl(0.95, 0.95, 0.12, trim, 14);
    brim.position.y = 3.62;
    g.add(brim);
    var crown = SV.cyl(0.42, 0.5, 0.55, trim, 12);
    crown.position.y = 3.92;
    g.add(crown);
    hood.visible = false;
  } else if (opts.hat === 'cap') {
    var capTop = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), SV.lam(trim));
    capTop.position.y = 3.42;
    g.add(capTop);
    hood.visible = false;
  }
  // Eyes: two dark beads so the face reads in close shots.
  [-0.16, 0.16].forEach(function (ex) {
    var eye = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0x241a12 }));
    eye.position.set(ex, 3.36, 0.42);
    g.add(eye);
  });

  function limb(x, y, len, r, color) {
    var pivot = new THREE.Group();
    pivot.position.set(x, y, 0);
    var seg = SV.cyl(r * 0.8, r, len, color, 7);
    seg.position.y = -len / 2;
    pivot.add(seg);
    g.add(pivot);
    return pivot;
  }
  var armL = limb(-0.62, 2.62, 1.25, 0.17, cloak);
  var armR = limb(0.62, 2.62, 1.25, 0.17, cloak);
  var legL = limb(-0.3, 1.15, 1.15, 0.2, 0x4a3a5e);
  var legR = limb(0.3, 1.15, 1.15, 0.2, 0x4a3a5e);
  [legL, legR].forEach(function (leg) {
    var boot = SV.box(0.34, 0.24, 0.62, 0x5d3d22, 0, -1.18, 0.12);
    leg.add(boot);
  });

  // Cape: a tapered plane behind the shoulders, fluttered in the main loop.
  // Narrow at the shoulders, flaring to a pointed hem so it never reads
  // as a flat slab from behind.
  var capeGeo = new THREE.PlaneGeometry(1.25, 2.1, 4, 6);
  var capeVerts = capeGeo.attributes.position;
  for (var cvi = 0; cvi < capeVerts.count; cvi++) {
    var cvx = capeVerts.getX(cvi), cvy = capeVerts.getY(cvi);
    var ct = (1.05 - cvy) / 2.1;                       // 0 shoulders, 1 hem
    capeVerts.setX(cvi, cvx * (0.6 + 0.62 * ct));
    capeVerts.setY(cvi, cvy - (1 - Math.abs(cvx) / 0.625) * 0.38 * ct * ct * ct);
  }
  capeGeo.computeVertexNormals();
  var cape = new THREE.Mesh(capeGeo, new THREE.MeshLambertMaterial({
    color: trim, side: THREE.DoubleSide, emissive: 0x2e1606
  }));
  cape.position.set(0, 1.95, -0.48);
  cape.castShadow = true;
  g.add(cape);

  // Hand lantern on a short pole, parented to the right arm.
  var lantern = new THREE.Group();
  var pole = SV.cyl(0.05, 0.05, 0.9, 0x4c3a28, 6);
  pole.rotation.z = 0.5;
  lantern.add(pole);
  var lampBox = SV.box(0.42, 0.55, 0.42, 0xffca7a, 0.34, -0.42, 0);
  lampBox.material = new THREE.MeshBasicMaterial({ color: 0xffd98a });
  lantern.add(lampBox);
  var lampCap = SV.cone(0.42, 0.36, 0x6b4a2f, 4);
  lampCap.position.set(0.34, -0.05, 0);
  lampCap.rotation.y = Math.PI / 4;
  lantern.add(lampCap);
  var lampGlow = SV.glowSprite('warm', 5.2, 0.85);
  lampGlow.position.set(0.34, -0.42, 0);
  lantern.add(lampGlow);
  lantern.position.set(0, -1.3, 0.1);
  armR.add(lantern);
  var lampLight = new THREE.PointLight(0xffb95e, 60, 34, 1.8);
  lampLight.position.set(0.34, -0.42, 0);
  lantern.add(lampLight);

  g.scale.setScalar(opts.scale || 1);
  return {
    group: g, armL: armL, armR: armR, legL: legL, legR: legR,
    cape: cape, head: head, lampGlow: lampGlow, lampLight: lampLight
  };
};

// The oil buggy: open frame, roll cage, fat wheels, crate rack at the back.
SV.buildBuggy = function () {
  var g = new THREE.Group();
  var paint = 0xe06426, dark = 0x333a44;
  var floor = SV.box(2.5, 0.4, 4.6, paint, 0, 0.85, 0);
  g.add(floor);
  var nose = SV.box(2.2, 0.75, 1.5, paint, 0, 1.25, 2.2);
  nose.rotation.x = 0.14;
  g.add(nose);
  g.add(SV.box(2.3, 0.9, 0.35, paint, 0, 1.45, -2.25));           // tailgate
  g.add(SV.box(1.9, 0.5, 1.1, 0x5d4630, 0, 1.35, -0.5));          // bench seat
  g.add(SV.box(1.9, 1.15, 0.35, 0x5d4630, 0, 1.95, -1.15));       // seat back
  // Roll cage from bent tubes.
  function tube(x1, y1, z1, x2, y2, z2) {
    var a = new THREE.Vector3(x1, y1, z1), b = new THREE.Vector3(x2, y2, z2);
    var len = a.distanceTo(b);
    var t = SV.cyl(0.11, 0.11, len, dark, 7);
    t.position.copy(a).lerp(b, 0.5);
    t.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize());
    g.add(t);
  }
  tube(-1.15, 1.1, 1.5, -1.15, 3.1, 0.7); tube(1.15, 1.1, 1.5, 1.15, 3.1, 0.7);
  tube(-1.15, 3.1, 0.7, 1.15, 3.1, 0.7);
  tube(-1.15, 3.1, 0.7, -1.15, 1.2, -2.1); tube(1.15, 3.1, 0.7, 1.15, 1.2, -2.1);
  tube(-1.15, 1.2, -2.1, 1.15, 1.2, -2.1);
  // Steering wheel and dash lantern.
  var wheel = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.08, 8, 18), SV.lam(dark));
  wheel.position.set(-0.5, 2.05, 0.95);
  wheel.rotation.x = -0.7;
  g.add(wheel);
  [-0.85, 0.85].forEach(function (hx) {
    var lamp = SV.box(0.5, 0.5, 0.3, 0xffe2a8, hx, 1.55, 2.95);
    lamp.material = new THREE.MeshBasicMaterial({ color: 0xffe2a8 });
    g.add(lamp);
    var glow = SV.glowSprite('warm', 4.5, 0.55);
    glow.position.set(hx, 1.55, 3.2);
    g.add(glow);
  });
  // Wheels with pale hub discs so rotation reads in motion.
  var wheels = [];
  [[-1.35, 1.75], [1.35, 1.75], [-1.35, -1.75], [1.35, -1.75]].forEach(function (p) {
    var wg = new THREE.Group();
    var tyre = SV.cyl(0.78, 0.78, 0.55, 0x22262e, 14);
    tyre.rotation.z = Math.PI / 2;
    wg.add(tyre);
    var hub = SV.cyl(0.36, 0.36, 0.6, 0xf0d9a8, 10);
    hub.rotation.z = Math.PI / 2;
    wg.add(hub);
    for (var s = 0; s < 3; s++) {
      var spoke = SV.box(0.62, 1.3, 0.16, 0xf0d9a8, 0, 0, 0);
      spoke.rotation.x = s * Math.PI / 3;
      spoke.position.x = p[0] < 0 ? -0.3 : 0.3;
      wg.add(spoke);
    }
    wg.position.set(p[0], 0.78, p[1]);
    g.add(wg);
    wheels.push(wg);
  });
  // The lamp-oil crate rides on the back rack once loaded.
  var crate = new THREE.Group();
  crate.add(SV.box(1.7, 1.5, 1.5, 0xa9743c, 0, 0.75, 0));
  crate.add(SV.box(1.84, 0.34, 1.64, 0xd96a26, 0, 1.35, 0));
  crate.position.set(0, 1.15, -1.85);
  crate.visible = false;
  g.add(crate);
  var flag = SV.box(0.08, 1.6, 0.08, dark, -1.1, 2.6, -2.2);
  g.add(flag);
  var pennant = SV.box(1.15, 0.5, 0.06, 0x2e8b8b, -0.52, 3.2, -2.2);
  g.add(pennant);
  return { group: g, wheels: wheels, crate: crate, pennant: pennant };
};

// Tobin's sail boat: plank hull, striped sail, stern lantern.
SV.buildBoat = function () {
  var g = new THREE.Group();
  var hullMat = SV.lam(0x8a5a34);
  var hull = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 0.7, 8.6, 8, 1), hullMat);
  hull.rotation.x = Math.PI / 2;
  hull.scale.set(1, 1, 0.62);
  hull.position.y = 0.55;
  hull.castShadow = true;
  g.add(hull);
  var rim = SV.box(3.1, 0.4, 7.6, 0xa9743c, 0, 1.35, -0.2);
  g.add(rim);
  var bow = SV.cone(1.35, 3.2, 0x8a5a34, 8);
  bow.rotation.x = Math.PI / 2;
  bow.scale.set(1, 1, 0.6);
  bow.position.set(0, 0.85, 5.2);
  g.add(bow);
  g.add(SV.box(2.6, 0.35, 1, 0x6b4a2f, 0, 1.15, -2.6));   // stern bench
  g.add(SV.box(2.6, 0.35, 1, 0x6b4a2f, 0, 1.15, 1.8));    // fore bench
  var mast = SV.cyl(0.14, 0.2, 9.5, 0x6b4a2f, 8);
  mast.position.set(0, 5.6, 0.6);
  g.add(mast);
  // Sail: a triangle with a saffron stripe, billowed by a mid vertex offset.
  var sailGeo = new THREE.BufferGeometry();
  var sv = new Float32Array([
    0, 10.1, 0.6,   0, 2.4, 0.6,   0, 2.4, -4.6,
    0, 10.1, 0.6,   0, 2.4, -4.6,  0, 6.4, -2.2
  ]);
  sailGeo.setAttribute('position', new THREE.BufferAttribute(sv, 3));
  sailGeo.computeVertexNormals();
  var sail = new THREE.Mesh(sailGeo, new THREE.MeshLambertMaterial({
    color: 0xf6ead2, side: THREE.DoubleSide
  }));
  sail.castShadow = true;
  g.add(sail);
  var stripeGeo = new THREE.BufferGeometry();
  var stv = new Float32Array([
    0.03, 8.2, 0.35,  0.03, 5.6, 0.55,  0.03, 5.6, -2.9,
    0.03, 8.2, 0.35,  0.03, 5.6, -2.9,  0.03, 7.0, -1.5
  ]);
  stripeGeo.setAttribute('position', new THREE.BufferAttribute(stv, 3));
  stripeGeo.computeVertexNormals();
  var stripe = new THREE.Mesh(stripeGeo, new THREE.MeshLambertMaterial({
    color: 0xe07b2a, side: THREE.DoubleSide
  }));
  g.add(stripe);
  var boom = SV.cyl(0.09, 0.09, 5.4, 0x6b4a2f, 7);
  boom.rotation.x = Math.PI / 2;
  boom.position.set(0, 2.45, -2);
  g.add(boom);
  var lanternPost = SV.cyl(0.09, 0.12, 2.6, 0x4c3a28, 6);
  lanternPost.position.set(0, 2.4, -4.1);
  g.add(lanternPost);
  var sternLamp = SV.box(0.55, 0.7, 0.55, 0xffca7a, 0, 3.9, -4.1);
  sternLamp.material = new THREE.MeshBasicMaterial({ color: 0xffd98a });
  g.add(sternLamp);
  var sternGlow = SV.glowSprite('warm', 7, 0.8);
  sternGlow.position.set(0, 3.9, -4.1);
  g.add(sternGlow);
  return { group: g, sail: sail, stripe: stripe };
};

// Glider wing that unfolds above the player: two swept canvas panels.
SV.buildGlider = function () {
  var g = new THREE.Group();
  [-1, 1].forEach(function (side) {
    var panel = SV.box(4.6, 0.14, 1.7, side < 0 ? 0xe07b2a : 0xf0a83c, side * 2.35, 0, -0.25);
    panel.material = new THREE.MeshLambertMaterial({ color: side < 0 ? 0xe07b2a : 0xf0a83c, emissive: 0x552a08 });
    panel.rotation.z = side * -0.13;
    panel.rotation.y = side * 0.16;
    g.add(panel);
    var tip = SV.box(1.5, 0.12, 1.1, 0x2e8b8b, side * 5.1, 0.62, -0.75);
    tip.rotation.z = side * -0.42;
    tip.rotation.y = side * 0.3;
    g.add(tip);
    var strut = SV.cyl(0.06, 0.06, 2.6, 0x4c3a28, 6);
    strut.position.set(side * 1.15, -1.05, 0);
    strut.rotation.z = side * 0.72;
    g.add(strut);
  });
  var keel = SV.box(0.3, 0.22, 2.6, 0x6b4a2f, 0, -0.1, -0.2);
  g.add(keel);
  var tail = SV.box(1.7, 0.12, 0.9, 0x2e8b8b, 0, 0.22, -1.85);
  g.add(tail);
  g.visible = false;
  return g;
};

// A marsh wisp: a drifting ball of cold shadow with two pale eyes.
SV.buildWisp = function () {
  var g = new THREE.Group();
  var core = new THREE.Mesh(new THREE.SphereGeometry(0.72, 12, 10),
    new THREE.MeshBasicMaterial({ color: 0x141c2e, transparent: true, opacity: 0.92 }));
  core.scale.y = 1.25;
  g.add(core);
  var tail = SV.cone(0.5, 1.45, 0x1c2740, 8);
  tail.material = new THREE.MeshBasicMaterial({ color: 0x1c2740, transparent: true, opacity: 0.75 });
  tail.rotation.x = Math.PI;
  tail.position.y = -1.35;
  g.add(tail);
  [-0.3, 0.3].forEach(function (ex) {
    var eye = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xbdf3ff }));
    eye.position.set(ex, 0.22, 0.74);
    g.add(eye);
  });
  var glow = SV.glowSprite('cool', 5.4, 0.5);
  g.add(glow);
  return { group: g, core: core, glow: glow };
};
