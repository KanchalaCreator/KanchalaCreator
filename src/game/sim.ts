import {
  CELL_SIZE,
  GRID_RES,
  TARGET_CLEAR_PCT,
  TOWN_COLLIDERS,
  WORLD_HALF,
  cellToWorld,
  isRoadAt,
} from './townLayout';
import {
  DerivedStats,
  InputState,
  PAINT_OPTIONS,
  SaveData,
  TruckState,
  UPGRADE_CONFIGS,
  UpgradeId,
  UpgradeLevels,
} from './types';

export interface SnowGrid {
  depth: Float32Array; // 0..1 remaining snow thickness per cell
  roadMask: Uint8Array; // 1 = countable road/plaza cell, 0 = yard/sidewalk
  totalRoadSnow: number;
  clearedRoadSnow: number;
  dirty: boolean;
}

export function getUpgradeCost(id: UpgradeId, currentLevel: number): number {
  const cfg = UPGRADE_CONFIGS.find((c) => c.id === id);
  if (!cfg || currentLevel >= cfg.maxLevel) return Infinity;
  return cfg.baseCost + (currentLevel - 1) * cfg.costStep;
}

export function canAffordAnyUpgrade(save: SaveData): boolean {
  for (const cfg of UPGRADE_CONFIGS) {
    const lvl = save.upgrades[cfg.id];
    if (lvl < cfg.maxLevel && save.coins >= getUpgradeCost(cfg.id, lvl)) {
      return true;
    }
  }
  return false;
}

export function purchaseUpgrade(save: SaveData, id: UpgradeId): { ok: boolean; save: SaveData } {
  const cfg = UPGRADE_CONFIGS.find((c) => c.id === id);
  if (!cfg) return { ok: false, save };
  const lvl = save.upgrades[id];
  if (lvl >= cfg.maxLevel) return { ok: false, save };
  const cost = getUpgradeCost(id, lvl);
  if (save.coins < cost) return { ok: false, save };
  return {
    ok: true,
    save: {
      ...save,
      coins: save.coins - cost,
      upgrades: {
        ...save.upgrades,
        [id]: lvl + 1,
      },
    },
  };
}

export function selectOrBuyPaint(save: SaveData, paintId: string): { ok: boolean; save: SaveData } {
  const paint = PAINT_OPTIONS.find((p) => p.id === paintId);
  if (!paint) return { ok: false, save };
  if (save.unlockedPaints.includes(paintId)) {
    return { ok: true, save: { ...save, paintId } };
  }
  if (save.coins < paint.cost) {
    return { ok: false, save };
  }
  return {
    ok: true,
    save: {
      ...save,
      coins: save.coins - paint.cost,
      paintId,
      unlockedPaints: [...save.unlockedPaints, paintId],
    },
  };
}

export function computeDerivedStats(upgrades: UpgradeLevels): DerivedStats {
  return {
    bladeHalfWidth: 1.2 + (upgrades.blade - 1) * 0.28,
    bladeOffset: 1.65,
    maxSpeed: 13.5 + (upgrades.engine - 1) * 2.1,
    accel: 18.5 + (upgrades.engine - 1) * 3.0,
    turnRate: 2.65 + (upgrades.drift - 1) * 0.14,
    gripNormal: 7.4,
    gripDrift: Math.max(1.5, 2.35 - (upgrades.drift - 1) * 0.16),
    maxCombo: 4 + upgrades.drift * 2,
    comboRate: 0.65 + (upgrades.drift - 1) * 0.18,
    comboGrace: 1.65 + (upgrades.drift - 1) * 0.28,
    heaterRadius: upgrades.heater > 1 ? 1.55 + (upgrades.heater - 2) * 0.55 : 0,
    coinMultiplier: 1 + (upgrades.heater - 1) * 0.35,
    boostMult: 1.45 + (upgrades.turbo - 1) * 0.18,
    boostDrain: Math.max(0.32, 0.52 - (upgrades.turbo - 1) * 0.05),
    boostRegen: 0.16 + (upgrades.turbo - 1) * 0.045,
  };
}

export function createSnowGrid(day = 1): SnowGrid {
  const count = GRID_RES * GRID_RES;
  const depth = new Float32Array(count);
  const roadMask = new Uint8Array(count);
  let totalRoadSnow = 0;

  // Later days pack slightly deeper drifts on roads (capped cleanly for cozy feel)
  const dayFactor = Math.min(1.0, 0.78 + (day - 1) * 0.07);

  for (let cz = 0; cz < GRID_RES; cz++) {
    for (let cx = 0; cx < GRID_RES; cx++) {
      const idx = cz * GRID_RES + cx;
      const { x, z } = cellToWorld(cx, cz);
      const isRoad = isRoadAt(x, z);
      roadMask[idx] = isRoad ? 1 : 0;

      // Natural snowdrift ripple variation
      const drift =
        0.5 +
        0.3 * Math.sin(x * 0.26 + day * 1.1) * Math.cos(z * 0.22 - day * 0.7) +
        0.2 * Math.sin((x - z) * 0.18);

      if (isRoad) {
        const d = Math.max(0.45, Math.min(1.0, dayFactor * (0.78 + drift * 0.34)));
        depth[idx] = d;
        totalRoadSnow += d;
      } else {
        depth[idx] = 0.92;
      }
    }
  }

  return {
    depth,
    roadMask,
    totalRoadSnow,
    clearedRoadSnow: 0,
    dirty: true,
  };
}

export function getClearedPercentage(grid: SnowGrid): number {
  if (grid.totalRoadSnow <= 0.001) return 100;
  return Math.min(100, (grid.clearedRoadSnow / grid.totalRoadSnow) * 100);
}

export function isDayComplete(grid: SnowGrid, targetPct = TARGET_CLEAR_PCT): boolean {
  return getClearedPercentage(grid) >= targetPct;
}

export interface PlowResult {
  clearedAmount: number;
  cellsCleared: number;
  bladeCenterX: number;
  bladeCenterZ: number;
}

// Sweeps the oriented plow blade segment (and optional heater halo) across the snow grid.
export function plowSnow(
  grid: SnowGrid,
  truck: TruckState,
  stats: DerivedStats
): PlowResult {
  const sinA = Math.sin(truck.angle);
  const cosA = Math.cos(truck.angle);
  // Forward direction
  const fx = sinA;
  const fz = cosA;
  // Right direction
  const rx = cosA;
  const rz = -sinA;

  const bladeCenterX = truck.x + fx * stats.bladeOffset;
  const bladeCenterZ = truck.z + fz * stats.bladeOffset;

  const sweepHalfW = stats.bladeHalfWidth + 0.35;
  const reachRadius = Math.max(sweepHalfW + 0.6, stats.heaterRadius + 0.5) + 0.9;

  const minCx = Math.max(0, Math.floor((bladeCenterX - reachRadius + WORLD_HALF) / CELL_SIZE));
  const maxCx = Math.min(GRID_RES - 1, Math.floor((bladeCenterX + reachRadius + WORLD_HALF) / CELL_SIZE));
  const minCz = Math.max(0, Math.floor((bladeCenterZ - reachRadius + WORLD_HALF) / CELL_SIZE));
  const maxCz = Math.min(GRID_RES - 1, Math.floor((bladeCenterZ + reachRadius + WORLD_HALF) / CELL_SIZE));

  let clearedAmount = 0;
  let cellsCleared = 0;
  const heaterSq = stats.heaterRadius * stats.heaterRadius;

  for (let cz = minCz; cz <= maxCz; cz++) {
    for (let cx = minCx; cx <= maxCx; cx++) {
      const idx = cz * GRID_RES + cx;
      if (grid.roadMask[idx] === 0) continue;
      const cur = grid.depth[idx];
      if (cur <= 0.02) continue;

      const worldX = -WORLD_HALF + (cx + 0.5) * CELL_SIZE;
      const worldZ = -WORLD_HALF + (cz + 0.5) * CELL_SIZE;

      // Project relative to blade center into truck local axes
      const dx = worldX - bladeCenterX;
      const dz = worldZ - bladeCenterZ;
      const localRight = dx * rx + dz * rz;
      const localFwd = dx * fx + dz * fz;

      const hitBlade = Math.abs(localRight) <= sweepHalfW && localFwd >= -1.15 && localFwd <= 0.72;

      let hitHeater = false;
      if (!hitBlade && heaterSq > 0) {
        const tdx = worldX - truck.x;
        const tdz = worldZ - truck.z;
        hitHeater = tdx * tdx + tdz * tdz <= heaterSq;
      }

      if (hitBlade || hitHeater) {
        const remove = hitBlade ? cur : Math.min(cur, cur * 0.85);
        grid.depth[idx] = Math.max(0, cur - remove);
        const actual = cur - grid.depth[idx];
        if (actual > 0.005) {
          grid.clearedRoadSnow += actual;
          clearedAmount += actual;
          cellsCleared += 1;
          grid.dirty = true;
        }
      }
    }
  }

  return { clearedAmount, cellsCleared, bladeCenterX, bladeCenterZ };
}

export interface ComboState {
  multiplier: number; // 1..maxCombo
  charge: number; // continuous drift progress driving multiplier tiers
  points: number; // unbanked bonus coins accumulating during drift
  graceTimer: number; // seconds left before banking
  active: boolean;
}

export function createComboState(): ComboState {
  return { multiplier: 1, charge: 0, points: 0, graceTimer: 0, active: false };
}

export interface ComboStepResult {
  bankedCoins: number;
  bankedMultiplier: number;
  leveledUp: boolean;
}

export function updateDriftCombo(
  combo: ComboState,
  truck: TruckState,
  stats: DerivedStats,
  clearedSnow: number,
  dt: number
): ComboStepResult {
  let bankedCoins = 0;
  let bankedMultiplier = 1;
  let leveledUp = false;

  const isPloughingFast = truck.speed > 4.2 && clearedSnow > 0.02;
  const driftingScore = truck.isDrifting && truck.speed > 3.8;

  if (driftingScore || (combo.active && isPloughingFast)) {
    combo.active = true;
    combo.graceTimer = stats.comboGrace;
    const prevMult = combo.multiplier;
    const gainRate = driftingScore ? stats.comboRate * (clearedSnow > 0 ? 1.55 : 0.85) : 0.14;
    combo.charge = Math.min(stats.maxCombo - 1, combo.charge + gainRate * dt);
    combo.multiplier = Math.min(stats.maxCombo, 1 + Math.floor(combo.charge));
    if (combo.multiplier > prevMult) {
      leveledUp = true;
    }
    if (driftingScore) {
      combo.points += (dt * 4.5 + clearedSnow * 2.2) * combo.multiplier * stats.coinMultiplier;
    } else if (clearedSnow > 0) {
      combo.points += clearedSnow * 1.4 * combo.multiplier * stats.coinMultiplier;
    }
  } else if (combo.active) {
    combo.graceTimer -= dt;
    if (combo.graceTimer <= 0) {
      bankedCoins = Math.round(combo.points);
      bankedMultiplier = combo.multiplier;
      combo.active = false;
      combo.charge = 0;
      combo.multiplier = 1;
      combo.points = 0;
      combo.graceTimer = 0;
    }
  }

  return { bankedCoins, bankedMultiplier, leveledUp };
}

export function cancelCombo(combo: ComboState): number {
  const lost = combo.points;
  combo.active = false;
  combo.charge = 0;
  combo.multiplier = 1;
  combo.points = 0;
  combo.graceTimer = 0;
  return lost;
}

export interface StepTruckResult {
  bumped: boolean;
  bumpIntensity: number;
  softPropHit: boolean;
}

export function stepTruck(
  truck: TruckState,
  input: InputState,
  stats: DerivedStats,
  dt: number
): StepTruckResult {
  const throttle = (input.forward ? 1 : 0) - (input.backward ? 1 : 0);
  const steer = (input.left ? 1 : 0) - (input.right ? 1 : 0); // +1 left (CCW +angle), -1 right

  // Turbo boost management
  const wantsBoost = input.boost && throttle >= 0 && truck.turbo > 0.04;
  truck.isBoosting = wantsBoost;
  if (wantsBoost) {
    truck.turbo = Math.max(0, truck.turbo - stats.boostDrain * dt);
  } else {
    // Drifting also trickles extra turbo charge!
    const driftBonus = truck.isDrifting ? 0.14 : 0;
    truck.turbo = Math.min(1, truck.turbo + (stats.boostRegen + driftBonus) * dt);
  }

  const sinA = Math.sin(truck.angle);
  const cosA = Math.cos(truck.angle);
  // Forward unit vector (0 rad -> +Z)
  const fx = sinA;
  const fz = cosA;
  // Right unit vector (perp of forward)
  const rx = cosA;
  const rz = -sinA;

  // Decompose current velocity into local forward & lateral speeds
  let fwd = truck.vx * fx + truck.vz * fz;
  let lat = truck.vx * rx + truck.vz * rz;

  const activeMax = stats.maxSpeed * (wantsBoost ? stats.boostMult : 1);
  const activeAccel = stats.accel * (wantsBoost ? 1.55 : 1);

  if (throttle > 0) {
    fwd += activeAccel * dt;
  } else if (throttle < 0) {
    if (fwd > 1.5) {
      fwd -= activeAccel * 1.45 * dt; // strong braking
    } else {
      fwd -= activeAccel * 0.65 * dt; // reverse
    }
  } else {
    // Gentle rolling resistance
    const drag = Math.exp(-3.2 * dt);
    fwd *= drag;
    if (Math.abs(fwd) < 0.05) fwd = 0;
  }

  if (input.handbrake && fwd > 2.2) {
    fwd *= Math.exp(-1.1 * dt);
  }

  fwd = Math.max(-activeMax * 0.45, Math.min(activeMax, fwd));

  // Steering angular velocity scales smoothly with speed & reverses when backing up
  const speedRatio = Math.min(1, Math.abs(fwd) / 4.2);
  const reverseSign = fwd < -0.5 ? -1 : 1;
  const driftTurnBoost = input.handbrake ? 1.38 : 1.0;
  const targetAngVel = steer * stats.turnRate * speedRatio * reverseSign * driftTurnBoost;
  truck.angularVel += (targetAngVel - truck.angularVel) * (1 - Math.exp(-11 * dt));
  truck.angle += truck.angularVel * dt;

  // Recompute forward/right basis after turning to inject authentic slip momentum
  const nSin = Math.sin(truck.angle);
  const nCos = Math.cos(truck.angle);
  const nfx = nSin;
  const nfz = nCos;
  const nrx = nCos;
  const nrz = -nSin;

  // World velocity carried over, then projected into new heading for natural drift
  const oldWorldVx = fx * fwd + rx * lat;
  const oldWorldVz = fz * fwd + rz * lat;
  let newFwd = oldWorldVx * nfx + oldWorldVz * nfz;
  let newLat = oldWorldVx * nrx + oldWorldVz * nrz;

  // Handbrake kicks the rear out slightly when steering
  if (input.handbrake && Math.abs(steer) > 0.1 && Math.abs(newFwd) > 3.2) {
    newLat += steer * 3.8 * dt;
  }

  const lateralGrip = input.handbrake || Math.abs(newLat) > 2.9 ? stats.gripDrift : stats.gripNormal;
  newLat *= Math.exp(-lateralGrip * dt);

  truck.vx = nfx * newFwd + nrx * newLat;
  truck.vz = nfz * newFwd + nrz * newLat;

  truck.x += truck.vx * dt;
  truck.z += truck.vz * dt;

  // Visual helpers
  truck.steerVisual += (steer * 0.42 - truck.steerVisual) * (1 - Math.exp(-12 * dt));
  truck.wheelSpin += newFwd * dt * 2.2;
  truck.speed = Math.hypot(truck.vx, truck.vz);
  truck.forwardSpeed = newFwd;
  truck.lateralSpeed = newLat;
  truck.slipAngle = truck.speed > 1.2 ? Math.abs(Math.atan2(newLat, Math.abs(newFwd) + 0.01)) : 0;
  truck.isDrifting =
    truck.speed > 4.2 && (truck.slipAngle > 0.2 || (input.handbrake && Math.abs(steer) > 0.1 && truck.speed > 3.6));

  // Cozy chassis body roll & pitch
  const targetTiltZ = Math.max(-0.1, Math.min(0.1, newLat * 0.018));
  const targetTiltX = Math.max(-0.07, Math.min(0.07, -(throttle * 0.035 + (wantsBoost ? 0.03 : 0))));
  truck.tiltZ += (targetTiltZ - truck.tiltZ) * (1 - Math.exp(-9 * dt));
  truck.tiltX += (targetTiltX - truck.tiltX) * (1 - Math.exp(-9 * dt));

  if (truck.bumpCooldown > 0) truck.bumpCooldown = Math.max(0, truck.bumpCooldown - dt);

  // Resolve collisions with village buildings, trees, props, and snowy border banks
  const res = resolveCollisions(truck);
  return res;
}

function resolveCollisions(truck: TruckState): StepTruckResult {
  const truckR = 1.22;
  let bumped = false;
  let bumpIntensity = 0;
  let softPropHit = false;

  // 1) Playable perimeter snowbanks (natural rim)
  const limit = WORLD_HALF - 1.35;
  if (truck.x < -limit) {
    bumpIntensity = Math.max(bumpIntensity, Math.abs(truck.vx) / 14);
    truck.x = -limit;
    truck.vx = Math.abs(truck.vx) * 0.35;
    bumped = true;
  } else if (truck.x > limit) {
    bumpIntensity = Math.max(bumpIntensity, Math.abs(truck.vx) / 14);
    truck.x = limit;
    truck.vx = -Math.abs(truck.vx) * 0.35;
    bumped = true;
  }
  if (truck.z < -limit) {
    bumpIntensity = Math.max(bumpIntensity, Math.abs(truck.vz) / 14);
    truck.z = -limit;
    truck.vz = Math.abs(truck.vz) * 0.35;
    bumped = true;
  } else if (truck.z > limit) {
    bumpIntensity = Math.max(bumpIntensity, Math.abs(truck.vz) / 14);
    truck.z = limit;
    truck.vz = -Math.abs(truck.vz) * 0.35;
    bumped = true;
  }

  // 2) Building AABBs
  for (let i = 0; i < TOWN_COLLIDERS.boxes.length; i++) {
    const b = TOWN_COLLIDERS.boxes[i];
    const cx = Math.max(b.x - b.hx, Math.min(truck.x, b.x + b.hx));
    const cz = Math.max(b.z - b.hz, Math.min(truck.z, b.z + b.hz));
    const dx = truck.x - cx;
    const dz = truck.z - cz;
    const distSq = dx * dx + dz * dz;
    if (distSq < truckR * truckR) {
      const dist = Math.sqrt(distSq) || 0.0001;
      const nx = dx / dist;
      const nz = dz / dist;
      const overlap = truckR - dist;
      truck.x += nx * overlap;
      truck.z += nz * overlap;
      const vn = truck.vx * nx + truck.vz * nz;
      if (vn < 0) {
        bumpIntensity = Math.max(bumpIntensity, Math.abs(vn) / 14);
        truck.vx -= nx * vn * 1.38;
        truck.vz -= nz * vn * 1.38;
        truck.vx *= 0.82;
        truck.vz *= 0.82;
        bumped = true;
      }
    }
  }

  // 3) Trees & Props
  for (let i = 0; i < TOWN_COLLIDERS.circles.length; i++) {
    const c = TOWN_COLLIDERS.circles[i];
    const dx = truck.x - c.x;
    const dz = truck.z - c.z;
    const minDist = truckR + c.r;
    const distSq = dx * dx + dz * dz;
    if (distSq < minDist * minDist) {
      const dist = Math.sqrt(distSq) || 0.0001;
      const nx = dx / dist;
      const nz = dz / dist;
      const overlap = minDist - dist;
      truck.x += nx * overlap;
      truck.z += nz * overlap;
      const vn = truck.vx * nx + truck.vz * nz;
      if (vn < 0) {
        bumpIntensity = Math.max(bumpIntensity, Math.abs(vn) / 14);
        truck.vx -= nx * vn * 1.25;
        truck.vz -= nz * vn * 1.25;
        if (c.soft) softPropHit = true;
        bumped = true;
      }
    }
  }

  const emitBump = bumped && bumpIntensity > 0.16 && truck.bumpCooldown <= 0;
  if (emitBump) {
    truck.bumpCooldown = 0.24;
  }

  return {
    bumped: emitBump,
    bumpIntensity: Math.min(1, bumpIntensity),
    softPropHit,
  };
}
