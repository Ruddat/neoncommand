// ====== DIPLOMACY (D + click on a nation) ======
// Anti-spam without dead ends: escalating cost and diminishing returns, but the
// "fatigue" per nation fades again over time, and suspicion only hits real spam.
import { NATIONS, MAP_POS } from './data.js';
import { addLog } from './helpers.js';
import { spawnShockwave, showBanner } from './effects.js';
import { playAlert, playBuild } from './audio.js';
import { BAL } from './balance.js';
import { hasPerk } from './research.js';
import { news } from './news.js';

export function diplomacyCost(G, k) {
  const c = Math.floor(G.diplomacyCount[k] || 0);
  return Math.floor(20 + c * 12 + c * c * 2);
}

export function diplomacyCooldownTime(G) {
  return hasPerk(G, 'diplomats') ? 6 : 8;
}

export function doDiplomacy(G, k, W, H) {
  if (k === G.nation) return false;
  if (G.diplomacyCooldown > 0) {
    addLog(G, `Diplomatie-Abklingzeit! (${Math.ceil(G.diplomacyCooldown)}s)`, 'y');
    playAlert(); return false;
  }
  const count = Math.floor(G.diplomacyCount[k] || 0);
  const cost = diplomacyCost(G, k);
  if (G.money < cost) {
    addLog(G, `Nicht genug Geld! (${cost}$ f\u00fcr ${NATIONS[k].flag})`, 'r');
    playAlert(); return false;
  }
  G.money -= cost;
  G.diplomacyCooldown = diplomacyCooldownTime(G);
  G.diplomacyCount[k] = (G.diplomacyCount[k] || 0) + 1;
  const isAlly = G.allies.includes(k);
  const boost = hasPerk(G, 'diplomats') ? 1.4 : 1;
  const reduction = Math.round((isAlly
    ? Math.max(2, 8 / (1 + count * 0.5))
    : Math.max(3, 18 / (1 + count * 0.4))) * boost);
  G.hostility[k] = Math.max(0, G.hostility[k] - reduction);
  const pos = MAP_POS[k];
  spawnShockwave(G, pos.x * W, pos.y * H, '#00ff9d', 80);

  // Suspicion only for spam: several talks with the same nation in a short time
  const last = G.lastDiploAt[k];
  G.lastDiploAt[k] = G.clock;
  if (count >= 2 && last !== undefined && G.clock - last < BAL.suspicionWindow) {
    const suspicion = count * 2;
    G.hostility[k] = Math.min(100, G.hostility[k] + suspicion);
    addLog(G, `\u{1F575}\uFE0F ${NATIONS[k].flag} wird misstrauisch! (+${suspicion}) \u2013 lass ihnen etwas Zeit`, 'y');
  } else if (count >= 2) {
    addLog(G, `\u26A0\uFE0F ${NATIONS[k].flag} wird langsam resistent (erholt sich mit der Zeit)`, 'y');
  }

  if (isAlly) {
    addLog(G, `\u{1F91D} ${NATIONS[k].flag} B\u00fcndnis gest\u00e4rkt! (-${reduction} / ${cost}$)`, 'g');
  } else {
    addLog(G, `\u{1F91D} ${NATIONS[k].flag} Beziehungen verbessert! (-${reduction} / ${cost}$)`, 'g');
    if (G.hostility[k] < BAL.allyThreshold) {
      G.allies.push(k);
      addLog(G, `\u{1F91D} ${NATIONS[k].flag} ${NATIONS[k].name} ist jetzt VERB\u00dcNDET!`, 'g');
      showBanner(G, `\u{1F91D} FRIEDEN! ${NATIONS[k].flag} verb\u00fcndet!`, '#00ff9d', 3);
      news(G, `Historisch: ${NATIONS[k].flag} ${NATIONS[k].name} und ${NATIONS[G.nation].flag} schlie\u00dfen B\u00fcndnis`, false);
      G.flash = 0.3; G.flashColor = '#00ff9d';
    }
  }
  playBuild();
  return true;
}

// Called once per round: diplomatic fatigue fades (one step every BAL.diploDecayRounds rounds)
export function decayDiplomacy(G) {
  for (const k of Object.keys(G.diplomacyCount)) {
    G.diplomacyCount[k] = Math.max(0, G.diplomacyCount[k] - 1 / BAL.diploDecayRounds);
  }
}

// Hostility drifts toward a baseline per nation instead of climbing forever
export function driftHostility(G, dt) {
  const winter = G.nuclearWinter ? BAL.winterHostility : 0;
  for (const k of G.enemyNations) {
    if (G.allies.includes(k)) {
      G.hostility[k] = Math.min(100, G.hostility[k] + (0.1 + (G.nuclearWinter ? 0.5 : 0)) * dt);
      continue;
    }
    const ai = G.ai[k];
    const base = (BAL.hostilityBase[ai ? ai.personality : 'aggressive'] ?? 50) + winter;
    const h = G.hostility[k];
    if (h < base) G.hostility[k] = Math.min(base, h + BAL.hostilityRise * dt);
    else G.hostility[k] = Math.max(base, h - BAL.hostilityFall * dt);
  }
}
