// ====== SPIELHALLEN-BRÜCKE (Web-Spielhalle auf finsterkaff.de) ======
// Läuft das Spiel eingebettet im iframe der Spielhalle, meldet es per postMessage
//   {fk:'arcade', type:'start'}          beim Start einer Partie (Nation gewählt)
//   {fk:'arcade', type:'score', score}   am Ende (Sieg, Untergang oder Neustart mitten im Spiel)
// und bekommt {type:'hello', logged} bzw. {type:'result', message, …} zurück.
// Ohne Einbettung wird nichts gesendet; die Punkte erscheinen trotzdem auf dem Endbildschirm.

import { GOALS } from './goals.js';

export const EMBEDDED = window.parent !== window;

// Punkte: 1.000 je überlebter Runde, 2.000 je Verbündetem am Ende,
// +10.000 für einen Sieg, −3.000 je eigenem Atomschlag. Nie unter 0.
// Ein Sieg zählt die Runden bis zum Spielende (Runde 50) mit: früher gewinnen kostet keine Punkte.
export const SCORE = { perTurn: 1000, perAlly: 2000, victory: 10000, perOwnNuke: -3000 };

export function computeScore(G) {
  const turns = G.won ? Math.max(G.turn, GOALS.maxTurns) : G.turn;
  const s = turns * SCORE.perTurn
    + G.allies.length * SCORE.perAlly
    + (G.won ? SCORE.victory : 0)
    + (G.playerNukes || 0) * SCORE.perOwnNuke;
  return Math.max(0, Math.floor(s));
}

function send(msg) {
  if (EMBEDDED) window.parent.postMessage({ fk: 'arcade', ...msg }, '*');
}

// Asks the page whether the player is logged in (answer comes as type 'hello')
export function arcadeHello() {
  send({ type: 'hello' });
}

export function arcadeStart(G) {
  G.arcadeRun = true;
  G.finalScore = null;
  send({ type: 'start' });
}

// Ends the running game once: computes the score and reports it
export function arcadeFinish(G) {
  if (!G.arcadeRun) return;
  G.arcadeRun = false;
  G.finalScore = computeScore(G);
  send({ type: 'score', score: G.finalScore });
}

// Messages from the Spielhalle page (only from the embedding parent)
export function onArcadeMessage(handler) {
  if (!EMBEDDED) return;
  window.addEventListener('message', (e) => {
    if (e.source !== window.parent) return;
    const d = e.data;
    if (d && d.fk === 'arcade') handler(d);
  });
}
