import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cancelCombo,
  computeDerivedStats,
  createComboState,
  createSnowGrid,
  getClearedPercentage,
  getUpgradeCost,
  isDayComplete,
  plowSnow,
  purchaseUpgrade,
  selectOrBuyPaint,
  stepTruck,
  updateDriftCombo,
} from './sim';
import { GARAGE_PAD, SPAWN_POSE, isRoadAt } from './townLayout';
import { DEFAULT_SAVE, DEFAULT_UPGRADES, TruckState } from './types';

function makeTruck(x = SPAWN_POSE.x, z = SPAWN_POSE.z, angle = SPAWN_POSE.angle): TruckState {
  return {
    x,
    z,
    angle,
    vx: 0,
    vz: 0,
    angularVel: 0,
    steerVisual: 0,
    wheelSpin: 0,
    speed: 0,
    forwardSpeed: 0,
    lateralSpeed: 0,
    slipAngle: 0,
    isDrifting: false,
    isBoosting: false,
    turbo: 1,
    bumpCooldown: 0,
    tiltX: 0,
    tiltZ: 0,
  };
}

test('spawn position is on open drivable road facing the central plaza', () => {
  assert.equal(isRoadAt(SPAWN_POSE.x, SPAWN_POSE.z), true);
  assert.equal(isRoadAt(GARAGE_PAD.x, GARAGE_PAD.z), true);
});

test('snow grid tracks clearing and percentage accurately', () => {
  const grid = createSnowGrid(1);
  assert.ok(grid.totalRoadSnow > 100);
  assert.equal(getClearedPercentage(grid), 0);

  const truck = makeTruck(0, 0, Math.PI);
  const stats = computeDerivedStats(DEFAULT_UPGRADES);
  const result = plowSnow(grid, truck, stats);
  assert.ok(result.cellsCleared > 0);
  assert.ok(result.clearedAmount > 0);
  assert.ok(getClearedPercentage(grid) > 0);
  assert.equal(isDayComplete(grid), false);
});

test('wider plow blade clears more snow in a single pass', () => {
  const gridSmall = createSnowGrid(1);
  const gridWide = createSnowGrid(1);
  const truck = makeTruck(0, 0, Math.PI);
  const smallStats = computeDerivedStats({ ...DEFAULT_UPGRADES, blade: 1 });
  const wideStats = computeDerivedStats({ ...DEFAULT_UPGRADES, blade: 5 });

  const smallRes = plowSnow(gridSmall, truck, smallStats);
  const wideRes = plowSnow(gridWide, truck, wideStats);
  assert.ok(wideRes.clearedAmount > smallRes.clearedAmount);
});

test('driving forward accelerates and handbrake turning induces drift state', () => {
  const truck = makeTruck(0, 12, Math.PI);
  const stats = computeDerivedStats(DEFAULT_UPGRADES);
  const dt = 1 / 60;

  // Accelerate straight into plaza
  for (let i = 0; i < 70; i++) {
    stepTruck(
      truck,
      { forward: true, backward: false, left: false, right: false, handbrake: false, boost: false },
      stats,
      dt
    );
  }
  assert.ok(truck.speed > 7, `expected speed > 7, got ${truck.speed}`);
  assert.ok(truck.z < 10, `expected forward motion toward -Z, got z=${truck.z}`);

  // Initiate drift with handbrake + left steer
  for (let i = 0; i < 25; i++) {
    stepTruck(
      truck,
      { forward: true, backward: false, left: true, right: false, handbrake: true, boost: false },
      stats,
      dt
    );
  }
  assert.equal(truck.isDrifting, true);
});

test('drift combo climbs during drifts and banks coins after grace window', () => {
  const truck = makeTruck(0, 0, Math.PI);
  truck.speed = 9;
  truck.isDrifting = true;
  const stats = computeDerivedStats(DEFAULT_UPGRADES);
  const combo = createComboState();

  let leveled = false;
  for (let i = 0; i < 60; i++) {
    const r = updateDriftCombo(combo, truck, stats, 1.0, 1 / 30);
    if (r.leveledUp) leveled = true;
  }
  assert.equal(combo.active, true);
  assert.equal(leveled, true);
  assert.ok(combo.multiplier >= 2);
  assert.ok(combo.points > 10);

  // Stop drifting & plowing to let grace window expire and bank points
  truck.isDrifting = false;
  truck.speed = 0;
  let banked = 0;
  for (let i = 0; i < 80; i++) {
    const r = updateDriftCombo(combo, truck, stats, 0, 0.05);
    banked += r.bankedCoins;
  }
  assert.ok(banked > 10);
  assert.equal(combo.active, false);
  assert.equal(combo.multiplier, 1);

  // Verify cancel clears active combo
  combo.active = true;
  combo.points = 25;
  assert.equal(cancelCombo(combo), 25);
  assert.equal(combo.points, 0);
});

test('truck stays inside snowbank perimeter bounds', () => {
  const truck = makeTruck(22.5, 0, Math.PI / 2);
  truck.vx = 18;
  const stats = computeDerivedStats(DEFAULT_UPGRADES);
  stepTruck(
    truck,
    { forward: true, backward: false, left: false, right: false, handbrake: false, boost: false },
    stats,
    0.05
  );
  assert.ok(truck.x <= 22.66);
});

test('shop upgrades deduct coins, increase level, and unlock paints', () => {
  const richSave = { ...DEFAULT_SAVE, coins: 200 };
  const bladeCost = getUpgradeCost('blade', 1);
  const res = purchaseUpgrade(richSave, 'blade');
  assert.equal(res.ok, true);
  assert.equal(res.save.upgrades.blade, 2);
  assert.equal(res.save.coins, 200 - bladeCost);

  const poorRes = purchaseUpgrade({ ...DEFAULT_SAVE, coins: 5 }, 'engine');
  assert.equal(poorRes.ok, false);

  const paintRes = selectOrBuyPaint({ ...DEFAULT_SAVE, coins: 50 }, 'safety-amber');
  assert.equal(paintRes.ok, true);
  assert.equal(paintRes.save.paintId, 'safety-amber');
  assert.equal(paintRes.save.unlockedPaints.includes('safety-amber'), true);
});
