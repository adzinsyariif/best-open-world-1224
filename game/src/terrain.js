// Terrain painter: the whole vale is painted once onto an offscreen canvas at
// half scale, then blitted per frame. The minimap reuses the same painting,
// so the map always matches the world the player is crossing.
import { WORLD, ROADS, RIVER, LAKE, PEAK, LANDMARKS, coastLineY, elevation, makeRng, clamp } from './world-data.js';

export const PAINT_SCALE = 0.5;
const S = PAINT_SCALE;

function pathThrough(ctx, pts) {
  ctx.beginPath(); ctx.moveTo(pts[0][0] * S, pts[0][1] * S);
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i][0] + pts[i + 1][0]) / 2 * S, my = (pts[i][1] + pts[i + 1][1]) / 2 * S;
    ctx.quadraticCurveTo(pts[i][0] * S, pts[i][1] * S, mx, my);
  }
  ctx.lineTo(pts[pts.length - 1][0] * S, pts[pts.length - 1][1] * S);
}
function blob(ctx, x, y, rx, ry, color, alpha = 1) {
  ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = color;
  ctx.beginPath(); ctx.ellipse(x * S, y * S, rx * S, ry * S, 0, 0, 6.284); ctx.fill(); ctx.restore();
}

export function paintTerrain(seed = 1) {
  const cv = document.createElement('canvas');
  cv.width = WORLD.w * S; cv.height = WORLD.h * S;
  const ctx = cv.getContext('2d'), rng = makeRng(seed + 77);

  // Base meadow with a north-cool to south-warm gradient.
  const base = ctx.createLinearGradient(0, 0, 0, cv.height);
  base.addColorStop(0, '#5d8a52'); base.addColorStop(0.45, '#79a75c');
  base.addColorStop(0.8, '#93b464'); base.addColorStop(1, '#a8ba6d');
  ctx.fillStyle = base; ctx.fillRect(0, 0, cv.width, cv.height);

  // Painterly grass patches and dry clearings.
  const patchCols = ['#6f9d55', '#86b364', '#9cbb6a', '#7aa85e', '#a9bd72', '#679352'];
  for (let i = 0; i < 2600; i++) {
    const x = rng() * WORLD.w, y = rng() * WORLD.h;
    if (elevation(x, y) > 0.75) continue;
    blob(ctx, x, y, 26 + rng() * 90, 14 + rng() * 44, patchCols[Math.floor(rng() * patchCols.length)], 0.35 + rng() * 0.4);
  }
  // Forest floor under Pinewatch and the north ridge.
  for (let i = 0; i < 420; i++) {
    const x = 620 + (rng() - 0.5) * 1250, y = 520 + (rng() - 0.5) * 880;
    blob(ctx, x, y, 40 + rng() * 80, 24 + rng() * 46, rng() < 0.5 ? '#476f45' : '#527a4a', 0.5);
  }
  for (let i = 0; i < 260; i++) blob(ctx, rng() * WORLD.w, rng() * 620, 46 + rng() * 90, 26 + rng() * 50, '#557f4e', 0.4);

  // Amber wheat fields and orchard rows near the mill and coast.
  const fields = [[820,1010,300,170,-0.2],[1230,950,260,150,0.15],[700,1500,280,180,0.1],
    [1720,1900,320,170,-0.12],[2050,620,300,160,0.2],[420,1250,240,150,-0.3]];
  for (const [x, y, w, h, rot] of fields) {
    ctx.save(); ctx.translate(x * S, y * S); ctx.rotate(rot);
    ctx.fillStyle = '#d9a94e'; ctx.fillRect(-w / 2 * S, -h / 2 * S, w * S, h * S);
    ctx.strokeStyle = 'rgba(146,102,32,.55)'; ctx.lineWidth = 2;
    for (let lx = -w / 2; lx < w / 2; lx += 22) { ctx.beginPath(); ctx.moveTo(lx * S, -h / 2 * S); ctx.lineTo(lx * S, h / 2 * S); ctx.stroke(); }
    ctx.strokeStyle = '#8a6420'; ctx.lineWidth = 3; ctx.strokeRect(-w / 2 * S, -h / 2 * S, w * S, h * S);
    ctx.restore();
  }
  ctx.save(); ctx.translate(1250 * S, 2050 * S); ctx.rotate(0.08);
  ctx.fillStyle = '#7fae57'; ctx.fillRect(-210 * S, -150 * S, 420 * S, 300 * S);
  ctx.strokeStyle = 'rgba(70,110,50,.6)'; ctx.lineWidth = 3;
  for (let lx = -200; lx <= 200; lx += 40) { ctx.beginPath(); ctx.moveTo(lx * S, -150 * S); ctx.lineTo(lx * S, 150 * S); ctx.stroke(); }
  ctx.restore();

  // Frostcap: rocky cone, shaded facets, snow cap, scree apron.
  for (let ring = 9; ring >= 1; ring--) {
    const r = PEAK.r * ring / 9, t = ring / 9;
    const col = t > 0.72 ? '#7d8b74' : t > 0.45 ? '#8b9078' : t > 0.25 ? '#9aa0a4' : '#eef3f6';
    ctx.fillStyle = col; ctx.beginPath();
    for (let a = 0; a <= 6.284; a += 0.22) {
      const wob = 1 + 0.16 * Math.sin(a * 5 + ring * 1.7) + 0.08 * Math.sin(a * 11 + ring);
      const px = (PEAK.x + Math.cos(a) * r * wob) * S, py = (PEAK.y + Math.sin(a) * r * 0.86 * wob) * S;
      a === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(90,105,120,.5)'; ctx.lineWidth = 2.5;
  for (let i = 0; i < 14; i++) {
    const a = rng() * 6.28;
    ctx.beginPath(); ctx.moveTo(PEAK.x * S, PEAK.y * S);
    ctx.lineTo((PEAK.x + Math.cos(a) * PEAK.r * 0.62) * S, (PEAK.y + Math.sin(a) * PEAK.r * 0.54) * S); ctx.stroke();
  }
  // Tower hill: warm knoll so the landmark reads from far away.
  blob(ctx, 1500, 1420, 430, 330, '#8fb464', 0.8); blob(ctx, 1500, 1420, 280, 210, '#a4bf6c', 0.8);
  blob(ctx, 1500, 1420, 150, 112, '#b7c977', 0.9);

  // Sea and sandy coast.
  ctx.beginPath(); ctx.moveTo(0, WORLD.h * S);
  for (let x = 0; x <= WORLD.w; x += 60) ctx.lineTo(x * S, (coastLineY(x) + 26) * S);
  ctx.lineTo(WORLD.w * S, WORLD.h * S); ctx.closePath();
  const sea = ctx.createLinearGradient(0, 2100 * S, 0, WORLD.h * S);
  sea.addColorStop(0, '#57b8c4'); sea.addColorStop(0.35, '#2f93b8'); sea.addColorStop(1, '#1d6f9e');
  ctx.fillStyle = sea; ctx.fill();
  ctx.beginPath();
  for (let x = 0; x <= WORLD.w; x += 60) { const y = coastLineY(x); x === 0 ? ctx.moveTo(x * S, y * S) : ctx.lineTo(x * S, y * S); }
  ctx.strokeStyle = '#ecd9a0'; ctx.lineWidth = 30 * S * 2; ctx.lineCap = 'round'; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 3;
  for (let i = 0; i < 90; i++) {
    const x = rng() * WORLD.w, y = coastLineY(x) + 50 + rng() * 190;
    ctx.beginPath(); ctx.arc(x * S, y * S, (10 + rng() * 26) * S, 3.4, 6.0); ctx.stroke();
  }

  // River and Mirror Lake, with pale banks.
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  pathThrough(ctx, RIVER); ctx.strokeStyle = '#e4d29a'; ctx.lineWidth = 118 * S; ctx.stroke();
  pathThrough(ctx, RIVER); ctx.strokeStyle = '#4fa8c8'; ctx.lineWidth = 92 * S; ctx.stroke();
  pathThrough(ctx, RIVER); ctx.strokeStyle = '#79c6dc'; ctx.lineWidth = 46 * S; ctx.stroke();
  blob(ctx, LAKE.x, LAKE.y, LAKE.rx + 34, LAKE.ry + 30, '#e4d29a');
  const lakeGrad = ctx.createRadialGradient((LAKE.x - 120) * S, (LAKE.y - 90) * S, 40, LAKE.x * S, LAKE.y * S, LAKE.rx * S);
  lakeGrad.addColorStop(0, '#8fd4e2'); lakeGrad.addColorStop(0.6, '#4fa8c8'); lakeGrad.addColorStop(1, '#2f86b4');
  ctx.fillStyle = lakeGrad; ctx.beginPath(); ctx.ellipse(LAKE.x * S, LAKE.y * S, LAKE.rx * S, LAKE.ry * S, 0, 0, 6.284); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.65)'; ctx.lineWidth = 2.5;
  for (let i = 0; i < 46; i++) {
    const a = rng() * 6.28, rr = Math.sqrt(rng()) * 0.85;
    const x = LAKE.x + Math.cos(a) * LAKE.rx * rr, y = LAKE.y + Math.sin(a) * LAKE.ry * rr;
    ctx.beginPath(); ctx.moveTo((x - 22) * S, y * S); ctx.lineTo((x + 22 + rng() * 30) * S, y * S); ctx.stroke();
  }
  // Shrine islet in the lake.
  blob(ctx, LAKE.x, LAKE.y, 92, 66, '#a9bd72'); blob(ctx, LAKE.x, LAKE.y, 62, 44, '#c2cd84');

  // Dirt roads: dark edge, pale tread, wheel ruts, centre dashes on the main loop.
  for (const road of ROADS) {
    pathThrough(ctx, road); ctx.strokeStyle = '#9a7a4a'; ctx.lineWidth = 54 * S; ctx.stroke();
    pathThrough(ctx, road); ctx.strokeStyle = '#dcbf8a'; ctx.lineWidth = 42 * S; ctx.stroke();
    pathThrough(ctx, road); ctx.strokeStyle = 'rgba(160,124,72,.65)'; ctx.lineWidth = 5 * S;
    ctx.setLineDash([26 * S, 30 * S]); ctx.stroke(); ctx.setLineDash([]);
  }
  // Reed Bridge planks over the river crossing.
  ctx.save(); ctx.translate(2020 * S, 1120 * S); ctx.rotate(0.72);
  ctx.fillStyle = '#8a5a34'; ctx.fillRect(-95 * S, -34 * S, 190 * S, 68 * S);
  ctx.fillStyle = '#a87344';
  for (let i = -8; i <= 8; i++) ctx.fillRect((i * 11 - 4) * S, -32 * S, 8 * S, 64 * S);
  ctx.fillStyle = '#6e4525'; ctx.fillRect(-95 * S, -38 * S, 190 * S, 7 * S); ctx.fillRect(-95 * S, 31 * S, 190 * S, 7 * S);
  ctx.restore();
  // Village plaza and landmark aprons.
  blob(ctx, 520, 2050, 215, 160, '#e0c48e', 0.95); blob(ctx, 1500, 1420, 120, 92, '#e0c48e', 0.9);
  blob(ctx, 980, 820, 130, 96, '#e0c48e', 0.85); blob(ctx, 2980, 1980, 190, 140, '#cfc39a', 0.9);

  // Soft vignette of darker grass at the world rim so edges read as "vale wall".
  const rim = ctx.createRadialGradient(cv.width / 2, cv.height / 2, cv.height * 0.42, cv.width / 2, cv.height / 2, cv.width * 0.62);
  rim.addColorStop(0, 'rgba(30,60,40,0)'); rim.addColorStop(1, 'rgba(30,60,40,.34)');
  ctx.fillStyle = rim; ctx.fillRect(0, 0, cv.width, cv.height);
  return cv;
}

// Draw the visible slice of the painted vale.
export function drawTerrain(ctx, paint, cam, viewW, viewH) {
  const sx = clamp((cam.x - viewW / 2 / cam.zoom) * S, 0, paint.width - 1);
  const sy = clamp((cam.y - viewH / 2 / cam.zoom) * S, 0, paint.height - 1);
  const sw = Math.min(paint.width - sx, viewW / cam.zoom * S), sh = Math.min(paint.height - sy, viewH / cam.zoom * S);
  const dx = (sx / S - (cam.x - viewW / 2 / cam.zoom)) * cam.zoom;
  const dy = (sy / S - (cam.y - viewH / 2 / cam.zoom)) * cam.zoom;
  ctx.fillStyle = '#3f6d4e'; ctx.fillRect(0, 0, viewW, viewH);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(paint, sx, sy, sw, sh, dx, dy, sw / S * cam.zoom, sh / S * cam.zoom);
}

export { LANDMARKS };
