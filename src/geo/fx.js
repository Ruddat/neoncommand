// ====== EXTRA EFFECTS: craters, smoke columns, ash, interceptors, glitch, cinema overlay ======
import { MAP_POS } from './data.js';
import { rnd, burst } from './helpers.js';
import { spawnShockwave } from './effects.js';
import { playBoom } from './audio.js';

// ---- Ruins: smoke columns over destroyed buildings ----
export function addRuin(G, x, y, life = 25) {
  G.ruins.push({ x, y, life, max: life, puff: 0 });
  if (G.ruins.length > 24) G.ruins.shift();
}

// ---- Interceptors: defense shoots at incoming missiles ----
// missiles: the attack scene's missile objects; count: how many to shoot down
export function launchInterceptors(G, missiles, count, W, H) {
  if (count <= 0) return;
  const sites = G.buildings.filter(b => b.type === 'defense');
  const home = MAP_POS[G.nation];
  for (let i = 0; i < count; i++) {
    const target = missiles[missiles.length - 1 - i];
    if (!target) break;
    const s = sites.length ? sites[i % sites.length] : { x: home.x * W, y: home.y * H };
    G.interceptors.push({ x: s.x, y: s.y, target, speed: 340, life: 3, trail: [] });
    burst(G, s.x, s.y, '#00d9ff', 6, 0.6);
  }
}

export function updateFx(G, dt) {
  // Interceptors home in on their missile and burst in the air
  for (let i = G.interceptors.length - 1; i >= 0; i--) {
    const it = G.interceptors[i], m = it.target;
    it.life -= dt;
    const dx = m.x - it.x, dy = m.y - it.y, d = Math.hypot(dx, dy);
    if (m.dead || it.life <= 0) { G.interceptors.splice(i, 1); continue; }
    if (d < 12) {
      m.dead = true;
      burst(G, m.x, m.y, '#00d9ff', 14, 1.1); burst(G, m.x, m.y, '#ffffff', 6, 0.7);
      spawnShockwave(G, m.x, m.y, '#00d9ff', 40);
      playBoom(0.18);
      G.interceptors.splice(i, 1);
      continue;
    }
    const step = Math.min(d, it.speed * dt);
    it.x += dx / d * step; it.y += dy / d * step;
    it.trail.push({ x: it.x, y: it.y }); if (it.trail.length > 14) it.trail.shift();
  }
  // Smoke columns
  for (let i = G.ruins.length - 1; i >= 0; i--) {
    const r = G.ruins[i];
    r.life -= dt; r.puff -= dt;
    if (r.life <= 0) { G.ruins.splice(i, 1); continue; }
    if (r.puff <= 0) {
      r.puff = 0.25;
      const a = r.life / r.max;
      G.smokeTrails.push({ x: r.x + rnd(-4, 4), y: r.y - 4, vx: rnd(-6, 10), vy: rnd(-34, -22), life: rnd(1.6, 2.6), max: 2.6, size: rnd(5, 10) * (0.6 + a * 0.6), color: '#5a5f6e' });
    }
  }
  // Craters smoke too, forever, but thinner
  for (const c of G.craters) {
    c.age += dt; c.puff = (c.puff || 0) - dt;
    if (c.puff <= 0) {
      c.puff = 0.45;
      G.smokeTrails.push({ x: c.x + rnd(-8, 8), y: c.y - 6, vx: rnd(-5, 8), vy: rnd(-30, -18), life: rnd(1.8, 3), max: 3, size: rnd(6, 11), color: '#4a4048' });
    }
  }
  for (const k of Object.keys(G.glow)) { G.glow[k] -= dt * 1.2; if (G.glow[k] <= 0) delete G.glow[k]; }
  if (G.tint) { G.tint.life -= dt; if (G.tint.life <= 0) G.tint = null; }
  if (G.glitch > 0) G.glitch = Math.max(0, G.glitch - dt);
  // Ash during nuclear winter
  if (G.nuclearWinter) {
    G.ashTimer = (G.ashTimer || 0) - dt;
    if (G.ashTimer <= 0 && G.ash.length < 140) {
      G.ashTimer = 0.04;
      G.ash.push({ x: Math.random(), y: -0.02, vx: rnd(-0.01, 0.02), vy: rnd(0.025, 0.06), size: rnd(1, 3), ember: Math.random() < 0.15, life: 30, ph: Math.random() * 6 });
    }
  }
  for (let i = G.ash.length - 1; i >= 0; i--) {
    const a = G.ash[i];
    a.x += (a.vx + Math.sin(a.ph += dt) * 0.008) * dt; a.y += a.vy * dt; a.life -= dt;
    if (a.y > 1.02 || a.life <= 0) G.ash.splice(i, 1);
  }
}

// ---- Ground layer (under markers): craters ----
export function drawGround(cx, G) {
  const t = performance.now() / 1000;
  for (const c of G.craters) {
    const heat = Math.max(0.25, 1 - c.age / 40);
    cx.save();
    const g = cx.createRadialGradient(c.x, c.y, 2, c.x, c.y, c.r * 1.8);
    g.addColorStop(0, 'rgba(10,6,8,.95)');
    g.addColorStop(0.45, 'rgba(25,14,14,.9)');
    g.addColorStop(0.62, `rgba(255,${90 + Math.sin(t * 3 + c.x) * 20 | 0},0,${0.55 * heat})`);
    g.addColorStop(1, 'rgba(255,60,0,0)');
    cx.fillStyle = g;
    cx.beginPath(); cx.arc(c.x, c.y, c.r * 1.8, 0, 7); cx.fill();
    cx.strokeStyle = `rgba(255,150,40,${0.35 * heat + 0.1 * Math.sin(t * 4 + c.y)})`;
    cx.lineWidth = 2; cx.shadowColor = '#ff6a00'; cx.shadowBlur = 14 * heat;
    cx.beginPath(); cx.arc(c.x, c.y, c.r, 0, 7); cx.stroke();
    cx.restore();
  }
}

// ---- Map layer on top: interceptors, nation glow ----
export function drawWorldFx(cx, G, W, H) {
  for (const it of G.interceptors) {
    cx.save();
    cx.strokeStyle = 'rgba(0,217,255,.7)'; cx.lineWidth = 2; cx.shadowColor = '#00d9ff'; cx.shadowBlur = 10;
    cx.beginPath();
    it.trail.forEach((p, i) => (i ? cx.lineTo(p.x, p.y) : cx.moveTo(p.x, p.y)));
    cx.stroke();
    cx.fillStyle = '#ffffff'; cx.beginPath(); cx.arc(it.x, it.y, 2.5, 0, 7); cx.fill();
    cx.restore();
  }
  for (const [k, v] of Object.entries(G.glow)) {
    const p = MAP_POS[k]; if (!p) continue;
    cx.save();
    cx.globalAlpha = Math.max(0, v);
    cx.strokeStyle = '#ffd27a'; cx.lineWidth = 4; cx.shadowColor = '#ffb000'; cx.shadowBlur = 30;
    cx.beginPath(); cx.arc(p.x * W, p.y * H, 34 + (1 - v) * 20, 0, 7); cx.stroke();
    cx.restore();
  }
}

// ---- Screen layer: tint, ash, DEFCON edges, whiteout, letterbox ----
export function drawScreenFx(cx, G, W, H) {
  if (G.tint) {
    const a = Math.min(1, G.tint.life / 2) * 0.16;
    cx.save(); cx.fillStyle = `rgba(${G.tint.color},${a})`; cx.fillRect(0, 0, W, H); cx.restore();
  }
  if (G.ash.length) {
    cx.save();
    for (const a of G.ash) {
      cx.globalAlpha = a.ember ? 0.8 : 0.45;
      cx.fillStyle = a.ember ? '#ff7a2a' : '#9a9aa6';
      if (a.ember) { cx.shadowColor = '#ff6a00'; cx.shadowBlur = 6; } else cx.shadowBlur = 0;
      cx.fillRect(a.x * W, a.y * H, a.size, a.size);
    }
    cx.restore();
  }
  if (G.mode === 'playing' && G.defcon === 1) {
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 1000 * 1.8);
    const g = cx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
    g.addColorStop(0, 'rgba(255,0,40,0)');
    g.addColorStop(1, `rgba(255,0,40,${0.18 + pulse * 0.14})`);
    cx.save(); cx.fillStyle = g; cx.fillRect(0, 0, W, H); cx.restore();
  }
  const ci = G.cine;
  if (ci.whiteout > 0) {
    cx.save(); cx.fillStyle = `rgba(255,250,240,${Math.min(1, ci.whiteout * 1.1)})`; cx.fillRect(0, 0, W, H); cx.restore();
  }
  if (ci.bars > 0.01) {
    const bh = Math.round(H * 0.11 * ci.bars);
    cx.save();
    cx.fillStyle = '#000'; cx.fillRect(0, 0, W, bh); cx.fillRect(0, H - bh, W, bh);
    if (ci.caption && ci.bars > 0.6) {
      const shown = ci.caption.slice(0, Math.floor(ci.captionT * 28));
      cx.globalAlpha = Math.min(1, (ci.bars - 0.6) * 2.5);
      cx.font = `bold ${Math.max(14, Math.min(26, W / 40))}px Orbitron, Arial, sans-serif`;
      cx.textAlign = 'center'; cx.textBaseline = 'middle';
      cx.fillStyle = ci.captionColor; cx.shadowColor = ci.captionColor; cx.shadowBlur = 16;
      cx.fillText(shown, W / 2, bh * 0.78); // top bar: the bottom one sits behind the build bar
      cx.font = '11px Arial'; cx.shadowBlur = 0; cx.fillStyle = 'rgba(255,255,255,.45)';
      cx.textAlign = 'right';
      if (ci.active) cx.fillText('Esc / Klick: überspringen', W - 14, H - bh / 2);
    }
    cx.restore();
  }
}

// ---- Glitch: slice the finished frame sideways and split colours ----
export function drawGlitch(cx, cv, G, W, H) {
  if (!(G.glitch > 0)) return;
  const k = Math.min(1, G.glitch / 0.5);
  const slices = 4 + Math.floor(k * 8);
  for (let i = 0; i < slices; i++) {
    const y = Math.random() * H, h = 4 + Math.random() * 30 * k;
    const off = (Math.random() - 0.5) * 60 * k;
    cx.drawImage(cv, 0, y, W, h, off, y, W, h);
  }
  cx.save();
  cx.globalCompositeOperation = 'screen';
  for (let i = 0; i < 3; i++) {
    cx.fillStyle = ['rgba(255,0,80,.18)', 'rgba(0,255,220,.16)', 'rgba(120,80,255,.14)'][i];
    cx.fillRect(0, Math.random() * H, W, 2 + Math.random() * 6);
  }
  cx.restore();
}
