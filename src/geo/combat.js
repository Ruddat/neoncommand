// ====== COMBAT SYSTEM ======
// Uses scheduleEvent() instead of setTimeout for proper game-loop integration
import { NATIONS, BLDS, MAP_POS, ALLY_MAP } from './data.js';
import { rnd, burst, floatText, addLog, scheduleEvent } from './helpers.js';
import { spawnMushroom, spawnShockwave, spawnEMP, spawnSmoke, showBanner } from './effects.js';
import { playBoom, playNuke, playNukeAlarm, playSiren, playBuild, playAlert, playNuclearWinter } from './audio.js';
import { removeAIBuilding } from './ai.js';
import { attackStrength, playerDefensePower, attackMoneyLoss } from './balance.js';
import { nukeCinematic, nukeImpact, camSequence, camBusy } from './camera.js';
import { addRuin, launchInterceptors } from './fx.js';
import { news } from './news.js';
import { hasPerk } from './research.js';

// ====== NUKE COUNTER ======
// One nuclear strike counts once, no matter how many missiles it has.
export const NUKES_FOR_WINTER = 3;
function registerNuke(G) {
  G.nukeCount++;
  if (G.nukeCount >= NUKES_FOR_WINTER && !G.nuclearWinter) triggerNuclearWinter(G);
}

// ====== AI ATTACK ON PLAYER ======
export function launchAttack(G, fromKey) {
  const ai = G.ai[fromKey]; const n = NATIONS[fromKey];
  const strength = attackStrength(ai ? ai.mil : n.mil * 2, G.turn, rnd(5, 15));
  G.threats.push({ from: fromKey, strength, timer: 0, duration: 3 + Math.random() * 2 });
  addLog(G, `${n.flag} ${n.name} greift an! St\u00e4rke: ${strength}`, 'r'); playSiren();
  news(G, `${n.flag} ${n.name} greift ${NATIONS[G.nation].flag} ${NATIONS[G.nation].name} an!`);
  G.shake = 8; G.flash = 1; G.flashColor = '#ff345d';
  if (strength > 40) showBanner(G, `\u2694\uFE0F ANGRIFF! ${n.flag} ${n.name}!`, '#ff345d', 2.5);
  else showBanner(G, `${n.flag} greift an!`, '#ff345d', 1.5);
  // AI only goes nuclear when it really hates you
  const nuclear = G.hostility[fromKey] >= 85;
  if (nuclear) { addLog(G, `\u2622\uFE0F ${n.flag} setzt ATOMWAFFEN ein!`, 'r'); playNukeAlarm(); news(G, `\u2622 ${n.flag} ${n.name} setzt Atomwaffen ein!`); }
  startAttackScene(G, fromKey, strength, nuclear);
}

function startAttackScene(G, fromKey, strength, nuclear) {
  const from = MAP_POS[fromKey], to = MAP_POS[G.nation];
  const fx = from.x * W, fy = from.y * H, tx = to.x * W, ty = to.y * H;
  const angle = Math.atan2(ty - fy, tx - fx), speed = 200;
  const missiles = [];
  const count = Math.min(8, Math.floor(strength / 10) + 1);
  for (let i = 0; i < count; i++) {
    missiles.push({
      x: fx + rnd(-20, 20), y: fy + rnd(-20, 20),
      vx: Math.cos(angle) * speed + rnd(-20, 20), vy: Math.sin(angle) * speed + rnd(-20, 20),
      color: '#ff345d',
    });
  }
  G.attackScene = { missiles, explosions: [] }; G.sceneTimer = 4;
  const timeToTarget = Math.hypot(tx - fx, ty - fy) / speed;

  // Defense shoots some missiles down in the air (the damage formula already counts defense)
  const def = playerDefensePower(G);
  let shoot = strength - def > 0 ? Math.min(count - 1, Math.floor(count * Math.min(0.7, def / Math.max(1, strength)))) : count;
  if (nuclear) shoot = Math.min(shoot, count - 1);
  scheduleEvent(G, timeToTarget * 0.3, () => launchInterceptors(G, missiles, shoot, W, H));

  if (nuclear) {
    nukeCinematic(G, { from: { x: fx, y: fy }, lead: missiles[0], flight: timeToTarget, caption: `\u2622 ATOMANGRIFF: ${NATIONS[fromKey].flag} ${NATIONS[fromKey].name}`, color: '#ff345d' });
  } else if (strength > 40 && !camBusy(G)) {
    const lead = missiles[0];
    camSequence(G, [
      { at: () => ({ x: lead.x, y: lead.y }), zoom: 1.12, move: 0.5, hold: Math.max(0.2, timeToTarget - 0.5) },
      { at: { x: tx, y: ty }, zoom: 1.18, move: 0.2, hold: 0.5 },
      { at: null, zoom: 1, move: 0.8, hold: 0 },
    ]);
  }

  spawnSmoke(G, fx, fy, NATIONS[fromKey].color);

  // Schedule explosions (replaces setTimeout)
  for (let i = 0; i < count; i++) {
    scheduleEvent(G, timeToTarget + i * 0.3, () => {
      if (!G.attackScene) return;
      if (i >= count - shoot) return; // intercepted in the air
      const ex = tx + rnd(-60, 60), ey = ty + rnd(-60, 60);
      G.attackScene.explosions.push({ x: ex, y: ey, life: 1, max: 1, size: rnd(30, 80), color: '#ff345d' });
      burst(G, ex, ey, '#ff345d', 15, 1.5); burst(G, ex, ey, '#ffb000', 10);
      if (nuclear) spawnMushroom(G, ex, ey, '#ff345d', 0.8);
      else { playBoom(0.4); spawnShockwave(G, ex, ey, '#ff345d', 80); }
      if (nuclear && i === 0) { registerNuke(G); nukeImpact(G, ex, ey, W, H); }
      G.shake = Math.max(G.shake, 12); G.flash = 0.8; G.flashColor = '#ff345d';
    });
  }
  scheduleEvent(G, timeToTarget + count * 0.3 + 0.5, () => resolveAttack(G, fromKey, strength));
}

function resolveAttack(G, fromKey, strength) {
  const n = NATIONS[fromKey]; const ai = G.ai[fromKey];
  // Defense buildings and own military both protect; losses are capped (no one-shot defeat)
  const damage = Math.max(0, strength - playerDefensePower(G));
  if (damage > 0) {
    const moneyLoss = attackMoneyLoss(damage, G.income);
    const milLoss = Math.floor(Math.min(damage * 0.3, G.mil * 0.4));
    G.money -= moneyLoss; G.mil = Math.max(0, G.mil - milLoss);
    addLog(G, `\u{1F4A5} ${n.flag} Angriff! -${moneyLoss}$ -${milLoss} Mil`, 'r');
    if (damage > 20 && G.buildings.length > 0) {
      const idx = Math.floor(Math.random() * G.buildings.length);
      const b = G.buildings[idx];
      addLog(G, `\u{1F3DE}\uFE0F ${BLDS[b.type].label} zerst\u00f6rt!`, 'r');
      spawnMushroom(G, b.x, b.y, '#ff345d', 0.6);
      addRuin(G, b.x, b.y);
      G.buildings.splice(idx, 1);
    }
    G.shake = 15; G.flash = 1; G.flashColor = '#ff345d'; playNuke(0.6);
    if (damage > 30) G.screenCrack = { life: 3 };
  } else {
    addLog(G, `\u{1F6E1}\uFE0F ${n.flag} Angriff abgewehrt!`, 'g');
    G.hostility[fromKey] = Math.max(0, G.hostility[fromKey] - 5);
    playBuild();
    showBanner(G, '\u{1F6E1}\uFE0F ABGEWEHRT!', '#00ff9d', 1.5);
    spawnShockwave(G, MAP_POS[G.nation].x * W, MAP_POS[G.nation].y * H, '#00ff9d', 100);
  }

  // Counter-attack if player has offense
  if (G.offense > 0 && damage > 0) {
    const counter = Math.floor(G.offense * 0.8);
    G.hostility[fromKey] = Math.min(100, G.hostility[fromKey] + counter * 0.3);
    const pFrom = MAP_POS[G.nation], aTo = MAP_POS[fromKey];
    const pfx = pFrom.x * W, pfy = pFrom.y * H, atx = aTo.x * W, aty = aTo.y * H;
    const cAngle = Math.atan2(aty - pfy, atx - pfx), cSpeed = 220;
    const cCount = Math.min(4, Math.floor(G.offense / 20) + 1);
    for (let i = 0; i < cCount; i++) {
      scheduleEvent(G, i * 0.2, () => {
        const m = { x: pfx + rnd(-10, 10), y: pfy + rnd(-10, 10), vx: Math.cos(cAngle) * cSpeed + rnd(-10, 10), vy: Math.sin(cAngle) * cSpeed + rnd(-10, 10), color: '#a855f7', life: 2.5, max: 2.5 };
        G.aiMissiles.push(m);
        spawnSmoke(G, pfx, pfy, '#a855f7');
      });
    }
    const cTravelTime = Math.hypot(atx - pfx, aty - pfy) / cSpeed;
    scheduleEvent(G, cTravelTime + 0.5, () => {
      if (ai && ai.buildings.length > 0) {
        const b = removeAIBuilding(ai, Math.floor(Math.random() * ai.buildings.length));
        burst(G, b.x, b.y, '#a855f7', 20, 1.5); floatText(G, b.x, b.y - 25, 'ZERST\u00d6RT!', '#a855f7', 18);
        spawnMushroom(G, b.x, b.y, '#a855f7', 0.7);
        addRuin(G, b.x, b.y);
        G.aiExplosions.push({ x: b.x, y: b.y, life: 1, max: 1, size: rnd(25, 50) });
        addLog(G, `\u{1F680} Gegenangriff zerst\u00f6rt ${n.flag} ${BLDS[b.type].label}!`, 'p');
      }
      addLog(G, `\u{1F680} Gegenangriff auf ${n.flag} ${n.name}!`, 'p'); playBoom(0.3);
    });
  }
}

// ====== PLAYER ATTACK (K = conventional, N = nuclear) ======
export const NUKE_COOLDOWN = 30;      // seconds between nuclear strikes
export const NUKE_MAX_DESTROYED = 3;  // buildings destroyed by one nuclear strike
export const nukeMaxDestroyed = G => NUKE_MAX_DESTROYED + (hasPerk(G, 'precision') ? 2 : 0);
export const NUKE_WORLD_OUTRAGE = 12; // hostility of every other nation
export const NUKE_TARGET_HOSTILITY = 40;

export function counterAttack(G, targetKey, nuclear = false) {
  if (G.offense <= 0) { addLog(G, 'Kein Raketensilo! Baue erst Raketensilos!', 'r'); playAlert(); return; }
  if (G.attackCooldown > 0) { addLog(G, 'Raketen laden nach...', 'y'); playAlert(); return; }
  if (nuclear && G.nukeCooldown > 0) { addLog(G, `Atomwaffen noch nicht bereit! (${Math.ceil(G.nukeCooldown)}s)`, 'y'); playAlert(); return; }

  const n = NATIONS[targetKey]; const ai = G.ai[targetKey];
  const pN = NATIONS[G.nation];
  const col = nuclear ? '#ff6a00' : '#a855f7';
  G.hostility[targetKey] = Math.min(100, G.hostility[targetKey] + 15);

  const from = MAP_POS[G.nation], to = MAP_POS[targetKey];
  const fx = from.x * W, fy = from.y * H, tx = to.x * W, ty = to.y * H;
  const angle = Math.atan2(ty - fy, tx - fx), speed = 250;

  const count = Math.min(6, Math.floor(G.offense / 15) + 1);
  const missiles = [];
  for (let i = 0; i < count; i++) {
    missiles.push({ x: fx + rnd(-15, 15), y: fy + rnd(-15, 15), vx: Math.cos(angle) * speed + rnd(-15, 15), vy: Math.sin(angle) * speed + rnd(-15, 15), color: col });
  }
  G.attackScene = { missiles, explosions: [] }; G.sceneTimer = 4;
  G.shake = 8; G.flash = 0.6; G.flashColor = col;
  if (nuclear) {
    addLog(G, `\u2622\uFE0F ${pN.flag} ATOMSCHLAG auf ${n.flag} ${n.name}!`, 'r'); playNukeAlarm();
    news(G, `\u2622 ${pN.flag} ${pN.name} feuert Atomrakete auf ${n.flag} ${n.name}!`);
    showBanner(G, `\u2622\uFE0F ATOMSCHLAG \u2192 ${n.flag} ${n.name}!`, col, 3);
    G.nukeCooldown = NUKE_COOLDOWN;
    G.playerNukes = (G.playerNukes || 0) + 1;
  } else {
    addLog(G, `\u{1F680} ${pN.flag} greift ${n.flag} ${n.name} an! ${count} Raketen!`, 'p'); playSiren();
    news(G, `Raketenangriff: ${pN.flag} ${pN.name} beschie\u00dft ${n.flag} ${n.name}`);
    showBanner(G, `\u{1F680} ${pN.flag} \u2192 ${n.flag} ${n.name}!`, col, 2);
  }
  spawnSmoke(G, fx, fy, col);
  G.attackCooldown = hasPerk(G, 'precision') ? 3 : 5;

  const timeToTarget = Math.hypot(tx - fx, ty - fy) / speed;

  if (nuclear) {
    nukeCinematic(G, { from: { x: fx, y: fy }, lead: missiles[0], flight: timeToTarget, caption: '\u2622 STARTFREIGABE ERTEILT', color: '#ff6a00' });
  } else if (!camBusy(G)) {
    const lead = missiles[0];
    camSequence(G, [
      { at: () => ({ x: lead.x, y: lead.y }), zoom: 1.18, move: 0.45, hold: Math.max(0.2, timeToTarget - 0.45) },
      { at: { x: tx, y: ty }, zoom: 1.25, move: 0.2, hold: 0.5 },
      { at: null, zoom: 1, move: 0.8, hold: 0 },
    ]);
  }

  for (let i = 0; i < count; i++) {
    scheduleEvent(G, timeToTarget + i * 0.25, () => {
      if (!G.attackScene) return;
      const ex = tx + rnd(-50, 50), ey = ty + rnd(-50, 50);
      G.attackScene.explosions.push({ x: ex, y: ey, life: 1, max: 1, size: rnd(25, 60), color: col });
      burst(G, ex, ey, col, 15, 1.5); burst(G, ex, ey, '#ffb000', 10);
      if (nuclear) {
        spawnMushroom(G, ex, ey, col, 1.1);
        spawnEMP(G, ex, ey);
        if (i === 0) { registerNuke(G); G.slowMo = 0.8; G.slowMoFactor = 0.3; nukeImpact(G, ex, ey, W, H); }
        G.shake = Math.max(G.shake, 16); G.flash = 1; G.flashColor = '#ffffff';
      } else {
        spawnShockwave(G, ex, ey, col, 70); playBoom(0.3);
        G.shake = Math.max(G.shake, 8); G.flash = 0.5; G.flashColor = col;
      }
    });
  }

  scheduleEvent(G, timeToTarget + count * 0.25 + 0.5, () => {
    if (nuclear) { resolveNuclearStrike(G, targetKey); return; }
    if (ai && ai.buildings.length > 0) {
      const b = removeAIBuilding(ai, Math.floor(Math.random() * ai.buildings.length));
      burst(G, b.x, b.y, '#ff345d', 20, 1.5); floatText(G, b.x, b.y - 25, 'BOOM!', '#ff345d', 20);
      addRuin(G, b.x, b.y);
      spawnShockwave(G, b.x, b.y, col, 90);
      addLog(G, `\u{1F4A5} ${BLDS[b.type].label} von ${n.flag} zerst\u00f6rt!`, 'p');
    }
    addLog(G, `\u{1F680} Angriff auf ${n.flag} ${n.name} abgeschlossen!`, 'p'); playBoom(0.5);
    G.hostility[targetKey] += 20;
    const theirAllies = ALLY_MAP[targetKey] || [];
    theirAllies.forEach(ally => {
      if (ally !== G.nation) {
        // FIX: Current allies don't get angry when you attack their former ally
        if (G.allies.includes(ally)) {
          const allyHostilityToTarget = G.hostility[targetKey] || 0;
          if (allyHostilityToTarget > 40) {
            // Common enemy bonus: ally approves of you fighting their enemy
            G.hostility[ally] = Math.max(0, G.hostility[ally] - 5);
            addLog(G, `\u{1F91D} ${NATIONS[ally].flag} unterst\u00fctzt den Angriff auf ihren Feind! (-5)`, 'g');
          } else {
            // Mild concern but no real anger
            G.hostility[ally] += 2;
            addLog(G, `\u26A0\uFE0F ${NATIONS[ally].flag} ist besorgt \u00fcber Eskalation (+2)`, 'y');
          }
        } else {
          G.hostility[ally] += 10;
          addLog(G, `\u{1F621} ${NATIONS[ally].flag} ist w\u00fctend \u00fcber deinen Angriff! (+10)`, 'y');
        }
      }
    });

  });
}

// Nuclear strike: heavy damage, but the whole world turns against you
function resolveNuclearStrike(G, targetKey) {
  const n = NATIONS[targetKey]; const ai = G.ai[targetKey];
  let destroyed = 0;
  while (ai && ai.buildings.length > 0 && destroyed < nukeMaxDestroyed(G)) {
    const b = removeAIBuilding(ai, Math.floor(Math.random() * ai.buildings.length));
    burst(G, b.x, b.y, '#ff6a00', 25, 1.6);
    spawnMushroom(G, b.x, b.y, '#ff6a00', 0.8);
    addRuin(G, b.x, b.y, 40);
    destroyed++;
  }
  if (ai) ai.mil = Math.floor(ai.mil * 0.5);
  const pos = MAP_POS[targetKey];
  floatText(G, pos.x * W, pos.y * H - 40, `\u2622\uFE0F -${destroyed} Geb\u00e4ude, Milit\u00e4r halbiert`, '#ff6a00', 18);
  addLog(G, `\u2622\uFE0F ${n.flag} ${n.name} verw\u00fcstet: ${destroyed} Geb\u00e4ude zerst\u00f6rt, Milit\u00e4r halbiert!`, 'r');
  playNuke(0.8);

  G.hostility[targetKey] += NUKE_TARGET_HOSTILITY;
  // World outrage: everyone else, allies included
  for (const k of G.enemyNations) {
    if (k === targetKey) continue;
    G.hostility[k] += NUKE_WORLD_OUTRAGE;
  }
  addLog(G, `\u{1F30D} Weltweite Emp\u00f6rung! Alle Nationen +${NUKE_WORLD_OUTRAGE} Feindseligkeit`, 'r');
}

// ====== NUCLEAR WINTER ======
export function triggerNuclearWinter(G) {
  G.nuclearWinter = true;
  G.nuclearWinterTimer = 0;
  G.income = Math.floor(G.income * 0.7);
  addLog(G, '\u2744\uFE0F NUKLEARWINTER! Globales Einkommen -30%!', 'r');
  showBanner(G, '\u2744\uFE0F NUKLEARWINTER EINGESETZT!', '#88ccff', 4);
  playNuclearWinter();
  news(G, 'Nuklearwinter! Asche verdunkelt den Himmel, Einkommen weltweit -30 %');
}

// ====== AI vs AI COMBAT ======
export function aiVsAiAttack(G, attackerKey, defenderKey) {
  const atkN = NATIONS[attackerKey], defN = NATIONS[defenderKey];
  const atkAi = G.ai[attackerKey], defAi = G.ai[defenderKey];
  if (!atkAi || !defAi) return;

  const from = MAP_POS[attackerKey], to = MAP_POS[defenderKey];
  const fx = from.x * W, fy = from.y * H, tx = to.x * W, ty = to.y * H;
  const angle = Math.atan2(ty - fy, tx - fx);

  const count = Math.min(4, Math.floor(atkAi.mil / 15) + 1);
  for (let i = 0; i < count; i++) {
    scheduleEvent(G, i * 0.3, () => {
      const m = { x: fx + rnd(-15, 15), y: fy + rnd(-15, 15), vx: Math.cos(angle) * 180 + rnd(-15, 15), vy: Math.sin(angle) * 180 + rnd(-15, 15), color: atkN.color, life: 2.5, max: 2.5 };
      G.aiMissiles.push(m);
    });
  }

  const travelTime = Math.hypot(tx - fx, ty - fy) / 180;
  scheduleEvent(G, travelTime + 0.5, () => {
    const ex = tx + rnd(-40, 40), ey = ty + rnd(-40, 40);
    G.aiExplosions.push({ x: ex, y: ey, life: 1.2, max: 1.2, size: rnd(20, 50) });
    burst(G, ex, ey, defN.color, 12, 0.8); burst(G, ex, ey, '#ffb000', 8, 0.6);
    spawnMushroom(G, ex, ey, atkN.color, 0.5);
    spawnShockwave(G, ex, ey, atkN.color, 60);
    const atkPower = atkAi.mil * 0.6;
    const defPower = defAi.defense * 1.2;
    const dmg = Math.max(0, atkPower - defPower);
    if (dmg > 5 && defAi.buildings.length > 0) {
      const idx = Math.floor(Math.random() * defAi.buildings.length);
      const b = defAi.buildings[idx];
      floatText(G, b.x, b.y - 20, '\u{1F4A5}', atkN.color);
      defAi.buildings.splice(idx, 1);
      defAi.mil = Math.max(0, defAi.mil - dmg * 0.3);
      addLog(G, `\u2694\uFE0F ${atkN.flag} vs ${defN.flag}: ${BLDS[b.type].label} zerst\u00f6rt!`, 'y');
    } else {
      addLog(G, `\u2694\uFE0F ${atkN.flag} vs ${defN.flag}: Angriff abgewehrt!`, 'c');
    }
    playBoom(0.15);
  });
}

// We need W, H from the canvas - use a getter approach
let W = 0, H = 0;
export function setDimensions(w, h) { W = w; H = h; }
