// ====== BALANCE: Militär, Angriffsstärke, Schaden ======
// Alle Stellschrauben für Kämpfe an einem Ort. Gilt für Spieler und KI gleich.
import { sumLevels } from './helpers.js';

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
};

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
  return G.defense * BAL.defenseFactor + G.mil * BAL.milDefenseFactor;
}

export function attackMoneyLoss(damage, income) {
  return Math.floor(Math.min(damage * BAL.moneyPerDamage, BAL.lossBase + Math.max(0, income) * BAL.lossIncomeSeconds));
}
