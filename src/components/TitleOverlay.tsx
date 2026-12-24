import { TitleLogoSvg } from './Icons';

interface TitleOverlayProps {
  onStart: () => void;
  bestRunCoins: number;
  day: number;
}

export function TitleOverlay({ onStart, bestRunCoins, day }: TitleOverlayProps) {
  return (
    <div className="pointer-events-none fixed inset-0 flex flex-col justify-between p-6 sm:p-10 md:p-12">
      {/* Asymmetric upper-left lockup floating over calm misty sky space */}
      <div className="flex flex-1 items-start pt-6 sm:pt-12">
        <div className="pointer-events-auto flex flex-col items-start gap-5 max-w-md">
          <TitleLogoSvg className="w-[300px] sm:w-[390px] drop-shadow-[0_12px_26px_rgba(14,24,38,0.52)]" />

          <div className="flex items-center gap-4 pl-2">
            <button
              type="button"
              data-start="true"
              onClick={(e) => {
                e.currentTarget.blur();
                onStart();
              }}
              className="alpine-button cursor-pointer rounded-xl px-9 py-3.5 text-lg font-extrabold tracking-wide uppercase"
            >
              {day > 1 ? `Play Day ${day}` : 'Start Plowing'}
            </button>
            {bestRunCoins > 0 && (
              <div className="alpine-pill rounded-xl px-4 py-2.5 text-left">
                <div className="text-[10px] font-bold tracking-[0.14em] text-[#e7cf9d] uppercase">Best Haul</div>
                <div className="font-display text-xl font-extrabold text-[#fff8eb] tabular-nums">
                  ${bestRunCoins}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Single flat control-hint line in the bottom safe margin */}
      <div className="flex justify-center pb-1">
        <p className="rounded-full bg-[#182434]/82 px-5 py-1.5 text-center text-xs sm:text-sm font-semibold tracking-wide text-[#f6f1e6] shadow-md">
          WASD / Arrows Drive &nbsp;·&nbsp; Space Drift &nbsp;·&nbsp; Shift Boost &nbsp;·&nbsp; B Shop &nbsp;·&nbsp; Esc Pause
        </p>
      </div>
    </div>
  );
}
