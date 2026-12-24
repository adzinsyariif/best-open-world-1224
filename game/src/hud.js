// HUD for Saffron Vale: compass strip naming landmarks on the horizon, a
// minimap painted from the same terrain as the world, a full map with shaped
// landmark icons, and big readable objective / banner panels.
import { WORLD, LANDMARKS, ROADS, clamp } from './world-data.js';
import { PAINT_SCALE } from './terrain.js';

export function panel(ctx, x, y, w, h, r = 14) {
  ctx.save();
  ctx.fillStyle = 'rgba(18,34,38,.78)';
  ctx.strokeStyle = 'rgba(255,224,150,.55)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); ctx.stroke();
  ctx.restore();
}
export function text(ctx, str, x, y, size, color = '#fff6e0', align = 'left', weight = 700) {
  ctx.save(); ctx.font = `${weight} ${size}px system-ui, 'Segoe UI', sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 4; ctx.shadowOffsetY = 1;
  ctx.fillStyle = color; ctx.fillText(str, x, y); ctx.restore();
}

// Route choices: the road route (solid amber) vs the straight shortcut
// (dashed white), each labelled with distance so the choice is visible.
export function routeInfo(player, target, routePts) {
  let roadLen = 0, prev = player;
  for (const p of routePts) { roadLen += Math.hypot(p[0] - prev.x, p[1] - prev.y); prev = { x: p[0], y: p[1] }; }
  const direct = Math.hypot(target.x - player.x, target.y - player.y);
  return { roadLen, direct };
}

function drawRouteOnMap(ctx, player, routePts, target, toMap) {
  // shortcut dashed
  ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 2.4; ctx.setLineDash([7, 7]);
  ctx.beginPath(); let [x, y] = toMap(player.x, player.y); ctx.moveTo(x, y);
  [x, y] = toMap(target.x, target.y); ctx.lineTo(x, y); ctx.stroke(); ctx.setLineDash([]);
  // road route solid amber with white casing
  for (const [col, w] of [['rgba(255,255,255,.9)', 5.5], ['#ffb02e', 3.4]]) {
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.beginPath(); [x, y] = toMap(player.x, player.y); ctx.moveTo(x, y);
    for (const p of routePts) { const [qx, qy] = toMap(p[0], p[1]); ctx.lineTo(qx, qy); }
    ctx.stroke();
  }
  ctx.restore();
}

function landmarkIcon(ctx, kind, x, y, s, discovered) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = discovered ? '#ffd873' : 'rgba(230,235,240,.75)';
  ctx.strokeStyle = 'rgba(20,40,45,.8)'; ctx.lineWidth = 1.4;
  const shape = () => {
    ctx.beginPath();
    if (kind === 'tower') { ctx.moveTo(-s * 0.32, s * 0.6); ctx.lineTo(-s * 0.18, -s * 0.35); ctx.lineTo(s * 0.18, -s * 0.35); ctx.lineTo(s * 0.32, s * 0.6); ctx.closePath(); }
    else if (kind === 'peak') { ctx.moveTo(-s * 0.7, s * 0.6); ctx.lineTo(0, -s * 0.7); ctx.lineTo(s * 0.7, s * 0.6); ctx.closePath(); }
    else if (kind === 'mill') { ctx.moveTo(-s * 0.3, s * 0.6); ctx.lineTo(-s * 0.2, -s * 0.1); ctx.lineTo(s * 0.2, -s * 0.1); ctx.lineTo(s * 0.3, s * 0.6); ctx.closePath(); }
    else if (kind === 'lake') { ctx.ellipse(0, 0, s * 0.62, s * 0.42, 0, 0, 6.284); }
    else if (kind === 'ruins') { ctx.rect(-s * 0.55, -s * 0.55, s * 0.24, s * 1.15); ctx.rect(s * 0.3, -s * 0.4, s * 0.24, s * 1.0); ctx.rect(-s * 0.62, -s * 0.72, s * 1.24, s * 0.2); }
    else if (kind === 'bridge') { ctx.arc(0, s * 0.45, s * 0.62, Math.PI, 0); ctx.lineTo(s * 0.62, s * 0.6); ctx.lineTo(-s * 0.62, s * 0.6); ctx.closePath(); }
    else if (kind === 'forest' || kind === 'orchard') { ctx.moveTo(0, -s * 0.72); ctx.lineTo(s * 0.5, s * 0.25); ctx.lineTo(s * 0.16, s * 0.25); ctx.lineTo(s * 0.16, s * 0.62); ctx.lineTo(-s * 0.16, s * 0.62); ctx.lineTo(-s * 0.16, s * 0.25); ctx.lineTo(-s * 0.5, s * 0.25); ctx.closePath(); }
    else { ctx.moveTo(-s * 0.55, s * 0.6); ctx.lineTo(-s * 0.55, -s * 0.05); ctx.lineTo(0, -s * 0.55); ctx.lineTo(s * 0.55, -s * 0.05); ctx.lineTo(s * 0.55, s * 0.6); ctx.closePath(); }
  };
  shape(); ctx.fill(); ctx.stroke();
  if (kind === 'mill') { // sails cross
    ctx.strokeStyle = discovered ? '#ffd873' : 'rgba(230,235,240,.85)'; ctx.lineWidth = 2.6;
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + 0.6;
      ctx.beginPath(); ctx.moveTo(0, -s * 0.32); ctx.lineTo(Math.cos(a) * s * 0.62, -s * 0.32 + Math.sin(a) * s * 0.62); ctx.stroke();
    }
  }
  if (kind === 'peak') { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(-s * 0.22, -s * 0.28); ctx.lineTo(0, -s * 0.7); ctx.lineTo(s * 0.22, -s * 0.28); ctx.lineTo(s * 0.08, -s * 0.18); ctx.lineTo(0, -s * 0.3); ctx.lineTo(-s * 0.08, -s * 0.18); ctx.closePath(); ctx.fill(); }
  ctx.restore();
}

export function drawMinimap(ctx, paint, game, x, y, size) {
  const view = 1500; // world units across the minimap window
  panel(ctx, x - 6, y - 6, size + 12, size + 12, 16);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, size, size, 12); ctx.clip();
  const sx = clamp((game.player.x - view / 2) * PAINT_SCALE, 0, paint.width - view * PAINT_SCALE);
  const sy = clamp((game.player.y - view / 2) * PAINT_SCALE, 0, paint.height - view * PAINT_SCALE);
  ctx.drawImage(paint, sx, sy, view * PAINT_SCALE, view * PAINT_SCALE, x, y, size, size);
  const originX = sx / PAINT_SCALE, originY = sy / PAINT_SCALE;
  const toMap = (wx, wy) => [x + (wx - originX) / view * size, y + (wy - originY) / view * size];
  if (game.objective) drawRouteOnMap(ctx, game.player, game.routePts, game.objective, toMap);
  for (const l of LANDMARKS) {
    const [lx, ly] = toMap(l.x, l.y);
    if (lx < x - 10 || lx > x + size + 10 || ly < y - 10 || ly > y + size + 10) continue;
    landmarkIcon(ctx, l.kind, lx, ly, 11, game.discovered.has(l.id));
  }
  // objective diamond
  if (game.objective) {
    const [ox, oy] = toMap(game.objective.x, game.objective.y);
    const cx = clamp(ox, x + 14, x + size - 14), cy = clamp(oy, y + 14, y + size - 14);
    ctx.fillStyle = '#ffb02e'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx, cy - 11); ctx.lineTo(cx + 8, cy); ctx.lineTo(cx, cy + 11); ctx.lineTo(cx - 8, cy); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  // player arrow, rotated to heading (map north is up)
  const [px, py] = toMap(game.player.x, game.player.y);
  ctx.save(); ctx.translate(px, py); ctx.rotate(Math.atan2(Math.cos(game.heading), -Math.sin(game.heading)) + Math.PI);
  ctx.fillStyle = '#fff'; ctx.strokeStyle = '#14524c'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(8, 9); ctx.lineTo(0, 4); ctx.lineTo(-8, 9); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.restore();
  text(ctx, 'N', x + size - 14, y + 16, 15, '#fff6e0', 'center', 800);
}

export function drawBigMap(ctx, paint, game, W, H) {
  ctx.save(); ctx.fillStyle = 'rgba(10,24,28,.72)'; ctx.fillRect(0, 0, W, H);
  const mw = Math.min(W * 0.86, (H * 0.82) * WORLD.w / WORLD.h), mh = mw * WORLD.h / WORLD.w;
  const x = (W - mw) / 2, y = (H - mh) / 2 + 18;
  panel(ctx, x - 14, y - 52, mw + 28, mh + 96, 18);
  text(ctx, 'SAFFRON VALE — the Lantern Road', W / 2, y - 30, 27, '#ffe9a8', 'center', 800);
  ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, mw, mh, 12); ctx.clip();
  ctx.drawImage(paint, 0, 0, paint.width, paint.height, x, y, mw, mh);
  const toMap = (wx, wy) => [x + wx / WORLD.w * mw, y + wy / WORLD.h * mh];
  if (game.objective) drawRouteOnMap(ctx, game.player, game.routePts, game.objective, toMap);
  // shards not yet found, as faint sparks
  ctx.fillStyle = 'rgba(255,214,110,.9)';
  for (const sh of game.shards) if (!sh.taken) { const [sx2, sy2] = toMap(sh.x, sh.y); ctx.beginPath(); ctx.arc(sx2, sy2, 3, 0, 6.284); ctx.fill(); }
  for (const l of LANDMARKS) {
    const [lx, ly] = toMap(l.x, l.y), found = game.discovered.has(l.id);
    landmarkIcon(ctx, l.kind, lx, ly, 26, found);
    text(ctx, found ? l.name : '? ? ?', lx, ly + 36, 18, found ? '#fff6e0' : 'rgba(255,246,224,.65)', 'center', 800);
  }
  if (game.objective) {
    const [ox, oy] = toMap(game.objective.x, game.objective.y);
    ctx.fillStyle = '#ffb02e'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(ox, oy - 17); ctx.lineTo(ox + 12, oy); ctx.lineTo(ox, oy + 17); ctx.lineTo(ox - 12, oy); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  const [px, py] = toMap(game.player.x, game.player.y);
  ctx.save(); ctx.translate(px, py); ctx.rotate(Math.atan2(Math.cos(game.heading), -Math.sin(game.heading)) + Math.PI);
  ctx.fillStyle = '#fff'; ctx.strokeStyle = '#14524c'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(0, -17); ctx.lineTo(11, 13); ctx.lineTo(0, 6); ctx.lineTo(-11, 13); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.restore();
  const info = game.objective ? routeInfo(game.player, game.objective, game.routePts) : null;
  const foot = info ? `Road route ${Math.round(info.roadLen / 10)} m  ·  shortcut ${Math.round(info.direct / 10)} m (dashed, rough ground)  ·  M / Esc to close` : 'M / Esc to close';
  text(ctx, foot, W / 2, y + mh + 26, 17, '#ffe9a8', 'center', 700);
  ctx.restore();
}

// Compass strip: cardinal ticks plus named landmarks with distances, so the
// horizon itself becomes the navigation aid.
export function drawCompass(ctx, game, W) {
  const w = Math.min(560, W * 0.44), x = (W - w) / 2, y = 14, h = 44;
  panel(ctx, x, y, w, h, 12);
  const fov = 1.9; // radians shown across the strip
  const rel = a => { let d = a - game.heading; while (d > Math.PI) d -= 6.284; while (d < -Math.PI) d += 6.284; return d; };
  ctx.save(); ctx.beginPath(); ctx.roundRect(x + 4, y + 2, w - 8, h - 4, 10); ctx.clip();
  const cardinals = [[-Math.PI / 2, 'N'], [0, 'E'], [Math.PI / 2, 'S'], [Math.PI, 'W']];
  for (const [a, label] of cardinals) {
    const d = rel(a); if (Math.abs(d) > fov / 2) continue;
    text(ctx, label, x + w / 2 + d / fov * w, y + h / 2, 19, '#ffe9a8', 'center', 800);
  }
  for (let i = -8; i <= 8; i++) {
    const d = i * Math.PI / 16; if (Math.abs(d) > fov / 2) continue;
    ctx.fillStyle = 'rgba(255,246,224,.5)';
    ctx.fillRect(x + w / 2 + d / fov * w - 1, y + h - 12, 2, 7);
  }
  const marks = LANDMARKS.map(l => {
    const dx = l.x - game.player.x, dy = l.y - game.player.y;
    return { l, d: rel(Math.atan2(dy, dx)), distM: Math.round(Math.hypot(dx, dy) / 10),
             isObj: !!(game.objective && game.objective.id === l.id) };
  }).filter(m => Math.abs(m.d) <= fov / 2)
    .sort((a, b) => (b.isObj - a.isObj) || Math.abs(a.d) - Math.abs(b.d));
  const labelled = [];
  for (const m of marks) {
    const lx = x + w / 2 + m.d / fov * w;
    ctx.fillStyle = m.isObj ? '#ffb02e' : 'rgba(255,246,224,.9)';
    ctx.beginPath(); ctx.moveTo(lx, y + 7); ctx.lineTo(lx + 6, y + 16); ctx.lineTo(lx, y + 25); ctx.lineTo(lx - 6, y + 16); ctx.closePath(); ctx.fill();
    // Label only what fits: objective first, then nearest to centre, no collisions.
    if (Math.abs(m.d) < 0.78 && labelled.every(px => Math.abs(px - lx) > 118)) {
      labelled.push(lx);
      text(ctx, `${m.l.name} ${m.distM}m`, lx, y + h - 9, 13.5, m.isObj ? '#ffb02e' : '#fff6e0', 'center', 700);
    }
  }
  ctx.fillStyle = '#ffb02e';
  ctx.beginPath(); ctx.moveTo(x + w / 2 - 7, y + 2); ctx.lineTo(x + w / 2 + 7, y + 2); ctx.lineTo(x + w / 2, y + 11); ctx.closePath(); ctx.fill();
  ctx.restore();
}

export function drawObjectivePanel(ctx, game, x, y) {
  const q = game.quest;
  panel(ctx, x, y, 338, q ? 118 : 84, 16);
  text(ctx, q ? `LANTERN ROAD · ${q.stage} / 4` : 'LANTERN ROAD · COMPLETE', x + 18, y + 24, 14, '#ffcf5e', 'left', 800);
  if (q) {
    text(ctx, q.title, x + 18, y + 52, 20.5, '#fff6e0', 'left', 800);
    const d = Math.round(Math.hypot(game.objective.x - game.player.x, game.objective.y - game.player.y) / 10);
    text(ctx, `${q.hint}  ·  ${d} m`, x + 18, y + 82, 16, '#cfe8dd', 'left', 600);
    // stage pips
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i < q.stage ? '#ffb02e' : 'rgba(255,246,224,.28)';
      ctx.beginPath(); ctx.arc(x + 24 + i * 22, y + 104, 6, 0, 6.284); ctx.fill();
    }
    const info = routeInfo(game.player, game.objective, game.routePts);
    text(ctx, `road ${Math.round(info.roadLen / 10)}m · shortcut ${Math.round(info.direct / 10)}m`, x + 120, y + 104, 13.5, '#ffe9a8', 'left', 700);
  } else {
    text(ctx, 'Every lantern lit. Free roam!', x + 18, y + 54, 19, '#fff6e0', 'left', 700);
  }
}

export function drawBanner(ctx, W, banner, alpha) {
  if (!banner || alpha <= 0) return;
  ctx.save(); ctx.globalAlpha = clamp(alpha, 0, 1);
  const w = Math.min(680, W * 0.72), x = (W - w) / 2, y = 118;
  panel(ctx, x, y, w, 92, 18);
  text(ctx, banner.kicker, W / 2, y + 26, 15, '#ffcf5e', 'center', 800);
  text(ctx, banner.title, W / 2, y + 58, 31, '#fff6e0', 'center', 800);
  ctx.restore();
}

export { ROADS };
