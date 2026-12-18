// ====== MAIN GAME MODULE (Entry Point for Geopolitik) ======
import { NATIONS, BLDS, MAP_POS, ALLY_MAP } from './data.js';
import { doDiplomacy, decayDiplomacy, driftHostility, diplomacyCost } from './diplomacy.js';
import { checkResearch, hasPerk, chooseDecision, setupDecisionEvents, hideDecision } from './research.js';
import { ultimatum, aidRequest, armsDeal } from './events.js';
import { checkEnding, ENDINGS, endingLog, trackMilitary } from './goals.js';
import { startTutorial, updateTutorial, setupTutorialEvents } from './tutorial.js';
import { createState, selectNation } from './state.js';
import { burst, floatText, addLog, processScheduledEvents, sumLevels } from './helpers.js';
import { spawnShockwave, spawnEMP, showBanner, calcDefcon, updateDefconDisplay, drawScreenCrack, drawScanlines, drawBanner } from './effects.js';
import { updateCamera, applyCamera, screenToWorld, skipCinematic, victoryTour, defeatSequence, updateEndSequences, cineEnd, camHome } from './camera.js';
import { updateFx, drawWorldFx, drawScreenFx, drawGlitch, addRuin } from './fx.js';
import { news, updateNews } from './news.js';
import { updateAI, removeAIBuilding } from './ai.js';
import { drawTitleScreen, drawCountrySelect, drawWorldMap, drawGameOver, drawVictory, menuNationAt } from './renderer.js';
import { launchAttack, counterAttack, aiVsAiAttack, setDimensions } from './combat.js';
import { drawHUD, drawIntel, drawBuildBar, setupBuildBarEvents, showNukeConfirm, hideNukeConfirm, setupNukeConfirmEvents } from './ui.js';
import { growMil, buildCost, BAL } from './balance.js';
import { arcadeHello, arcadeStart, arcadeFinish, onArcadeMessage } from './arcade.js';
import { initAudio, playBuild, playAlert, playNukeArm, playBoom, playSiren, playSpy, playVictory as playVictorySound, startMusic, stopMusic, updateMusic, pauseMusic } from './audio.js';

// ====== CANVAS SETUP ======
const cv = document.getElementById('gc');
const cx = cv.getContext('2d');
let W, H;

// ====== GAME STATE ======
let G = createState();

// Buildings are stored in pixels, nations relative to the screen:
// on resize, scale every stored position so buildings stay with their nation.
function rescalePositions(sx, sy) {
  const scale = arr => { for (const o of arr || []) { o.x *= sx; o.y *= sy; } };
  scale(G.buildings);
  for (const k of Object.keys(G.ai)) scale(G.ai[k].buildings);
  scale(G.aiBuildAnims);
}

function resize() {
  const oldW = W, oldH = H;
  W = cv.width = innerWidth;
  H = cv.height = innerHeight;
  setDimensions(W, H);
  if (oldW && oldH && (oldW !== W || oldH !== H)) rescalePositions(W / oldW, H / oldH);
}
resize();
addEventListener('resize', resize);

// ====== PLAYER BUILDING ======
function canBuild(type, mx, my) {
  const spec = BLDS[type];
  if (!spec || G.money < buildCost(G, type, spec.cost)) return false;
  const cp = MAP_POS[G.nation];
  if (Math.hypot(mx - cp.x * W, my - cp.y * H) > 180) return false;
  for (const b of G.buildings) { if (Math.hypot(b.x - mx, b.y - my) < 25) return false; }
  return true;
}

function build(type, mx, my) {
  if (!canBuild(type, mx, my)) {
    if (G.money < buildCost(G, type, BLDS[type]?.cost || 0)) addLog(G, 'Nicht genug Geld!', 'r');
    else addLog(G, 'Zu weit weg! Baue n\u00e4her am Kern.', 'r');
    playAlert(); return;
  }
  const spec = BLDS[type];
  const cost = buildCost(G, type, spec.cost);
  G.money -= cost;
  G.buildings.push({ type, x: mx, y: my, level: 1, hp: 100, maxHp: 100, builtAt: Date.now() });
  burst(G, mx, my, spec.color, 20, 1.2);
  floatText(G, mx, my - 30, `${spec.label}!`, spec.color);
  addLog(G, `\u{1F3D7}\uFE0F ${spec.label} gebaut! (-${cost}$)`, 'g');
  playBuild();
  if (type === 'milbase') G.mil += 3;
  if (type === 'defense') G.defense += 5;
  if (type === 'silo') { G.offense += 15; addLog(G, '\u{1F680} Raketen bereit!', 'p'); }
  if (type === 'spyhq') { G.spies += 1; addLog(G, '\u{1F575}\uFE0F Spione rekrutiert! (X=Spionieren)', 'p'); }
}

function upgradePlayerBuilding(mx, my) {
  let closest = -1, closestDist = 999;
  for (let i = 0; i < G.buildings.length; i++) {
    const b = G.buildings[i];
    const d = Math.hypot(b.x - mx, b.y - my);
    if (d < 30 && d < closestDist && b.level < 3) { closest = i; closestDist = d; }
  }
  if (closest < 0) { addLog(G, 'Kein Geb\u00e4ude in der N\u00e4he zum Upgraden!', 'y'); playAlert(); return; }
  const b = G.buildings[closest];
  const spec = BLDS[b.type];
  const cost = Math.floor(buildCost(G, b.type, spec.cost) * b.level * 1.2); // rises with the economy too
  if (G.money < cost) { addLog(G, `Nicht genug Geld! (${cost}$ n\u00f6tig)`, 'r'); playAlert(); return; }
  G.money -= cost;
  b.level++; b.hp = 100 * b.level; b.maxHp = 100 * b.level;
  burst(G, b.x, b.y, '#ffffff', 15, 1);
  burst(G, b.x, b.y, spec.color, 10, 0.8);
  floatText(G, b.x, b.y - 30, `\u2B06 Lvl ${b.level}!`, spec.color, 18);
  spawnShockwave(G, b.x, b.y, spec.color, 60);
  addLog(G, `\u2B06 ${spec.label} \u2192 Lvl ${b.level}! (-${cost}$)`, 'g');
  playBuild();
}

// ====== SPY MISSION SYSTEM ======
function executeSpyMission(G, targetKey) {
  if (G.spies <= 0 || G.spyCooldown > 0) return;
  const n = NATIONS[targetKey];
  const ai = G.ai[targetKey];
  G.spyCooldown = hasPerk(G, 'agents') ? 5 : 8;
  const spyPower = G.spies;
  const roll = Math.random();
  const pos = MAP_POS[targetKey];
  const px = pos.x * W, py = pos.y * H;

  if (roll < 0.35) {
    // SABOTAGE: Destroy a random building
    if (ai && ai.buildings.length > 0) {
      const b = removeAIBuilding(ai, Math.floor(Math.random() * ai.buildings.length));
      const spec = BLDS[b.type];
      burst(G, b.x, b.y, '#ff2bd6', 25, 1.5);
      burst(G, b.x, b.y, '#ffffff', 10, 0.8);
      floatText(G, b.x, b.y - 25, `\u{1F4A5} SABOTAGE!`, '#ff2bd6', 18);
      G.glitch = 0.7; addRuin(G, b.x, b.y);
      news(G, `Mysteri\u00f6se Explosion in ${n.flag} ${n.name}: ${spec.label} zerst\u00f6rt`);
      spawnShockwave(G, b.x, b.y, '#ff2bd6', 80);
      addLog(G, `\u{1F575}\uFE0F Sabotage! ${n.flag} ${spec.label} zerst\u00f6rt!`, 'p');
      G.hostility[targetKey] = Math.min(100, G.hostility[targetKey] + 10);
      playBoom(0.4);
    } else {
      addLog(G, `\u{1F575}\uFE0F ${n.flag} hat keine Geb\u00e4ude zum Sabotieren!`, 'y');
    }
  } else if (roll < 0.6) {
    // INTEL: Reveal detailed info + reduce hostility
    const intel = [];
    if (ai) {
      intel.push(`Mil: ${Math.floor(ai.mil)} | Def: ${Math.floor(ai.defense)} | Off: ${Math.floor(ai.offense)}`);
      intel.push(`Geld: ${Math.floor(ai.money)}$ | Tech: ${Math.floor(ai.tech)}`);
      const types = {}; ai.buildings.forEach(b => { types[b.type] = (types[b.type] || 0) + 1; });
      intel.push(Object.entries(types).map(([t, c]) => `${BLDS[t].label}\u00d7${c}`).join(', '));
    }
    // Capped so spying can't replace diplomacy: 8 / 10 / 12 ... max 16
    const intelBonus = Math.min(16, 6 + 2 * spyPower) + (hasPerk(G, 'agents') ? 6 : 0);
    G.hostility[targetKey] = Math.max(0, G.hostility[targetKey] - intelBonus);
    addLog(G, `\u{1F575}\uFE0F Intel: ${n.flag} — ${intel.join(' | ')}`, 'c');
    addLog(G, `\u{1F575}\uFE0F Beziehungen zu ${n.flag} verbessert durch verdeckte Diplomatie! (-${intelBonus})`, 'g');
    spawnShockwave(G, px, py, '#ff2bd6', 100);
    playSpy();
  } else if (roll < 0.8) {
    // STEAL MONEY
    const stolen = Math.floor(30 + spyPower * 20 + Math.random() * 40);
    G.money += stolen;
    if (ai) ai.money = Math.max(0, ai.money - stolen);
    floatText(G, px, py - 30, `+${stolen}$`, '#ff2bd6', 18);
    burst(G, px, py, '#ff2bd6', 20, 1);
    addLog(G, `\u{1F575}\uFE0F Geld gestohlen! +${stolen}$ von ${n.flag}!`, 'p');
    G.hostility[targetKey] = Math.min(100, G.hostility[targetKey] + 5);
    playSpy();
  } else {
    // CAUGHT! Spy fails, hostility increases
    G.hostility[targetKey] = Math.min(100, G.hostility[targetKey] + 15);
    floatText(G, px, py - 30, `\u{1F6A8} ERWISCHT!`, '#ff345d', 18);
    burst(G, px, py, '#ff345d', 15, 1);
    addLog(G, `\u{1F575}\uFE0F Spion entdeckt! ${n.flag} ist w\u00fctend! (+15)`, 'r');
    showBanner(G, `\u{1F6A8} SPION ERWISCHT! ${n.flag}`, '#ff345d', 2);
    news(G, `Spionageskandal: ${n.flag} ${n.name} enttarnt Agenten aus ${NATIONS[G.nation].flag}`);
    playSiren();
  }
}

// ====== GAME LOGIC ======
function updateGame(dt) {
  if (G.mode !== 'playing') return;
  if (G.nukeConfirm || G.paused || G.decision) return; // world holds its breath (dialog or pause)

  // Slow motion
  if (G.slowMo > 0) { G.slowMo -= dt; dt *= G.slowMoFactor; if (G.slowMo <= 0) G.slowMoFactor = 1; }

  G.turnTimer += dt;
  G.clock += dt;
  if (G.attackCooldown > 0) G.attackCooldown -= dt;
  if (G.nukeCooldown > 0) G.nukeCooldown -= dt;

  // Player income (Nuclear Winter penalty)
  const bl = G.buildings;
  const winterPenalty = G.nuclearWinter ? 0.7 : 1; // -30% income
  const factoryBoost = hasPerk(G, 'industry') ? 1.25 : 1, bankBoost = hasPerk(G, 'worldbank') ? 1.1 : 1;
  G.income = (10 + NATIONS[G.nation].eco * 2 + sumLevels(bl, 'factory', BAL.factoryIncome) * factoryBoost) * winterPenalty * bankBoost;
  G.money += G.income * dt;
  G.tech += sumLevels(bl, 'lab', 2) * dt;
  G.mil = growMil(G.mil, bl, dt);
  G.defense = NATIONS[G.nation].mil + sumLevels(bl, 'defense', 5);
  G.offense = sumLevels(bl, 'silo', 15);

  // Spies update
  if (G.spyCooldown > 0) G.spyCooldown -= dt;
  if (G.diplomacyCooldown > 0) G.diplomacyCooldown -= dt;
  G.spies = sumLevels(bl, 'spyhq');

  // Trade route pulse animation
  G.tradePulse = (G.tradePulse || 0) + dt * 2;

  // AI updates
  for (const k of G.enemyNations) updateAI(k, G, dt, W, H);

  // Hostility drifts toward a baseline per nation (see diplomacy.js)
  driftHostility(G, dt);
  // Alliance fatigue: more allies = more jealousy between them
  const allyCount = G.allies.length;
  const allyFatigue = allyCount >= 3 ? 1.5 : allyCount >= 2 ? 0.8 : 0; // extra hostility/s per ally when many allies
  // Alliance fatigue: allies get jealous when you have many
  G.allies.forEach(a => {
    const fatigueDrift = allyFatigue * dt;
    G.hostility[a] = Math.min(100, G.hostility[a] + fatigueDrift);
    G.hostility[a] = Math.max(0, G.hostility[a] - 2.5 * dt);
  });

  // Nuclear Winter timer (income penalty is applied above via winterPenalty)
  if (G.nuclearWinter) G.nuclearWinterTimer = (G.nuclearWinterTimer || 0) + dt;

  // Ally betrayal
  for (let i = G.allies.length - 1; i >= 0; i--) {
    const a = G.allies[i];
    if (G.hostility[a] > 75) {
      G.allies.splice(i, 1);
      addLog(G, `\u{1F494} ${NATIONS[a].flag} ${NATIONS[a].name} bricht das B\u00fcndnis!`, 'r');
      playSiren(); G.shake = 5; G.flash = 0.5; G.flashColor = '#ff345d';
      showBanner(G, `\u{1F494} VERRAT! ${NATIONS[a].flag} bricht B\u00fcndnis!`, '#ff345d', 3);
      news(G, `${NATIONS[a].flag} ${NATIONS[a].name} k\u00fcndigt das B\u00fcndnis mit ${NATIONS[G.nation].flag}`);
      spawnEMP(G, MAP_POS[a].x * W, MAP_POS[a].y * H);
    }
  }
  // Make peace
  for (const k of [...G.enemyNations]) {
    if (!G.allies.includes(k) && G.hostility[k] < 8) {
      G.allies.push(k);
      addLog(G, `\u{1F91D} ${NATIONS[k].flag} ${NATIONS[k].name} ist jetzt VERB\u00dcNDET!`, 'g');
      playBuild(); G.flash = 0.3; G.flashColor = '#00ff9d';
      showBanner(G, `\u{1F91D} FRIEDEN! ${NATIONS[k].flag} verb\u00fcndet!`, '#00ff9d', 3);
      news(G, `Historisch: ${NATIONS[k].flag} ${NATIONS[k].name} und ${NATIONS[G.nation].flag} schlie\u00dfen B\u00fcndnis`, false);
      spawnShockwave(G, MAP_POS[k].x * W, MAP_POS[k].y * H, '#00ff9d', 120);
    }
  }

  // Turn system
  if (G.turnTimer >= G.turnLength) { G.turnTimer = 0; G.turn++; processTurn(); }

  // Keep hostility in 0..100 (events and combat add without bounds)
  for (const k of G.enemyNations) G.hostility[k] = Math.min(100, Math.max(0, G.hostility[k]));

  // DEFCON
  G.defcon = calcDefcon(G);
  updateDefconDisplay(G);

  // Nuclear Winter: lock DEFCON to 1 if winter active
  if (G.nuclearWinter) G.defcon = 1;

  // Weather particles
  G.weatherTimer += dt;
  if (G.weatherTimer > 0.05) {
    G.weatherTimer = 0;
    updateWeather(G, W, H);
  }
  for (let i = G.weatherParticles.length - 1; i >= 0; i--) {
    const p = G.weatherParticles[i];
    p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
    if (p.life <= 0 || p.y > H + 20 || p.x < -20 || p.x > W + 20) G.weatherParticles.splice(i, 1);
  }

  // Background music
  updateMusic(G);

  // Process scheduled events (replaces setTimeout)
  processScheduledEvents(G, dt);

  // Threats
  for (let i = G.threats.length - 1; i >= 0; i--) { G.threats[i].timer += dt; if (G.threats[i].timer >= G.threats[i].duration) G.threats.splice(i, 1); }

  // Attack scene
  if (G.attackScene) {
    G.sceneTimer -= dt;
    for (const m of G.attackScene.missiles || []) { m.x += m.vx * dt; m.y += m.vy * dt; }
    for (let i = (G.attackScene.explosions || []).length - 1; i >= 0; i--) { G.attackScene.explosions[i].life -= dt; if (G.attackScene.explosions[i].life <= 0) G.attackScene.explosions.splice(i, 1); }
    if (G.sceneTimer <= 0) G.attackScene = null;
  }

  // AI build animations
  for (let i = G.aiBuildAnims.length - 1; i >= 0; i--) { G.aiBuildAnims[i].timer += dt; if (G.aiBuildAnims[i].timer >= G.aiBuildAnims[i].duration) G.aiBuildAnims.splice(i, 1); }
  // AI missiles
  for (let i = G.aiMissiles.length - 1; i >= 0; i--) { const m = G.aiMissiles[i]; m.x += m.vx * dt; m.y += m.vy * dt; m.life -= dt; if (m.life <= 0) G.aiMissiles.splice(i, 1); }
  // AI explosions
  for (let i = G.aiExplosions.length - 1; i >= 0; i--) { G.aiExplosions[i].life -= dt; if (G.aiExplosions[i].life <= 0) G.aiExplosions.splice(i, 1); }
  // Mushroom clouds
  for (let i = G.mushroomClouds.length - 1; i >= 0; i--) { G.mushroomClouds[i].timer += dt; if (G.mushroomClouds[i].timer >= G.mushroomClouds[i].duration) G.mushroomClouds.splice(i, 1); }
  // Shockwaves
  for (let i = G.shockwaves.length - 1; i >= 0; i--) { const sw = G.shockwaves[i]; sw.radius += sw.speed * dt; sw.life -= dt; if (sw.life <= 0 || sw.radius > sw.maxRadius) G.shockwaves.splice(i, 1); }
  // EMP
  for (let i = G.empFlashes.length - 1; i >= 0; i--) { G.empFlashes[i].life -= dt; if (G.empFlashes[i].life <= 0) G.empFlashes.splice(i, 1); }
  // Smoke
  for (let i = G.smokeTrails.length - 1; i >= 0; i--) { const s = G.smokeTrails[i]; s.x += s.vx * dt; s.y += s.vy * dt; s.vy -= 30 * dt; s.life -= dt; if (s.life <= 0) G.smokeTrails.splice(i, 1); }
  // Banner
  if (G.bannerTimer > 0) G.bannerTimer -= dt;
  // Screen crack
  if (G.screenCrack) { G.screenCrack.life -= dt; if (G.screenCrack.life <= 0) G.screenCrack = null; }

  // Particles
  for (let i = G.particles.length - 1; i >= 0; i--) { const p = G.particles[i]; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.97; p.vy *= 0.97; p.life -= dt; if (p.life <= 0) G.particles.splice(i, 1); }
  for (let i = G.texts.length - 1; i >= 0; i--) { G.texts[i].y -= 35 * dt; G.texts[i].life -= dt; if (G.texts[i].life <= 0) G.texts.splice(i, 1); }

  updateFx(G, dt);

  G.shake = Math.max(0, G.shake - 25 * dt);
  G.flash = Math.max(0, G.flash - 2 * dt);

  // LOSE condition
  if (G.money < -100) {
    G.mode = 'gameover';
    arcadeFinish(G);
    defeatSequence(G, W, H);
    news(G, `${NATIONS[G.nation].flag} ${NATIONS[G.nation].name} ist zusammengebrochen`);
    addLog(G, '\u{1F4A5} Nation zusammengebrochen!', 'r');
    showBanner(G, '\u{1F480} NATION GEFALLEN!', '#ff345d', 5);
  }

  // Endings: four ways to win, and round 50 ends every game (see goals.js)
  const endKey = G.mode === 'playing' ? checkEnding(G) : null;
  if (endKey) {
    const e = ENDINGS[endKey];
    G.ending = endKey; G.won = e.won;
    G.mode = 'victory';
    hideDecision(); G.decision = null;
    arcadeFinish(G);
    victoryTour(G, W, H);
    news(G, `${NATIONS[G.nation].flag} ${NATIONS[G.nation].name}: ${e.sub}`, !e.won);
    addLog(G, endingLog(G, endKey), e.won ? 'g' : 'c');
    showBanner(G, `${e.won ? '\u{1F389}' : '\u{1F3C1}'} ${e.title}`, e.color, 5);
    playVictorySound();
    return;
  }

  // Research milestones open a choice
  checkResearch(G);
}

function processTurn() {
  addLog(G, `\u2500\u2500 Runde ${G.turn} \u2500\u2500`, 'c');
  decayDiplomacy(G);
  trackMilitary(G);
  const canDecide = !G.decision && !G.cine.active && !G.nukeConfirm;
  const trade = hasPerk(G, 'worldbank') ? 2 : 1;

  // Diplomatic events
  if (G.allies.length > 0 && Math.random() < 0.2) {
    const ally = G.allies[Math.floor(Math.random() * G.allies.length)];
    const b = Math.floor((50 + Math.min(G.tech, BAL.tradeTechCap) * 0.5) * trade); G.money += b;
    addLog(G, `${NATIONS[ally].flag} Handel: +${b}$`, 'g');
  }

  const eventRoll = Math.random();
  if (eventRoll < 0.06) {
    // Spy scandal — targets NON-allies more often, allies only mildly
    const nonAllies = G.enemyNations.filter(k => !G.allies.includes(k));
    if (nonAllies.length > 0 && Math.random() < 0.6) {
      const t = nonAllies[Math.floor(Math.random() * nonAllies.length)];
      G.hostility[t] += 15;
      addLog(G, `\u{1F575}\uFE0F Spionage-Skandal mit ${NATIONS[t].flag}! (+15)`, 'r');
      showBanner(G, `\u{1F575}\uFE0F SPIONAGE! ${NATIONS[t].flag} entdeckt!`, '#ffb000', 2);
    } else if (G.allies.length > 0) {
      const a = G.allies[Math.floor(Math.random() * G.allies.length)];
      G.hostility[a] += 8;
      addLog(G, `\u{1F575}\uFE0F Spionage-Vorwurf! ${NATIONS[a].flag} ist ver\u00e4rgert! (+8)`, 'y');
    }
  } else if (eventRoll < 0.12) {
    const enemies = G.enemyNations.filter(k => !G.allies.includes(k) && G.hostility[k] > 20);
    if (enemies.length > 0) {
      const e = enemies[Math.floor(Math.random() * enemies.length)];
      G.hostility[e] = Math.max(0, G.hostility[e] - 25);
      addLog(G, `\u{1F54A}\uFE0F ${NATIONS[e].flag} bietet Frieden an! (-25 Feindseligkeit)`, 'g');
      showBanner(G, `\u{1F54A}\uFE0F Friedensangebot von ${NATIONS[e].flag}!`, '#00ff9d', 2);
    }
  } else if (eventRoll < 0.18) {
    // Border dispute — only with NON-allies
    const nonAllies = G.enemyNations.filter(k => !G.allies.includes(k));
    if (nonAllies.length > 0) {
      const t = nonAllies[Math.floor(Math.random() * nonAllies.length)];
      G.hostility[t] += 15;
      addLog(G, `\u{1F5FA}\uFE0F Grenzstreit mit ${NATIONS[t].flag} ${NATIONS[t].name}! (+15)`, 'y');
    }
  } else if (eventRoll < 0.24) {
    const all = G.enemyNations;
    if (all.length > 0) {
      const t = all[Math.floor(Math.random() * all.length)];
      G.hostility[t] = Math.max(0, G.hostility[t] - 10);
      addLog(G, `\u{1F3AD} Kulturaustausch mit ${NATIONS[t].flag}! (-10)`, 'g');
    }
  } else if (eventRoll < 0.27) {
    // Alliance doubt — reduced severity for allies
    if (G.allies.length > 0) {
      const a = G.allies[Math.floor(Math.random() * G.allies.length)];
      if (G.hostility[a] > 50) {
        G.hostility[a] += 5;
        addLog(G, `\u26A0\uFE0F ${NATIONS[a].flag} zweifelt am B\u00fcndnis! (${Math.floor(G.hostility[a])}/75 = Verrat)`, 'y');
      }
    }
  } else if (eventRoll < 0.32) {
    // NEW: Ally trade boost event
    if (G.allies.length > 0) {
      const a = G.allies[Math.floor(Math.random() * G.allies.length)];
      const bonus = Math.floor((30 + Math.min(G.tech, BAL.tradeTechCap) * 0.4) * trade);
      G.money += bonus;
      addLog(G, `\u{1F4B0} ${NATIONS[a].flag} Handelsabkommen! +${bonus}$`, 'g');
    }
  } else if (eventRoll < 0.36) {
    // Arms race event — non-allies get stronger
    const nonAllies = G.enemyNations.filter(k => !G.allies.includes(k));
    if (nonAllies.length > 0) {
      const t = nonAllies[Math.floor(Math.random() * nonAllies.length)];
      const ai = G.ai[t];
      if (ai) { ai.mil += 5; addLog(G, `\u{1F3AF} ${NATIONS[t].flag} r\u00fcstet auf! +5 Milit\u00e4r`, 'y'); }
    }
  } else if (eventRoll < 0.42) {
    // TRADE DISPUTE: Allies fight over trade terms (more likely with many allies)
    if (G.allies.length >= 2) {
      const a1 = G.allies[Math.floor(Math.random() * G.allies.length)];
      let a2;
      do { a2 = G.allies[Math.floor(Math.random() * G.allies.length)]; } while (a2 === a1);
      G.hostility[a1] += 8;
      G.hostility[a2] += 6;
      addLog(G, `\u{1F4E2} Handelsstreit! ${NATIONS[a1].flag} und ${NATIONS[a2].flag} streiten!`, 'y');
      showBanner(G, `\u{1F4E2} HANDELSSTREIT! ${NATIONS[a1].flag} vs ${NATIONS[a2].flag}`, '#ffb000', 2);
    } else if (G.allies.length === 1) {
      const a = G.allies[0];
      G.hostility[a] += 5;
      addLog(G, `\u{1F4E2} ${NATIONS[a].flag} ist unzufrieden mit Handelsbedingungen! (+5)`, 'y');
    }
  } else if (eventRoll < 0.47) {
    // ULTIMATUM: you decide (pay, refuse, threaten)
    if (canDecide) ultimatum(G);
  } else if (eventRoll < 0.52) {
    // COUP RISK: Random ally with high hostility gets a coup event
    if (G.allies.length > 0) {
      const highHostilityAllies = G.allies.filter(a => G.hostility[a] > 30);
      if (highHostilityAllies.length > 0) {
        const a = highHostilityAllies[Math.floor(Math.random() * highHostilityAllies.length)];
        G.hostility[a] += 12;
        addLog(G, `\u{1F3F3}\uFE0F Putsch-Gefahr in ${NATIONS[a].flag}! (+12 Feindseligkeit)`, 'r');
        showBanner(G, `\u{1F3F3}\uFE0F PUTSCH! ${NATIONS[a].flag} instabil!`, '#ff345d', 2);
      }
    }
  }

  // More events with a choice
  if (canDecide && !G.decision && G.turn >= 3 && Math.random() < 0.1) (Math.random() < 0.5 ? aidRequest : armsDeal)(G);

  // AI attacks on player
  for (const k of G.enemyNations) {
    if (G.allies.includes(k)) continue;
    const h = G.hostility[k];
    if (h > 60 && Math.random() < h / 200) launchAttack(G, k);
    if (h > 80 && Math.random() < 0.3) launchAttack(G, k);
  }

  // AI vs AI conflicts
  if (Math.random() < 0.15 + G.turn * 0.01) {
    const nonPlayer = G.enemyNations;
    if (nonPlayer.length >= 2) {
      const a = nonPlayer[Math.floor(Math.random() * nonPlayer.length)];
      const aAllies = ALLY_MAP[a] || [];
      const possible = nonPlayer.filter(k => k !== a && !aAllies.includes(k));
      if (possible.length > 0) {
        const b = possible[Math.floor(Math.random() * possible.length)];
        aiVsAiAttack(G, a, b);
      }
    }
  }

  // Intel reports
  if (Math.random() < 0.3) {
    const randomNation = G.enemyNations[Math.floor(Math.random() * G.enemyNations.length)];
    const ai = G.ai[randomNation]; if (ai && ai.buildings.length > 0) {
      const n = NATIONS[randomNation];
      const types = {}; ai.buildings.forEach(b => { types[b.type] = (types[b.type] || 0) + 1; });
      const summary = Object.entries(types).map(([t, c]) => `${BLDS[t].label}\u00d7${c}`).join(', ');
      addLog(G, `\u{1F4E1} ${n.flag} ${n.name}: ${summary} \u{1F4B0}${Math.floor(ai.money)}$`, 'c');
    }
  }
}

// ====== DRAW ======
function drawPauseOverlay() {
  cx.save();
  cx.fillStyle = 'rgba(4,7,20,.7)'; cx.fillRect(0, 0, W, H);
  cx.textAlign = 'center';
  cx.shadowColor = '#00d9ff'; cx.shadowBlur = 30;
  cx.fillStyle = '#00d9ff'; cx.font = `900 ${Math.min(64, W / 10)}px Orbitron, Arial`;
  cx.fillText('PAUSE', W / 2, H / 2);
  cx.shadowBlur = 0; cx.fillStyle = '#aab'; cx.font = '15px "Share Tech Mono", Arial';
  cx.fillText('P / Esc oder Klick: weiterspielen', W / 2, H / 2 + 40);
  cx.restore();
}

function draw() {
  cx.save();
  if (G.shake > 0) cx.translate((Math.random() - 0.5) * G.shake, (Math.random() - 0.5) * G.shake);
  if (G.mode === 'title') drawTitleScreen(cx, G, W, H);
  else if (G.mode === 'menu') drawCountrySelect(cx, G, W, H);
  else {
    // Map layer through the camera (zoom/pan); desaturated just before a nuclear impact
    cx.save();
    applyCamera(cx, G, W, H);
    drawWorldMap(cx, G, W, H, canBuild);
    drawWorldFx(cx, G, W, H);
    cx.restore();
    // Just before a nuclear impact the colours drain (cheap blend instead of a canvas filter)
    if (G.cine.desat > 0.01) {
      cx.save();
      cx.globalCompositeOperation = 'saturation'; cx.globalAlpha = 0.85 * G.cine.desat;
      cx.fillStyle = '#808080'; cx.fillRect(0, 0, W, H);
      cx.globalCompositeOperation = 'source-over'; cx.globalAlpha = 0.2 * G.cine.desat;
      cx.fillStyle = '#000'; cx.fillRect(0, 0, W, H);
      cx.restore();
    }
    drawScanlines(cx, W, H);
    if (!G.cine.active) drawBanner(cx, G, W, H); // during a cinematic the caption says it
    drawScreenFx(cx, G, W, H);
    if (G.mode === 'gameover' && G.endReveal) drawGameOver(cx, G, W, H);
    if (G.mode === 'victory' && G.endReveal) drawVictory(cx, G, W, H);
  }
  cx.restore();

  // Screen crack overlay
  drawScreenCrack(cx, G, W, H);

  // Red flash overlay for low DEFCON
  if (G.defcon <= 2 && G.mode === 'playing') {
    const pulse = Math.sin(Date.now() * 0.003) * 0.5 + 0.5;
    cx.save(); cx.fillStyle = `rgba(255,0,0,${pulse * 0.08})`; cx.fillRect(0, 0, W, H); cx.restore();
  }
  // Nuclear Winter blue pulse
  if (G.nuclearWinter && G.mode === 'playing') {
    const pulse = Math.sin(Date.now() * 0.002) * 0.5 + 0.5;
    cx.save(); cx.fillStyle = `rgba(136,204,255,${pulse * 0.04})`; cx.fillRect(0, 0, W, H); cx.restore();
  }

  drawGlitch(cx, cv, G, W, H);

  if (G.paused && G.mode === 'playing') drawPauseOverlay();

  drawHUD(G); drawIntel(G); drawBuildBar(G);
}

// ====== NUCLEAR STRIKE (N + confirmation) ======
function toggleNukeMode() {
  if (G.mode !== 'playing' || G.nukeConfirm) return;
  if (G.offense <= 0) { addLog(G, 'Kein Raketensilo! Atomwaffen brauchen Silos!', 'r'); playAlert(); return; }
  if (G.nukeCooldown > 0) { addLog(G, `\u2622\uFE0F Atomwaffen noch nicht bereit! (${Math.ceil(G.nukeCooldown)}s)`, 'y'); playAlert(); return; }
  if (G.attackCooldown > 0) { addLog(G, 'Raketen laden noch nach!', 'y'); playAlert(); return; }
  if (G.nukeMode) { G.nukeMode = false; addLog(G, 'Atomschlag abgebrochen', 'c'); return; }
  G.nukeMode = true; G.attackMode = false; G.diplomacyMode = false; G.spyMode = false;
  addLog(G, '\u2622\uFE0F ATOMSCHLAG: Klicke auf ein Ziel! (N=Abbruch)', 'r'); playSiren();
}

function openNukeConfirm(targetKey) {
  G.nukeMode = false;
  G.nukeConfirm = targetKey;
  showNukeConfirm(G, targetKey);
  playNukeArm();
}

function confirmNuke() {
  const k = G.nukeConfirm;
  if (!k) return;
  G.nukeConfirm = null;
  hideNukeConfirm();
  counterAttack(G, k, true);
}

function cancelNuke() {
  if (!G.nukeConfirm) return;
  G.nukeConfirm = null;
  hideNukeConfirm();
  addLog(G, '\u{1F54A}\uFE0F Atomschlag abgebrochen. Die Welt atmet auf.', 'g');
}

setupNukeConfirmEvents(confirmNuke, cancelNuke);
setupDecisionEvents(() => G);
setupTutorialEvents(() => G);

// ====== SPIELHALLE (only when embedded) ======
onArcadeMessage(d => {
  if (d.type === 'hello') {
    addLog(G, d.logged ? '\u{1F3C6} Spielhalle: Du bist angemeldet, deine Punkte z\u00e4hlen!' : '\u{1F3C6} Spielhalle: Nicht angemeldet, Punkte z\u00e4hlen nicht.', d.logged ? 'g' : 'y');
  } else if (d.type === 'result' && d.message) {
    addLog(G, `\u{1F3C6} ${d.message}`, d.ok ? 'g' : 'r');
  }
});
arcadeHello();

function restartGame() {
  hideNukeConfirm();
  hideDecision();
  arcadeFinish(G); // a running game counts with what was reached so far
  const music = G.musicPlaying; // music keeps playing across a restart
  G = createState();
  G.musicPlaying = music;
}

// ====== PAUSE (P / Esc, click to resume, auto when the tab is hidden) ======
function setPaused(p, reason = '') {
  if (G.mode !== 'playing' || G.nukeConfirm || G.decision || G.paused === p) return;
  G.paused = p;
  if (p) { pauseMusic(); addLog(G, `\u23F8\uFE0F Pause${reason}`, 'c'); }
  else addLog(G, '\u25B6\uFE0F Weiter geht\u2019s!', 'c');
}

function cancelModes() {
  const any = G.nukeMode || G.attackMode || G.diplomacyMode || G.spyMode || G.selected === '__upgrade';
  G.nukeMode = G.attackMode = G.diplomacyMode = G.spyMode = false;
  if (G.selected === '__upgrade') G.selected = 'factory';
  return any;
}

document.addEventListener('visibilitychange', () => { if (document.hidden) setPaused(true, ' (Fenster verlassen)'); });

// ====== INPUT ======
cv.addEventListener('mousemove', e => { [G.mouseX, G.mouseY] = screenToWorld(G, e.clientX, e.clientY, W, H); });

// End sequences (victory tour, lights out) can be skipped
function revealEnd() {
  if (G.endReveal) return false;
  G.endReveal = true; cineEnd(G); camHome(G, 0.4);
  return true;
}

cv.addEventListener('click', e => {
  initAudio();
  const [wx, wy] = screenToWorld(G, e.clientX, e.clientY, W, H);
  if (revealEnd()) return;
  if ((G.mode === 'gameover' || G.mode === 'victory') && G.endReveal) { restartGame(); return; }
  // Title screen: any click transitions to menu
  if (G.mode === 'title') {
    G.mode = 'menu';
    return;
  }
  if (G.mode === 'menu') {
    const k = menuNationAt(W, H, wx, wy);
    if (k) {
      selectNation(G, k);
      startTutorial(G);
      arcadeStart(G);
      addLog(G, `${NATIONS[k].flag} ${NATIONS[k].name} gew\u00e4hlt!`, 'g');
      addLog(G, `Milit\u00e4r: ${NATIONS[k].mil} | Wirtschaft: ${NATIONS[k].eco} | Tech: ${NATIONS[k].tech}`, 'c');
      addLog(G, 'Alle Nationen bauen und entwickeln sich!', 'y');
      addLog(G, 'Baue Fabriken f\u00fcr Geld, dann Verteidigung!', 'y');
      showBanner(G, `${NATIONS[k].flag} ${NATIONS[k].name} AUFGEBAUT!`, NATIONS[k].color, 2);
      playBuild();
    }
    return;
  }
  if (G.mode === 'playing') {
    if (G.nukeConfirm || G.decision) return;
    if (G.paused) { setPaused(false); return; }
    if (skipCinematic(G)) return;
    // Nuclear target mode
    if (G.nukeMode) {
      for (const k of G.enemyNations) {
        const pos = MAP_POS[k]; const px = pos.x * W, py = pos.y * H;
        if (Math.hypot(wx - px, wy - py) < 40) {
          if (G.allies.includes(k)) { addLog(G, `${NATIONS[k].flag} Verb\u00fcndete kannst du nicht angreifen!`, 'y'); playAlert(); return; }
          openNukeConfirm(k); return;
        }
      }
      addLog(G, 'Klicke auf ein Ziel! (N=Abbruch)', 'y'); return;
    }
    // Upgrade mode
    if (G.selected === '__upgrade') {
      upgradePlayerBuilding(wx, wy);
      G.selected = 'factory';
      return;
    }
    // Diplomacy mode (with anti-spam: cooldown, escalating cost, diminishing returns, suspicion)
    if (G.diplomacyMode) {
      for (const k of G.enemyNations) {
        const pos = MAP_POS[k]; const px = pos.x * W, py = pos.y * H;
        if (Math.hypot(wx - px, wy - py) < 40) {
          G.diplomacyMode = false;
          if (doDiplomacy(G, k, W, H)) G.diplomacyUsed++;
          return;
        }
      }
      addLog(G, 'Klicke auf eine Nation! (D=Abbruch)', 'y'); return;
    }
    // Spy mode
    if (G.spyMode) {
      for (const k of G.enemyNations) {
        const pos = MAP_POS[k]; const px = pos.x * W, py = pos.y * H;
        if (Math.hypot(wx - px, wy - py) < 40) {
          G.spyMode = false; executeSpyMission(G, k); return;
        }
      }
      addLog(G, 'Klicke auf eine Nation! (X=Abbruch)', 'y'); return;
    }
    // Attack mode
    if (G.attackMode) {
      for (const k of G.enemyNations) {
        const pos = MAP_POS[k]; const px = pos.x * W, py = pos.y * H;
        if (Math.hypot(wx - px, wy - py) < 40) {
          if (G.allies.includes(k)) { addLog(G, `${NATIONS[k].flag} Verb\u00fcndete kannst du nicht angreifen!`, 'y'); G.attackMode = false; return; }
          G.attackMode = false; counterAttack(G, k); return;
        }
      }
      addLog(G, 'Klicke auf einen Feind! (K=Abbruch)', 'y'); return;
    }
    // Normal building
    if (canBuild(G.selected, wx, wy)) build(G.selected, wx, wy);
  }
});

// ====== FULLSCREEN (button + F, also inside the Spielhalle iframe) ======
const fsBtn = document.getElementById('fsbtn');
function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  else document.documentElement.requestFullscreen?.().catch(() => {});
}
function updateFullscreenButton() {
  if (!fsBtn) return;
  fsBtn.hidden = !document.fullscreenEnabled; // e.g. an iframe without allowfullscreen
  fsBtn.textContent = document.fullscreenElement ? '\u26F6 Vollbild beenden [F]' : '\u26F6 Vollbild [F]';
}
fsBtn?.addEventListener('click', () => { toggleFullscreen(); fsBtn.blur(); });
document.addEventListener('fullscreenchange', updateFullscreenButton);
updateFullscreenButton();

addEventListener('keydown', e => {
  initAudio();
  if ((e.key === 'f' || e.key === 'F') && !G.nukeConfirm) { toggleFullscreen(); return; }
  // Title screen: any key transitions to menu
  if (G.mode === 'title') {
    G.mode = 'menu';
    return;
  }
  // Decision open: keys 1-3 choose, everything else waits
  if (G.decision) {
    const i = ['1', '2', '3'].indexOf(e.key);
    if (i >= 0) chooseDecision(G, i);
    return;
  }
  // Confirmation dialog open: only Enter / Escape count
  if (G.nukeConfirm) {
    if (e.key === 'Enter') confirmNuke();
    else if (e.key === 'Escape') cancelNuke();
    return;
  }
  if (e.key === 'r' || e.key === 'R') {
    // During a running game, R must be pressed twice within 2s
    const now = Date.now();
    if (G.mode === 'playing' && !(G.restartArmedAt && now - G.restartArmedAt < 2000)) {
      G.restartArmedAt = now;
      addLog(G, '\u26A0\uFE0F Neustart? Nochmal R dr\u00fccken!', 'y'); playAlert();
      return;
    }
    restartGame();
    return;
  }
  if (e.key === 'Escape' && revealEnd()) return;
  if (G.mode !== 'playing') return;
  if (e.key === 'Escape' && !G.paused && skipCinematic(G)) return;
  if (e.key === 'p' || e.key === 'P') { setPaused(!G.paused); return; }
  if (e.key === 'Escape') {
    if (G.paused) setPaused(false);
    else if (cancelModes()) addLog(G, 'Abgebrochen', 'c');
    else setPaused(true);
    return;
  }
  if (G.paused) return; // other keys wait until the game runs again
  if (e.key === 't' || e.key === 'T') { startTutorial(G, true); return; }
  if (e.key === '1') G.selected = 'factory';
  if (e.key === '2') G.selected = 'milbase';
  if (e.key === '3') G.selected = 'lab';
  if (e.key === '4') G.selected = 'defense';
  if (e.key === '5') G.selected = 'silo';
  if (e.key === 'd' || e.key === 'D') {
    if (G.diplomacyCooldown > 0) { addLog(G, `Diplomatie-Abklingzeit! (${Math.ceil(G.diplomacyCooldown)}s)`, 'y'); playAlert(); return; }
    if (G.diplomacyMode) { G.diplomacyMode = false; addLog(G, 'Diplomatie abgebrochen', 'c'); return; }
    G.diplomacyMode = true; G.attackMode = false; G.spyMode = false; G.nukeMode = false;
    // Show current costs per nation
    const costHints = G.enemyNations.map(k => `${NATIONS[k].flag}${diplomacyCost(G, k)}$`).join(' ');
    addLog(G, `\u{1F91D} Klicke auf eine Nation f\u00fcr Diplomatie! [${costHints}]`, 'g'); playAlert();
    return;
  }
  if (e.key === 'k' || e.key === 'K') {
    if (G.offense <= 0) { addLog(G, 'Kein Raketensilo! Baue erst Silos!', 'r'); playAlert(); return; }
    if (G.attackCooldown > 0) { addLog(G, 'Raketen laden noch nach!', 'y'); playAlert(); return; }
    if (G.attackMode) { G.attackMode = false; addLog(G, 'Angriff abgebrochen', 'c'); return; }
    G.attackMode = true; G.diplomacyMode = false; G.spyMode = false; G.nukeMode = false;
    addLog(G, '\u{1F3AF} Konventioneller Angriff: Klicke auf eine Nation! (K=Abbruch)', 'p'); playAlert();
    return;
  }
  if (e.key === 'u' || e.key === 'U') {
    addLog(G, '\u2B06 Klicke auf dein Geb\u00e4ude zum Upgraden! (oder U+Klick)', 'y'); playAlert();
    G.selected = '__upgrade';
    return;
  }
  if (e.key === 'x' || e.key === 'X') {
    if (G.spies <= 0) { addLog(G, 'Kein Spionage-HQ! Baue erst Spionage-HQs!', 'r'); playAlert(); return; }
    if (G.spyCooldown > 0) { addLog(G, `Spione auf Mission! (${Math.ceil(G.spyCooldown)}s)`, 'y'); playAlert(); return; }
    if (G.spyMode) { G.spyMode = false; addLog(G, 'Spionage abgebrochen', 'c'); return; }
    G.spyMode = true; G.attackMode = false; G.diplomacyMode = false; G.nukeMode = false;
    addLog(G, '\u{1F575}\uFE0F Klicke auf eine Nation f\u00fcr Spionage! (X=Abbruch)', 'p'); playAlert();
    return;
  }
  if (e.key === '6') G.selected = 'spyhq';
  if (e.key === 'n' || e.key === 'N') { toggleNukeMode(); return; }
  if (e.key === 'm' || e.key === 'M') {
    if (G.musicPlaying) { stopMusic(G); addLog(G, '\u{1F507} Musik aus', 'c'); }
    else { startMusic(G); addLog(G, '\u{1F3B5} Musik an', 'g'); }
    return;
  }
});

// Setup build bar events
setupBuildBarEvents(() => G, addLog, playAlert, { nuke: toggleNukeMode });

// ====== WEATHER SYSTEM ======
function updateWeather(G, W, H) {
  const dc = G.defcon;
  const maxParticles = G.nuclearWinter ? 250 : dc <= 2 ? 120 : dc <= 3 ? 40 : dc >= 5 ? 15 : 20;

  // Limit total weather particles
  if (G.weatherParticles.length >= maxParticles) return;

  // Nuclear Winter: blizzard snow
  if (G.nuclearWinter) {
    for (let i = 0; i < 3; i++) {
      G.weatherParticles.push({
        x: Math.random() * W, y: -10,
        vx: 30 + Math.random() * 60, vy: 60 + Math.random() * 100,
        size: 2 + Math.random() * 4,
        life: 4 + Math.random() * 3,
        type: 'snow',
      });
    }
    return;
  }

  // DEFCON-based weather
  if (dc <= 2) {
    // Rain + wind at DEFCON 1-2
    G.weatherParticles.push({
      x: Math.random() * W * 1.3 - W * 0.15, y: -10,
      vx: -40 + Math.random() * -30, vy: 300 + Math.random() * 200,
      size: 1.5, life: 2, type: 'rain',
    });
  } else if (dc <= 3) {
    // Light rain at DEFCON 3
    if (Math.random() < 0.3) {
      G.weatherParticles.push({
        x: Math.random() * W, y: -10,
        vx: -20 + Math.random() * -10, vy: 200 + Math.random() * 100,
        size: 1, life: 3, type: 'rain',
      });
    }
  } else if (dc >= 5) {
    // Peaceful: occasional gentle light particles
    if (Math.random() < 0.05) {
      G.weatherParticles.push({
        x: Math.random() * W, y: Math.random() * H * 0.5,
        vx: Math.random() * 10 - 5, vy: 5 + Math.random() * 10,
        size: 1 + Math.random() * 2, life: 5 + Math.random() * 5,
        type: 'peace',
      });
    }
  }
}

// Start music on first interaction
cv.addEventListener('click', () => { initAudio(); startMusic(G); }, { once: true });
addEventListener('keydown', () => { initAudio(); startMusic(G); }, { once: true });

// ====== GAME LOOP ======
// Debug access for testing in the browser console: only with ?debug in the URL
if (new URLSearchParams(location.search).has('debug')) {
  window.__neon = {
    get G() { return G; }, get W() { return W; }, get H() { return H; },
    counterAttack: (k, n) => counterAttack(G, k, n), launchAttack: k => launchAttack(G, k),
    step: (dt, n = 1) => { for (let i = 0; i < n && G.mode === 'playing'; i++) updateGame(dt); },
    canBuild: (t, x, y) => canBuild(t, x, y), build: (t, x, y) => canBuild(t, x, y) && (build(t, x, y), true),
    upgrade: (x, y) => upgradePlayerBuilding(x, y), diplomacy: k => doDiplomacy(G, k, W, H),
    spy: k => executeSpyMission(G, k), choose: i => chooseDecision(G, i),
  };
}

// DOM overlays that follow the state (tutorial box, touch buttons)
function syncOverlays() {
  const tu = document.getElementById('tutorial');
  if (tu) tu.hidden = !(G.tutorial && G.mode === 'playing');
  const tb = document.getElementById('touchbar');
  if (tb) {
    tb.hidden = G.mode !== 'playing';
    const p = tb.querySelector('[data-t=pause]'); if (p) p.textContent = G.paused ? '\u25B6' : '\u23F8';
    const m = tb.querySelector('[data-t=music]'); if (m) m.textContent = G.musicPlaying ? '\u266B' : '\u{1F507}';
  }
}

// Touch buttons: pause, music, restart (two taps)
document.getElementById('touchbar')?.addEventListener('click', e => {
  const b = e.target.closest('button[data-t]');
  if (!b) return;
  initAudio();
  const t = b.dataset.t;
  if (t === 'pause') setPaused(!G.paused);
  else if (t === 'music') { if (G.musicPlaying) stopMusic(G); else startMusic(G); }
  else if (t === 'restart') {
    const now = Date.now();
    if (!(G.restartArmedAt && now - G.restartArmedAt < 2500)) { G.restartArmedAt = now; addLog(G, '\u26A0\uFE0F Neustart? Nochmal tippen!', 'y'); playAlert(); return; }
    restartGame();
  }
  else if (t === 'help') startTutorial(G, true);
});

function loop(t = 0) {
  const dt = Math.min(0.033, (t - G.lastT) / 1000 || 0);
  G.lastT = t;
  updateGame(dt);
  if (!G.paused && !G.nukeConfirm) { updateCamera(G, dt, W, H); updateEndSequences(G, dt); }
  if (G.mode === 'playing' && !G.paused && !G.decision) updateTutorial(G, dt);
  syncOverlays();
  updateNews(G, dt);
  document.body.classList.toggle('cine', G.cine.active);
  draw();
  requestAnimationFrame(loop);
}
loop();
