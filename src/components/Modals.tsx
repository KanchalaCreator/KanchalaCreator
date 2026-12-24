import { getUpgradeCost } from '../game/sim';
import {
  HudSnapshot,
  PAINT_OPTIONS,
  UPGRADE_CONFIGS,
  UpgradeId,
} from '../game/types';
import { CoinIcon } from './Icons';

interface ShopModalProps {
  hud: HudSnapshot;
  onBuyUpgrade: (id: UpgradeId) => void;
  onSelectPaint: (paintId: string) => void;
  onClose: () => void;
}

export function ShopModal({ hud, onBuyUpgrade, onSelectPaint, onClose }: ShopModalProps) {
  return (
    <div
      className="fixed inset-0 z-20 flex items-center justify-center bg-[#0f1926]/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Pinecrest Workshop Shop"
    >
      <div className="alpine-card w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl p-5 sm:p-6 text-[#f6efe2]">
        <div className="flex items-center justify-between gap-4 border-b border-[#f4d698]/25 pb-4">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#fffaf0]">
              Pinecrest Workshop
            </h2>
            <p className="text-xs sm:text-sm text-[#c4d5e6]">
              Tune your rig for bigger drifts and cleaner streets.
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-xl bg-[#162130] px-3.5 py-2 border border-[#f4d698]/35">
            <CoinIcon className="w-5 h-5" />
            <span className="font-display text-xl font-extrabold text-[#ffd36e] tabular-nums">
              ${hud.coins}
            </span>
          </div>
        </div>

        {/* Upgrades list */}
        <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
          {UPGRADE_CONFIGS.map((cfg) => {
            const lvl = hud.upgrades[cfg.id];
            const isMax = lvl >= cfg.maxLevel;
            const cost = getUpgradeCost(cfg.id, lvl);
            const canBuy = !isMax && hud.coins >= cost;
            return (
              <div
                key={cfg.id}
                className="flex flex-col justify-between rounded-xl bg-[#1a2636] border border-[#f4d698]/20 p-3.5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-extrabold text-[#fffaf0]">{cfg.name}</h3>
                    <span className="text-[11px] font-bold text-[#f3ca7c] tabular-nums">
                      {cfg.statLabel(lvl)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#b7cada]">{cfg.role}</p>

                  {/* Discrete level pips */}
                  <div className="mt-2.5 flex items-center gap-1.5">
                    {Array.from({ length: cfg.maxLevel }).map((_, i) => (
                      <span
                        key={i}
                        className={`h-2 flex-1 rounded-full ${
                          i < lvl ? 'bg-[#f4b844]' : 'bg-[#2c3c52]'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!canBuy}
                  onClick={() => onBuyUpgrade(cfg.id)}
                  className={`mt-3 w-full cursor-pointer rounded-lg py-2 text-xs font-extrabold tracking-wider uppercase ${
                    isMax
                      ? 'alpine-button-secondary'
                      : canBuy
                        ? 'alpine-button-amber'
                        : 'alpine-button-secondary'
                  }`}
                >
                  {isMax ? 'Max Level' : `Upgrade · $${cost}`}
                </button>
              </div>
            );
          })}

          {/* Paint Job Swatches */}
          <div className="flex flex-col justify-between rounded-xl bg-[#1a2636] border border-[#f4d698]/20 p-3.5">
            <div>
              <h3 className="text-sm font-extrabold text-[#fffaf0]">Cab Paint</h3>
              <p className="mt-1 text-xs text-[#b7cada]">Fresh alpine coat for your truck.</p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {PAINT_OPTIONS.map((p) => {
                  const owned = hud.unlockedPaints.includes(p.id);
                  const active = hud.paintId === p.id;
                  const affordable = hud.coins >= p.cost;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      disabled={!owned && !affordable}
                      onClick={() => onSelectPaint(p.id)}
                      className={`cursor-pointer flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-[11px] font-bold transition ${
                        active
                          ? 'border-[#f7d07a] bg-[#2c3e55] text-[#fffaf0]'
                          : 'border-[#f4d698]/20 bg-[#14202e] text-[#c7d6e6] hover:border-[#f4d698]/50'
                      } disabled:opacity-40 disabled:cursor-not-allowed`}
                    >
                      <span
                        className="h-4 w-4 shrink-0 rounded-full border border-white/50"
                        style={{ backgroundColor: p.css }}
                      />
                      <span className="truncate">
                        {p.name.split(' ')[0]} {active ? '✓' : owned ? '' : `$${p.cost}`}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="alpine-button cursor-pointer rounded-xl px-7 py-2.5 text-sm font-extrabold uppercase tracking-wider"
          >
            Back to Roads [Esc]
          </button>
        </div>
      </div>
    </div>
  );
}

interface PauseModalProps {
  day: number;
  clearedPct: number;
  onResume: () => void;
  onOpenShop: () => void;
  onRestart: () => void;
  onTitle: () => void;
}

export function PauseModal({
  day,
  clearedPct,
  onResume,
  onOpenShop,
  onRestart,
  onTitle,
}: PauseModalProps) {
  return (
    <div
      className="fixed inset-0 z-20 flex items-center justify-center bg-[#0f1926]/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Game Paused"
    >
      <div className="alpine-card w-full max-w-sm rounded-2xl p-6 text-center text-[#f6efe2]">
        <h2 className="font-display text-3xl font-extrabold text-[#fffaf0]">Paused</h2>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-[#1a2636] p-3">
            <div className="text-[10px] font-bold tracking-[0.14em] text-[#b7cada] uppercase">Day</div>
            <div className="font-display text-2xl font-extrabold text-[#fffaf0] tabular-nums">{day}</div>
          </div>
          <div className="rounded-xl bg-[#1a2636] p-3">
            <div className="text-[10px] font-bold tracking-[0.14em] text-[#b7cada] uppercase">Cleared</div>
            <div className="font-display text-2xl font-extrabold text-[#7ad0f7] tabular-nums">{clearedPct}%</div>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="alpine-button cursor-pointer rounded-xl py-3 text-sm font-extrabold uppercase tracking-wider"
          >
            Resume
          </button>
          <button
            type="button"
            onClick={onOpenShop}
            className="alpine-button-amber cursor-pointer rounded-xl py-2.5 text-sm font-extrabold uppercase tracking-wider"
          >
            Workshop Shop
          </button>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onRestart}
              className="alpine-button-secondary cursor-pointer rounded-xl py-2.5 text-xs font-extrabold uppercase tracking-wider"
            >
              Restart Day
            </button>
            <button
              type="button"
              onClick={onTitle}
              className="alpine-button-secondary cursor-pointer rounded-xl py-2.5 text-xs font-extrabold uppercase tracking-wider"
            >
              Title
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface DayClearModalProps {
  hud: HudSnapshot;
  onOpenShop: () => void;
  onNextDay: () => void;
}

export function DayClearModal({ hud, onOpenShop, onNextDay }: DayClearModalProps) {
  const s = hud.summary;
  if (!s) return null;
  const mins = Math.floor(s.clearTime / 60);
  const secs = Math.floor(s.clearTime % 60);
  const timeText = `${mins}:${secs.toString().padStart(2, '0')}`;

  return (
    <div
      className="fixed inset-0 z-20 flex items-center justify-center bg-[#0f1926]/58 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Storm Cleared"
    >
      <div className="alpine-card w-full max-w-md rounded-2xl p-6 text-center text-[#f6efe2]">
        <h2 className="font-display text-3xl font-extrabold text-[#ffd670]">
          Day {s.day} Cleared!
        </h2>
        <p className="mt-1 text-sm text-[#c7d7e8]">
          Pinecrest is spotless and glowing for the evening.
        </p>

        <div className="mt-5 grid grid-cols-3 gap-2.5">
          <div className="rounded-xl bg-[#1a2636] p-3">
            <div className="text-[10px] font-bold tracking-[0.14em] text-[#b7cada] uppercase">Time</div>
            <div className="font-display text-xl font-extrabold text-[#fffaf0] tabular-nums">{timeText}</div>
          </div>
          <div className="rounded-xl bg-[#1a2636] p-3">
            <div className="text-[10px] font-bold tracking-[0.14em] text-[#f3ca7c] uppercase">Earned</div>
            <div className="font-display text-xl font-extrabold text-[#ffd36e] tabular-nums">${s.coinsEarned}</div>
          </div>
          <div className="rounded-xl bg-[#1a2636] p-3">
            <div className="text-[10px] font-bold tracking-[0.14em] text-[#b7cada] uppercase">Max Drift</div>
            <div className="font-display text-xl font-extrabold text-[#7ad0f7] tabular-nums">x{s.maxCombo}</div>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={onNextDay}
            className="alpine-button cursor-pointer rounded-xl py-3 text-sm font-extrabold uppercase tracking-wider"
          >
            Start Day {s.day + 1}
          </button>
          <button
            type="button"
            onClick={onOpenShop}
            className="alpine-button-amber cursor-pointer rounded-xl py-2.5 text-sm font-extrabold uppercase tracking-wider"
          >
            Spend Coins in Shop (${hud.coins})
          </button>
        </div>
      </div>
    </div>
  );
}
