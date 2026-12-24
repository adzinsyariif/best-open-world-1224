// Billboard sprites for the pseudo-3D vale: every landmark has its own silhouette
// (lantern tower, ember mill, stone arch, broken pillars, snow beacon) so the
// horizon reads as places, not labels. All shapes are drawn in code, no images.
const TAU = Math.PI * 2;
function shadow(ctx, x, y, w) {
  ctx.save(); ctx.fillStyle = 'rgba(30,50,35,.30)';
  ctx.beginPath(); ctx.ellipse(x, y, w, w * 0.22, 0, 0, TAU); ctx.fill(); ctx.restore();
}
function poly(ctx, pts, color) {
  ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath(); ctx.fill();
}

// Each painter receives (ctx, x, groundY, scale, time, extra); scale = px per world unit.
export function drawTree(ctx, x, y, s, t, tree) {
  const h = (tree.pine ? 118 : 96) * tree.s * s, w = h * 0.52;
  if (h < 4) return;
  shadow(ctx, x, y, w * 0.55);
  ctx.fillStyle = '#6b4a2e'; ctx.fillRect(x - h * 0.035, y - h * 0.34, h * 0.07, h * 0.34);
  const sway = Math.sin(t * 1.3 + tree.sway) * h * 0.012;
  if (tree.pine) {
    const greens = ['#2e5d43', '#37704e', '#41835a'];
    for (let i = 0; i < 3; i++) {
      const ty = y - h * (0.28 + i * 0.24), tw = w * (1 - i * 0.26);
      poly(ctx, [[x - tw / 2, ty], [x + tw / 2, ty], [x + sway * (i + 1), ty - h * 0.34]], greens[i]);
    }
  } else {
    const cols = tree.orchard ? ['#c98a2e', '#e0a83c', '#f0c04e'] : ['#4d8a4a', '#5da354', '#74b95e'];
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = cols[i];
      ctx.beginPath();
      ctx.ellipse(x + sway + (i - 1) * w * 0.24, y - h * (0.62 + (i === 1 ? 0.16 : 0)), w * 0.34, h * 0.26, 0, 0, TAU);
      ctx.fill();
    }
    if (tree.orchard) { // gold apples
      ctx.fillStyle = '#ffe08a';
      for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(x + Math.sin(i * 2.4 + tree.sway) * w * 0.3, y - h * (0.55 + (i % 3) * 0.14), Math.max(1.2, h * 0.022), 0, TAU); ctx.fill(); }
    }
  }
}

export function drawHouse(ctx, x, y, s, t, house) {
  const w = house.w * s, h = house.h * s;
  if (w < 6) return;
  shadow(ctx, x, y, w * 0.62);
  ctx.fillStyle = '#f2e3c2'; ctx.fillRect(x - w / 2, y - h, w, h);
  ctx.fillStyle = 'rgba(160,120,70,.35)'; ctx.fillRect(x + w * 0.18, y - h, w * 0.32, h);
  const roofs = ['#b5522f', '#8a4a6b', '#2f6f7a'];
  poly(ctx, [[x - w * 0.62, y - h], [x + w * 0.62, y - h], [x + w * 0.34, y - h * 1.62], [x - w * 0.34, y - h * 1.62]], roofs[house.roof]);
  ctx.fillStyle = '#5a3a22'; ctx.fillRect(x - w * 0.09, y - h * 0.52, w * 0.18, h * 0.52);
  ctx.fillStyle = '#ffd873';
  ctx.fillRect(x - w * 0.38, y - h * 0.72, w * 0.17, h * 0.24);
  ctx.fillRect(x + w * 0.22, y - h * 0.72, w * 0.17, h * 0.24);
  // chimney smoke curl
  ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = Math.max(1, w * 0.05); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x + w * 0.3, y - h * 1.55);
  ctx.quadraticCurveTo(x + w * 0.42 + Math.sin(t * 2 + x) * w * 0.05, y - h * 1.95, x + w * 0.34, y - h * 2.25); ctx.stroke();
}

export function drawRock(ctx, x, y, s, t, rock) {
  const w = 44 * rock.s * s, h = w * 0.62;
  if (w < 4) return;
  shadow(ctx, x, y, w * 0.55);
  poly(ctx, [[x - w / 2, y], [x - w * 0.28, y - h], [x + w * 0.16, y - h * 1.12], [x + w / 2, y]], '#8d97a0');
  poly(ctx, [[x - w * 0.28, y - h], [x + w * 0.16, y - h * 1.12], [x + w * 0.1, y]], '#a7b2ba');
}

export function drawShard(ctx, x, y, s, t, shard) {
  const bob = Math.sin(t * 2.4 + shard.phase) * 6 * s, h = 34 * s, cy = y - 30 * s + bob;
  const glow = ctx.createRadialGradient(x, cy, 1, x, cy, h * 1.5);
  glow.addColorStop(0, 'rgba(255,214,110,.85)'); glow.addColorStop(1, 'rgba(255,214,110,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, cy, h * 1.5, 0, TAU); ctx.fill();
  poly(ctx, [[x, cy - h / 2], [x + h * 0.3, cy], [x, cy + h / 2], [x - h * 0.3, cy]], '#ffcf5e');
  poly(ctx, [[x, cy - h / 2], [x + h * 0.3, cy], [x, cy]], '#ffe9a8');
}

// The Lantern Tower: tapered stone shaft, gallery, and a great amber lantern
// whose beam sweeps the vale. The biggest silhouette on the horizon.
export function drawTower(ctx, x, y, s, t, lit) {
  const h = 300 * s, w = 74 * s;
  shadow(ctx, x, y, w * 1.15);
  poly(ctx, [[x - w / 2, y], [x - w * 0.34, y - h * 0.78], [x + w * 0.34, y - h * 0.78], [x + w / 2, y]], '#c9b18c');
  poly(ctx, [[x, y], [x, y - h * 0.78], [x + w * 0.34, y - h * 0.78], [x + w / 2, y]], '#b39a72');
  ctx.strokeStyle = 'rgba(110,86,54,.5)'; ctx.lineWidth = Math.max(1, 2.2 * s);
  for (let i = 1; i < 6; i++) {
    const yy = y - h * 0.78 * i / 6, ww = w * (0.5 - 0.16 * i / 6);
    ctx.beginPath(); ctx.moveTo(x - ww, yy); ctx.lineTo(x + ww, yy); ctx.stroke();
  }
  // spiral windows
  ctx.fillStyle = lit ? '#ffe08a' : '#4a5a66';
  for (let i = 0; i < 5; i++) {
    const yy = y - h * (0.16 + i * 0.14), xx = x + Math.sin(i * 1.9) * w * 0.2;
    ctx.fillRect(xx - 4 * s, yy - 8 * s, 8 * s, 16 * s);
  }
  // gallery + lantern room + cap
  ctx.fillStyle = '#7a4a2a'; ctx.fillRect(x - w * 0.52, y - h * 0.84, w * 1.04, h * 0.06);
  const lampY = y - h * 0.93;
  if (lit) {
    const glow = ctx.createRadialGradient(x, lampY, 2, x, lampY, h * 0.42);
    glow.addColorStop(0, 'rgba(255,205,90,.95)'); glow.addColorStop(0.25, 'rgba(255,180,70,.45)'); glow.addColorStop(1, 'rgba(255,180,70,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, lampY, h * 0.42, 0, TAU); ctx.fill();
    // sweeping beam
    const ba = Math.sin(t * 0.35) * 0.9;
    ctx.save(); ctx.translate(x, lampY); ctx.rotate(ba);
    const beam = ctx.createLinearGradient(0, 0, h * 1.5, 0);
    beam.addColorStop(0, 'rgba(255,220,130,.5)'); beam.addColorStop(1, 'rgba(255,220,130,0)');
    ctx.fillStyle = beam;
    poly(ctx, [[0, -h * 0.03], [h * 1.5, -h * 0.16], [h * 1.5, h * 0.16], [0, h * 0.03]], beam);
    ctx.restore();
  }
  ctx.fillStyle = lit ? '#ffd873' : '#9fc4d4';
  ctx.fillRect(x - w * 0.3, y - h * 1.0, w * 0.6, h * 0.16);
  ctx.strokeStyle = '#5a3a22'; ctx.lineWidth = Math.max(1, 3 * s);
  ctx.strokeRect(x - w * 0.3, y - h * 1.0, w * 0.6, h * 0.16);
  ctx.beginPath(); ctx.moveTo(x, y - h * 1.0); ctx.lineTo(x, y - h * 0.84); ctx.stroke();
  poly(ctx, [[x - w * 0.48, y - h * 1.0], [x + w * 0.48, y - h * 1.0], [x, y - h * 1.22]], '#b5522f');
  // banner
  const wav = Math.sin(t * 3) * 4 * s;
  poly(ctx, [[x + w * 0.34, y - h * 0.8], [x + w * 0.95, y - h * 0.76 + wav], [x + w * 0.34, y - h * 0.66]], '#2f8f83');
}

// Ember Mill: stone roundhouse with four great sails turning in the wind.
export function drawMill(ctx, x, y, s, t, lit) {
  const h = 215 * s, w = 96 * s;
  shadow(ctx, x, y, w * 0.95);
  poly(ctx, [[x - w / 2, y], [x - w * 0.36, y - h * 0.72], [x + w * 0.36, y - h * 0.72], [x + w / 2, y]], '#d8c49a');
  poly(ctx, [[x, y], [x, y - h * 0.72], [x + w * 0.36, y - h * 0.72], [x + w / 2, y]], '#bfa87e');
  poly(ctx, [[x - w * 0.46, y - h * 0.72], [x + w * 0.46, y - h * 0.72], [x, y - h * 0.98]], '#8a4a6b');
  ctx.fillStyle = '#5a3a22'; ctx.fillRect(x - w * 0.1, y - h * 0.3, w * 0.2, h * 0.3);
  ctx.fillStyle = lit ? '#ffe08a' : '#4a5a66'; ctx.fillRect(x - w * 0.32, y - h * 0.55, w * 0.15, h * 0.13);
  ctx.fillRect(x + w * 0.18, y - h * 0.55, w * 0.15, h * 0.13);
  // sails
  const hubY = y - h * 0.86, blade = h * 0.46, ang = t * 0.55;
  ctx.save(); ctx.translate(x, hubY);
  for (let i = 0; i < 4; i++) {
    ctx.save(); ctx.rotate(ang + i * Math.PI / 2);
    ctx.fillStyle = '#f4ead2';
    poly(ctx, [[0, 0], [blade * 0.16, -blade * 0.13], [blade, -blade * 0.15], [blade, blade * 0.04]], '#f4ead2');
    ctx.strokeStyle = '#7a5a34'; ctx.lineWidth = Math.max(1, 3 * s);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(blade, -blade * 0.07); ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = '#5a3a22'; ctx.beginPath(); ctx.arc(0, 0, Math.max(2, 9 * s), 0, TAU); ctx.fill();
  ctx.restore();
}

// Mirror Lake shrine: a pale stone arch on its islet, bell hanging in the middle.
export function drawArch(ctx, x, y, s, t, lit) {
  const h = 150 * s, w = 150 * s;
  shadow(ctx, x, y, w * 0.6);
  ctx.fillStyle = '#e8e0cc';
  ctx.fillRect(x - w / 2, y - h, w * 0.16, h); ctx.fillRect(x + w / 2 - w * 0.16, y - h, w * 0.16, h);
  ctx.fillStyle = '#cfc2a4';
  ctx.fillRect(x - w / 2 + w * 0.1, y - h, w * 0.06, h); ctx.fillRect(x + w / 2 - w * 0.06, y - h, w * 0.06, h);
  poly(ctx, [[x - w * 0.62, y - h], [x + w * 0.62, y - h], [x + w * 0.4, y - h * 1.22], [x - w * 0.4, y - h * 1.22]], '#b5522f');
  ctx.fillStyle = '#8a5a34'; ctx.fillRect(x - w * 0.62, y - h * 1.02, w * 1.24, h * 0.05);
  ctx.fillRect(x - w * 0.42, y - h * 0.78, w * 0.84, h * 0.045);
  poly(ctx, [[x - w * 0.42, y - h * 0.78], [x - w * 0.2, y - h * 0.78], [x - w * 0.31, y - h * 0.52]], '#2f8f83');
  poly(ctx, [[x + w * 0.42, y - h * 0.78], [x + w * 0.2, y - h * 0.78], [x + w * 0.31, y - h * 0.52]], '#2f8f83');
  // hanging bell, swings gently; glows once rung
  const swing = Math.sin(t * 1.6) * 0.12;
  ctx.save(); ctx.translate(x, y - h * 0.97); ctx.rotate(swing);
  ctx.strokeStyle = '#5a3a22'; ctx.lineWidth = Math.max(1, 3 * s);
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, h * 0.2); ctx.stroke();
  if (lit) {
    const glow = ctx.createRadialGradient(0, h * 0.3, 1, 0, h * 0.3, h * 0.5);
    glow.addColorStop(0, 'rgba(255,214,110,.9)'); glow.addColorStop(1, 'rgba(255,214,110,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, h * 0.3, h * 0.5, 0, TAU); ctx.fill();
  }
  poly(ctx, [[-h * 0.11, h * 0.38], [-h * 0.07, h * 0.2], [h * 0.07, h * 0.2], [h * 0.11, h * 0.38]], lit ? '#ffcf5e' : '#c9a44e');
  ctx.restore();
  // lanterns on the posts
  ctx.fillStyle = lit ? '#ffe08a' : '#e8d9ae';
  ctx.beginPath(); ctx.arc(x - w / 2 + w * 0.08, y - h * 0.82, Math.max(1.5, 7 * s), 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(x + w / 2 - w * 0.08, y - h * 0.82, Math.max(1.5, 7 * s), 0, TAU); ctx.fill();
}

// Sunken Ruins: broken pillars and a fallen lintel, vines over old stone.
export function drawRuins(ctx, x, y, s, t) {
  const h = 170 * s;
  shadow(ctx, x, y, h * 0.85);
  const pillar = (px, ph, broken) => {
    ctx.fillStyle = '#d9d2bc'; ctx.fillRect(px - 13 * s, y - ph, 26 * s, ph);
    ctx.fillStyle = '#bdb294'; ctx.fillRect(px + 4 * s, y - ph, 9 * s, ph);
    ctx.fillStyle = '#e8e0cc'; ctx.fillRect(px - 17 * s, y - ph - 9 * s, 34 * s, 10 * s);
    ctx.fillRect(px - 17 * s, y - 10 * s, 34 * s, 10 * s);
    if (broken) poly(ctx, [[px - 13 * s, y - ph], [px + 13 * s, y - ph - 14 * s], [px + 13 * s, y - ph]], '#cfc6aa');
    ctx.strokeStyle = 'rgba(90,140,70,.8)'; ctx.lineWidth = Math.max(1, 3 * s);
    ctx.beginPath(); ctx.moveTo(px - 10 * s, y); ctx.quadraticCurveTo(px + 14 * s, y - ph * 0.5, px - 6 * s, y - ph * 0.92); ctx.stroke();
  };
  pillar(x - h * 0.62, h * 0.92, false); pillar(x - h * 0.2, h * 0.55, true);
  pillar(x + h * 0.24, h * 0.98, false); pillar(x + h * 0.66, h * 0.7, true);
  ctx.save(); ctx.translate(x + h * 0.02, y - h * 1.04); ctx.rotate(0.045);
  ctx.fillStyle = '#e0d7be'; ctx.fillRect(-h * 0.78, -13 * s, h * 1.56, 26 * s);
  ctx.fillStyle = '#c4b896'; ctx.fillRect(-h * 0.78, 6 * s, h * 1.56, 7 * s);
  ctx.restore();
  // fallen column drum
  ctx.fillStyle = '#cfc6aa'; ctx.beginPath(); ctx.ellipse(x + h * 0.42, y - 12 * s, 30 * s, 13 * s, 0.2, 0, TAU); ctx.fill();
}

// Frostcap beacon: a cairn and flame basket on the summit (mountain is terrain).
export function drawBeacon(ctx, x, y, s, t, lit) {
  const h = 130 * s;
  shadow(ctx, x, y, h * 0.5);
  poly(ctx, [[x - h * 0.34, y], [x - h * 0.14, y - h * 0.55], [x + h * 0.14, y - h * 0.55], [x + h * 0.34, y]], '#7d8b94');
  poly(ctx, [[x - h * 0.2, y - h * 0.4], [x, y - h * 0.72], [x + h * 0.2, y - h * 0.4]], '#93a5ae');
  ctx.strokeStyle = '#4a3a28'; ctx.lineWidth = Math.max(1.5, 5 * s);
  ctx.beginPath(); ctx.moveTo(x - h * 0.16, y - h * 0.98); ctx.lineTo(x + h * 0.16, y - h * 0.98); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x, y - h * 0.7); ctx.lineTo(x, y - h * 0.98); ctx.stroke();
  if (lit) {
    const fl = 1 + Math.sin(t * 9) * 0.14;
    const glow = ctx.createRadialGradient(x, y - h * 1.12, 1, x, y - h * 1.12, h * 0.85);
    glow.addColorStop(0, 'rgba(255,190,80,.95)'); glow.addColorStop(1, 'rgba(255,140,50,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y - h * 1.12, h * 0.85, 0, TAU); ctx.fill();
    poly(ctx, [[x - h * 0.15, y - h * 0.98], [x, y - h * (1.42 * fl)], [x + h * 0.15, y - h * 0.98]], '#ff9a3c');
    poly(ctx, [[x - h * 0.08, y - h * 0.98], [x, y - h * (1.24 * fl)], [x + h * 0.08, y - h * 0.98]], '#ffe08a');
  }
}

// Signpost where roads fork: arms name the next places (drawn as boards).
export function drawSignpost(ctx, x, y, s, t, arms = 3) {
  const h = 74 * s;
  shadow(ctx, x, y, h * 0.3);
  ctx.fillStyle = '#6b4a2e'; ctx.fillRect(x - 3.5 * s, y - h, 7 * s, h);
  for (let i = 0; i < arms; i++) {
    const dir = i % 2 ? 1 : -1, yy = y - h * (0.92 - i * 0.2);
    poly(ctx, [[x, yy - 8 * s], [x + dir * h * 0.62, yy - 8 * s], [x + dir * h * 0.78, yy], [x + dir * h * 0.62, yy + 8 * s], [x, yy + 8 * s]], i === 1 ? '#2f8f83' : '#a87344');
  }
  ctx.fillStyle = '#ffd873'; ctx.beginPath(); ctx.arc(x, y - h - 5 * s, Math.max(1.5, 6 * s), 0, TAU); ctx.fill();
}

// The courier: teal hooded cloak, amber scarf, parcel pack, swinging stride.
// facing: -1 left, 0 toward camera-ish (back view), 1 right — billboard always
// shows the back three-quarter, legs animate with stridePhase.
export function drawCourier(ctx, x, y, s, t, stride, moving, carrying) {
  const h = 92 * s;
  shadow(ctx, x, y, h * 0.3);
  const bob = moving ? Math.abs(Math.sin(stride)) * h * 0.045 : Math.sin(t * 2) * h * 0.008;
  const base = y - bob;
  const legSwing = moving ? Math.sin(stride) * h * 0.16 : 0;
  ctx.lineCap = 'round';
  // legs + boots
  ctx.strokeStyle = '#4a3a5e'; ctx.lineWidth = h * 0.085;
  ctx.beginPath(); ctx.moveTo(x - h * 0.07, base - h * 0.42); ctx.lineTo(x - h * 0.07 + legSwing, base - h * 0.04); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + h * 0.07, base - h * 0.42); ctx.lineTo(x + h * 0.07 - legSwing, base - h * 0.04); ctx.stroke();
  ctx.fillStyle = '#5a3a22';
  ctx.fillRect(x - h * 0.13 + legSwing, base - h * 0.055, h * 0.15, h * 0.055);
  ctx.fillRect(x + h * 0.01 - legSwing, base - h * 0.055, h * 0.15, h * 0.055);
  // cloak (tapered, hem flares with stride)
  const flare = moving ? Math.abs(Math.cos(stride)) * h * 0.05 : 0;
  poly(ctx, [[x - h * 0.2 - flare, base - h * 0.34], [x - h * 0.15, base - h * 0.8], [x + h * 0.15, base - h * 0.8], [x + h * 0.2 + flare, base - h * 0.34]], '#1f7a72');
  poly(ctx, [[x, base - h * 0.34], [x, base - h * 0.8], [x + h * 0.15, base - h * 0.8], [x + h * 0.2 + flare, base - h * 0.34]], '#18665f');
  // arms swinging opposite the legs
  ctx.strokeStyle = '#1f7a72'; ctx.lineWidth = h * 0.075;
  ctx.beginPath(); ctx.moveTo(x - h * 0.16, base - h * 0.76); ctx.lineTo(x - h * 0.24 - legSwing * 0.7, base - h * 0.46); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + h * 0.16, base - h * 0.76); ctx.lineTo(x + h * 0.24 + legSwing * 0.7, base - h * 0.46); ctx.stroke();
  ctx.fillStyle = '#e8b48c';
  ctx.beginPath(); ctx.arc(x - h * 0.24 - legSwing * 0.7, base - h * 0.44, h * 0.04, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(x + h * 0.24 + legSwing * 0.7, base - h * 0.44, h * 0.04, 0, TAU); ctx.fill();
  // parcel pack on the back
  if (carrying) {
    ctx.fillStyle = '#c98a4e'; ctx.fillRect(x - h * 0.15, base - h * 0.78, h * 0.3, h * 0.3);
    ctx.strokeStyle = '#8a5a2a'; ctx.lineWidth = h * 0.025;
    ctx.strokeRect(x - h * 0.15, base - h * 0.78, h * 0.3, h * 0.3);
    ctx.beginPath(); ctx.moveTo(x, base - h * 0.78); ctx.lineTo(x, base - h * 0.48);
    ctx.moveTo(x - h * 0.15, base - h * 0.63); ctx.lineTo(x + h * 0.15, base - h * 0.63); ctx.stroke();
    ctx.fillStyle = '#fff3d6'; ctx.fillRect(x + h * 0.02, base - h * 0.72, h * 0.1, h * 0.08);
  } else {
    ctx.fillStyle = '#8a5a34'; ctx.fillRect(x - h * 0.13, base - h * 0.76, h * 0.26, h * 0.26);
    ctx.fillStyle = '#a87344'; ctx.fillRect(x - h * 0.13, base - h * 0.76, h * 0.26, h * 0.09);
  }
  // hood + head + scarf tails
  ctx.fillStyle = '#e8b48c'; ctx.beginPath(); ctx.arc(x, base - h * 0.9, h * 0.105, 0, TAU); ctx.fill();
  ctx.fillStyle = '#14524c';
  ctx.beginPath(); ctx.arc(x, base - h * 0.92, h * 0.14, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  poly(ctx, [[x - h * 0.14, base - h * 0.92], [x + h * 0.14, base - h * 0.92], [x + h * 0.17, base - h * 0.78], [x - h * 0.17, base - h * 0.78]], '#14524c');
  const scarfWave = Math.sin(t * 5 + stride) * h * 0.03;
  poly(ctx, [[x - h * 0.1, base - h * 0.8], [x + h * 0.1, base - h * 0.8], [x + h * 0.06, base - h * 0.72], [x - h * 0.06, base - h * 0.72]], '#f0a83c');
  poly(ctx, [[x + h * 0.08, base - h * 0.78], [x + h * 0.2 + scarfWave, base - h * 0.62], [x + h * 0.1, base - h * 0.6]], '#e0952e');
}

// The buggy: orange open-top runabout, roll cage, spare wheel, parcel crate.
// steer leans the front wheels; wheelSpin rotates the hubs.
export function drawBuggy(ctx, x, y, s, t, wheelSpin, lean, occupied) {
  const w = 150 * s, h = 84 * s;
  shadow(ctx, x, y, w * 0.58);
  ctx.save(); ctx.translate(x, y); ctx.rotate(lean * 0.03);
  const wheel = (wx, wy, r) => {
    ctx.fillStyle = '#2b2b30'; ctx.beginPath(); ctx.arc(wx, wy, r, 0, TAU); ctx.fill();
    ctx.fillStyle = '#45454e'; ctx.beginPath(); ctx.arc(wx, wy, r * 0.62, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#c9ccd4'; ctx.lineWidth = Math.max(1, r * 0.16);
    for (let i = 0; i < 3; i++) {
      const a = wheelSpin + i * TAU / 3;
      ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx + Math.cos(a) * r * 0.55, wy + Math.sin(a) * r * 0.55); ctx.stroke();
    }
    ctx.fillStyle = '#f0a83c'; ctx.beginPath(); ctx.arc(wx, wy, r * 0.2, 0, TAU); ctx.fill();
  };
  // body: rear three-quarter view (camera follows behind)
  poly(ctx, [[-w * 0.46, -h * 0.34], [-w * 0.4, -h * 0.66], [w * 0.4, -h * 0.66], [w * 0.46, -h * 0.34], [w * 0.42, -h * 0.16], [-w * 0.42, -h * 0.16]], '#e8762a');
  poly(ctx, [[0, -h * 0.66], [w * 0.4, -h * 0.66], [w * 0.46, -h * 0.34], [w * 0.42, -h * 0.16], [0, -h * 0.16]], '#d1651f');
  ctx.fillStyle = '#f49a4a'; ctx.fillRect(-w * 0.4, -h * 0.7, w * 0.8, h * 0.07);
  // seats + driver hood if occupied
  ctx.fillStyle = '#3a3f4a'; ctx.fillRect(-w * 0.3, -h * 0.86, w * 0.24, h * 0.24); ctx.fillRect(w * 0.07, -h * 0.86, w * 0.24, h * 0.24);
  if (occupied) {
    ctx.fillStyle = '#14524c'; ctx.beginPath(); ctx.arc(-w * 0.18, -h * 1.02, h * 0.17, 0, TAU); ctx.fill();
    poly(ctx, [[-w * 0.3, -h * 0.72], [-w * 0.28, -h * 1.0], [-w * 0.08, -h * 1.0], [-w * 0.06, -h * 0.72]], '#1f7a72');
    poly(ctx, [[-w * 0.26, -h * 0.94], [-w * 0.1, -h * 0.94], [-w * 0.12, -h * 0.86], [-w * 0.24, -h * 0.86]], '#f0a83c');
  }
  // roll cage
  ctx.strokeStyle = '#2b2b30'; ctx.lineWidth = Math.max(1.5, h * 0.055); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-w * 0.38, -h * 0.66); ctx.lineTo(-w * 0.34, -h * 1.24); ctx.lineTo(w * 0.34, -h * 1.24); ctx.lineTo(w * 0.38, -h * 0.66); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-w * 0.34, -h * 1.1); ctx.lineTo(w * 0.36, -h * 1.1); ctx.stroke();
  // spare wheel + crate + lantern on the back
  wheel(0, -h * 0.44, h * 0.21);
  ctx.fillStyle = '#c98a4e'; ctx.fillRect(w * 0.24, -h * 0.58, w * 0.17, h * 0.24);
  ctx.strokeStyle = '#8a5a2a'; ctx.lineWidth = Math.max(1, h * 0.03); ctx.strokeRect(w * 0.24, -h * 0.58, w * 0.17, h * 0.24);
  ctx.fillStyle = '#ffd873'; ctx.beginPath(); ctx.arc(-w * 0.4, -h * 0.5, h * 0.07, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(w * 0.4, -h * 0.5, h * 0.07, 0, TAU); ctx.fill();
  // wheels (rear pair big, front pair peeking)
  wheel(-w * 0.44, -h * 0.2, h * 0.24); wheel(w * 0.44, -h * 0.2, h * 0.24);
  wheel(-w * 0.36, -h * 0.12, h * 0.15); wheel(w * 0.36, -h * 0.12, h * 0.15);
  ctx.restore();
}

// Ambient life: deer, sheep, villagers, gulls — simple silhouettes with gait.
export function drawDeer(ctx, x, y, s, t, phase, fleeing) {
  const h = 62 * s, run = fleeing ? 1 : 0.25;
  shadow(ctx, x, y, h * 0.42);
  ctx.strokeStyle = '#8a5f3a'; ctx.lineCap = 'round'; ctx.lineWidth = h * 0.07;
  for (let i = 0; i < 4; i++) {
    const lx = x + (i % 2 ? h * 0.3 : -h * 0.3), sw = Math.sin(t * (fleeing ? 11 : 3) + phase + i * 1.7) * h * 0.14 * run;
    ctx.beginPath(); ctx.moveTo(lx, y - h * 0.52); ctx.lineTo(lx + sw, y); ctx.stroke();
  }
  ctx.fillStyle = '#a87344'; ctx.beginPath(); ctx.ellipse(x, y - h * 0.62, h * 0.46, h * 0.24, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#f2e3c2'; ctx.beginPath(); ctx.ellipse(x - h * 0.42, y - h * 0.66, h * 0.1, h * 0.13, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#a87344'; ctx.lineWidth = h * 0.13;
  ctx.beginPath(); ctx.moveTo(x + h * 0.36, y - h * 0.7); ctx.lineTo(x + h * 0.55, y - h * 1.02); ctx.stroke();
  ctx.fillStyle = '#b57f4e'; ctx.beginPath(); ctx.ellipse(x + h * 0.62, y - h * 1.06, h * 0.16, h * 0.11, 0.4, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#6b4a2e'; ctx.lineWidth = h * 0.035;
  for (const d of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(x + h * 0.56, y - h * 1.14);
    ctx.lineTo(x + h * (0.5 + d * 0.1), y - h * 1.42);
    ctx.moveTo(x + h * (0.53 + d * 0.05), y - h * 1.3); ctx.lineTo(x + h * (0.44 + d * 0.14), y - h * 1.4); ctx.stroke();
  }
}
export function drawSheep(ctx, x, y, s, t, phase) {
  const h = 44 * s;
  shadow(ctx, x, y, h * 0.5);
  ctx.strokeStyle = '#4a3a30'; ctx.lineWidth = h * 0.08; ctx.lineCap = 'round';
  for (const dx of [-0.28, 0.28]) { ctx.beginPath(); ctx.moveTo(x + h * dx, y - h * 0.34); ctx.lineTo(x + h * dx, y); ctx.stroke(); }
  ctx.fillStyle = '#e9e0ca';
  ctx.beginPath(); ctx.ellipse(x, y - h * 0.52, h * 0.52, h * 0.3, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#f7f2e4';
  for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(x + (i - 2.5) * h * 0.17, y - h * (0.62 + (i % 2) * 0.13), h * 0.19, 0, TAU); ctx.fill(); }
  const graze = Math.sin(t * 0.7 + phase) > 0.2;
  ctx.fillStyle = '#4a3a30';
  ctx.beginPath(); ctx.ellipse(x + h * 0.56, y - h * (graze ? 0.28 : 0.56), h * 0.17, h * 0.12, graze ? 0.7 : 0.2, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x + h * 0.48, y - h * (graze ? 0.4 : 0.68), h * 0.09, h * 0.05, -0.6, 0, TAU); ctx.fill();
}
export function drawVillager(ctx, x, y, s, t, phase, hue) {
  const h = 86 * s, stride = t * 5 + phase;
  shadow(ctx, x, y, h * 0.28);
  ctx.strokeStyle = '#4a3a4e'; ctx.lineWidth = h * 0.08; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y - h * 0.42); ctx.lineTo(x + Math.sin(stride) * h * 0.13, y); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x, y - h * 0.42); ctx.lineTo(x - Math.sin(stride) * h * 0.13, y); ctx.stroke();
  const coats = ['#b5522f', '#2f6f7a', '#8a4a6b', '#c98a2e'];
  poly(ctx, [[x - h * 0.17, y - h * 0.36], [x - h * 0.13, y - h * 0.8], [x + h * 0.13, y - h * 0.8], [x + h * 0.17, y - h * 0.36]], coats[hue % 4]);
  ctx.fillStyle = '#e8b48c'; ctx.beginPath(); ctx.arc(x, y - h * 0.9, h * 0.1, 0, TAU); ctx.fill();
  ctx.fillStyle = '#e8d9ae'; ctx.beginPath(); ctx.ellipse(x, y - h * 0.97, h * 0.17, h * 0.05, 0, 0, TAU); ctx.fill();
}
export function drawBird(ctx, x, y, s, t, phase) {
  const flap = Math.sin(t * 7 + phase) * 0.55, w = 34 * s;
  ctx.strokeStyle = 'rgba(40,60,80,.85)'; ctx.lineWidth = Math.max(1.2, 3 * s); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x - w, y + Math.sin(flap) * w * 0.4);
  ctx.quadraticCurveTo(x - w * 0.4, y - w * 0.28, x, y);
  ctx.quadraticCurveTo(x + w * 0.4, y - w * 0.28, x + w, y + Math.sin(flap) * w * 0.4); ctx.stroke();
}
