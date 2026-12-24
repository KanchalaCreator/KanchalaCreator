import { useEffect, useRef, useState } from 'react';
import { HudOverlay } from './components/HudOverlay';
import { DayClearModal, PauseModal, ShopModal } from './components/Modals';
import { TitleOverlay } from './components/TitleOverlay';
import { SnowPlowEngine } from './game/engine';
import { loadSaveData } from './game/storage';
import { TARGET_CLEAR_PCT } from './game/townLayout';
import { DEFAULT_UPGRADES, HudSnapshot } from './game/types';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SnowPlowEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(() => {
    const save = loadSaveData();
    return {
      phase: 'title',
      day: save.day,
      coins: save.coins,
      runCoins: 0,
      clearedPct: 0,
      targetPct: TARGET_CLEAR_PCT,
      speed: 0,
      turbo: 1,
      combo: 1,
      comboPoints: 0,
      comboTimer: 0,
      isDrifting: false,
      nearGarage: false,
      canAffordAny: false,
      lastBankText: '',
      lastBankSeq: 0,
      upgrades: { ...DEFAULT_UPGRADES, ...save.upgrades },
      paintId: save.paintId,
      unlockedPaints: save.unlockedPaints,
      muted: save.muted,
      summary: null,
    };
  });

  const [bestRunCoins] = useState(() => loadSaveData().bestRunCoins);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const autostart = new URLSearchParams(window.location.search).get('autostart') === '1';
    const engine = new SnowPlowEngine(el, setHud, autostart);
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#c5daf0]">
      {/* Isolated WebGL canvas host outside React HUD reconciliation */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      {hud.phase === 'title' && (
        <TitleOverlay
          day={hud.day}
          bestRunCoins={bestRunCoins}
          onStart={() => engineRef.current?.startGame()}
        />
      )}

      {hud.phase === 'playing' && (
        <HudOverlay
          hud={hud}
          onOpenShop={() => engineRef.current?.openShop()}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onTogglePause={() => engineRef.current?.togglePause()}
          onRestart={() => engineRef.current?.restartDay()}
          onTouchInput={(p) => engineRef.current?.setTouchInput(p)}
        />
      )}

      {hud.phase === 'shop' && (
        <ShopModal
          hud={hud}
          onBuyUpgrade={(id) => engineRef.current?.buyUpgrade(id)}
          onSelectPaint={(p) => engineRef.current?.selectPaint(p)}
          onClose={() => engineRef.current?.closeShop()}
        />
      )}

      {hud.phase === 'paused' && (
        <PauseModal
          day={hud.day}
          clearedPct={hud.clearedPct}
          onResume={() => engineRef.current?.togglePause()}
          onOpenShop={() => engineRef.current?.openShop()}
          onRestart={() => engineRef.current?.restartDay()}
          onTitle={() => engineRef.current?.returnToTitle()}
        />
      )}

      {hud.phase === 'gameover' && (
        <DayClearModal
          hud={hud}
          onOpenShop={() => engineRef.current?.openShop()}
          onNextDay={() => engineRef.current?.startNextDay()}
        />
      )}
    </main>
  );
}
