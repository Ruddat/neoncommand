// ====== TUTORIAL (first game, or key T) ======
// A small box under the DEFCON display. Steps move on when you did the thing or after a while.
import { WIN_ROUNDS, WIN_ALLIES } from './data.js';
import { GOALS } from './goals.js';

const KEY = 'neoncommand_tutorial_done';
const touch = () => matchMedia('(pointer: coarse)').matches;

const STEPS = [
  { text: () => `\u{1F3ED} <b>Baue eine Fabrik:</b> ${touch() ? 'Fabrik unten antippen' : 'Taste 1 oder Fabrik unten w\u00e4hlen'}, dann nah an dein Land ${touch() ? 'tippen' : 'klicken'}. Fabriken bringen Geld.`,
    done: G => G.buildings.some(b => b.type === 'factory'), max: 40 },
  { text: () => `\u{1F6E1} <b>Sch\u00fctze dich:</b> Ein Abwehrsystem (4) f\u00e4ngt Raketen ab, eine Milit\u00e4rbasis (2) st\u00e4rkt dein Milit\u00e4r.`,
    done: G => G.buildings.some(b => b.type === 'defense' || b.type === 'milbase'), max: 30 },
  { text: () => `\u{1F91D} <b>Freunde finden:</b> Diplomatie (D) senkt die Feindseligkeit. Unter 8 wird ein Land dein Verb\u00fcndeter. Am leichtesten geht das jetzt am Anfang!`,
    done: G => G.diplomacyUsed > 0, max: 35 },
  { text: () => `\u{1F3C6} <b>So gewinnst du:</b> Runde ${WIN_ROUNDS} mit ${WIN_ALLIES} Verb\u00fcndeten \u2013 oder ${GOALS.econIncome}$/s Einkommen, Tech ${GOALS.tech}, oder alle Gegner 2 Runden lang fast ohne Geb\u00e4ude. Fortschritt steht links im HUD. Sp\u00e4testens Runde ${GOALS.maxTurns} ist Schluss.`,
    done: () => false, max: 14 },
  { text: () => `\u{1F52C} <b>Forschung:</b> Labore (3) bringen Tech, bei Tech 150, 600 und 1800 w\u00e4hlst du eine Entwicklung. ${touch() ? '\u23F8 oben' : 'P / Esc'}: Pause. \u2622 Atomschl\u00e4ge mit Vorsicht!`,
    done: () => false, max: 12 },
];

export function startTutorial(G, force = false) {
  let seen = false;
  try { seen = localStorage.getItem(KEY) === '1'; } catch { /* private mode */ }
  if (seen && !force) { G.tutorial = null; return; }
  G.tutorial = { step: 0, t: 0 };
  render(G);
}

export function endTutorial(G) {
  G.tutorial = null;
  try { localStorage.setItem(KEY, '1'); } catch { /* ignore */ }
  render(G);
}

export function updateTutorial(G, dt) {
  const tu = G.tutorial;
  if (!tu || G.mode !== 'playing') return;
  tu.t += dt;
  const s = STEPS[tu.step];
  if (s.done(G) || tu.t >= s.max) {
    tu.step++; tu.t = 0;
    if (tu.step >= STEPS.length) { endTutorial(G); return; }
    render(G);
  }
}

export function render(G) {
  const el = document.getElementById('tutorial');
  if (!el) return;
  const tu = G.tutorial;
  if (!tu || G.mode !== 'playing') { el.hidden = true; return; }
  el.hidden = false;
  el.innerHTML = `<div class="tu-text">${STEPS[tu.step].text()}</div>
    <div class="tu-foot"><span>${tu.step + 1}/${STEPS.length}</span>
    <button type="button" data-tu="next">Weiter</button><button type="button" data-tu="skip">Tutorial beenden</button></div>`;
}

export function setupTutorialEvents(getG) {
  const el = document.getElementById('tutorial');
  if (!el) return;
  el.addEventListener('click', e => {
    const b = e.target.closest('button[data-tu]');
    if (!b) return;
    const G = getG();
    if (!G.tutorial) return;
    if (b.dataset.tu === 'skip') endTutorial(G);
    else { G.tutorial.t = 1e9; updateTutorial(G, 0); }
  });
}
