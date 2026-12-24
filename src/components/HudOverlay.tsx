import { HudSnapshot, InputState } from '../game/types';
import { CoinIcon, PauseIcon, RestartIcon, SnowflakeIcon, VolumeIcon, WrenchIcon } from './Icons';

interface HudOverlayProps {
  hud: HudSnapshot;
  onOpenShop: () => void;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onRestart: () => void;
  onTouchInput: (partial: Partial<InputState>) => void;
}

export function HudOverlay({
  hud,
  onOpenShop,
  onToggleMute,
  onTogglePause,
  onRestart,
  onTouchInput,
}: HudOverlayProps) {
  const clearRatio = Math.min(100, (hud.clearedPct / hud.targetPct) * 100);

  return (
    <div className="pointer-events-none fixed inset-0 flex flex-col justify-between p-2.5 sm:p-5">
      {/* Top Perimeter Clusters */}
      <div className="flex items-start justify-between gap-2 sm:gap-3">
        {/* Top-Left: Day, Town Cleared %, and Coin Bank */}
        <div className="alpine-pill flex items-center gap-2.5 sm:gap-5 rounded-2xl px-2.5 py-2 sm:px-4 sm:py-3">
          <div className="flex items-center gap-2 sm:gap-2.5">
            <SnowflakeIcon className="w-5 h-5 sm:w-6 sm:h-6 shrink-0" />
            <div>
              <div className="flex items-baseline gap-1.5 sm:gap-2">
                <span className="hidden sm:inline text-[10px] font-bold tracking-[0.14em] text-[#b9d4ed] uppercase">
                  Day {hud.day}
                </span>
                <span
                  data-testid="cleared-pct"
                  className="font-display text-lg sm:text-2xl font-extrabold leading-none text-[#fffaf0] tabular-nums"
                >
                  {hud.clearedPct}%
                </span>
                <span className="hidden sm:inline text-[10px] font-bold text-[#9ab7d3] tabular-nums">
                  /{hud.targetPct}%
                </span>
              </div>
              <div className="mt-1 sm:mt-1.5 h-1.5 sm:h-2 w-14 sm:w-36 overflow-hidden rounded-full bg-[#15202e]">
                <div
                  className="h-full rounded-full bg-[#6ec8f5] transition-all duration-150"
                  style={{ width: `${clearRatio}%` }}
                />
              </div>
            </div>
          </div>

          <div className="h-7 sm:h-8 w-px bg-[#f4d698]/25" />

          <div className="flex items-center gap-1.5 sm:gap-2">
            <CoinIcon className="w-5 h-5 sm:w-6 sm:h-6 shrink-0" />
            <div>
              <div className="hidden sm:block text-[10px] font-bold tracking-[0.14em] text-[#f0d192] uppercase">
                Coins
              </div>
              <div
                data-testid="coins-count"
                className="font-display text-lg sm:text-2xl font-extrabold leading-none text-[#ffd36e] tabular-nums"
              >
                ${hud.coins}
              </div>
            </div>
          </div>
        </div>

        {/* Top-Right: Square Utility Buttons */}
        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Open Workshop Shop"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenShop();
            }}
            className={`cursor-pointer flex items-center justify-center gap-2 rounded-xl px-2.5 sm:px-3 h-10 sm:h-11 font-bold text-xs tracking-wider uppercase ${
              hud.canAffordAny ? 'alpine-button-amber' : 'alpine-button-secondary'
            }`}
          >
            <WrenchIcon className="w-4 h-4 sm:w-5 sm:h-5" />
            <span className="hidden sm:inline">Shop</span>
            <span className="hidden md:inline text-[10px] opacity-80">[B]</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="alpine-button-secondary cursor-pointer flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-xl"
          >
            <VolumeIcon muted={hud.muted} className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Pause game"
            onClick={(e) => {
              e.currentTarget.blur();
              onTogglePause();
            }}
            className="alpine-button-secondary cursor-pointer flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-xl"
          >
            <PauseIcon className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Restart day"
            onClick={(e) => {
              e.currentTarget.blur();
              onRestart();
            }}
            className="alpine-button-secondary cursor-pointer hidden sm:flex h-11 w-11 items-center justify-center rounded-xl"
          >
            <RestartIcon />
          </button>
        </div>
      </div>

      {/* Bottom Perimeter Clusters */}
      <div className="flex items-end justify-between gap-3">
        {/* Bottom-Left: Speedometer & Turbo Bar */}
        <div className="alpine-pill rounded-2xl px-3.5 py-2.5 sm:px-4 sm:py-3">
          <div className="flex items-baseline gap-1.5">
            <span className="font-display text-2xl sm:text-3xl font-extrabold leading-none text-[#fffaf0] tabular-nums">
              {hud.speed}
            </span>
            <span className="text-[10px] font-bold tracking-[0.14em] text-[#b9d4ed] uppercase">
              km/h
            </span>
          </div>
          <div className="mt-1.5 flex items-center gap-2">
            <span className="text-[10px] font-bold tracking-[0.12em] text-[#f3ca7c] uppercase">
              Turbo
            </span>
            <div className="h-2 w-20 sm:w-24 overflow-hidden rounded-full bg-[#15202e]">
              <div
                className="h-full rounded-full bg-[#f09d38] transition-all duration-75"
                style={{ width: `${Math.round(hud.turbo * 100)}%` }}
              />
            </div>
          </div>
        </div>

        {/* Bottom-Center: Drift Combo Pop OR Garage Bay Hint */}
        <div className="flex flex-col items-center gap-2 mb-0.5">
          {hud.combo > 1 || hud.comboPoints > 1 ? (
            <div
              data-testid="drift-combo"
              className="alpine-pill rounded-2xl px-5 py-2 text-center border-[#f5b942]"
            >
              <div className="flex items-baseline justify-center gap-2">
                <span className="font-display text-2xl sm:text-3xl font-black text-[#ffc84f] tabular-nums">
                  x{hud.combo}
                </span>
                <span className="text-xs font-extrabold tracking-[0.16em] text-[#fff6e0] uppercase">
                  {hud.isDrifting ? 'Drifting' : 'Combo'}
                </span>
                <span className="font-display text-lg font-bold text-[#ffe6a6] tabular-nums">
                  +${hud.comboPoints}
                </span>
              </div>
              <div className="mt-1 h-1.5 w-36 overflow-hidden rounded-full bg-[#15202e]">
                <div
                  className="h-full rounded-full bg-[#ffc84f]"
                  style={{ width: `${Math.round(hud.comboTimer * 100)}%` }}
                />
              </div>
            </div>
          ) : hud.lastBankText ? (
            <div
              key={hud.lastBankSeq}
              className="alpine-pill rounded-xl px-4 py-1.5 font-display text-lg font-extrabold text-[#ffd36e] tabular-nums"
            >
              {hud.lastBankText}
            </div>
          ) : hud.nearGarage ? (
            <button
              type="button"
              onClick={onOpenShop}
              className="pointer-events-auto alpine-button-amber cursor-pointer rounded-xl px-4 py-2 text-xs font-extrabold tracking-wider uppercase"
            >
              Open Workshop [B]
            </button>
          ) : null}
        </div>

        {/* Bottom-Right: Compact Touch Controls (Mobile Only) */}
        <div className="pointer-events-auto flex sm:hidden items-end gap-2">
          <button
            type="button"
            aria-label="Steer left"
            onPointerDown={() => onTouchInput({ left: true })}
            onPointerUp={() => onTouchInput({ left: false })}
            onPointerLeave={() => onTouchInput({ left: false })}
            onPointerCancel={() => onTouchInput({ left: false })}
            className="alpine-button-secondary h-12 w-12 rounded-xl text-lg font-black"
          >
            ◀
          </button>
          <button
            type="button"
            aria-label="Steer right"
            onPointerDown={() => onTouchInput({ right: true })}
            onPointerUp={() => onTouchInput({ right: false })}
            onPointerLeave={() => onTouchInput({ right: false })}
            onPointerCancel={() => onTouchInput({ right: false })}
            className="alpine-button-secondary h-12 w-12 rounded-xl text-lg font-black"
          >
            ▶
          </button>
          <div className="flex flex-col gap-1.5">
            <button
              type="button"
              aria-label="Accelerate"
              onPointerDown={() => onTouchInput({ forward: true })}
              onPointerUp={() => onTouchInput({ forward: false })}
              onPointerLeave={() => onTouchInput({ forward: false })}
              onPointerCancel={() => onTouchInput({ forward: false })}
              className="alpine-button h-12 w-14 rounded-xl text-xs font-extrabold uppercase"
            >
              Go
            </button>
            <button
              type="button"
              aria-label="Drift"
              onPointerDown={() => onTouchInput({ handbrake: true })}
              onPointerUp={() => onTouchInput({ handbrake: false })}
              onPointerLeave={() => onTouchInput({ handbrake: false })}
              onPointerCancel={() => onTouchInput({ handbrake: false })}
              className="alpine-button-amber h-9 w-14 rounded-xl text-[10px] font-extrabold uppercase"
            >
              Drift
            </button>
          </div>
        </div>

        {/* Desktop balance spacer so center combo pill stays true-centered */}
        <div className="hidden sm:block w-28" aria-hidden="true" />
      </div>
    </div>
  );
}
