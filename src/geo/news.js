// ====== NEWS TICKER (DOM strip at the bottom) ======
import { NATIONS } from './data.js';

const AMBIENT = [
  G => `Börsen nervös: Welt auf DEFCON ${G.defcon}`,
  G => { const k = pickHostile(G); return k ? `${NATIONS[k].flag} ${NATIONS[k].name} rüstet weiter auf` : null; },
  G => { const k = pickHostile(G); return k ? `Diplomaten: Gespräche mit ${NATIONS[k].flag} ${NATIONS[k].name} stocken` : null; },
  G => (G.allies.length ? `Bündnis hält: ${G.allies.map(a => NATIONS[a].flag).join(' ')} stehen zu ${NATIONS[G.nation].flag}` : `${NATIONS[G.nation].flag} ${NATIONS[G.nation].name} steht allein da`),
  G => `Runde ${G.turn}: Analysten erwarten weitere Spannungen`,
  G => (G.nuclearWinter ? 'Nuklearwinter: Ernten fallen aus, Ascheregen hält an' : null),
  () => 'Wetterdienst: Neonstürme über dem Nordpazifik',
];

function pickHostile(G) {
  const list = G.enemyNations.filter(k => !G.allies.includes(k));
  if (!list.length) return null;
  return list.reduce((a, b) => (G.hostility[b] > G.hostility[a] ? b : a));
}

// Push a headline; breaking = red label
export function news(G, text, breaking = true) {
  G.news.unshift({ text, breaking });
  if (G.news.length > 6) G.news.length = 6;
  G.newsDirty = true;
  G.newsAmbient = 18;
}

export function updateNews(G, dt) {
  const el = document.getElementById('ticker');
  if (!el) return;
  const show = G.mode === 'playing' || G.mode === 'gameover' || G.mode === 'victory';
  el.hidden = !show;
  if (!show) return;
  if (G.mode === 'playing' && !G.paused) {
    G.newsAmbient = (G.newsAmbient ?? 6) - dt;
    if (G.newsAmbient <= 0) {
      const line = AMBIENT[Math.floor(Math.random() * AMBIENT.length)](G);
      if (line) news(G, line, false);
      G.newsAmbient = 22;
    }
  }
  const track = el.firstElementChild;
  if (G.newsDirty) {
    G.newsDirty = false;
    const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
    const items = (G.news.length ? G.news : [{ text: 'NEON NEWS – Nachrichten aus aller Welt', breaking: false }])
      .map(n => `<span class="tk-item">${n.breaking ? '<b>BREAKING</b>' : '<i>NEWS</i>'} ${esc(n.text)}</span>`).join('');
    track.innerHTML = items + items; // twice, for a seamless loop
    G.newsX = 0;
  }
  if (!G.paused) G.newsX = (G.newsX || 0) - 60 * dt;
  const half = track.scrollWidth / 2;
  if (half > 0 && -G.newsX > half) G.newsX += half;
  track.style.transform = `translateX(${G.newsX}px)`;
}
