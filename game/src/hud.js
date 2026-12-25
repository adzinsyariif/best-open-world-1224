// Saffron Vale — hud.js
// One objective line, a small minimap, the full painted map with quest log,
// dialogue panels, interaction prompt and toasts. Nothing else on screen.
'use strict';
var SV = window.SV;

SV.Hud = function () {
  this.el = {};
  ['objective', 'corner', 'minimap', 'shards', 'prompt', 'toast', 'dialogue',
   'portrait', 'dlg-name', 'dlg-text', 'map-overlay', 'map', 'questlog',
   'help-overlay', 'title', 'status'].forEach(function (id) {
    this.el[id] = document.getElementById(id);
  }, this);
  this.toastTimer = 0;
  this.mapOpen = false;
  this.helpOpen = false;
};

SV.Hud.prototype.setObjective = function (text, dist) {
  var html = '<b>&#9670;</b> ' + text;
  if (dist != null && dist > 4) html += ' <span class="dist">' + Math.round(dist) + ' m</span>';
  if (this.el.objective.innerHTML !== html) this.el.objective.innerHTML = html;
};
SV.Hud.prototype.setShards = function (n) {
  this.el.shards.innerHTML = '&#10022; ' + n + ' / 24 shards';
};
SV.Hud.prototype.prompt = function (key, text) {
  if (!text) { this.el.prompt.style.display = 'none'; return; }
  this.el.prompt.innerHTML = '<b>' + key + '</b>' + text;
  this.el.prompt.style.display = 'block';
};
SV.Hud.prototype.toast = function (title, sub) {
  this.el.toast.innerHTML = title + (sub ? '<small>' + sub + '</small>' : '');
  this.el.toast.style.display = 'block';
  this.toastTimer = 4.2;
  this.el.status.textContent = title + (sub ? '. ' + sub : '');
};
SV.Hud.prototype.dialogue = function (npc, line) {
  if (!npc) { this.el.dialogue.style.display = 'none'; return; }
  this.el.portrait.textContent = npc.initial;
  this.el.portrait.style.background = npc.color;
  this.el['dlg-name'].textContent = npc.name;
  this.el['dlg-text'].textContent = line;
  this.el.dialogue.style.display = 'flex';
};
SV.Hud.prototype.update = function (dt) {
  if (this.toastTimer > 0) {
    this.toastTimer -= dt;
    if (this.toastTimer <= 0) this.el.toast.style.display = 'none';
  }
};
SV.Hud.prototype.toggleMap = function (G) {
  this.mapOpen = !this.mapOpen;
  this.el['map-overlay'].style.display = this.mapOpen ? 'flex' : 'none';
  this.el.objective.style.display = this.mapOpen ? 'none' : 'block';
  this.el.corner.style.display = this.mapOpen ? 'none' : 'block';
  if (this.mapOpen) this.drawMap(G);
  return this.mapOpen;
};
SV.Hud.prototype.toggleHelp = function () {
  this.helpOpen = !this.helpOpen;
  this.el['help-overlay'].style.display = this.helpOpen ? 'flex' : 'none';
  return this.helpOpen;
};
SV.Hud.prototype.hideTitle = function () {
  if (this.el.title) this.el.title.style.display = 'none';
};

// Painted map: four coloured regions, sea, roads, beacons, route, player.
SV.Hud.prototype.drawMap = function (G) {
  var cv = this.el.map, g = cv.getContext('2d');
  var W = cv.width, H = cv.height;
  var px = function (x) { return (x + 640) / 1280 * W; };
  var pz = function (z) { return (z + 640) / 1280 * H; };
  var grad = g.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, '#7fae56'); grad.addColorStop(0.55, '#69a84f'); grad.addColorStop(1, '#4d8a52');
  g.fillStyle = grad; g.fillRect(0, 0, W, H);

  function blob(x, z, r, color) {
    var rg = g.createRadialGradient(px(x), pz(z), 4, px(x), pz(z), r / 1280 * W);
    rg.addColorStop(0, color); rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg;
    g.beginPath(); g.arc(px(x), pz(z), r / 1280 * W, 0, 6.29); g.fill();
  }
  blob(-320, 270, 300, 'rgba(242,132,28,0.95)');     // saffron fields
  blob(350, -260, 340, 'rgba(38,104,96,0.98)');       // marsh gray-teal
  blob(350, -260, 210, 'rgba(72,128,112,0.85)');      // marsh wet core
  blob(-300, -428, 330, 'rgba(226,236,250,0.95)');   // snow peak
  blob(90, 40, 320, 'rgba(120,184,92,0.55)');        // meadows

  // Sea in the south and south-east, with a wavy shoreline.
  g.fillStyle = '#2a7fa8';
  g.beginPath();
  g.moveTo(0, pz(430));
  for (var sx = -640; sx <= 640; sx += 40) {
    var shoreZ = 430 - Math.max(0, sx - 60) * 0.42 + Math.sin(sx * 0.02) * 16;
    g.lineTo(px(sx), pz(shoreZ));
  }
  g.lineTo(W, H); g.lineTo(0, H); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(240,250,255,0.75)'; g.lineWidth = 3; g.stroke();
  // Lighthouse island.
  g.fillStyle = '#e6cf9a';
  g.beginPath(); g.ellipse(px(472), pz(468), 34, 26, 0.4, 0, 6.29); g.fill();
  g.fillStyle = '#69a84f';
  g.beginPath(); g.ellipse(px(472), pz(468), 24, 17, 0.4, 0, 6.29); g.fill();

  // Peak triangle with snow cap.
  g.fillStyle = '#8d99ad';
  g.beginPath();
  g.moveTo(px(-300), pz(-520)); g.lineTo(px(-408), pz(-352)); g.lineTo(px(-192), pz(-352));
  g.closePath(); g.fill();
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.moveTo(px(-300), pz(-520)); g.lineTo(px(-338), pz(-452)); g.lineTo(px(-262), pz(-452));
  g.closePath(); g.fill();

  // Saffron rows hint.
  g.strokeStyle = 'rgba(255,150,40,0.9)'; g.lineWidth = 2.5;
  for (var rI = 0; rI < 7; rI++) {
    g.beginPath();
    g.moveTo(px(-430 + rI * 8), pz(300 - rI * 16));
    g.lineTo(px(-240 + rI * 8), pz(180 - rI * 16));
    g.stroke();
  }
  // Marsh pools with reed fringes.
  [[300, -200], [410, -300], [330, -350], [460, -210], [250, -300], [385, -175], [290, -285]].forEach(function (p) {
    g.fillStyle = 'rgba(96,178,196,0.85)';
    g.beginPath(); g.ellipse(px(p[0]), pz(p[1]), 26, 13, 0.5, 0, 6.29); g.fill();
    g.strokeStyle = 'rgba(46,92,64,0.9)'; g.lineWidth = 2;
    for (var rd = -2; rd <= 2; rd++) {
      var rx = px(p[0]) + rd * 9, ry = pz(p[1]) + 8;
      g.beginPath(); g.moveTo(rx, ry); g.lineTo(rx + rd * 1.6, ry - 13); g.stroke();
    }
  });

  // Roads.
  g.strokeStyle = '#e8d3a0'; g.lineWidth = 5; g.lineCap = 'round';
  var roads = [
    [[-398, 338], [-340, 282], [-282, 216], [-228, 168], [-180, 120], [-158, 96]],
    [[-215, 150], [-110, 206], [10, 282], [120, 338], [196, 372]],
    [[-180, 120], [-60, 30], [70, -52], [196, -118], [252, -186]],
    [[206, -128], [60, -210], [-90, -292], [-210, -368], [-300, -428]]
  ];
  roads.forEach(function (road) {
    g.beginPath();
    road.forEach(function (p, i) { i ? g.lineTo(px(p[0]), pz(p[1])) : g.moveTo(px(p[0]), pz(p[1])); });
    g.stroke();
  });
  // Sailing route, dashed over the water.
  g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 3; g.setLineDash([9, 8]);
  g.beginPath();
  [[210, 392], [300, 452], [392, 496], [458, 482]].forEach(function (p, i) {
    i ? g.lineTo(px(p[0]), pz(p[1])) : g.moveTo(px(p[0]), pz(p[1]));
  });
  g.stroke(); g.setLineDash([]);

  // Village houses cluster.
  g.fillStyle = '#b8563a';
  [[-248, 118], [-226, 104], [-196, 116], [-252, 152], [-228, 196], [-192, 190], [-176, 162]].forEach(function (p) {
    g.fillRect(px(p[0]) - 5, pz(p[1]) - 5, 10, 10);
  });

  function label(text, x, z, color, size) {
    g.font = 'bold ' + (size || 19) + 'px Georgia, serif';
    g.textAlign = 'center';
    g.fillStyle = 'rgba(20,12,34,0.55)';
    var w = g.measureText(text).width;
    g.fillRect(px(x) - w / 2 - 6, pz(z) - 15, w + 12, 24);
    g.fillStyle = color || '#fff3d6';
    g.fillText(text, px(x), pz(z) + 3);
  }
  label('AURORA PEAK', -300, -330, '#dfeaff');
  label('SAFFRON FIELDS', -330, 330, '#ffe2a8');
  label('Saffron Village', -292, 66, '#fff3d6', 18);
  label('THE MARSH', 350, -140, '#bdf3e2');
  label('Tobin\'s Dock', 196, 330, '#d8f2ff', 17);
  label('Lighthouse', 472, 420, '#ffe9b0', 17);
  label('Oil Depot', -398, 382, '#ffd9a8', 16);
  g.font = 'italic 20px Georgia, serif'; g.fillStyle = 'rgba(230,248,255,0.9)';
  g.fillText('the southern sea', px(120), pz(540));

  // Beacons: lit ones glow gold, dark ones sit grey.
  var P = SV.PLACES;
  [P.beacon1, P.beacon2, P.beacon3, P.peak].forEach(function (b, i) {
    var lit = G.beacons[i] && G.beacons[i].lit;
    if (lit) {
      var rg = g.createRadialGradient(px(b.x), pz(b.z), 2, px(b.x), pz(b.z), 34);
      rg.addColorStop(0, 'rgba(255,214,120,0.95)'); rg.addColorStop(1, 'rgba(255,214,120,0)');
      g.fillStyle = rg;
      g.beginPath(); g.arc(px(b.x), pz(b.z), 34, 0, 6.29); g.fill();
    }
    g.save();
    g.translate(px(b.x), pz(b.z)); g.rotate(Math.PI / 4);
    g.fillStyle = lit ? '#ffd166' : '#5a6270';
    g.strokeStyle = '#fff3d6'; g.lineWidth = 2;
    g.fillRect(-9, -9, 18, 18); g.strokeRect(-9, -9, 18, 18);
    g.restore();
  });
  // Mirrors.
  P.mirrors.forEach(function (m) {
    g.fillStyle = '#cfe2f2';
    g.beginPath(); g.arc(px(m.x), pz(m.z), 6, 0, 6.29); g.fill();
    g.strokeStyle = '#b8863a'; g.lineWidth = 2; g.stroke();
  });
  // Objective ring.
  var obj = SV.objective(G);
  g.strokeStyle = '#ffd166'; g.lineWidth = 3;
  g.beginPath(); g.arc(px(obj.x), pz(obj.z), 17, 0, 6.29); g.stroke();
  g.beginPath(); g.arc(px(obj.x), pz(obj.z), 23, 0, 6.29);
  g.strokeStyle = 'rgba(255,209,102,0.45)'; g.stroke();

  // Player arrow.
  g.save();
  g.translate(px(G.player.x), pz(G.player.z));
  g.rotate(-G.player.heading);
  g.fillStyle = '#ffffff'; g.strokeStyle = '#2a1a3e'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(0, -13); g.lineTo(8, 10); g.lineTo(0, 5); g.lineTo(-8, 10);
  g.closePath(); g.fill(); g.stroke();
  g.restore();

  // Compass + title.
  g.fillStyle = 'rgba(24,16,38,0.8)';
  g.beginPath(); g.arc(W - 44, 44, 30, 0, 6.29); g.fill();
  g.fillStyle = '#ffd166'; g.font = 'bold 22px Georgia, serif'; g.textAlign = 'center';
  g.fillText('N', W - 44, 36);
  g.beginPath(); g.moveTo(W - 44, 42); g.lineTo(W - 38, 60); g.lineTo(W - 50, 60);
  g.closePath(); g.fill();
  g.font = 'bold 26px Georgia, serif'; g.textAlign = 'left';
  g.fillStyle = 'rgba(20,12,34,0.6)'; g.fillRect(14, 12, 252, 38);
  g.fillStyle = '#ffe9c4'; g.fillText('Saffron Vale', 26, 40);

  this.el.questlog.innerHTML = SV.questLogHtml(G);
};

// Small live minimap: region tint, beacons, objective, player arrow.
SV.Hud.prototype.drawMinimap = function (G) {
  var cv = this.el.minimap, g = cv.getContext('2d');
  var W = cv.width, H = cv.height;
  var px = function (x) { return (x + 640) / 1280 * W; };
  var pz = function (z) { return (z + 640) / 1280 * H; };
  var mgrad = g.createLinearGradient(0, 0, W, H);
  mgrad.addColorStop(0, '#6da356'); mgrad.addColorStop(1, '#4d8a52');
  g.fillStyle = mgrad; g.fillRect(0, 0, W, H);
  // Soft region tints instead of flat placeholder discs.
  function mtint(x, z, r, color) {
    var rg = g.createRadialGradient(px(x), pz(z), 2, px(x), pz(z), r);
    rg.addColorStop(0, color); rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg;
    g.beginPath(); g.arc(px(x), pz(z), r, 0, 6.29); g.fill();
  }
  mtint(-320, 270, 30, 'rgba(242,132,28,0.9)');      // saffron fields
  mtint(350, -260, 32, 'rgba(38,104,96,0.95)');      // marsh
  mtint(-300, -428, 32, 'rgba(232,240,252,0.95)');   // snow peak
  mtint(90, 40, 34, 'rgba(140,196,104,0.5)');        // meadows
  // Sea with a wavy shoreline, matching the full map.
  g.fillStyle = '#2a7fa8';
  g.beginPath(); g.moveTo(0, pz(430));
  for (var msx = -640; msx <= 640; msx += 80) {
    g.lineTo(px(msx), pz(430 - Math.max(0, msx - 60) * 0.42 + Math.sin(msx * 0.02) * 16));
  }
  g.lineTo(W, H); g.lineTo(0, H); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(240,250,255,0.7)'; g.lineWidth = 1.2; g.stroke();
  // Roads, same routes as the painted map.
  g.strokeStyle = 'rgba(232,211,160,0.95)'; g.lineWidth = 1.6; g.lineCap = 'round';
  [[[-398, 338], [-340, 282], [-282, 216], [-228, 168], [-180, 120], [-158, 96]],
   [[-215, 150], [-110, 206], [10, 282], [120, 338], [196, 372]],
   [[-180, 120], [-60, 30], [70, -52], [196, -118], [252, -186]],
   [[206, -128], [60, -210], [-90, -292], [-210, -368], [-300, -428]]].forEach(function (road) {
    g.beginPath();
    road.forEach(function (p, i) { i ? g.lineTo(px(p[0]), pz(p[1])) : g.moveTo(px(p[0]), pz(p[1])); });
    g.stroke();
  });
  // Village rooftops.
  g.fillStyle = '#b8563a';
  [[-248, 118], [-226, 104], [-196, 116], [-252, 152], [-228, 196], [-192, 190]].forEach(function (p) {
    g.fillRect(px(p[0]) - 1.6, pz(p[1]) - 1.6, 3.2, 3.2);
  });
  var P = SV.PLACES;
  [P.beacon1, P.beacon2, P.beacon3, P.peak].forEach(function (b, i) {
    g.save(); g.translate(px(b.x), pz(b.z)); g.rotate(Math.PI / 4);
    g.fillStyle = G.beacons[i] && G.beacons[i].lit ? '#ffd166' : '#454e5c';
    g.fillRect(-4, -4, 8, 8); g.restore();
  });
  var obj = SV.objective(G);
  g.strokeStyle = '#ffd166'; g.lineWidth = 2;
  g.beginPath(); g.arc(px(obj.x), pz(obj.z), 7, 0, 6.29); g.stroke();
  g.save();
  g.translate(px(G.player.x), pz(G.player.z));
  g.rotate(-G.player.heading);
  g.fillStyle = '#fff';
  g.beginPath(); g.moveTo(0, -7); g.lineTo(4.5, 5); g.lineTo(-4.5, 5); g.closePath(); g.fill();
  g.restore();
  g.fillStyle = '#ffe9c4'; g.font = 'bold 13px Georgia, serif'; g.textAlign = 'center';
  g.fillText('N', W - 12, 16);
};
