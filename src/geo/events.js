// ====== EVENTS WITH A CHOICE ======
import { NATIONS } from './data.js';
import { addLog } from './helpers.js';
import { showBanner } from './effects.js';
import { openDecision } from './research.js';
import { news } from './news.js';

const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const flagName = k => `${NATIONS[k].flag} ${NATIONS[k].name}`;
const nonAllies = G => G.enemyNations.filter(k => !G.allies.includes(k));
const bump = (G, k, v) => { G.hostility[k] = Math.max(0, Math.min(100, G.hostility[k] + v)); };

// A nation demands money. Pay, refuse, or (with missiles) answer with a threat.
export function ultimatum(G) {
  const list = nonAllies(G);
  if (!list.length) return false;
  const t = pick(list);
  const demand = Math.floor(50 + G.turn * 3 + Math.random() * 30);
  news(G, `${flagName(t)} stellt ${NATIONS[G.nation].flag} ein Ultimatum: ${demand}$`);
  openDecision(G, {
    icon: '\u{1F4CB}', color: '#ff345d',
    title: `ULTIMATUM VON ${NATIONS[t].flag} ${NATIONS[t].name.toUpperCase()}`,
    text: `${NATIONS[t].name} fordert ${demand}$ \u2013 sonst gibt es Konsequenzen.`,
    options: [
      { label: `Zahlen (${demand}$)`, sub: 'Feindseligkeit \u221212', disabled: G.money < demand,
        run: () => { G.money -= demand; bump(G, t, -12); addLog(G, `\u{1F4CB} ${NATIONS[t].flag} Ultimatum bezahlt (-${demand}$, -12)`, 'y'); } },
      { label: 'Ablehnen', sub: 'Feindseligkeit +20',
        run: () => { bump(G, t, 20); addLog(G, `\u{1F4CB} ${NATIONS[t].flag} Ultimatum abgelehnt (+20)`, 'r'); showBanner(G, `\u26A0\uFE0F ${NATIONS[t].flag} ist emp\u00f6rt!`, '#ff345d', 2); } },
      { label: 'Drohen', sub: G.offense > 0 ? '50 %: sie geben nach (\u221215), sonst +25' : 'Braucht ein Raketensilo', disabled: G.offense <= 0,
        run: () => {
          if (Math.random() < 0.5) { bump(G, t, -15); addLog(G, `\u{1F4AA} ${NATIONS[t].flag} gibt nach! (-15)`, 'g'); news(G, `${flagName(t)} lenkt nach Drohung ein`, false); }
          else { bump(G, t, 25); addLog(G, `\u{1F4A2} ${NATIONS[t].flag} l\u00e4sst sich nicht einsch\u00fcchtern! (+25)`, 'r'); news(G, `${flagName(t)} reagiert w\u00fctend auf Drohung`); }
        } },
    ],
  });
  return true;
}

// A nation in trouble asks for help: costs money, earns lots of goodwill.
export function aidRequest(G) {
  const t = pick(G.enemyNations);
  const cost = Math.floor(60 + G.turn * 2);
  const isAlly = G.allies.includes(t);
  openDecision(G, {
    icon: '\u{1F198}', color: '#00ff9d',
    title: `HILFSGESUCH AUS ${NATIONS[t].flag} ${NATIONS[t].name.toUpperCase()}`,
    text: `Eine Naturkatastrophe trifft ${NATIONS[t].name}. Die Regierung bittet um Hilfe.`,
    options: [
      { label: `Hilfe schicken (${cost}$)`, sub: isAlly ? 'B\u00fcndnis gest\u00e4rkt (\u221220)' : 'Feindseligkeit \u221222', disabled: G.money < cost,
        run: () => { G.money -= cost; bump(G, t, isAlly ? -20 : -22); addLog(G, `\u{1F198} Hilfe f\u00fcr ${NATIONS[t].flag} (-${cost}$)`, 'g'); news(G, `${NATIONS[G.nation].flag} schickt Hilfsg\u00fcter nach ${flagName(t)}`, false); } },
      { label: 'Ablehnen', sub: 'Feindseligkeit +6',
        run: () => { bump(G, t, 6); addLog(G, `\u{1F198} Hilfe f\u00fcr ${NATIONS[t].flag} abgelehnt (+6)`, 'y'); } },
    ],
  });
  return true;
}

// Sell weapons: money now, but the buyer's rival gets angry.
export function armsDeal(G) {
  const list = G.enemyNations;
  if (list.length < 2) return false;
  const buyer = pick(list);
  const rival = pick(list.filter(k => k !== buyer));
  const pay = Math.floor(120 + G.turn * 4);
  openDecision(G, {
    icon: '\u{1F4BC}', color: '#fbbf24',
    title: 'WAFFENGESCH\u00c4FT',
    text: `${NATIONS[buyer].name} will Waffen kaufen und zahlt ${pay}$. ${NATIONS[rival].name} wird das nicht gefallen.`,
    options: [
      { label: `Verkaufen (+${pay}$)`, sub: `${NATIONS[buyer].flag} \u22128, ${NATIONS[rival].flag} +14`,
        run: () => { G.money += pay; bump(G, buyer, -8); bump(G, rival, 14); addLog(G, `\u{1F4BC} Waffen an ${NATIONS[buyer].flag} verkauft (+${pay}$)`, 'y'); news(G, `Waffenlieferung: ${NATIONS[G.nation].flag} r\u00fcstet ${flagName(buyer)} auf`); } },
      { label: 'Ablehnen', sub: `${NATIONS[buyer].flag} +4`,
        run: () => { bump(G, buyer, 4); addLog(G, `\u{1F4BC} Waffengesch\u00e4ft mit ${NATIONS[buyer].flag} abgelehnt`, 'c'); } },
    ],
  });
  return true;
}
