// ====== RESEARCH + DECISIONS ======
// Decisions are small dialogs where the game holds its breath until you choose
// (keys 1/2/3 or a click). Research: at tech milestones you pick one of two perks.
import { NATIONS } from './data.js';
import { addLog } from './helpers.js';
import { showBanner } from './effects.js';
import { playBuild, playAlert } from './audio.js';
import { news } from './news.js';

// ---- Perks ----
export const RESEARCH = [
  { tech: 150, options: [
    { id: 'shield', icon: '\u{1F6E1}', name: 'Raketenschild', text: 'Abwehrkraft +30 %' },
    { id: 'industry', icon: '\u{1F3ED}', name: 'Industrie 4.0', text: 'Fabriken bringen +25 % Geld' },
  ] },
  { tech: 600, options: [
    { id: 'agents', icon: '\u{1F575}', name: 'Schl\u00e4ferzellen', text: 'Spione 5 s statt 8 s, Intel wirkt st\u00e4rker' },
    { id: 'diplomats', icon: '\u{1F91D}', name: 'Diplomatisches Korps', text: 'Diplomatie wirkt 40 % st\u00e4rker, Abklingzeit 6 s' },
  ] },
  { tech: 1800, options: [
    { id: 'precision', icon: '\u{1F3AF}', name: 'Pr\u00e4zisionswaffen', text: 'Raketen laden in 3 s, Atomschlag zerst\u00f6rt 2 Geb\u00e4ude mehr' },
    { id: 'worldbank', icon: '\u{1F3E6}', name: 'Weltbank', text: 'Handel mit Verb\u00fcndeten doppelt, +10 % Einkommen' },
  ] },
];

export function hasPerk(G, id) { return !!(G.perks && G.perks.includes(id)); }

// Next milestone not yet chosen (for the HUD)
export function nextResearch(G) {
  return RESEARCH[G.researchLevel || 0] || null;
}

export function checkResearch(G) {
  if (G.decision || G.cine.active) return;
  const r = nextResearch(G);
  if (!r || G.tech < r.tech) return;
  openDecision(G, {
    icon: '\u{1F52C}', color: '#3b82f6',
    title: `FORSCHUNG: STUFE ${(G.researchLevel || 0) + 1}`,
    text: `Tech ${r.tech} erreicht. W\u00e4hle eine Entwicklung \u2013 die andere verf\u00e4llt.`,
    options: r.options.map(o => ({
      label: `${o.icon} ${o.name}`, sub: o.text,
      run: () => {
        G.perks.push(o.id); G.researchLevel = (G.researchLevel || 0) + 1;
        addLog(G, `\u{1F52C} Forschung: ${o.name} \u2013 ${o.text}`, 'c');
        showBanner(G, `\u{1F52C} ${o.name.toUpperCase()}!`, '#3b82f6', 2.5);
        news(G, `Durchbruch in ${NATIONS[G.nation].flag} ${NATIONS[G.nation].name}: ${o.name}`, false);
        playBuild();
      },
    })),
  });
}

// ---- Decision dialog (DOM #decision) ----
export function openDecision(G, d) {
  G.decision = d;
  const el = document.getElementById('decision');
  if (!el) return;
  el.style.setProperty('--dc', d.color || '#00d9ff');
  el.innerHTML = `<div class="dc-box">
    <div class="dc-icon">${d.icon || '\u2753'}</div>
    <div class="dc-title">${d.title}</div>
    <div class="dc-text">${d.text}</div>
    <div class="dc-options">${d.options.map((o, i) => `<button type="button" data-i="${i}" ${o.disabled ? 'disabled' : ''}><b><span class="dc-key">${i + 1}</span> ${o.label}</b><small>${o.sub || ''}</small></button>`).join('')}</div>
  </div>`;
  el.hidden = false;
  playAlert();
}

export function chooseDecision(G, i) {
  const d = G.decision;
  if (!d) return false;
  const o = d.options[i];
  if (!o || o.disabled) return false;
  G.decision = null;
  const el = document.getElementById('decision');
  if (el) { el.hidden = true; el.innerHTML = ''; }
  o.run();
  return true;
}

export function setupDecisionEvents(getG) {
  const el = document.getElementById('decision');
  if (!el) return;
  el.addEventListener('click', e => {
    const b = e.target.closest('button[data-i]');
    if (b) chooseDecision(getG(), Number(b.dataset.i));
  });
}

export function hideDecision() {
  const el = document.getElementById('decision');
  if (el) { el.hidden = true; el.innerHTML = ''; }
}
