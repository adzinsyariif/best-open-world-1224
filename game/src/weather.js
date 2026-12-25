// Saffron Vale — weather.js
// One sky, four moods. Region presets (golden village noon, sunset coast,
// rainy marsh dusk, aurora peak night) blend by where the player stands.
'use strict';
var SV = window.SV;

SV.PRESETS = {
  village: { top: 0x2f6fc4, horizon: 0xffe3ae, fog: 0xf2d9a8, fogNear: 260, fogFar: 1250,
             sun: 0xffe7bb, sunI: 2.6, hemiSky: 0xbfe0ff, hemiGround: 0x8a6b42, hemiI: 0.95,
             sunDir: [-0.45, 0.78, 0.35], rain: 0, stars: 0, aurora: 0, exposure: 1.12 },
  cover:   { top: 0x4d8fd0, horizon: 0xffd9a3, fog: 0xf0cd96, fogNear: 330, fogFar: 1650,
             sun: 0xffe0ae, sunI: 2.85, hemiSky: 0xbdd8f8, hemiGround: 0x96683c, hemiI: 1.0,
             sunDir: [-0.58, 0.38, -0.42], rain: 0, stars: 0, aurora: 0, exposure: 1.22 },
  coast:   { top: 0x4b5fae, horizon: 0xff9e64, fog: 0xe8a37c, fogNear: 220, fogFar: 1150,
             sun: 0xffb37a, sunI: 2.3, hemiSky: 0x93a7dd, hemiGround: 0x6b4a3a, hemiI: 0.8,
             sunDir: [-0.85, 0.24, 0.42], rain: 0, stars: 0.12, aurora: 0, exposure: 1.1 },
  marsh:   { top: 0x46648c, horizon: 0xb8c8c4, fog: 0x8aa2a8, fogNear: 95, fogFar: 900,
             sun: 0xd2e2ee, sunI: 1.55, hemiSky: 0x9db4cc, hemiGround: 0x44604e, hemiI: 1.14,
             sunDir: [0.4, 0.55, -0.3], rain: 1, stars: 0, aurora: 0, exposure: 1.1 },
  peak:    { top: 0x0a1230, horizon: 0x2c3f6e, fog: 0x1c2a4a, fogNear: 200, fogFar: 1250,
             sun: 0xbdd2ff, sunI: 1.05, hemiSky: 0x5a72ab, hemiGround: 0x2e3c58, hemiI: 0.8,
             sunDir: [0.55, 0.72, -0.42], rain: 0, stars: 1, aurora: 1, exposure: 1.06 }
};

function glowTexture(inner, outer) {
  var cv = document.createElement('canvas'); cv.width = cv.height = 128;
  var g = cv.getContext('2d');
  var grad = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.35, outer);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(cv);
}
SV.glowTexture = glowTexture;

SV.Weather = function (scene, renderer) {
  this.scene = scene;
  this.renderer = renderer;
  this.forced = null;
  this.current = null;

  // Gradient sky dome.
  this.skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x3f8fd2) },
      horizonColor: { value: new THREE.Color(0xffe3ae) },
      offset: { value: 60 }, exponent: { value: 0.55 }
    },
    vertexShader: 'varying vec3 vWorld; void main(){ vec4 w = modelMatrix * vec4(position,1.0);' +
      ' vWorld = w.xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 topColor; uniform vec3 horizonColor; uniform float offset; uniform float exponent;' +
      ' varying vec3 vWorld; void main(){ float h = normalize(vWorld + vec3(0.0, offset, 0.0)).y;' +
      ' gl_FragColor = vec4(mix(horizonColor, topColor, pow(max(h, 0.0), exponent)), 1.0); }'
  });
  this.sky = new THREE.Mesh(new THREE.SphereGeometry(2400, 24, 14), this.skyMat);
  scene.add(this.sky);
  scene.fog = new THREE.Fog(0xf2d9a8, 260, 1250);

  this.sun = new THREE.DirectionalLight(0xffe7bb, 2.6);
  this.sun.castShadow = true;
  this.sun.shadow.mapSize.set(2048, 2048);
  var sc = this.sun.shadow.camera;
  sc.left = -150; sc.right = 150; sc.top = 150; sc.bottom = -150; sc.near = 10; sc.far = 900;
  this.sun.shadow.bias = -0.0006;
  scene.add(this.sun); scene.add(this.sun.target);
  this.hemi = new THREE.HemisphereLight(0xbfe0ff, 0x8a6b42, 0.95);
  scene.add(this.hemi);

  // Sun disc + halo sprite, parked far along the light direction.
  this.sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture('rgba(255,252,230,1)', 'rgba(255,190,90,0.55)'),
    transparent: true, depthWrite: false, fog: false
  }));
  this.sunSprite.scale.set(520, 520, 1);
  scene.add(this.sunSprite);

  // Stars.
  var starGeo = new THREE.BufferGeometry();
  var sp = [], rnd = SV.rng(4242);
  for (var i = 0; i < 1400; i++) {
    var th = rnd() * Math.PI * 2, ph = Math.acos(1 - rnd() * 0.92);
    var r = 2250;
    sp.push(r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph) + 60, r * Math.sin(ph) * Math.sin(th));
  }
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  this.starMat = new THREE.PointsMaterial({ color: 0xdfe9ff, size: 3.2, sizeAttenuation: false,
    transparent: true, opacity: 0, fog: false, depthWrite: false });
  this.stars = new THREE.Points(starGeo, this.starMat);
  scene.add(this.stars);

  // Aurora: three waving translucent ribbons high over the peak.
  this.aurora = new THREE.Group();
  var ribbonCols = [0x3dffb0, 0x37c8ff, 0xb46bff];
  for (var a = 0; a < 5; a++) {
    var rg = new THREE.PlaneGeometry(1900, 150 + a * 46, 72, 1);
    var rp = rg.attributes.position;
    for (var v = 0; v < rp.count; v++) {
      var x = rp.getX(v);
      rp.setY(v, rp.getY(v) + Math.sin(x * 0.004 + a * 1.7) * 62);
      rp.setZ(v, Math.cos(x * 0.003 + a) * 120);
    }
    var rm = new THREE.MeshBasicMaterial({ color: ribbonCols[a % 3], transparent: true, opacity: 0,
      side: THREE.DoubleSide, depthWrite: false, fog: false, blending: THREE.AdditiveBlending });
    var ribbon = new THREE.Mesh(rg, rm);
    if (a < 3) { ribbon.position.set(-160, 640 + a * 90, -980 - a * 130); ribbon.rotation.x = 0.32; }
    else { ribbon.position.set(240, 500 + (a - 3) * 95, 980 + (a - 3) * 150); ribbon.rotation.set(-0.3, Math.PI, 0); }
    this.aurora.add(ribbon);
  }
  scene.add(this.aurora);

  // Low-poly clouds drifting over the vale.
  this.clouds = new THREE.Group();
  var cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.92 });
  var crnd = SV.rng(9182);
  for (var c = 0; c < 26; c++) {
    var cloud = new THREE.Group();
    var puffs = 3 + Math.floor(crnd() * 4);
    for (var p = 0; p < puffs; p++) {
      var s = new THREE.Mesh(new THREE.SphereGeometry(16 + crnd() * 22, 10, 8), cloudMat);
      s.position.set(p * 22 - puffs * 11 + crnd() * 10, crnd() * 7, crnd() * 16 - 8);
      s.scale.y = 0.42;
      cloud.add(s);
    }
    cloud.position.set(-950 + crnd() * 1900, 250 + crnd() * 130, -950 + crnd() * 1900);
    this.clouds.add(cloud);
  }
  scene.add(this.clouds);
  this.cloudMat = cloudMat;

  // Rain: a recycled point box that follows the camera.
  var rainCount = 1600;
  var rainGeo = new THREE.BufferGeometry();
  var rpos = new Float32Array(rainCount * 3);
  var rrnd = SV.rng(555);
  for (var ri = 0; ri < rainCount; ri++) {
    rpos[ri * 3] = (rrnd() - 0.5) * 130;
    rpos[ri * 3 + 1] = rrnd() * 70;
    rpos[ri * 3 + 2] = (rrnd() - 0.5) * 130;
  }
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rpos, 3));
  // Streak sprite: a thin vertical gradient, so rain reads as falling
  // lines instead of square flakes.
  var rainCv = document.createElement('canvas'); rainCv.width = 16; rainCv.height = 64;
  var rg2 = rainCv.getContext('2d');
  var rgrad = rg2.createLinearGradient(0, 0, 0, 64);
  rgrad.addColorStop(0, 'rgba(255,255,255,0)');
  rgrad.addColorStop(0.35, 'rgba(255,255,255,0.95)');
  rgrad.addColorStop(1, 'rgba(255,255,255,0)');
  rg2.fillStyle = rgrad; rg2.fillRect(6.5, 0, 3, 64);
  this.rainMat = new THREE.PointsMaterial({ color: 0xdff0ff, size: 1.9,
    map: new THREE.CanvasTexture(rainCv), transparent: true, opacity: 0, depthWrite: false });
  this.rain = new THREE.Points(rainGeo, this.rainMat);
  this.rain.frustumCulled = false;
  scene.add(this.rain);
  this.rainAmount = 0;
};

// Blend weights from player position: each region pulls the sky toward its mood.
SV.Weather.prototype.weights = function (x, z, y) {
  if (this.forced) { var f = {}; f[this.forced] = 1; return f; }
  var d = function (cx, cz) { return Math.sqrt(SV.dist2(x, z, cx, cz)); };
  var w = {
    village: Math.exp(-Math.pow(d(-260, 220) / 330, 2)),
    coast: Math.exp(-Math.pow(d(330, 470) / 340, 2)),
    marsh: Math.exp(-Math.pow(d(350, -260) / 300, 2)),
    peak: Math.exp(-Math.pow(d(-300, -428) / 330, 2)) + SV.smooth(70, 150, y) * 0.9
  };
  var sum = w.village + w.coast + w.marsh + w.peak + 0.22;
  w.village = (w.village + 0.22) / sum; w.coast /= sum; w.marsh /= sum; w.peak /= sum;
  return w;
};

var _c1 = new THREE.Color(), _c2 = new THREE.Color();
function blendColor(weights, key, target) {
  target.setRGB(0, 0, 0);
  for (var name in weights) {
    _c1.set(SV.PRESETS[name][key]);
    target.r += _c1.r * weights[name];
    target.g += _c1.g * weights[name];
    target.b += _c1.b * weights[name];
  }
  return target;
}
function blendNum(weights, key) {
  var v = 0;
  for (var name in weights) v += SV.PRESETS[name][key] * weights[name];
  return v;
}

SV.Weather.prototype.update = function (dt, t, focus, camera) {
  var w = this.weights(focus.x, focus.z, focus.y);
  blendColor(w, 'top', this.skyMat.uniforms.topColor.value);
  blendColor(w, 'horizon', this.skyMat.uniforms.horizonColor.value);
  blendColor(w, 'fog', this.scene.fog.color);
  this.scene.fog.near = blendNum(w, 'fogNear');
  this.scene.fog.far = blendNum(w, 'fogFar');
  blendColor(w, 'sun', this.sun.color);
  this.sun.intensity = blendNum(w, 'sunI');
  blendColor(w, 'hemiSky', this.hemi.color);
  blendColor(w, 'hemiGround', this.hemi.groundColor);
  this.hemi.intensity = blendNum(w, 'hemiI');
  this.renderer.toneMappingExposure = blendNum(w, 'exposure');

  var dir = new THREE.Vector3();
  for (var name in w) {
    var sd = SV.PRESETS[name].sunDir;
    dir.x += sd[0] * w[name]; dir.y += sd[1] * w[name]; dir.z += sd[2] * w[name];
  }
  dir.normalize();
  // Shadow frustum rides with the player, snapped to avoid shimmer.
  var snap = 8;
  var fx = Math.round(focus.x / snap) * snap, fz = Math.round(focus.z / snap) * snap;
  this.sun.position.set(fx + dir.x * 420, focus.y + dir.y * 420, fz + dir.z * 420);
  this.sun.target.position.set(fx, focus.y, fz);
  this.sunSprite.position.copy(camera.position).addScaledVector(dir, 2050);
  var night = blendNum(w, 'stars');
  this.sunSprite.material.opacity = 1 - night * 0.82;

  this.starMat.opacity = night * (0.75 + 0.25 * Math.sin(t * 1.7));
  var aur = blendNum(w, 'aurora');
  for (var i = 0; i < this.aurora.children.length; i++) {
    var rib = this.aurora.children[i];
    rib.material.opacity = aur * (0.27 + 0.09 * Math.sin(t * 0.5 + i * 2.1));
    if (i < 3) rib.position.x = -160 + Math.sin(t * 0.07 + i) * 60;
  }
  this.sky.position.copy(camera.position);
  this.stars.position.copy(camera.position);

  this.rainAmount = SV.lerp(this.rainAmount, blendNum(w, 'rain'), Math.min(1, dt * 1.4));
  this.rainMat.opacity = this.rainAmount * 0.95;
  this.rain.visible = this.rainAmount > 0.02;
  if (this.rain.visible) {
    this.rain.position.set(camera.position.x, focus.y, camera.position.z);
    var rp = this.rain.geometry.attributes.position;
    for (var ri = 0; ri < rp.count; ri++) {
      var y = rp.getY(ri) - dt * 46;
      if (y < 0) y += 70;
      rp.setY(ri, y);
    }
    rp.needsUpdate = true;
  }
  this.cloudMat.opacity = 0.92 - night * 0.55 - this.rainAmount * 0.25;
  _c2.set(0xffffff).lerp(_c1.set(0x5a6a82), this.rainAmount);
  this.cloudMat.color.copy(_c2);
  for (var ci = 0; ci < this.clouds.children.length; ci++) {
    var cloud = this.clouds.children[ci];
    cloud.position.x += dt * 2.4;
    if (cloud.position.x > 1050) cloud.position.x = -1050;
  }
  this.current = w;
  return w;
};
