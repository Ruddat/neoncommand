// ====== BALANCE: Militär, Angriffsstärke, Schaden ======
// Alle Stellschrauben für Kämpfe an einem Ort. Gilt für Spieler und KI gleich.
import { sumLevels } from './helpers.js';
import { hasPerk } from './research.js';

export const BAL = {
  milBaseCap: 20,          // Militär-Obergrenze ohne Militärbasis
  milCapPerLevel: 8,       // + je Militärbasis-Level
  milGrowthBase: 0.5,      // Wachstum je Sekunde (bis zur Obergrenze)
  milGrowthPerLevel: 0.5,  // + je Militärbasis-Level
  turnScaling: 0.015,      // Angriffe werden je Runde 1,5 % stärker
  defenseFactor: 3,        // Abwehr (Grundwert + Abwehrsysteme) zählt dreifach
  milDefenseFactor: 0.6,   // eigenes Militär zählt zu 60 % zur Abwehr
  moneyPerDamage: 6,       // Geldverlust je Schadenspunkt …
  lossBase: 80,            // … aber höchstens 80 $ + 8 Sekunden Einkommen
  lossIncomeSeconds: 8,
  aiMaxBuildings: 18,      // KI baut höchstens so viele Gebäude, danach nur Upgrades
  // Diplomatie: Feindseligkeit pendelt sich je Charakter bei einem Grundwert ein
  hostilityBase: { aggressive: 58, expansive: 50, defensive: 40, diplomatic: 32 },
  hostilityRise: 0.6,      // je Sekunde Richtung Grundwert (nach oben)
  hostilityFall: 0.2,      // je Sekunde Richtung Grundwert (nach unten)
  winterHostility: 15,     // Nuklearwinter hebt jeden Grundwert an
  allyThreshold: 8,        // darunter wird ein Land Verbündeter
  suspicionWindow: 20,     // Misstrauen nur bei Diplomatie mit demselben Land innerhalb von 20 s
  diploDecayRounds: 2,     // Diplomatie-Ermüdung sinkt um 1 je 2 Runden
  factoryIncome: 6,        // $ je Sekunde je Fabrik-Level (Spieler)
  tradeTechCap: 300,       // Handel wächst mit Tech nur bis hier
  costGrowth: 0.35,        // jedes weitere Gebäude derselben Art kostet 35 % mehr
};

// Building cost for the player: rises with every building of the same type
export function buildCost(G, type, base) {
  const n = G.buildings.filter(b => b.type === type).length;
  return Math.round(base * (1 + BAL.costGrowth * n));
}

// Military grows toward a cap that depends on military bases (no endless growth)
export function milCap(buildings) {
  return BAL.milBaseCap + sumLevels(buildings, 'milbase', BAL.milCapPerLevel);
}

export function growMil(mil, buildings, dt) {
  const cap = milCap(buildings);
  if (mil >= cap) return mil; // above cap (events, upgrades): keep, but no growth
  const rate = BAL.milGrowthBase + sumLevels(buildings, 'milbase', BAL.milGrowthPerLevel);
  return Math.min(cap, mil + rate * dt);
}

export function attackStrength(mil, turn, bonus = 0) {
  return Math.floor(mil * (1 + turn * BAL.turnScaling) + bonus);
}

export function playerDefensePower(G) {
  return (G.defense * BAL.defenseFactor + G.mil * BAL.milDefenseFactor) * (hasPerk(G, 'shield') ? 1.3 : 1);
}

export function attackMoneyLoss(damage, income) {
  return Math.floor(Math.min(damage * BAL.moneyPerDamage, BAL.lossBase + Math.max(0, income) * BAL.lossIncomeSeconds));
}
