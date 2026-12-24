// Pure deterministic alpine town layout used by both simulation and 3D builder.

export const WORLD_SIZE = 48; // Playable town square [-24, 24]
export const WORLD_HALF = WORLD_SIZE / 2;
export const GRID_RES = 64; // 64x64 snow depth cells
export const CELL_SIZE = WORLD_SIZE / GRID_RES; // 0.75m per cell

export const TARGET_CLEAR_PCT = 88;

export interface Rect {
  x: number; // center x
  z: number; // center z
  w: number; // full width
  d: number; // full depth
}

export interface BuildingDef {
  id: string;
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  rotY: number;
  style: 'cottage' | 'chalet' | 'hall' | 'garage' | 'bakery';
  wallColor: number;
  roofColor: number;
  trimColor: number;
  chimney: boolean;
}

export interface TreeDef {
  x: number;
  z: number;
  scale: number;
  rotY: number;
  tint: number;
  inPlayable: boolean;
}

export interface PropDef {
  kind: 'lamp' | 'snowman' | 'mailbox' | 'bench' | 'woodpile' | 'rock' | 'barrel';
  x: number;
  z: number;
  rotY: number;
  scale: number;
}

export interface ColliderCircle {
  x: number;
  z: number;
  r: number;
  kind: 'building' | 'tree' | 'prop' | 'border';
  soft?: boolean;
}

export interface ColliderBox {
  x: number;
  z: number;
  hx: number;
  hz: number;
  kind: 'building';
}

export const GARAGE_PAD = {
  x: -11.5,
  z: 10.2,
  r: 3.1,
};

export const SPAWN_POSE = {
  x: 0,
  z: 11.5,
  angle: Math.PI, // faces -Z right toward the central plaza & town hall landmark
};

// Drivable road rectangles + central circular plaza
export const ROAD_RECTS: Rect[] = [
  // Outer ring loop (wide, joyful drift roads: 6.2m wide)
  { x: 0, z: -15.0, w: 36.2, d: 6.0 }, // North avenue
  { x: 0, z: 15.0, w: 36.2, d: 6.0 }, // South avenue
  { x: -15.0, z: 0, w: 6.0, d: 36.2 }, // West avenue
  { x: 15.0, z: 0, w: 6.0, d: 36.2 }, // East avenue
  // Inner cross streets leading into the central village square
  { x: 0, z: 0, w: 30.0, d: 5.4 }, // East-West Main St
  { x: 0, z: 0, w: 5.4, d: 30.0 }, // North-South Pine St
  // Central village market square
  { x: 0, z: 0, w: 13.6, d: 13.6 },
  // Garage driveway apron
  { x: -11.5, z: 10.2, w: 6.2, d: 5.2 },
  // Bakery / Chalet pull-in apron
  { x: 10.2, z: -10.2, w: 5.0, d: 4.8 },
];

export const PLAZA_CENTER = { x: 0, z: 0, radius: 7.4 };

export function isRoadAt(x: number, z: number): boolean {
  if (Math.abs(x) > WORLD_HALF - 1.5 || Math.abs(z) > WORLD_HALF - 1.5) {
    return false;
  }
  const dx = x - PLAZA_CENTER.x;
  const dz = z - PLAZA_CENTER.z;
  if (dx * dx + dz * dz <= PLAZA_CENTER.radius * PLAZA_CENTER.radius) {
    return true;
  }
  for (let i = 0; i < ROAD_RECTS.length; i++) {
    const r = ROAD_RECTS[i];
    if (Math.abs(x - r.x) <= r.w * 0.5 && Math.abs(z - r.z) <= r.d * 0.5) {
      return true;
    }
  }
  return false;
}

// Gentle alpine hillside rise outside the flat playable town bowl
export function groundHeightAt(x: number, z: number): number {
  const edge = Math.max(Math.abs(x), Math.abs(z));
  if (edge <= WORLD_HALF + 0.5) {
    return 0;
  }
  const dist = edge - (WORLD_HALF + 0.5);
  const wave = Math.sin(x * 0.085) * Math.cos(z * 0.075) * 1.4 + Math.sin((x + z) * 0.04) * 1.1;
  const bowlRise = Math.min(22, Math.pow(dist * 0.115, 1.55) * 1.8);
  return bowlRise + Math.max(0, wave * Math.min(1, dist * 0.08));
}

export const TOWN_BUILDINGS: BuildingDef[] = [
  // Tall focal landmark: Town Hall overlooking the north plaza
  {
    id: 'town-hall',
    x: -7.5,
    z: -21.2,
    w: 7.2,
    d: 4.8,
    h: 5.4,
    rotY: 0,
    style: 'hall',
    wallColor: 0xe6dcc9,
    roofColor: 0x5c362e,
    trimColor: 0x6f4b32,
    chimney: true,
  },
  // Cozy Workshop Garage (Southwest inner block, bay facing east/south driveway)
  {
    id: 'garage',
    x: -9.5,
    z: 7.2,
    w: 5.2,
    d: 4.0,
    h: 3.1,
    rotY: 0,
    style: 'garage',
    wallColor: 0xc2543d,
    roofColor: 0x3b495c,
    trimColor: 0xf1d4a4,
    chimney: false,
  },
  // Alpine Bakery (Northeast inner block)
  {
    id: 'bakery',
    x: 8.8,
    z: -6.8,
    w: 4.6,
    d: 4.0,
    h: 3.4,
    rotY: Math.PI,
    style: 'bakery',
    wallColor: 0xeddcc0,
    roofColor: 0x8b4432,
    trimColor: 0x4f765d,
    chimney: true,
  },
  // Northwest inner block cottages
  {
    id: 'cottage-nw',
    x: -8.6,
    z: -8.4,
    w: 4.4,
    d: 4.0,
    h: 3.0,
    rotY: 0,
    style: 'cottage',
    wallColor: 0xd9e1e8,
    roofColor: 0x3d4d61,
    trimColor: 0x744d33,
    chimney: true,
  },
  // Southeast inner block chalet
  {
    id: 'chalet-se',
    x: 8.6,
    z: 8.4,
    w: 4.6,
    d: 4.2,
    h: 3.3,
    rotY: Math.PI,
    style: 'chalet',
    wallColor: 0xdfb98e,
    roofColor: 0x4b3b34,
    trimColor: 0x9e3b2b,
    chimney: true,
  },
  // Outer ring perimeter village houses (cozy backdrop, clear of roads)
  {
    id: 'outer-n1',
    x: 8.0,
    z: -21.2,
    w: 5.4,
    d: 4.2,
    h: 3.6,
    rotY: 0,
    style: 'chalet',
    wallColor: 0xcfdcd6,
    roofColor: 0x4d3c33,
    trimColor: 0x563e2e,
    chimney: true,
  },
  {
    id: 'outer-e1',
    x: 21.4,
    z: -7.5,
    w: 4.2,
    d: 5.2,
    h: 3.5,
    rotY: -Math.PI / 2,
    style: 'cottage',
    wallColor: 0xead8c3,
    roofColor: 0x6e3b30,
    trimColor: 0x506c59,
    chimney: true,
  },
  {
    id: 'outer-e2',
    x: 21.4,
    z: 7.5,
    w: 4.2,
    d: 4.8,
    h: 3.1,
    rotY: -Math.PI / 2,
    style: 'cottage',
    wallColor: 0xdbe2e9,
    roofColor: 0x3b485a,
    trimColor: 0x9a4834,
    chimney: true,
  },
  {
    id: 'outer-w1',
    x: -21.4,
    z: -7.5,
    w: 4.2,
    d: 5.0,
    h: 3.4,
    rotY: Math.PI / 2,
    style: 'chalet',
    wallColor: 0xead7bd,
    roofColor: 0x4c3a32,
    trimColor: 0x3f644d,
    chimney: true,
  },
  {
    id: 'outer-w2',
    x: -21.4,
    z: 7.5,
    w: 4.2,
    d: 4.8,
    h: 3.2,
    rotY: Math.PI / 2,
    style: 'cottage',
    wallColor: 0xe6cec4,
    roofColor: 0x523937,
    trimColor: 0x5c4636,
    chimney: true,
  },
  {
    id: 'outer-s1',
    x: -8.2,
    z: 21.3,
    w: 4.8,
    d: 3.8,
    h: 2.9,
    rotY: Math.PI,
    style: 'cottage',
    wallColor: 0xdfd3bf,
    roofColor: 0x465260,
    trimColor: 0xb64c34,
    chimney: true,
  },
  {
    id: 'outer-s2',
    x: 8.6,
    z: 21.3,
    w: 5.0,
    d: 3.8,
    h: 3.1,
    rotY: Math.PI,
    style: 'chalet',
    wallColor: 0xd0d8df,
    roofColor: 0x593a32,
    trimColor: 0x48644e,
    chimney: true,
  },
];

// Deterministic PRNG for repeatable village groves
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildTreeDefs(): TreeDef[] {
  const rng = mulberry32(20261223);
  const trees: TreeDef[] = [];
  const tints = [0x2f5d47, 0x366a50, 0x29523f, 0x3d7356, 0x305849];

  // Curated inner-corner & plaza-framing conifers
  const curated: Array<[number, number, number]> = [
    [-11.2, -10.8, 1.05],
    [-5.2, -10.8, 0.92],
    [5.2, -10.8, 0.95],
    [11.4, -4.6, 0.88],
    [-5.4, 5.2, 0.82],
    [5.3, 10.7, 1.02],
    [11.2, 5.2, 0.9],
    [-19.8, -19.8, 1.25],
    [19.8, -19.8, 1.28],
    [-19.8, 19.8, 1.18],
    [19.8, 19.8, 1.2],
    [-15.2, -20.8, 1.1],
    [15.4, -20.8, 1.08],
    [-15.4, 21.0, 1.06],
    [15.5, 21.0, 1.05],
    [0.0, -21.2, 1.2],
    [0.0, 21.3, 0.98],
  ];

  for (const [x, z, scale] of curated) {
    trees.push({
      x,
      z,
      scale,
      rotY: rng() * Math.PI * 2,
      tint: tints[Math.floor(rng() * tints.length)],
      inPlayable: Math.abs(x) < WORLD_HALF && Math.abs(z) < WORLD_HALF,
    });
  }

  // Dense alpine forest ring framing the village out to 62m
  for (let i = 0; i < 150; i++) {
    const angle = (i / 150) * Math.PI * 2 + (rng() - 0.5) * 0.08;
    const radius = 26 + rng() * 34;
    const x = Math.cos(angle) * radius * (1.02 + rng() * 0.14);
    const z = Math.sin(angle) * radius * (1.02 + rng() * 0.14);
    // Keep camera front-south vista slightly thinner so title/play framing stays clear
    if (z > 24 && z < 40 && Math.abs(x) < 12) continue;
    trees.push({
      x,
      z,
      scale: 0.88 + rng() * 0.9,
      rotY: rng() * Math.PI * 2,
      tint: tints[Math.floor(rng() * tints.length)],
      inPlayable: false,
    });
  }

  return trees;
}

export const TOWN_TREES: TreeDef[] = buildTreeDefs();

export const TOWN_PROPS: PropDef[] = [
  // Streetlamps marking plaza & avenue intersections (warm golden accents)
  { kind: 'lamp', x: -5.4, z: -5.4, rotY: 0, scale: 1 },
  { kind: 'lamp', x: 5.4, z: -5.4, rotY: 0, scale: 1 },
  { kind: 'lamp', x: -5.4, z: 5.4, rotY: 0, scale: 1 },
  { kind: 'lamp', x: 5.4, z: 5.4, rotY: 0, scale: 1 },
  { kind: 'lamp', x: -11.4, z: -11.4, rotY: 0, scale: 1 },
  { kind: 'lamp', x: 11.4, z: -11.4, rotY: 0, scale: 1 },
  { kind: 'lamp', x: -12.6, z: 4.8, rotY: 0, scale: 1 },
  { kind: 'lamp', x: 11.4, z: 11.4, rotY: 0, scale: 1 },
  { kind: 'lamp', x: -18.5, z: 0, rotY: Math.PI / 2, scale: 1 },
  { kind: 'lamp', x: 18.5, z: 0, rotY: -Math.PI / 2, scale: 1 },
  // Cozy snowmen (soft bumps!)
  { kind: 'snowman', x: -6.2, z: -9.5, rotY: 0.5, scale: 1.05 },
  { kind: 'snowman', x: 6.4, z: 6.1, rotY: -0.6, scale: 0.96 },
  { kind: 'snowman', x: 19.6, z: -13.0, rotY: -1.1, scale: 1.08 },
  // Benches, firewood, barrels, mailboxes
  { kind: 'bench', x: -4.2, z: -11.6, rotY: 0, scale: 1 },
  { kind: 'bench', x: 4.2, z: 11.6, rotY: Math.PI, scale: 1 },
  { kind: 'woodpile', x: -6.0, z: 6.6, rotY: 0, scale: 1 },
  { kind: 'woodpile', x: 11.4, z: 8.6, rotY: Math.PI / 2, scale: 1 },
  { kind: 'barrel', x: -12.3, z: 7.4, rotY: 0, scale: 1 },
  { kind: 'barrel', x: 6.0, z: -7.1, rotY: 0.4, scale: 0.95 },
  { kind: 'mailbox', x: 11.4, z: -11.8, rotY: Math.PI, scale: 1 },
  { kind: 'mailbox', x: -11.6, z: -5.4, rotY: -Math.PI / 2, scale: 1 },
  // Framing snow-dusted boulders
  { kind: 'rock', x: -19.2, z: -12.4, rotY: 0.7, scale: 1.15 },
  { kind: 'rock', x: 19.4, z: 12.6, rotY: 1.8, scale: 1.25 },
  { kind: 'rock', x: 12.2, z: 19.5, rotY: 0.2, scale: 1.0 },
  { kind: 'rock', x: -12.4, z: -19.4, rotY: 2.1, scale: 1.1 },
];

export function buildColliders(): { boxes: ColliderBox[]; circles: ColliderCircle[] } {
  const boxes: ColliderBox[] = TOWN_BUILDINGS.map((b) => {
    const swap = Math.abs(Math.sin(b.rotY)) > 0.7;
    return {
      x: b.x,
      z: b.z,
      hx: (swap ? b.d : b.w) * 0.5 + 0.15,
      hz: (swap ? b.w : b.d) * 0.5 + 0.15,
      kind: 'building',
    };
  });

  const circles: ColliderCircle[] = [];
  for (const t of TOWN_TREES) {
    if (!t.inPlayable) continue;
    circles.push({ x: t.x, z: t.z, r: 0.65 * t.scale, kind: 'tree' });
  }
  for (const p of TOWN_PROPS) {
    if (p.kind === 'lamp') {
      circles.push({ x: p.x, z: p.z, r: 0.34, kind: 'prop', soft: false });
    } else if (p.kind === 'snowman') {
      circles.push({ x: p.x, z: p.z, r: 0.55 * p.scale, kind: 'prop', soft: true });
    } else if (p.kind === 'rock') {
      circles.push({ x: p.x, z: p.z, r: 0.9 * p.scale, kind: 'prop', soft: false });
    } else if (p.kind === 'barrel' || p.kind === 'woodpile') {
      circles.push({ x: p.x, z: p.z, r: 0.55, kind: 'prop', soft: true });
    }
  }
  return { boxes, circles };
}

export const TOWN_COLLIDERS = buildColliders();

export function cellToWorld(cx: number, cz: number): { x: number; z: number } {
  return {
    x: -WORLD_HALF + (cx + 0.5) * CELL_SIZE,
    z: -WORLD_HALF + (cz + 0.5) * CELL_SIZE,
  };
}

export function worldToCell(x: number, z: number): { cx: number; cz: number } {
  return {
    cx: Math.floor((x + WORLD_HALF) / CELL_SIZE),
    cz: Math.floor((z + WORLD_HALF) / CELL_SIZE),
  };
}
