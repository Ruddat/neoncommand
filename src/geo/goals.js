// ====== GOALS: four ways to win, and an end for every game ======
import { NATIONS, WIN_ROUNDS, WIN_ALLIES } from './data.js';

export const GOALS = {
  maxTurns: 50,          // the game ends here at the latest
  econIncome: 350,       // economic victory: this income per second ...
  econMinTurn: 15,       // ... from this round on
  tech: 14000,           // technological victory
  militaryMinTurn: 15,   // military victory: from this round on ...
  militaryMaxBuildings: 1, // ... every non-allied nation has at most this many buildings ...
  militaryHold: 2,       // ... for this many rounds in a row
};

export const ENDINGS = {
  alliance: { won: true, title: 'SIEG!', sub: 'Weltherrschaft durch B\u00fcndnisse', color: '#00ff9d' },
  economy: { won: true, title: 'SIEG!', sub: 'Wirtschaftswunder \u2013 die Welt h\u00e4ngt an deinem Geld', color: '#fbbf24' },
  tech: { won: true, title: 'SIEG!', sub: 'Technologischer Durchbruch \u2013 der Weltraumschild steht', color: '#3b82f6' },
  military: { won: true, title: 'SIEG!', sub: 'Milit\u00e4rische \u00dcberlegenheit \u2013 kein Gegner kann mehr k\u00e4mpfen', color: '#ef4444' },
  coldPeace: { won: false, title: 'KALTER FRIEDEN', sub: `Runde ${GOALS.maxTurns}: Die Welt hat \u00fcberlebt \u2013 knapp`, color: '#00d9ff' },
  ashes: { won: false, title: 'NUKLEARE D\u00c4MMERUNG', sub: `Runde ${GOALS.maxTurns}: \u00dcberlebt, aber die Welt liegt in Asche`, color: '#88ccff' },
  alone: { won: false, title: '\u00dcBERLEBT', sub: `Runde ${GOALS.maxTurns}: Allein, aber noch da`, color: '#ffb000' },
};

const nonAllies = G => G.enemyNations.filter(k => !G.allies.includes(k));

export function militaryDone(G) {
  const list = nonAllies(G);
  return list.length > 0 && list.every(k => (G.ai[k]?.buildings.length || 0) <= GOALS.militaryMaxBuildings);
}

// Returns an ending key or null
export function checkEnding(G) {
  if (G.turn >= WIN_ROUNDS && G.allies.length >= WIN_ALLIES) return 'alliance';
  if (G.turn >= GOALS.econMinTurn && G.income >= GOALS.econIncome) return 'economy';
  if (G.tech >= GOALS.tech) return 'tech';
  if (G.turn >= GOALS.militaryMinTurn && (G.militaryHold || 0) >= GOALS.militaryHold) return 'military';
  if (G.turn >= GOALS.maxTurns) {
    if (G.nuclearWinter) return 'ashes';
    return G.allies.length >= 2 ? 'coldPeace' : 'alone';
  }
  return null;
}

// Once per round: count rounds in a row with every opponent down
export function trackMilitary(G) {
  G.militaryHold = militaryDone(G) ? (G.militaryHold || 0) + 1 : 0;
}

// Lines for the HUD: progress towards each way of winning
export function goalLines(G) {
  const ok = v => (v ? '<span style="color:#00ff9d">\u2713</span>' : '');
  const list = nonAllies(G);
  const weak = list.filter(k => (G.ai[k]?.buildings.length || 0) <= GOALS.militaryMaxBuildings).length;
  return [
    `\u{1F91D} Runde <b>${Math.min(G.turn, WIN_ROUNDS)}/${WIN_ROUNDS}</b>${ok(G.turn >= WIN_ROUNDS)} + Verb\u00fcndete <b>${G.allies.length}/${WIN_ALLIES}</b>${ok(G.allies.length >= WIN_ALLIES)}`,
    `\u{1F4B0} Einkommen <b>${Math.floor(G.income)}/${GOALS.econIncome}$/s</b>${G.turn < GOALS.econMinTurn ? ` <span style="color:#666">(ab Runde ${GOALS.econMinTurn})</span>` : ''}`,
    `\u{1F52C} Tech <b>${Math.floor(G.tech)}/${GOALS.tech}</b>`,
    `\u2694 Gegner am Boden (max. ${GOALS.militaryMaxBuildings} Geb.) <b>${weak}/${list.length}</b>${G.militaryHold ? ` (${G.militaryHold}/${GOALS.militaryHold} Runden)` : ''}${G.turn < GOALS.militaryMinTurn ? ` <span style="color:#666">(ab Runde ${GOALS.militaryMinTurn})</span>` : ''}`,
    `\u23F3 Ende sp\u00e4testens Runde <b>${GOALS.maxTurns}</b>`,
  ];
}

export function endingLog(G, key) {
  const e = ENDINGS[key];
  return `${e.won ? '\u{1F389}' : '\u{1F3C1}'} ${e.title} ${NATIONS[G.nation].flag} \u2013 ${e.sub}`;
}
