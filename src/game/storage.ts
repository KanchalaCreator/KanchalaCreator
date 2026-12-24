import { DEFAULT_SAVE, DEFAULT_UPGRADES, SaveData } from './types';

const STORAGE_KEY = 'pinecrest-plow-save-v1';

export function loadSaveData(): SaveData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SAVE, upgrades: { ...DEFAULT_UPGRADES }, unlockedPaints: ['alpine-red'] };
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      coins: typeof parsed.coins === 'number' && Number.isFinite(parsed.coins) ? Math.max(0, Math.floor(parsed.coins)) : 0,
      bestRunCoins: typeof parsed.bestRunCoins === 'number' ? Math.max(0, Math.floor(parsed.bestRunCoins)) : 0,
      bestCombo: typeof parsed.bestCombo === 'number' ? Math.max(1, Math.floor(parsed.bestCombo)) : 1,
      day: typeof parsed.day === 'number' ? Math.max(1, Math.floor(parsed.day)) : 1,
      upgrades: {
        blade: clampLvl(parsed.upgrades?.blade, 5),
        engine: clampLvl(parsed.upgrades?.engine, 5),
        drift: clampLvl(parsed.upgrades?.drift, 5),
        heater: clampLvl(parsed.upgrades?.heater, 4),
        turbo: clampLvl(parsed.upgrades?.turbo, 4),
      },
      paintId: typeof parsed.paintId === 'string' ? parsed.paintId : 'alpine-red',
      unlockedPaints: Array.isArray(parsed.unlockedPaints) && parsed.unlockedPaints.length > 0
        ? Array.from(new Set(['alpine-red', ...parsed.unlockedPaints]))
        : ['alpine-red'],
      muted: Boolean(parsed.muted),
    };
  } catch {
    return { ...DEFAULT_SAVE, upgrades: { ...DEFAULT_UPGRADES }, unlockedPaints: ['alpine-red'] };
  }
}

export function persistSaveData(save: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // ignore storage quota errors
  }
}

function clampLvl(v: unknown, max: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return 1;
  return Math.max(1, Math.min(max, Math.floor(v)));
}
