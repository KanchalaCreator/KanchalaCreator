export type GamePhase = 'title' | 'playing' | 'paused' | 'shop' | 'gameover';

export type UpgradeId = 'blade' | 'engine' | 'drift' | 'heater' | 'turbo';

export interface UpgradeLevels {
  blade: number;
  engine: number;
  drift: number;
  heater: number;
  turbo: number;
}

export interface UpgradeConfig {
  id: UpgradeId;
  name: string;
  role: string;
  maxLevel: number;
  baseCost: number;
  costStep: number;
  statLabel: (level: number) => string;
}

export interface PaintOption {
  id: string;
  name: string;
  hex: number;
  css: string;
  accentCss: string;
  cost: number;
}

export const UPGRADE_CONFIGS: UpgradeConfig[] = [
  {
    id: 'blade',
    name: 'Plow Blade',
    role: 'Wider steel blade clears bigger lanes',
    maxLevel: 5,
    baseCost: 45,
    costStep: 55,
    statLabel: (lvl) => `${(2.3 + (lvl - 1) * 0.55).toFixed(1)}m width`,
  },
  {
    id: 'engine',
    name: 'Diesel Torque',
    role: 'Higher top speed and punchy acceleration',
    maxLevel: 5,
    baseCost: 50,
    costStep: 60,
    statLabel: (lvl) => `${Math.round(13.5 + (lvl - 1) * 2.1)} m/s`,
  },
  {
    id: 'drift',
    name: 'Drift Chains',
    role: 'Faster combo climb and longer slide hold',
    maxLevel: 5,
    baseCost: 60,
    costStep: 70,
    statLabel: (lvl) => `max x${4 + lvl * 2}`,
  },
  {
    id: 'heater',
    name: 'Salt & Melt Halo',
    role: 'Melts extra frost around tires & boosts pay',
    maxLevel: 4,
    baseCost: 75,
    costStep: 85,
    statLabel: (lvl) => `+${(lvl - 1) * 35}% pay`,
  },
  {
    id: 'turbo',
    name: 'Turbo Stack',
    role: 'Stronger Shift boost & faster recharge',
    maxLevel: 4,
    baseCost: 65,
    costStep: 75,
    statLabel: (lvl) => `+${Math.round(45 + (lvl - 1) * 18)}% thrust`,
  },
];

export const PAINT_OPTIONS: PaintOption[] = [
  { id: 'alpine-red', name: 'Alpine Red', hex: 0xc83e2b, css: '#c83e2b', accentCss: '#f3b749', cost: 0 },
  { id: 'safety-amber', name: 'Summit Gold', hex: 0xd98a1c, css: '#d98a1c', accentCss: '#233144', cost: 40 },
  { id: 'pine-green', name: 'Evergreen', hex: 0x2f6b4f, css: '#2f6b4f', accentCss: '#e9c46a', cost: 65 },
  { id: 'glacier-blue', name: 'Glacier Blue', hex: 0x2d6ea3, css: '#2d6ea3', accentCss: '#f4a261', cost: 90 },
];

export const DEFAULT_UPGRADES: UpgradeLevels = {
  blade: 1,
  engine: 1,
  drift: 1,
  heater: 1,
  turbo: 1,
};

export interface SaveData {
  coins: number;
  bestRunCoins: number;
  bestCombo: number;
  day: number;
  upgrades: UpgradeLevels;
  paintId: string;
  unlockedPaints: string[];
  muted: boolean;
}

export const DEFAULT_SAVE: SaveData = {
  coins: 0,
  bestRunCoins: 0,
  bestCombo: 1,
  day: 1,
  upgrades: { ...DEFAULT_UPGRADES },
  paintId: 'alpine-red',
  unlockedPaints: ['alpine-red'],
  muted: false,
};

export interface DaySummary {
  day: number;
  clearTime: number;
  coinsEarned: number;
  dayBonus: number;
  maxCombo: number;
  clearedPct: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  day: number;
  coins: number;
  runCoins: number;
  clearedPct: number;
  targetPct: number;
  speed: number;
  turbo: number; // 0..1
  combo: number;
  comboPoints: number;
  comboTimer: number; // 0..1 normalized remaining
  isDrifting: boolean;
  nearGarage: boolean;
  canAffordAny: boolean;
  lastBankText: string;
  lastBankSeq: number;
  upgrades: UpgradeLevels;
  paintId: string;
  unlockedPaints: string[];
  muted: boolean;
  summary: DaySummary | null;
}

export interface InputState {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  handbrake: boolean;
  boost: boolean;
}

export interface TruckState {
  x: number;
  z: number;
  angle: number; // radians, 0 faces +Z, PI faces -Z
  vx: number;
  vz: number;
  angularVel: number;
  steerVisual: number;
  wheelSpin: number;
  speed: number;
  forwardSpeed: number;
  lateralSpeed: number;
  slipAngle: number;
  isDrifting: boolean;
  isBoosting: boolean;
  turbo: number; // 0..1
  bumpCooldown: number;
  tiltX: number;
  tiltZ: number;
}

export interface DerivedStats {
  bladeHalfWidth: number;
  bladeOffset: number;
  maxSpeed: number;
  accel: number;
  turnRate: number;
  gripNormal: number;
  gripDrift: number;
  maxCombo: number;
  comboRate: number;
  comboGrace: number;
  heaterRadius: number;
  coinMultiplier: number;
  boostMult: number;
  boostDrain: number;
  boostRegen: number;
}
