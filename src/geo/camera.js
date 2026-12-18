// ====== CAMERA + CINEMATICS ======
// The camera only moves the map layer (canvas). HUD, log and build bar are DOM and stay put.
// Shots run in real time (not slowed by slow motion); scheduled story beats use game time.
import { MAP_POS, NATIONS } from './data.js';
import { scheduleEvent, burst } from './helpers.js';
import { spawnShockwave } from './effects.js';
import { ENDINGS } from './goals.js';
import { playBassDrop } from './audio.js';

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export function createCamera() {
  return { x: null, y: null, z: 1, vx: 0, vy: 0, from: null, shot: null, queue: [], onDone: null };
}

export function createCine() {
  return { active: false, id: 0, bars: 0, caption: '', captionColor: '#fff', captionT: 0, desat: 0, desatTarget: 0, whiteout: 0 };
}

function resolve(at) { return typeof at === 'function' ? at() : at; }

function startShot(c, s) {
  c.from = { x: c.x, y: c.y, z: c.z };
  c.shot = { hold: Infinity, move: 0.6, zoom: 1, at: null, ...s, t: 0 };
}

// Move to a point (or follow a function returning {x,y}); at = null means screen centre.
export function camFocus(G, at, zoom = 1.5, move = 0.6, hold = Infinity) {
  const c = G.cam; c.queue = []; c.onDone = null;
  startShot(c, { at, zoom, move, hold });
}

export function camSequence(G, shots, onDone = null) {
  const c = G.cam;
  c.queue = shots.slice(1); c.onDone = onDone;
  startShot(c, shots[0]);
}

export function camHome(G, move = 0.8) { camFocus(G, null, 1, move, 0); }

export function camBusy(G) { return !!G.cam.shot || G.cine.active; }

export function updateCamera(G, dt, W, H) {
  const c = G.cam;
  if (c.x === null) { c.x = W / 2; c.y = H / 2; }
  if (c.shot) {
    const s = c.shot; s.t += dt;
    const p = s.at ? resolve(s.at) : null;
    const tx = p ? p.x : W / 2, ty = p ? p.y : H / 2;
    const k = s.move > 0 ? ease(Math.min(1, s.t / s.move)) : 1;
    c.x = lerp(c.from.x, tx, k); c.y = lerp(c.from.y, ty, k); c.z = lerp(c.from.z, s.zoom, k);
    if (s.t >= s.move + s.hold) {
      if (c.queue.length) startShot(c, c.queue.shift());
      else { c.shot = null; const done = c.onDone; c.onDone = null; if (done) done(); }
    }
  } else {
    // Rest: centre; at DEFCON 1 the camera "breathes" slowly
    const breathe = G.mode === 'playing' && G.defcon === 1 && !G.paused
      ? 0.035 * (0.5 + 0.5 * Math.sin(performance.now() / 1000 * 0.9)) : 0;
    const k = Math.min(1, dt * 3);
    c.x = lerp(c.x, W / 2, k); c.y = lerp(c.y, H / 2, k); c.z = lerp(c.z, 1 + breathe, k);
  }

  // Cinema state
  const ci = G.cine;
  ci.bars = lerp(ci.bars, ci.active ? 1 : 0, Math.min(1, dt * 4));
  ci.desat = lerp(ci.desat, ci.desatTarget, Math.min(1, dt * 5));
  ci.whiteout = Math.max(0, ci.whiteout - dt * 0.7);
  ci.captionT += dt;
}

// Apply camera to the map layer (call inside save/restore)
export function applyCamera(cx, G, W, H) {
  const c = G.cam;
  if (c.x === null) return;
  const z = Math.max(1, c.z);
  const hw = W / (2 * z), hh = H / (2 * z);
  c.vx = clamp(c.x, hw, W - hw); c.vy = clamp(c.y, hh, H - hh);
  cx.translate(W / 2, H / 2); cx.scale(z, z); cx.translate(-c.vx, -c.vy);
}

export function screenToWorld(G, sx, sy, W, H) {
  const c = G.cam;
  if (!c || c.x === null) return [sx, sy];
  const z = Math.max(1, c.z);
  return [(sx - W / 2) / z + (c.vx || W / 2), (sy - H / 2) / z + (c.vy || H / 2)];
}

// ====== CINEMA MODE ======
export function cineStart(G, caption, color = '#ffffff') {
  const ci = G.cine;
  ci.active = true; ci.id++; ci.caption = caption; ci.captionColor = color; ci.captionT = 0; ci.desatTarget = 0;
  return ci.id;
}

export function cineEnd(G) {
  const ci = G.cine;
  ci.active = false; ci.desatTarget = 0; ci.id++;
}

// Esc / click: jump out of a running cinematic (game effects keep happening)
export function skipCinematic(G) {
  if (!G.cine.active) return false;
  cineEnd(G);
  G.slowMo = 0; G.slowMoFactor = 1;
  camHome(G, 0.35);
  return true;
}

// ====== NUCLEAR STRIKE CINEMATIC ======
// opts: from {x,y}, lead (missile object), flight (s game time), caption, color, player (bool)
export function nukeCinematic(G, opts) {
  const id = cineStart(G, opts.caption, opts.color);
  const live = () => G.cine.active && G.cine.id === id;
  camFocus(G, opts.from, 1.8, 0.7);
  // Slightly slowed flight
  G.slowMo = opts.flight; G.slowMoFactor = 0.75;
  scheduleEvent(G, 0.55, () => { if (live()) camFocus(G, () => ({ x: opts.lead.x, y: opts.lead.y }), 1.45, 0.5); });
  // Breath before impact: colours drain, everything goes quiet
  scheduleEvent(G, Math.max(0.6, opts.flight - 0.45), () => { if (live()) G.cine.desatTarget = 1; });
  G.cine.pendingId = id;
}

// Called by the first nuclear explosion of a strike
export function nukeImpact(G, x, y, W, H) {
  const id = G.cine.pendingId;
  const live = () => G.cine.active && G.cine.id === id;
  G.cine.desatTarget = 0;
  G.cine.whiteout = 1;
  playBassDrop();
  G.tint = { color: '255,106,0', life: 6, max: 6 };
  addCrater(G, x, y);
  // Pressure wave across the whole map; nations light up as it passes
  const speed = 520, reach = Math.hypot(W, H);
  G.shockwaves.push({ x, y, radius: 0, maxRadius: reach, speed, life: reach / speed, max: reach / speed, color: '#ffb36b', big: true });
  for (const [k, pos] of Object.entries(MAP_POS)) {
    const px = pos.x * W, py = pos.y * H, d = Math.hypot(px - x, py - y);
    if (d < 30) continue;
    scheduleEvent(G, d / speed, () => {
      const col = NATIONS[k] ? NATIONS[k].color : '#ffffff';
      burst(G, px, py, col, 12, 1.2);
      spawnShockwave(G, px, py, col, 55);
      G.glow[k] = 1;
    });
  }
  if (live()) {
    camFocus(G, { x, y }, 2.3, 0.15);
    scheduleEvent(G, 1.1, () => {
      if (!live()) return;
      cineEnd(G);
      camHome(G, 1.8);
    });
  }
}

// ====== VICTORY / DEFEAT ======
export function victoryTour(G, W, H) {
  const keys = [G.nation, ...G.allies];
  G.endReveal = false;
  const e = ENDINGS[G.ending] || ENDINGS.alliance;
  cineStart(G, `${e.won ? '\u{1F30D}' : '\u{1F3C1}'} ${e.title} \u2013 ${e.sub}`, e.color);
  const shots = keys.map(k => ({ at: { x: MAP_POS[k].x * W, y: MAP_POS[k].y * H }, zoom: 1.9, move: 0.9, hold: 0.55 }));
  shots.push({ at: null, zoom: 1, move: 1.2, hold: 0 });
  camSequence(G, shots, () => { cineEnd(G); G.endReveal = true; });
}

export function defeatSequence(G, W, H) {
  G.endReveal = false;
  G.blackout = { t: 0, dark: 0 };
  cineStart(G, '\u{1F480} DIE LICHTER GEHEN AUS', '#ff345d');
  const p = MAP_POS[G.nation];
  camFocus(G, { x: p.x * W, y: p.y * H }, 2, 2.2);
}

// Runs every frame, also outside 'playing' (end sequences)
export function updateEndSequences(G, dt) {
  const b = G.blackout;
  if (!b || G.endReveal) return;
  b.t += dt;
  const n = G.buildings.length;
  const dark = Math.min(n, Math.floor(Math.max(0, b.t - 0.8) / 0.22));
  for (let i = b.dark; i < dark; i++) {
    const bl = G.buildings[i];
    burst(G, bl.x, bl.y, '#ffb000', 6, 0.6);
  }
  b.dark = dark;
  if (b.t > 0.8 + n * 0.22 + 1 || b.t > 5) { G.endReveal = true; cineEnd(G); camHome(G, 1.2); }
}

// ====== CRATERS ======
export function addCrater(G, x, y) {
  G.craters.push({ x, y, r: 26, age: 0 });
  if (G.craters.length > 8) G.craters.shift();
}
