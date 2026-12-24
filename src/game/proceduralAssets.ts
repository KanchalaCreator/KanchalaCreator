import * as THREE from 'three';
import { GARAGE_PAD, PLAZA_CENTER, ROAD_RECTS, WORLD_HALF, WORLD_SIZE } from './townLayout';

function worldToCanvas(x: number, z: number, size: number): [number, number] {
  return [((x + WORLD_HALF) / WORLD_SIZE) * size, ((z + WORLD_HALF) / WORLD_SIZE) * size];
}

// High-craft village road network texture: crisp cleared slate asphalt, stone plaza compass medallion, painted center lines & warm garage bay pad.
export function createTownGroundTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Base meadow ground beneath untouched yard snow (soft frosty earth/pine moss)
  ctx.fillStyle = '#aebfd4';
  ctx.fillRect(0, 0, size, size);

  // Subtle snow bank undertone around yards
  for (let i = 0; i < 650; i++) {
    const x = (i * 197) % size;
    const y = (i * 313) % size;
    const r = 10 + (i % 18);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.18)' : 'rgba(120,145,172,0.18)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const px = (m: number) => (m / WORLD_SIZE) * size;

  // Stone curb border beneath road rectangles
  ctx.fillStyle = '#6f7c8d';
  for (const r of ROAD_RECTS) {
    const [cx, cz] = worldToCanvas(r.x, r.z, size);
    const w = px(r.w + 0.8);
    const d = px(r.d + 0.8);
    ctx.fillRect(cx - w / 2, cz - d / 2, w, d);
  }
  {
    const [cx, cz] = worldToCanvas(PLAZA_CENTER.x, PLAZA_CENTER.z, size);
    ctx.beginPath();
    ctx.arc(cx, cz, px(PLAZA_CENTER.radius + 0.6), 0, Math.PI * 2);
    ctx.fill();
  }

  // Cleared wet-slate asphalt surface (high figure-ground contrast against bright snow!)
  ctx.fillStyle = '#25303e';
  for (const r of ROAD_RECTS) {
    const [cx, cz] = worldToCanvas(r.x, r.z, size);
    const w = px(r.w);
    const d = px(r.d);
    ctx.fillRect(cx - w / 2, cz - d / 2, w, d);
  }

  // Subtle asphalt pebble noise for tactile cleared-road sparkle
  for (let i = 0; i < 4200; i++) {
    const x = (i * 733 + 17) % size;
    const y = (i * 541 + 91) % size;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(8,12,20,0.22)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Outer loop painted warm golden dashed lines
  ctx.save();
  ctx.strokeStyle = '#f2be4c';
  ctx.lineWidth = px(0.24);
  ctx.setLineDash([px(1.2), px(1.0)]);
  ctx.beginPath();
  const [nL, nT] = worldToCanvas(-15, -15, size);
  const [nR, nB] = worldToCanvas(15, 15, size);
  ctx.strokeRect(nL, nT, nR - nL, nB - nT);
  ctx.restore();

  // Inner cross street subtle dashed lines
  ctx.save();
  ctx.strokeStyle = 'rgba(242, 190, 76, 0.85)';
  ctx.lineWidth = px(0.18);
  ctx.setLineDash([px(0.9), px(0.9)]);
  const [mx1, my1] = worldToCanvas(-12, 0, size);
  const [mx2] = worldToCanvas(-7.5, 0, size);
  ctx.beginPath();
  ctx.moveTo(mx1, my1);
  ctx.lineTo(mx2, my1);
  ctx.stroke();

  const [mx3] = worldToCanvas(7.5, 0, size);
  const [mx4] = worldToCanvas(12, 0, size);
  ctx.beginPath();
  ctx.moveTo(mx3, my1);
  ctx.lineTo(mx4, my1);
  ctx.stroke();

  const [sx, sy1] = worldToCanvas(0, -12, size);
  const [, sy2] = worldToCanvas(0, -7.5, size);
  ctx.beginPath();
  ctx.moveTo(sx, sy1);
  ctx.lineTo(sx, sy2);
  ctx.stroke();

  const [, sy3] = worldToCanvas(0, 7.5, size);
  const [, sy4] = worldToCanvas(0, 12, size);
  ctx.beginPath();
  ctx.moveTo(sx, sy3);
  ctx.lineTo(sx, sy4);
  ctx.stroke();
  ctx.restore();

  // Cobblestone central village plaza medallion
  {
    const [cx, cz] = worldToCanvas(PLAZA_CENTER.x, PLAZA_CENTER.z, size);
    const rad = px(PLAZA_CENTER.radius);
    ctx.fillStyle = '#334052';
    ctx.beginPath();
    ctx.arc(cx, cz, rad, 0, Math.PI * 2);
    ctx.fill();

    // Inner stone ring
    ctx.strokeStyle = '#e5be74';
    ctx.lineWidth = px(0.32);
    ctx.beginPath();
    ctx.arc(cx, cz, rad * 0.78, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#404e61';
    ctx.beginPath();
    ctx.arc(cx, cz, rad * 0.42, 0, Math.PI * 2);
    ctx.fill();

    // Compass star in village square
    ctx.save();
    ctx.translate(cx, cz);
    ctx.fillStyle = '#f2c768';
    for (let k = 0; k < 8; k++) {
      ctx.rotate(Math.PI / 4);
      ctx.beginPath();
      ctx.moveTo(0, -rad * (k % 2 === 0 ? 0.34 : 0.22));
      ctx.lineTo(rad * 0.055, 0);
      ctx.lineTo(-rad * 0.055, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Radial cobble rings
    ctx.strokeStyle = 'rgba(28, 36, 46, 0.32)';
    ctx.lineWidth = 2;
    for (let r = 0.52; r <= 0.94; r += 0.14) {
      ctx.beginPath();
      ctx.arc(cx, cz, rad * r, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Painted Garage bay pad with yellow chevron stripes
  {
    const [gx, gz] = worldToCanvas(GARAGE_PAD.x, GARAGE_PAD.z, size);
    const padW = px(4.6);
    const padD = px(3.6);
    ctx.save();
    ctx.translate(gx, gz);
    ctx.fillStyle = '#2d3744';
    ctx.fillRect(-padW / 2, -padD / 2, padW, padD);
    ctx.strokeStyle = '#f2b844';
    ctx.lineWidth = px(0.24);
    ctx.strokeRect(-padW / 2, -padD / 2, padW, padD);
    ctx.fillStyle = 'rgba(242, 184, 68, 0.85)';
    ctx.font = `800 ${Math.round(px(0.8))}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SHOP', 0, 0);
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

// Tileable fine snow/grain bump texture for fluffy snow sheen
export function createSnowBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 1800; i++) {
    const x = (i * 157 + 13) % size;
    const y = (i * 263 + 47) % size;
    const r = 1 + (i % 5);
    const v = 105 + ((i * 37) % 90);
    ctx.fillStyle = `rgba(${v},${v},${v},0.32)`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

// Soft radial shadow texture for grounded actors & props
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.08, size / 2, size / 2, size * 0.49);
  grad.addColorStop(0, 'rgba(18, 30, 48, 0.58)');
  grad.addColorStop(0.55, 'rgba(18, 30, 48, 0.28)');
  grad.addColorStop(1, 'rgba(18, 30, 48, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}
