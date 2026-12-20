// Frostline Ferry renderer: one canvas, no assets, no library.
// A pseudo-3D valley (projected river, forest, village, ice strip and
// brass rings) seen through a lit cockpit whose panel is the game:
// one fuel gauge, two burn bars — ENGINE and DE-ICE — draining it.
import { TANK_LITRES } from './world.js';

const F = 900; // focal length in pixels at 1280 wide

function project(s, wx, wy, walt) {
  const dx = wx - s.x, dy = wy - s.y;
  const ch = Math.cos(s.heading), sh = Math.sin(s.heading);
  const fwd = dx * ch + dy * sh;
  const right = dx * sh - dy * ch;
  if (fwd < 25) return null;
  return {
    x: 640 + (right / fwd) * F,
    y: s.horizon - ((walt - s.alt) / fwd) * F,
    fwd, scale: F / fwd,
  };
}
function poly(ctx, pts, fill) {
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function sky(ctx, s, t) {
  const g = ctx.createLinearGradient(0, 0, 0, s.horizon + 60);
  g.addColorStop(0, '#101c3f'); g.addColorStop(0.55, '#2c4470');
  g.addColorStop(0.85, '#7d7fa8'); g.addColorStop(1, '#e8a56b');
  ctx.fillStyle = g; ctx.fillRect(-700, -700, 2680, s.horizon + 760);
  // Stars fading toward the dawn, and a low moon.
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  for (let i = 0; i < 130; i++) {
    const x = ((i * 373.7 - s.heading * 260) % 1700 + 1700) % 1700 - 200;
    const y = (i * 197.3) % 300;
    ctx.globalAlpha = clamp(0.9 - y / 340, 0.08, 0.9);
    ctx.fillRect(x, y, i % 7 === 0 ? 2.4 : 1.4, i % 7 === 0 ? 2.4 : 1.4);
  }
  ctx.globalAlpha = 1;
  const mx = 1030 - Math.sin(s.heading) * 60, my = 92;
  ctx.beginPath(); ctx.arc(mx, my, 27, 0, 7); ctx.fillStyle = '#f4ecd8'; ctx.fill();
  ctx.beginPath(); ctx.arc(mx - 11, my - 6, 23, 0, 7); ctx.fillStyle = '#18264c'; ctx.fill();
  // Dawn glow on the horizon ahead-left.
  const glow = ctx.createRadialGradient(430, s.horizon, 10, 430, s.horizon, 380);
  glow.addColorStop(0, 'rgba(255,176,102,0.34)'); glow.addColorStop(1, 'rgba(255,176,102,0)');
  ctx.fillStyle = glow; ctx.fillRect(-400, 0, 2080, s.horizon + 80);
  void t;
}

function ridge(ctx, s, layer, base, amp, colour, snow) {
  ctx.beginPath(); ctx.moveTo(-500, s.horizon + 4);
  for (let x = -500; x <= 1780; x += 36) {
    const a = (x + s.heading * (300 + layer * 420)) * 0.0042 * (1 + layer * 0.35);
    const h = base + amp * (0.55 + 0.45 * Math.sin(a * 3.1 + layer * 7) * Math.sin(a * 1.37 + 2));
    ctx.lineTo(x, s.horizon - Math.abs(h));
  }
  ctx.lineTo(1780, s.horizon + 4); ctx.closePath();
  ctx.fillStyle = colour; ctx.fill();
  void snow;
}

function ground(ctx, s, route) {
  const g = ctx.createLinearGradient(0, s.horizon, 0, 900);
  g.addColorStop(0, '#93a9c8'); g.addColorStop(0.35, '#b9cadd'); g.addColorStop(1, '#dfe9f5');
  ctx.fillStyle = g; ctx.fillRect(-600, s.horizon, 2480, 900);
  // Frozen river ribbon under the route.
  ctx.lineCap = 'round';
  for (const [w, col] of [[150, 'rgba(140,180,215,0.55)'], [86, 'rgba(190,220,242,0.8)']]) {
    ctx.beginPath(); let pen = false;
    for (const p of route.river) {
      const q = project(s, p.x, p.y, 0);
      if (!q) { pen = false; continue; }
      const width = clamp(w * q.scale, 1, 190);
      ctx.lineWidth = width; ctx.strokeStyle = col;
      if (!pen) { ctx.moveTo(q.x, q.y); pen = true; } else ctx.lineTo(q.x, q.y);
      ctx.stroke(); ctx.beginPath(); ctx.moveTo(q.x, q.y);
    }
  }
  // Snow drift shading: projected patches on a world grid near the plane.
  ctx.fillStyle = 'rgba(110,145,195,0.30)';
  const cell = 700, gx = Math.round(s.x / cell), gy = Math.round(s.y / cell);
  for (let i = -7; i <= 7; i++) for (let j = -7; j <= 7; j++) {
    const wx = (gx + i) * cell + ((i * 131 + j * 57) % 300);
    const wy = (gy + j) * cell + ((i * 71 + j * 149) % 300);
    const q = project(s, wx, wy, 0);
    if (!q || q.fwd > 8000) continue;
    ctx.beginPath();
    ctx.ellipse(q.x, q.y, clamp(240 * q.scale, 2, 320), clamp(46 * q.scale, 1, 60), 0, 0, 7);
    ctx.fill();
  }
}

function strip(ctx, s, route, t) {
  const st = route.strip;
  const fx = Math.cos(st.heading), fy = Math.sin(st.heading);
  const rx = Math.sin(st.heading), ry = -Math.cos(st.heading);
  const corner = (a, b) => project(s, st.x + fx * a + rx * b, st.y + fy * a + ry * b, 0);
  const pts = [corner(-st.length / 2, -st.width / 2), corner(st.length / 2, -st.width / 2),
               corner(st.length / 2, st.width / 2), corner(-st.length / 2, st.width / 2)];
  if (pts.some((p) => !p)) return;
  poly(ctx, pts, '#3f5a7d');
  poly(ctx, pts.map((p) => ({ x: p.x, y: p.y - 1 })), 'rgba(210,228,248,0.35)');
  // Centreline dashes + threshold bars.
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  for (let a = -st.length / 2 + 30; a < st.length / 2; a += 70) {
    const p1 = corner(a, 0), p2 = corner(a + 34, 0);
    if (p1 && p2) { ctx.lineWidth = clamp(3 * p1.scale, 1, 9); ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke(); }
  }
  // Edge lamps, amber, blinking in sequence toward the far end.
  for (let a = -st.length / 2; a <= st.length / 2; a += 64) {
    for (const b of [-st.width / 2 - 7, st.width / 2 + 7]) {
      const p = corner(a, b); if (!p) continue;
      const on = Math.sin(t * 3 - a * 0.02) > -0.2;
      ctx.beginPath(); ctx.arc(p.x, p.y, clamp(6 * p.scale, 1.8, 11), 0, 7);
      ctx.fillStyle = on ? '#ffb84d' : '#8a6a3a'; ctx.fill();
      if (on && p.fwd < 2600) {
        ctx.beginPath(); ctx.arc(p.x, p.y, clamp(13 * p.scale, 3, 24), 0, 7);
        ctx.fillStyle = 'rgba(255,170,60,0.20)'; ctx.fill();
      }
    }
  }
  const mid = project(s, st.x, st.y, 30);
  if (mid && mid.fwd < 7000) {
    ctx.font = `700 ${clamp(17 * mid.scale, 11, 26)}px system-ui, "DejaVu Sans", sans-serif`;
    ctx.textAlign = 'center'; ctx.fillStyle = '#fff3d6';
    ctx.fillText(`${route.contract.valley.toUpperCase()} ICE STRIP`, mid.x, mid.y - 14);
  }
}

function billboards(ctx, s, route) {
  const items = [];
  for (const tr of route.trees) items.push({ ...tr, kind: 'tree' });
  for (const hs of route.houses) items.push({ ...hs, kind: 'house' });
  const drawn = [];
  for (const it of items) {
    const q = project(s, it.x, it.y, 0);
    if (q && q.fwd > 170 && q.fwd < 9500 && q.x > -260 && q.x < 1540) drawn.push({ it, q });
  }
  drawn.sort((a, b) => b.q.fwd - a.q.fwd);
  for (const { it, q } of drawn) {
    if (it.kind === 'tree') {
      const h = clamp(92 * it.s * q.scale, 2, 205), w = h * 0.42;
      ctx.fillStyle = '#23403a';
      for (let k = 0; k < 3; k++) {
        const y0 = q.y - h * (0.32 * k), ww = w * (1 - k * 0.26);
        poly(ctx, [{ x: q.x - ww / 2, y: y0 }, { x: q.x + ww / 2, y: y0 }, { x: q.x, y: y0 - h * 0.46 }], k ? '#2b4f45' : '#1d3833');
      }
      ctx.fillStyle = 'rgba(240,248,255,0.75)';
      poly(ctx, [{ x: q.x - w * 0.16, y: q.y - h * 0.86 }, { x: q.x + w * 0.16, y: q.y - h * 0.86 }, { x: q.x, y: q.y - h * 1.08 }], 'rgba(240,248,255,0.8)');
    } else {
      const w = clamp(64 * it.s * q.scale, 3, 210), h = w * 0.52;
      ctx.fillStyle = '#4a3628'; ctx.fillRect(q.x - w / 2, q.y - h, w, h);
      poly(ctx, [{ x: q.x - w * 0.62, y: q.y - h }, { x: q.x + w * 0.62, y: q.y - h }, { x: q.x, y: q.y - h * 1.75 }], '#e8eef7');
      if (it.lit) {
        ctx.fillStyle = '#ffca6a';
        ctx.fillRect(q.x - w * 0.30, q.y - h * 0.68, w * 0.20, h * 0.34);
        ctx.fillRect(q.x + w * 0.12, q.y - h * 0.68, w * 0.20, h * 0.34);
        if (q.fwd < 3000) { ctx.fillStyle = 'rgba(255,190,90,0.16)'; ctx.beginPath(); ctx.arc(q.x, q.y - h * 0.5, w * 0.75, 0, 7); ctx.fill(); }
      }
      // Chimney smoke.
      ctx.fillStyle = 'rgba(235,240,250,0.35)';
      ctx.beginPath(); ctx.arc(q.x + w * 0.3, q.y - h * 1.95, w * 0.16, 0, 7); ctx.fill();
    }
  }
}

function rings(ctx, s, route, t) {
  route.rings.forEach((ring, i) => {
    const q = project(s, ring.x, ring.y, ring.alt);
    if (!q || q.fwd > 12000) return;
    const r = clamp(ring.r * q.scale, 4, 460);
    const next = i === s.ringIndex;
    if (next) { // beacon column so the target reads at any distance
      const grad = ctx.createLinearGradient(0, q.y - r * 2.4, 0, q.y + r * 2.4);
      grad.addColorStop(0, 'rgba(255,190,80,0)'); grad.addColorStop(0.5, 'rgba(255,190,80,0.30)');
      grad.addColorStop(1, 'rgba(255,190,80,0)');
      ctx.fillStyle = grad; ctx.fillRect(q.x - r * 0.10, q.y - r * 2.4, r * 0.20, r * 4.8);
    }
    ctx.beginPath(); ctx.ellipse(q.x, q.y, r, r * 0.94, 0, 0, 7);
    ctx.lineWidth = clamp(r * 0.075, 2, 22);
    ctx.strokeStyle = ring.passed ? 'rgba(110,220,150,0.75)' : next ? '#ffc14d' : 'rgba(200,150,70,0.85)';
    ctx.stroke();
    ctx.beginPath(); ctx.ellipse(q.x, q.y, r * 0.88, r * 0.82, 0, 0, 7);
    ctx.lineWidth = clamp(r * 0.03, 1, 8);
    ctx.strokeStyle = 'rgba(255,240,200,0.55)'; ctx.stroke();
    // Ring lamps around the brass.
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2 + t * (next ? 0.7 : 0);
      ctx.beginPath();
      ctx.arc(q.x + Math.cos(a) * r, q.y + Math.sin(a) * r * 0.94, clamp(r * 0.045, 1.2, 7), 0, 7);
      ctx.fillStyle = ring.passed ? '#7fe6a8' : '#ffe1a0'; ctx.fill();
    }
    if (r > 26) {
      ctx.font = `800 ${clamp(r * 0.30, 13, 44)}px system-ui, "DejaVu Sans", sans-serif`; ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255,244,214,0.95)';
      ctx.fillText(String(i + 1), q.x, q.y - r - 12);
    }
  });
}

function snow(ctx, s, t) {
  const n = Math.floor(40 + s.whiteout * 260);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < n; i++) {
    const x = ((i * 271.3 + t * (60 + s.speed * 2.2) * (0.4 + (i % 5) / 6)) % 1400 + 1400) % 1400 - 60;
    const y = ((i * 389.7 + t * (90 + (i % 7) * 26)) % 860 + 860) % 860 - 30;
    ctx.globalAlpha = 0.25 + (i % 4) * 0.18;
    ctx.beginPath(); ctx.arc(x, y, 1 + (i % 3), 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (s.whiteout > 0.03) {
    ctx.fillStyle = `rgba(226,234,246,${s.whiteout * 0.42})`;
    ctx.fillRect(0, 0, 1280, 800);
  }
}

// ---- cockpit ------------------------------------------------------------
function gauge(ctx, x, y, r, label, frac, text, colour) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = '#18263e'; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#3d4c63'; ctx.stroke();
  for (let k = 0; k <= 10; k++) {
    const a = Math.PI * 0.75 + (k / 10) * Math.PI * 1.5;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r * 0.82, y + Math.sin(a) * r * 0.82);
    ctx.lineTo(x + Math.cos(a) * r * 0.94, y + Math.sin(a) * r * 0.94);
    ctx.lineWidth = k % 5 === 0 ? 3 : 1.6; ctx.strokeStyle = '#cfe0f4'; ctx.stroke();
  }
  const a = Math.PI * 0.75 + clamp(frac, 0, 1) * Math.PI * 1.5;
  ctx.beginPath(); ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(a) * r * 0.78, y + Math.sin(a) * r * 0.78);
  ctx.lineWidth = 4; ctx.strokeStyle = colour; ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fillStyle = '#e8eef7'; ctx.fill();
  ctx.textAlign = 'center'; ctx.fillStyle = '#9fb4cf';
  ctx.font = '700 11px system-ui, "DejaVu Sans", sans-serif'; ctx.fillText(label, x, y + r * 0.40);
  ctx.fillStyle = '#ffffff'; ctx.font = '800 17px system-ui, "DejaVu Sans", sans-serif'; ctx.fillText(text, x, y + r * 0.40 + 20);
}
function attitude(ctx, s, x, y, r) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.clip();
  ctx.translate(x, y); ctx.rotate(-s.roll);
  const off = clamp(s.pitch * 160, -r, r);
  ctx.fillStyle = '#3f6fb4'; ctx.fillRect(-r * 1.4, -r * 1.4 + off, r * 2.8, r * 1.4);
  ctx.fillStyle = '#7a5a38'; ctx.fillRect(-r * 1.4, off, r * 2.8, r * 1.4);
  ctx.fillStyle = '#fff'; ctx.fillRect(-r * 1.4, off - 1.5, r * 2.8, 3);
  ctx.restore();
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.lineWidth = 3; ctx.strokeStyle = '#3d4c63'; ctx.stroke();
  ctx.strokeStyle = '#ffd34d'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(x - r * 0.55, y); ctx.lineTo(x - r * 0.16, y);
  ctx.moveTo(x + r * 0.16, y); ctx.lineTo(x + r * 0.55, y); ctx.stroke();
  ctx.fillStyle = '#9fb4cf'; ctx.font = '700 11px system-ui, "DejaVu Sans", sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('ATTITUDE', x, y + r + 16);
}
function burnBar(ctx, x, y, w, label, litresPerMin, max, colour) {
  ctx.textAlign = 'left'; ctx.fillStyle = '#cfe0f4'; ctx.font = '800 13px system-ui, "DejaVu Sans", sans-serif';
  ctx.fillText(label, x, y - 6);
  ctx.fillStyle = '#0d1420'; ctx.fillRect(x, y, w, 17);
  ctx.strokeStyle = '#3d4c63'; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, 17);
  ctx.fillStyle = colour;
  ctx.fillRect(x + 2, y + 2, (w - 4) * clamp(litresPerMin / max, 0, 1), 13);
  ctx.fillStyle = '#fff'; ctx.font = '800 13px system-ui, "DejaVu Sans", sans-serif'; ctx.textAlign = 'right';
  ctx.fillText(`${litresPerMin.toFixed(1)} L/min`, x + w, y - 6);
}
function lamp(ctx, x, y, label, on, colour) {
  ctx.fillStyle = on ? colour : '#33445e';
  ctx.beginPath(); ctx.roundRect(x, y, 104, 26, 6); ctx.fill();
  ctx.fillStyle = on ? '#14100a' : '#a9bed8';
  ctx.font = '800 12px system-ui, "DejaVu Sans", sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(label, x + 52, y + 17);
}

function cockpit(ctx, s, route, t) {
  // Windshield pillars + nose + spinning prop blur.
  ctx.fillStyle = '#141c29';
  poly(ctx, [{ x: 0, y: 800 }, { x: 0, y: 0 }, { x: 44, y: 0 }, { x: 128, y: 560 }, { x: 96, y: 800 }], '#141c29');
  poly(ctx, [{ x: 1280, y: 800 }, { x: 1280, y: 0 }, { x: 1236, y: 0 }, { x: 1152, y: 560 }, { x: 1184, y: 800 }], '#141c29');
  ctx.fillRect(0, 0, 1280, 30);
  // Engine cowling.
  const cowl = ctx.createLinearGradient(0, 470, 0, 640);
  cowl.addColorStop(0, '#8c2f26'); cowl.addColorStop(1, '#5d1d17');
  poly(ctx, [{ x: 500, y: 640 }, { x: 548, y: 512 }, { x: 732, y: 512 }, { x: 780, y: 640 }], cowl);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '800 15px system-ui, "DejaVu Sans", sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('FROSTLINE', 640, 585);
  // Prop blur disc.
  ctx.save(); ctx.translate(640, 512);
  ctx.beginPath(); ctx.ellipse(0, 0, 118, 112, 0, 0, 7);
  ctx.fillStyle = 'rgba(220,230,245,0.10)'; ctx.fill();
  ctx.rotate(t * 42);
  for (let k = 0; k < 3; k++) {
    ctx.rotate((Math.PI * 2) / 3);
    ctx.fillStyle = 'rgba(30,34,44,0.34)';
    ctx.beginPath(); ctx.ellipse(0, -66, 11, 58, 0.2, 0, 7); ctx.fill();
  }
  ctx.restore();
  ctx.beginPath(); ctx.arc(640, 512, 15, 0, 7); ctx.fillStyle = '#d8dee9'; ctx.fill();
  // Ice creeping over the cowling edge — the mechanic, visible.
  if (s.ice > 0.04) {
    ctx.fillStyle = `rgba(235,246,255,${0.35 + s.ice * 0.55})`;
    for (let i = 0; i < 26; i++) {
      const x = 512 + i * 10.4, h = 6 + s.ice * 30 * (0.5 + 0.5 * Math.sin(i * 2.7));
      poly(ctx, [{ x, y: 522 }, { x: x + 9, y: 522 }, { x: x + 4, y: 522 - h }], ctx.fillStyle);
    }
  }
  // Panel.
  const panel = ctx.createLinearGradient(0, 596, 0, 800);
  panel.addColorStop(0, '#2c3c56'); panel.addColorStop(1, '#18243a');
  ctx.fillStyle = panel; ctx.fillRect(56, 596, 1168, 204);
  ctx.fillStyle = '#0b1019'; ctx.fillRect(56, 596, 1168, 8);
  gauge(ctx, 205, 692, 62, 'AIRSPEED kt', s.speed / 95, String(Math.round(s.speed * 1.94)), '#7fd4ff');
  attitude(ctx, s, 352, 692, 62);
  gauge(ctx, 499, 692, 62, 'ALTITUDE m', s.alt / 1400, String(Math.round(s.alt)), '#a8e6a1');
  // The one tank, big, in the middle of the panel.
  gauge(ctx, 640, 686, 70, 'FUEL litres', s.fuel / TANK_LITRES, String(Math.round(s.fuel)),
    s.fuel < 70 ? '#ff5a4d' : '#ffd34d');
  // The dilemma, as two bars draining that gauge.
  burnBar(ctx, 748, 640, 300, 'ENGINE BURN', s.engineBurn, 30, '#ff9a3d');
  burnBar(ctx, 748, 692, 300, 'DE-ICE BURN', s.heaterBurn, 16, '#5ac8fa');
  // Wing ice meter.
  ctx.textAlign = 'left'; ctx.fillStyle = '#cfe0f4'; ctx.font = '800 13px system-ui, "DejaVu Sans", sans-serif';
  ctx.fillText('WING ICE', 748, 738);
  ctx.fillStyle = '#0d1420'; ctx.fillRect(748, 744, 300, 17);
  ctx.strokeStyle = '#3d4c63'; ctx.strokeRect(748, 744, 300, 17);
  ctx.fillStyle = s.ice > 0.55 ? '#ff5a4d' : '#bfe6ff';
  ctx.fillRect(750, 746, 296 * clamp(s.ice, 0, 1), 13);
  ctx.fillStyle = '#fff'; ctx.textAlign = 'right';
  ctx.fillText(`${Math.round(s.ice * 100)}%`, 1048, 738);
  // Lamps.
  lamp(ctx, 1062, 622, 'ICE!', s.ice > 0.45, '#ff5a4d');
  lamp(ctx, 1062, 656, 'LOW FUEL', s.fuel < 70, '#ffb84d');
  lamp(ctx, 1062, 690, 'STALL', s.stalled, '#ff5a4d');
  lamp(ctx, 1062, 724, 'DE-ICE ON', s.heater > 0.05, '#5ac8fa');
  // Frost on the windshield corners, growing with wing ice.
  if (s.ice > 0.05) {
    for (const [cx, cy] of [[70, 40], [1210, 40], [90, 560], [1190, 560]]) {
      const fg = ctx.createRadialGradient(cx, cy, 8, cx, cy, 70 + s.ice * 150);
      fg.addColorStop(0, `rgba(240,248,255,${0.34 * s.ice + 0.05})`);
      fg.addColorStop(1, 'rgba(240,248,255,0)');
      ctx.fillStyle = fg; ctx.fillRect(cx - 420, cy - 420, 840, 840);
    }
  }
  void route;
}

function chasePlane(ctx, s, t) {
  ctx.save(); ctx.translate(640, 500); ctx.rotate(s.roll * 0.85);
  // Skis.
  ctx.strokeStyle = '#2a2f3a'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-96, 96); ctx.lineTo(-30, 96); ctx.moveTo(30, 96); ctx.lineTo(96, 96); ctx.stroke();
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-64, 96); ctx.lineTo(-40, 58); ctx.moveTo(64, 96); ctx.lineTo(40, 58); ctx.stroke();
  // Wings with white ice on the leading edges.
  poly(ctx, [{ x: -330, y: -6 }, { x: -38, y: -34 }, { x: -38, y: 2 }, { x: -322, y: 26 }], '#b23a2e');
  poly(ctx, [{ x: 330, y: -6 }, { x: 38, y: -34 }, { x: 38, y: 2 }, { x: 322, y: 26 }], '#b23a2e');
  ctx.fillStyle = `rgba(240,248,255,${0.25 + s.ice * 0.75})`;
  poly(ctx, [{ x: -330, y: -6 }, { x: -38, y: -34 }, { x: -38, y: -24 }, { x: -326, y: 4 }], ctx.fillStyle);
  poly(ctx, [{ x: 330, y: -6 }, { x: 38, y: -34 }, { x: 38, y: -24 }, { x: 326, y: 4 }], ctx.fillStyle);
  // Fuselage, tail, canopy.
  const body = ctx.createLinearGradient(0, -60, 0, 80);
  body.addColorStop(0, '#d94f3d'); body.addColorStop(1, '#7e271c');
  ctx.beginPath(); ctx.ellipse(0, 6, 52, 78, 0, 0, 7); ctx.fillStyle = body; ctx.fill();
  poly(ctx, [{ x: -88, y: 66 }, { x: 88, y: 66 }, { x: 62, y: 92 }, { x: -62, y: 92 }], '#b23a2e');
  poly(ctx, [{ x: -10, y: 40 }, { x: 10, y: 40 }, { x: 16, y: -6 }, { x: -16, y: -6 }], '#8c2f26');
  ctx.beginPath(); ctx.ellipse(0, -34, 34, 30, 0, 0, 7); ctx.fillStyle = '#bfe0f2'; ctx.fill();
  ctx.beginPath(); ctx.ellipse(-9, -44, 13, 9, -0.5, 0, 7); ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = '800 17px system-ui, "DejaVu Sans", sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('FROSTLINE', 0, 34);
  // Nav lights.
  ctx.beginPath(); ctx.arc(-330, 8, 7, 0, 7); ctx.fillStyle = '#ff4444'; ctx.fill();
  ctx.beginPath(); ctx.arc(330, 8, 7, 0, 7); ctx.fillStyle = '#44ff88'; ctx.fill();
  void t;
  ctx.restore();
}

function hud(ctx, s, route) {
  const c = route.contract;
  // Compass tape.
  ctx.fillStyle = 'rgba(10,16,28,0.62)'; ctx.fillRect(440, 40, 400, 34);
  ctx.strokeStyle = 'rgba(160,190,225,0.5)'; ctx.strokeRect(440, 40, 400, 34);
  const names = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const deg = ((Math.atan2(Math.cos(s.heading), Math.sin(s.heading)) * 180) / Math.PI + 360) % 360;
  ctx.textAlign = 'center'; ctx.font = '800 15px system-ui, "DejaVu Sans", sans-serif';
  for (let d = -60; d <= 60; d += 15) {
    const headingDeg = Math.round((deg + d) / 15) * 15;
    const x = 640 + (headingDeg - deg) * 3.1;
    if (x < 448 || x > 832) continue;
    const label = headingDeg % 45 === 0 ? names[((headingDeg / 45) % 8 + 8) % 8] : String(((headingDeg % 360) + 360) % 360).padStart(3, '0');
    ctx.fillStyle = '#dcebfb'; ctx.fillText(label, x, 63);
  }
  ctx.fillStyle = '#ffd34d';
  poly(ctx, [{ x: 632, y: 40 }, { x: 648, y: 40 }, { x: 640, y: 52 }], '#ffd34d');
  // Manifest card: the counted scale, always on screen.
  ctx.fillStyle = 'rgba(10,16,28,0.72)';
  ctx.beginPath(); ctx.roundRect(96, 44, 318, 118, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(255,193,77,0.65)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd34d'; ctx.font = '900 21px system-ui, "DejaVu Sans", sans-serif';
  ctx.fillText(`CONTRACT ${String(c.id).padStart(3, '0')} / 180`, 114, 74);
  ctx.fillStyle = '#eef4fd'; ctx.font = '700 16px system-ui, "DejaVu Sans", sans-serif';
  ctx.fillText(`${c.valley} valley · ${c.front.name}`, 114, 99);
  ctx.fillText(`${c.cargo.name} · ${c.cargo.kg} kg · ${c.front.temp}°C`, 114, 122);
  ctx.fillStyle = '#9fb4cf'; ctx.font = '700 14px system-ui, "DejaVu Sans", sans-serif';
  ctx.fillText(`15 valleys × 4 fronts × 3 cargoes`, 114, 145);
  // Right card: rings + fuel split totals.
  ctx.fillStyle = 'rgba(10,16,28,0.72)';
  ctx.beginPath(); ctx.roundRect(880, 44, 304, 118, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(90,200,250,0.55)'; ctx.stroke();
  ctx.fillStyle = '#eef4fd'; ctx.font = '900 20px system-ui, "DejaVu Sans", sans-serif';
  const ringText = s.ringIndex < route.rings.length
    ? `RING ${s.ringIndex + 1} / ${route.rings.length}` : 'LAND ON THE STRIP';
  ctx.fillText(ringText, 898, 74);
  ctx.font = '700 16px system-ui, "DejaVu Sans", sans-serif';
  ctx.fillStyle = '#ffb84d';
  ctx.fillText(`burned flying: ${Math.round(s.burnedEngine)} L`, 898, 100);
  ctx.fillStyle = '#5ac8fa';
  ctx.fillText(`burned melting ice: ${Math.round(s.burnedHeater)} L`, 898, 124);
  ctx.fillStyle = '#9fb4cf'; ctx.font = '700 14px system-ui, "DejaVu Sans", sans-serif';
  ctx.fillText(`one tank: ${Math.round(s.fuel)} / ${TANK_LITRES} L left`, 898, 146);
  // Reticle + next-ring arrow.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(640, 330, 17, 0, 7); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(640 - 30, 330); ctx.lineTo(640 - 20, 330);
  ctx.moveTo(640 + 20, 330); ctx.lineTo(640 + 30, 330);
  ctx.moveTo(640, 330 - 30); ctx.lineTo(640, 330 - 20); ctx.stroke();
  const target = s.ringIndex < route.rings.length ? route.rings[s.ringIndex] : route.strip;
  const want = Math.atan2(target.y - s.y, target.x - s.x);
  let diff = want - s.heading;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const dist = Math.round(Math.hypot(target.x - s.x, target.y - s.y));
  ctx.save(); ctx.translate(640, 252); ctx.rotate(clamp(diff, -1.2, 1.2));
  poly(ctx, [{ x: 0, y: -20 }, { x: 11, y: 8 }, { x: -11, y: 8 }], '#ffc14d');
  ctx.restore();
  ctx.fillStyle = '#fff3d6'; ctx.font = '800 16px system-ui, "DejaVu Sans", sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(`${dist} m`, 640, 292);
  if (s.message) {
    ctx.font = '900 25px system-ui, "DejaVu Sans", sans-serif';
    ctx.fillStyle = 'rgba(10,16,28,0.66)';
    const w = ctx.measureText(s.message).width + 44;
    ctx.beginPath(); ctx.roundRect(640 - w / 2, 176, w, 42, 10); ctx.fill();
    ctx.fillStyle = '#fff3d6'; ctx.fillText(s.message, 640, 205);
  }
}

export function draw(ctx, s, route, t) {
  ctx.fillStyle = '#16244a'; ctx.fillRect(0, 0, 1280, 800);
  s.horizon = 372 + clamp(s.pitch, -0.5, 0.5) * 520 + (s.camera === 'chase' ? 26 : 0);
  ctx.save();
  ctx.translate(640, 400); ctx.rotate(-s.roll * (s.camera === 'chase' ? 0.35 : 1));
  ctx.translate(-640, -400);
  sky(ctx, s, t);
  ridge(ctx, s, 0, 86, 64, '#8193b5', true);
  ridge(ctx, s, 1, 52, 48, '#5d7198', true);
  ridge(ctx, s, 2, 22, 30, '#42587c', false);
  ground(ctx, s, route);
  strip(ctx, s, route, t);
  billboards(ctx, s, route);
  rings(ctx, s, route, t);
  ctx.restore();
  if (s.camera === 'chase') chasePlane(ctx, s, t);
  snow(ctx, s, t);
  if (s.camera === 'cockpit') cockpit(ctx, s, route, t);
  hud(ctx, s, route);
  if (s.mode === 'title') titleOverlay(ctx, s, route);
  if (s.mode === 'done' || s.mode === 'crashed') endOverlay(ctx, s, route);
  if (s.paused) {
    ctx.fillStyle = 'rgba(8,12,22,0.55)'; ctx.fillRect(0, 0, 1280, 800);
    ctx.fillStyle = '#fff'; ctx.font = '900 44px system-ui, "DejaVu Sans", sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('PAUSED — P to fly', 640, 400);
  }
}

function titleOverlay(ctx, s, route) {
  ctx.fillStyle = 'rgba(8,13,26,0.58)'; ctx.fillRect(0, 0, 1280, 800);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd34d'; ctx.font = '900 76px system-ui, "DejaVu Sans", sans-serif';
  ctx.fillText('FROSTLINE FERRY', 640, 196);
  ctx.fillStyle = '#eef4fd'; ctx.font = '700 25px system-ui, "DejaVu Sans", sans-serif';
  ctx.fillText('Every litre burned melting ice off the wings', 640, 246);
  ctx.fillText('is a litre that cannot fly you home.', 640, 280);
  ctx.font = '700 20px system-ui, "DejaVu Sans", sans-serif'; ctx.fillStyle = '#bcd2ee';
  const c = route.contract;
  ctx.fillText(`180 polar contracts — 15 valleys × 4 weather fronts × 3 cargoes`, 640, 336);
  ctx.fillText(`Now boarding: #${String(c.id).padStart(3, '0')} ${c.valley} · ${c.front.name} · ${c.cargo.name}`, 640, 368);
  ctx.fillStyle = '#fff3d6'; ctx.font = '800 21px system-ui, "DejaVu Sans", sans-serif';
  ctx.fillText('ENTER fly · [ ] choose contract · WASD / arrows steer', 640, 440);
  ctx.fillText('Shift/Ctrl throttle · H or wheel: de-ice heater · C camera', 640, 474);
  ctx.fillStyle = '#9fb4cf'; ctx.font = '700 18px system-ui, "DejaVu Sans", sans-serif';
  ctx.fillText('Thread every brass ring, then land on the lit ice strip.', 640, 528);
  ctx.fillText('Ice makes you heavy and slow. Heat makes you thirsty. Choose.', 640, 556);
  void s;
}

function endOverlay(ctx, s, route) {
  ctx.fillStyle = 'rgba(8,13,26,0.62)'; ctx.fillRect(0, 0, 1280, 800);
  ctx.textAlign = 'center';
  ctx.fillStyle = s.mode === 'done' ? '#7fe6a8' : '#ff8a7a';
  ctx.font = '900 58px system-ui, "DejaVu Sans", sans-serif';
  ctx.fillText(s.mode === 'done' ? 'DELIVERED' : 'DOWN IN THE SNOW', 640, 250);
  ctx.fillStyle = '#eef4fd'; ctx.font = '700 24px system-ui, "DejaVu Sans", sans-serif';
  ctx.fillText(s.endLine || '', 640, 302);
  ctx.font = '700 21px system-ui, "DejaVu Sans", sans-serif'; ctx.fillStyle = '#bcd2ee';
  ctx.fillText(`fuel burned flying ${Math.round(s.burnedEngine)} L · melting ice ${Math.round(s.burnedHeater)} L · left ${Math.round(s.fuel)} L`, 640, 352);
  ctx.fillText(`rings ${route.rings.filter((r) => r.passed).length}/${route.rings.length} · score ${s.score}`, 640, 388);
  ctx.fillStyle = '#fff3d6'; ctx.font = '800 22px system-ui, "DejaVu Sans", sans-serif';
  ctx.fillText('ENTER next contract · R refly this one', 640, 462);
}
