// ====== GAME STATE ======
import { NATIONS, ALLY_MAP } from './data.js';
import { createAIState } from './ai.js';
import { createCamera, createCine } from './camera.js';

export function createState() {
  return {
    cam: createCamera(), cine: createCine(), endReveal: true, blackout: null,
    craters: [], ruins: [], interceptors: [], glow: {}, tint: null, glitch: 0, ash: [],
    news: [], newsDirty: true, newsX: 0,
    clock: 0, lastDiploAt: {}, perks: [], researchLevel: 0, decision: null, tutorial: null, ending: null, diplomacyUsed: 0,
    mode: 'title',
    nation: null,
    lastT: 0,
    selected: 'factory',
    mouseX: 0,
    mouseY: 0,
    shake: 0,
    flash: 0,
    flashColor: '',
    money: 0,
    income: 0,
    mil: 0,
    tech: 0,
    defense: 0,
    offense: 0,
    buildings: [],
    ai: {},
    hostility: {},
    allies: [],
    enemyNations: [],
    attackMode: false,
    diplomacyMode: false,
    spyMode: false,
    turn: 0,
    turnTimer: 0,
    turnLength: 12,
    particles: [],
    texts: [],
    threats: [],
    attackScene: null,
    sceneTimer: 0,
    log: [],
    aiBuildAnims: [],
    aiMissiles: [],
    aiExplosions: [],
    // WOW EFFECTS
    shockwaves: [],
    mushroomClouds: [],
    banner: null,
    bannerTimer: 0,
    defcon: 5,
    slowMo: 0,
    slowMoFactor: 1,
    empFlashes: [],
    smokeTrails: [],
    screenCrack: null,
    scanlineOffset: 0,
    attackCooldown: 0,
    // Nuclear strike (N): target mode, cooldown, pending confirmation
    nukeMode: false,
    nukeCooldown: 0,
    nukeConfirm: null,
    playerNukes: 0,
    paused: false,
    // Spielhalle: a reported run is open, score shown on the end screen
    arcadeRun: false,
    finalScore: null,
    // Scheduled events (replaces setTimeout)
    scheduledEvents: [],
    // Win tracking
    won: false,
    // Nuclear Winter
    nukeCount: 0,
    nuclearWinter: false,
    nuclearWinterTimer: 0,
    // Weather
    weatherParticles: [],
    weatherTimer: 0,
    // Background music
    musicPlaying: false,
    musicGain: null,
    // Spionage
    spies: 0,
    spyCooldown: 0,
    spyTargets: [],
    // Trade route animation
    tradePulse: 0,
    // Diplomacy anti-spam
    diplomacyCooldown: 0,
    diplomacyCount: {},
    lastDiploTarget: null,
  };
}

export function selectNation(G, key) {
  const n = NATIONS[key];
  G.nation = key;
  G.money = n.money;
  G.mil = n.mil * 2;
  G.income = 10 + n.eco * 2;
  G.defense = n.mil;
  G.offense = 0;
  G.tech = 0;
  G.buildings = [];
  G.mode = 'playing';
  G.turn = 0;
  G.turnTimer = 0;
  G.ai = {};
  G.hostility = {};
  G.aiBuildAnims = [];
  G.aiMissiles = [];
  G.aiExplosions = [];
  G.shockwaves = [];
  G.mushroomClouds = [];
  G.empFlashes = [];
  G.smokeTrails = [];
  G.banner = null;
  G.bannerTimer = 0;
  G.defcon = 5;
  G.slowMo = 0;
  G.slowMoFactor = 1;
  G.attackCooldown = 0;
  G.nukeMode = false;
  G.nukeCooldown = 0;
  G.nukeConfirm = null;
  G.playerNukes = 0;
  G.paused = false;
  G.screenCrack = null;
  G.attackMode = false;
  G.diplomacyMode = false;
  G.spyMode = false;
  G.scheduledEvents = [];
  G.won = false;
  G.nukeCount = 0;
  G.nuclearWinter = false;
  G.nuclearWinterTimer = 0;
  G.weatherParticles = [];
  G.weatherTimer = 0;
  G.spies = 0;
  G.spyCooldown = 0;
  G.spyTargets = [];
  G.tradePulse = 0;
  G.diplomacyCooldown = 0;
  G.diplomacyCount = {};
  G.lastDiploTarget = null;
  G.clock = 0; G.lastDiploAt = {}; G.perks = []; G.researchLevel = 0;
  G.decision = null; G.ending = null; G.diplomacyUsed = 0;

  for (const k of Object.keys(NATIONS)) {
    if (k !== key) G.ai[k] = createAIState(k);
    G.hostility[k] = k === key ? 0 : 10 + (Math.random() * 20);
  }
  G.allies = [...(ALLY_MAP[key] || [])]; // copy: never mutate ALLY_MAP
  G.enemyNations = Object.keys(NATIONS).filter(k => k !== key);
  G.allies.forEach(a => G.hostility[a] = Math.max(0, G.hostility[a] - 15));
}
