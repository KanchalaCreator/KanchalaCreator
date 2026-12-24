import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GameAudio } from './audio';
import {
  ChimneyAnchor,
  TruckRig,
  buildAlpineBackdrop,
  buildSnowplowTruck,
  buildVillageBuildingsAndProps,
} from './models';
import {
  createContactShadowTexture,
  createSnowBumpTexture,
  createTownGroundTexture,
} from './proceduralAssets';
import {
  SnowGrid,
  canAffordAnyUpgrade,
  cancelCombo,
  computeDerivedStats,
  createComboState,
  createSnowGrid,
  getClearedPercentage,
  isDayComplete,
  plowSnow,
  purchaseUpgrade,
  selectOrBuyPaint,
  stepTruck,
  updateDriftCombo,
} from './sim';
import { loadSaveData, persistSaveData } from './storage';
import {
  GARAGE_PAD,
  GRID_RES,
  SPAWN_POSE,
  TARGET_CLEAR_PCT,
  WORLD_HALF,
  WORLD_SIZE,
} from './townLayout';
import {
  DaySummary,
  DerivedStats,
  GamePhase,
  HudSnapshot,
  InputState,
  PAINT_OPTIONS,
  SaveData,
  TruckState,
  UpgradeId,
} from './types';

interface Particle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  gravity: number;
  kind: 0 | 1 | 2; // 0=snow spray, 1=drift spark, 2=smoke
}

export class SnowPlowEngine {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: HudSnapshot) => void;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private frameId = 0;
  private disposed = false;

  // World objects
  private truckRig: TruckRig;
  private chimneys: ChimneyAnchor[];
  private garageSign: THREE.Group | null;
  private garagePadRing: THREE.Mesh;

  // Snow blanket layer (fast vertex + alpha CanvasTexture sync!)
  private snowCanvas: HTMLCanvasElement;
  private snowCtx: CanvasRenderingContext2D;
  private snowMaskTex: THREE.CanvasTexture;
  private snowMesh: THREE.Mesh;
  private snowGrid: SnowGrid;

  // Pooled particles (InstancedMesh zero-GC!)
  private readonly maxParticles = 240;
  private particles: Particle[] = [];
  private particleCursor = 0;
  private particleMesh: THREE.InstancedMesh;
  private ambientSnowMesh: THREE.InstancedMesh;
  private ambientFlakes: Array<{ x: number; y: number; z: number; sp: number; ph: number }> = [];

  // Reusable scratch objects (zero allocation in loop)
  private _mat4 = new THREE.Matrix4();
  private _pos = new THREE.Vector3();
  private _scale = new THREE.Vector3();
  private _quat = new THREE.Quaternion();
  private _camTarget = new THREE.Vector3();
  private _camDesired = new THREE.Vector3();
  private _lookCurrent = new THREE.Vector3(0, 0.8, 0);
  private _color = new THREE.Color();

  // Game state
  private save: SaveData;
  private phase: GamePhase = 'title';
  private stats: DerivedStats;
  private truck: TruckState;
  private combo = createComboState();
  private input: InputState = {
    forward: false,
    backward: false,
    left: false,
    right: false,
    handbrake: false,
    boost: false,
  };
  private touchOverride: Partial<InputState> = {};

  private runCoins = 0;
  private runTime = 0;
  private maxRunCombo = 1;
  private lastBankText = '';
  private lastBankSeq = 0;
  private bankDisplayTimer = 0;
  private summary: DaySummary | null = null;
  private hitstopTimer = 0;
  private trauma = 0;
  private elapsed = 0;
  private hudEmitAccum = 0;
  private smokeAccum = 0;
  private lastTime = 0;
  private snowUploadAccum = 0;

  // Audio
  private audio: GameAudio;

  // Bound event listeners
  private resizeObserver: ResizeObserver;
  private boundKeyDown: (e: KeyboardEvent) => void;
  private boundKeyUp: (e: KeyboardEvent) => void;
  private boundBlur: () => void;

  constructor(
    container: HTMLElement,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    autostart: boolean
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.save = loadSaveData();
    this.stats = computeDerivedStats(this.save.upgrades);
    this.audio = new GameAudio(this.save.muted);

    // Detect software WebGL (SwiftShader / llvmpipe / headless verification)
    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.92;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.setAttribute('data-testid', 'game-canvas');
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    // Scene + crisp golden-hour alpine horizon fog
    this.scene = new THREE.Scene();
    const skyColor = 0x99b6d6;
    this.scene.background = new THREE.Color(skyColor);
    this.scene.fog = new THREE.FogExp2(skyColor, 0.0115);

    // Studio RoomEnvironment PMREM so chrome hubcaps, steel blade & cab glass shine warmly
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.42;
    pmrem.dispose();

    // Camera (tactile isometric-style 3/4 perspective for deep mountain village charm)
    this.camera = new THREE.PerspectiveCamera(40, width / height, 0.5, 220);
    this.camera.position.set(16, 17, 26);
    this.camera.lookAt(0, 0.8, 0);

    // Balanced warm/cool lighting rig (1 shadow-casting warm sun key + cool hemisphere fill + rim)
    const hemi = new THREE.HemisphereLight(0x8eb8e8, 0x3b4d66, 0.56);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffd094, 1.85);
    sun.position.set(24, 32, 20);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 6;
    sun.shadow.camera.far = 96;
    const d = 29;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.03;
    this.scene.add(sun);

    const rim = new THREE.DirectionalLight(0x8bb8e8, 0.55);
    rim.position.set(-28, 16, -24);
    this.scene.add(rim);

    // Procedural textures
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const groundTex = createTownGroundTexture(maxAniso);
    const snowBumpTex = createSnowBumpTexture(maxAniso);
    const contactShadowTex = createContactShadowTexture();

    // Base cleared town asphalt/plaza ground plane
    const groundPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE),
      new THREE.MeshStandardMaterial({
        map: groundTex,
        roughness: 0.86,
        metalness: 0.06,
      })
    );
    groundPlane.rotation.x = -Math.PI / 2;
    groundPlane.position.y = 0;
    groundPlane.receiveShadow = true;
    this.scene.add(groundPlane);

    // Snow cover canvas mask (256x256 alpha smoothly mirrors GRID_RES depth for silky carved tracks!)
    this.snowCanvas = document.createElement('canvas');
    this.snowCanvas.width = GRID_RES;
    this.snowCanvas.height = GRID_RES;
    this.snowCtx = this.snowCanvas.getContext('2d')!;
    this.snowMaskTex = new THREE.CanvasTexture(this.snowCanvas);
    this.snowMaskTex.magFilter = THREE.LinearFilter;
    this.snowMaskTex.minFilter = THREE.LinearFilter;

    // Displaced snow blanket hovering >= 0.025 above asphalt
    const snowGeo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, 48, 48);
    snowGeo.rotateX(-Math.PI / 2);
    const vCount = snowGeo.attributes.position.count;
    snowGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(vCount * 3), 3));
    const snowMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.82,
      metalness: 0.02,
      bumpMap: snowBumpTex,
      bumpScale: 0.075,
      alphaMap: this.snowMaskTex,
      transparent: false,
      alphaTest: 0.45,
    });
    this.snowMesh = new THREE.Mesh(snowGeo, snowMat);
    this.snowMesh.position.y = 0.032;
    this.snowMesh.receiveShadow = true;
    this.scene.add(this.snowMesh);

    // Extended alpine valley, mountain peaks & perimeter snowbanks
    this.scene.add(buildAlpineBackdrop());

    // Village buildings, pine groves & cozy street props
    const village = buildVillageBuildingsAndProps(contactShadowTex);
    this.scene.add(village.group);
    this.chimneys = village.chimneys;
    this.garageSign = village.garageSign;
    this.garagePadRing = village.garagePadRing;

    // Hero Snowplow Truck
    const paint = PAINT_OPTIONS.find((p) => p.id === this.save.paintId) ?? PAINT_OPTIONS[0];
    this.truckRig = buildSnowplowTruck(contactShadowTex, paint.hex);
    this.applyUpgradeVisuals();
    this.scene.add(this.truckRig.root);

    // Pooled effect particles (snow spray, amber drift sparks, chimney/exhaust smoke)
    for (let i = 0; i < this.maxParticles; i++) {
      this.particles.push({
        active: false,
        x: 0, y: -20, z: 0,
        vx: 0, vy: 0, vz: 0,
        life: 0, maxLife: 1, size: 0.2, gravity: 9, kind: 0,
      });
    }
    const pGeo = new THREE.IcosahedronGeometry(0.18, 0);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, this.maxParticles);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;
    this.scene.add(this.particleMesh);

    // Ambient gently falling snow flakes
    const flakeCount = 180;
    const fGeo = new THREE.OctahedronGeometry(0.085, 0);
    const fMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 });
    this.ambientSnowMesh = new THREE.InstancedMesh(fGeo, fMat, flakeCount);
    this.ambientSnowMesh.frustumCulled = false;
    for (let i = 0; i < flakeCount; i++) {
      this.ambientFlakes.push({
        x: (Math.random() - 0.5) * 68,
        y: Math.random() * 24,
        z: (Math.random() - 0.5) * 68,
        sp: 1.4 + Math.random() * 1.8,
        ph: Math.random() * Math.PI * 2,
      });
    }
    this.scene.add(this.ambientSnowMesh);

    // Initialize snow grid & truck state
    this.snowGrid = createSnowGrid(this.save.day);
    this.truck = this.createInitialTruck();
    this.syncSnowVisuals();
    this.syncTruckTransform();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind listeners
    this.boundKeyDown = this.handleKeyDown.bind(this);
    this.boundKeyUp = this.handleKeyUp.bind(this);
    this.boundBlur = this.handleBlur.bind(this);
    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    window.addEventListener('blur', this.boundBlur);
    document.addEventListener('visibilitychange', this.boundBlur);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    // Initial mode
    if (autostart) {
      this.setPhase('playing');
      this.snapCameraToTruck();
    } else {
      this.setPhase('title');
    }

    this.lastTime = performance.now();
    this.emitHud();
    this.scheduleNextFrame();
  }

  private createInitialTruck(): TruckState {
    return {
      x: SPAWN_POSE.x,
      z: SPAWN_POSE.z,
      angle: SPAWN_POSE.angle,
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

  private setPhase(p: GamePhase): void {
    this.phase = p;
    document.body.dataset.state = p;
    if (p !== 'playing') {
      this.clearInputs();
      this.audio.updateContinuous(false, 0, 0, false, false);
    }
    this.emitHud();
  }

  public startGame(): void {
    this.audio.unlock();
    if (this.phase === 'gameover') {
      this.startNextDay();
      return;
    }
    if (this.phase === 'title') {
      this.snapCameraToTruck();
    }
    this.setPhase('playing');
  }

  public togglePause(): void {
    this.audio.unlock();
    if (this.phase === 'playing') {
      this.setPhase('paused');
    } else if (this.phase === 'paused' || this.phase === 'shop') {
      this.setPhase('playing');
    }
  }

  public openShop(): void {
    this.audio.unlock();
    if (this.phase === 'title') return;
    if (this.phase === 'shop') {
      this.setPhase('playing');
      return;
    }
    // Bank any live combo gracefully before entering workshop
    if (this.combo.active && this.combo.points >= 1) {
      const bonus = Math.round(this.combo.points);
      this.addCoins(bonus);
      cancelCombo(this.combo);
    }
    this.setPhase('shop');
  }

  public closeShop(): void {
    if (this.phase === 'shop') {
      this.setPhase(this.summary ? 'gameover' : 'playing');
    }
  }

  public restartDay(): void {
    this.audio.unlock();
    this.summary = null;
    this.snowGrid = createSnowGrid(this.save.day);
    this.truck = this.createInitialTruck();
    this.combo = createComboState();
    this.runCoins = 0;
    this.runTime = 0;
    this.maxRunCombo = 1;
    this.lastBankText = '';
    this.bankDisplayTimer = 0;
    this.syncSnowVisuals();
    this.syncTruckTransform();
    this.snapCameraToTruck();
    this.setPhase('playing');
  }

  public startNextDay(): void {
    this.audio.unlock();
    if (this.summary) {
      this.save = { ...this.save, day: this.save.day + 1 };
      persistSaveData(this.save);
    }
    this.restartDay();
  }

  public returnToTitle(): void {
    this.summary = null;
    this.setPhase('title');
  }

  public toggleMute(): void {
    this.audio.unlock();
    const next = !this.save.muted;
    this.audio.setMuted(next);
    this.save = { ...this.save, muted: next };
    persistSaveData(this.save);
    this.emitHud();
  }

  public buyUpgrade(id: UpgradeId): void {
    this.audio.unlock();
    const res = purchaseUpgrade(this.save, id);
    if (!res.ok) return;
    this.save = res.save;
    this.stats = computeDerivedStats(this.save.upgrades);
    this.applyUpgradeVisuals();
    this.audio.playPurchase();
    persistSaveData(this.save);
    this.spawnBurst(this.truck.x, 1.8, this.truck.z, 18, 1);
    this.emitHud();
  }

  public selectPaint(paintId: string): void {
    this.audio.unlock();
    const res = selectOrBuyPaint(this.save, paintId);
    if (!res.ok) return;
    this.save = res.save;
    const paint = PAINT_OPTIONS.find((p) => p.id === paintId);
    if (paint) {
      for (const m of this.truckRig.paintMaterials) {
        m.color.setHex(paint.hex);
      }
    }
    this.audio.playPurchase();
    persistSaveData(this.save);
    this.emitHud();
  }

  public setTouchInput(partial: Partial<InputState>): void {
    this.touchOverride = { ...this.touchOverride, ...partial };
  }

  private applyUpgradeVisuals(): void {
    const bladeScaleX = 1 + (this.save.upgrades.blade - 1) * 0.22;
    this.truckRig.bladeMeshGroup.scale.set(bladeScaleX, 1, 1);
    this.truckRig.heaterRing.visible = this.save.upgrades.heater >= 2;
    const heaterScale = 1 + (this.save.upgrades.heater - 2) * 0.24;
    this.truckRig.heaterRing.scale.setScalar(Math.max(1, heaterScale));
  }

  private addCoins(amount: number): void {
    if (amount <= 0) return;
    this.runCoins += amount;
    this.save = {
      ...this.save,
      coins: this.save.coins + amount,
    };
  }

  private clearInputs(): void {
    this.input.forward = false;
    this.input.backward = false;
    this.input.left = false;
    this.input.right = false;
    this.input.handbrake = false;
    this.input.boost = false;
    this.touchOverride = {};
  }

  private handleBlur(): void {
    this.clearInputs();
  }

  private handleKeyDown(e: KeyboardEvent): void {
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(code)) {
      e.preventDefault();
    }

    if (e.repeat) return;
    this.audio.unlock();

    if (this.phase === 'title') {
      if (code === 'Enter' || code === 'Space') {
        this.startGame();
      }
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (this.phase === 'shop') {
        this.closeShop();
      } else if (this.phase === 'playing' || this.phase === 'paused') {
        this.togglePause();
      }
      return;
    }
    if (code === 'KeyB' || code === 'Tab') {
      if (this.phase === 'playing' || this.phase === 'shop' || this.phase === 'gameover') {
        this.openShop();
      }
      return;
    }
    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }
    if (code === 'KeyR' && (this.phase === 'playing' || this.phase === 'paused')) {
      this.restartDay();
      return;
    }
    if (this.phase === 'gameover' && (code === 'Enter' || code === 'Space')) {
      this.startNextDay();
      return;
    }

    this.setKey(code, true);
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.setKey(e.code, false);
  }

  private setKey(code: string, down: boolean): void {
    if (code === 'KeyW' || code === 'ArrowUp') this.input.forward = down;
    if (code === 'KeyS' || code === 'ArrowDown') this.input.backward = down;
    if (code === 'KeyA' || code === 'ArrowLeft') this.input.left = down;
    if (code === 'KeyD' || code === 'ArrowRight') this.input.right = down;
    if (code === 'Space') this.input.handbrake = down;
    if (code === 'ShiftLeft' || code === 'ShiftRight') this.input.boost = down;
  }

  private handleResize(): void {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.renderer.render(this.scene, this.camera);
  }

  private snapCameraToTruck(): void {
    this._lookCurrent.set(this.truck.x, 0.9, this.truck.z - 1.5);
    this.camera.position.set(this.truck.x + 15, 19, this.truck.z + 18);
    this.camera.lookAt(this._lookCurrent);
  }

  private syncSnowVisuals(): void {
    const img = this.snowCtx.createImageData(GRID_RES, GRID_RES);
    const data = img.data;
    const pos = this.snowMesh.geometry.attributes.position as THREE.BufferAttribute;

    // 1) Update alphaMap mask texture (opaque white snow -> crisp clear cut to dark asphalt!)
    for (let i = 0; i < GRID_RES * GRID_RES; i++) {
      const d = this.snowGrid.depth[i];
      const isRoad = this.snowGrid.roadMask[i] === 1;
      const alpha = isRoad
        ? d <= 0.08
          ? 0
          : Math.max(0, Math.min(255, Math.round(d * 340)))
        : 255;
      const p = i * 4;
      data[p] = alpha;
      data[p + 1] = alpha;
      data[p + 2] = alpha;
      data[p + 3] = 255;
    }
    this.snowCtx.putImageData(img, 0, 0);
    this.snowMaskTex.needsUpdate = true;

    // 2) Sculpt pillowy snow height & subtle road-vs-yard tint across the 49x49 vertices
    const colAttr = this.snowMesh.geometry.attributes.color as THREE.BufferAttribute;
    const segs = 48;
    for (let vz = 0; vz <= segs; vz++) {
      const gz = Math.min(GRID_RES - 1, Math.round((vz / segs) * (GRID_RES - 1)));
      for (let vx = 0; vx <= segs; vx++) {
        const gx = Math.min(GRID_RES - 1, Math.round((vx / segs) * (GRID_RES - 1)));
        const idx = gz * GRID_RES + gx;
        const d = this.snowGrid.depth[idx];
        const isRoad = this.snowGrid.roadMask[idx] === 1;
        const vIdx = vz * (segs + 1) + vx;
        // Yards keep a thicker cozy blanket; roads sit plush when snowed & flush when plowed
        const height = isRoad ? (d <= 0.08 ? -0.02 : 0.14 + d * 0.22) : 0.34 + d * 0.14;
        pos.setY(vIdx, height);
        // Subtle cool ice-blue hue on unplowed roads so street lanes read effortlessly against warm-white yards
        if (isRoad) {
          colAttr.setXYZ(vIdx, 0.78, 0.85, 0.94);
        } else {
          colAttr.setXYZ(vIdx, 0.97, 0.98, 1.0);
        }
      }
    }
    pos.needsUpdate = true;
    colAttr.needsUpdate = true;
    this.snowMesh.geometry.computeVertexNormals();
    this.snowGrid.dirty = false;
  }

  private syncTruckTransform(): void {
    this.truckRig.root.position.set(this.truck.x, 0, this.truck.z);
    this.truckRig.root.rotation.y = this.truck.angle;
    this.truckRig.body.rotation.x = this.truck.tiltX;
    this.truckRig.body.rotation.z = this.truck.tiltZ;

    // Front wheel steering & tire rotation
    for (const p of this.truckRig.frontWheelPivots) {
      p.rotation.y = this.truck.steerVisual;
    }
    for (const w of this.truckRig.wheelMeshes) {
      w.rotation.x = this.truck.wheelSpin;
    }

    // Subtle beacon glow pulse & blade vibration while plowing
    const pulse = 0.72 + Math.sin(this.elapsed * 9) * 0.28;
    this.truckRig.beaconGlow.scale.setScalar(pulse * (this.truck.isBoosting ? 1.3 : 1));
    this.truckRig.heaterRing.rotation.z = this.elapsed * 0.9;
  }

  private spawnParticle(
    x: number, y: number, z: number,
    vx: number, vy: number, vz: number,
    maxLife: number, size: number, gravity: number,
    kind: 0 | 1 | 2
  ): void {
    const p = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % this.maxParticles;
    p.active = true;
    p.x = x; p.y = y; p.z = z;
    p.vx = vx; p.vy = vy; p.vz = vz;
    p.life = maxLife;
    p.maxLife = maxLife;
    p.size = size;
    p.gravity = gravity;
    p.kind = kind;
  }

  private spawnBurst(x: number, y: number, z: number, count: number, kind: 0 | 1 | 2): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 1.6 + Math.random() * 4.2;
      this.spawnParticle(
        x, y, z,
        Math.cos(a) * sp,
        2.2 + Math.random() * 3.8,
        Math.sin(a) * sp,
        0.42 + Math.random() * 0.35,
        kind === 1 ? 0.68 : 1.0,
        kind === 2 ? -0.9 : 11,
        kind
      );
    }
  }

  private updateParticles(dt: number): void {
    // Chimney cozy smoke puffs
    this.smokeAccum += dt;
    if (this.smokeAccum > 0.28) {
      this.smokeAccum = 0;
      const c = this.chimneys[Math.floor(Math.random() * this.chimneys.length)];
      if (c) {
        this.spawnParticle(
          c.x, c.y, c.z,
          0.3 + Math.random() * 0.3,
          1.1 + Math.random() * 0.4,
          -0.25 + (Math.random() - 0.5) * 0.3,
          2.2, 1.35, -0.35, 2
        );
      }
      // Subtle exhaust puff from idling/driving truck
      if (this.phase === 'playing' || this.phase === 'title') {
        const backX = this.truck.x - Math.sin(this.truck.angle) * 0.55;
        const backZ = this.truck.z - Math.cos(this.truck.angle) * 0.55;
        this.spawnParticle(
          backX + (Math.random() - 0.5) * 1.1,
          2.05,
          backZ + (Math.random() - 0.5) * 0.2,
          (Math.random() - 0.5) * 0.4,
          1.4 + (this.truck.isBoosting ? 2.1 : 0),
          (Math.random() - 0.5) * 0.4,
          this.truck.isBoosting ? 0.42 : 0.72,
          this.truck.isBoosting ? 1.15 : 0.7,
          -0.6,
          this.truck.isBoosting ? 1 : 2
        );
      }
    }

    for (let i = 0; i < this.maxParticles; i++) {
      const p = this.particles[i];
      if (!p.active) {
        this._pos.set(0, -40, 0);
        this._scale.setScalar(0.001);
        this._mat4.compose(this._pos, this._quat, this._scale);
        this.particleMesh.setMatrixAt(i, this._mat4);
        continue;
      }
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        this._pos.set(0, -40, 0);
        this._scale.setScalar(0.001);
        this._mat4.compose(this._pos, this._quat, this._scale);
        this.particleMesh.setMatrixAt(i, this._mat4);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.kind !== 2 && p.y < 0.08) {
        p.y = 0.08;
        p.vy *= -0.25;
        p.vx *= 0.65;
        p.vz *= 0.65;
      }
      const norm = p.life / p.maxLife;
      const sc = p.kind === 2 ? p.size * (1.2 - norm * 0.6) : p.size * norm;
      this._pos.set(p.x, p.y, p.z);
      this._scale.setScalar(Math.max(0.05, sc));
      this._mat4.compose(this._pos, this._quat, this._scale);
      this.particleMesh.setMatrixAt(i, this._mat4);

      if (p.kind === 0) this._color.setHex(0xffffff);
      else if (p.kind === 1) this._color.setHex(0xffc14d);
      else this._color.setHex(0xd6e1ed);
      this.particleMesh.setColorAt(i, this._color);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;

    // Gentle ambient drifting snowfall
    for (let i = 0; i < this.ambientFlakes.length; i++) {
      const f = this.ambientFlakes[i];
      f.y -= f.sp * dt;
      f.x += Math.sin(this.elapsed * 0.9 + f.ph) * 0.55 * dt;
      if (f.y < 0) {
        f.y = 22 + Math.random() * 4;
        f.x = (Math.random() - 0.5) * 68;
        f.z = (Math.random() - 0.5) * 68;
      }
      this._pos.set(f.x, f.y, f.z);
      this._scale.setScalar(1);
      this._mat4.compose(this._pos, this._quat, this._scale);
      this.ambientSnowMesh.setMatrixAt(i, this._mat4);
    }
    this.ambientSnowMesh.instanceMatrix.needsUpdate = true;
  }

  private tick(now: number): void {
    if (this.disposed) return;
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    this.elapsed += dt;

    // Spin the garage roof emblem subtly
    if (this.garageSign) {
      this.garageSign.rotation.y += dt * 1.4;
    }
    this.garagePadRing.scale.setScalar(0.98 + Math.sin(this.elapsed * 3.5) * 0.04);

    if (this.phase === 'title') {
      // Smooth atmospheric flyover around the cozy village centerpiece
      const orbitA = this.elapsed * 0.11 + 0.52;
      this.camera.position.set(
        Math.sin(orbitA) * 28,
        14.5 + Math.sin(this.elapsed * 0.32) * 1.1,
        Math.cos(orbitA) * 28
      );
      this._lookCurrent.set(2.8, 1.8, -1.2);
      this.camera.lookAt(this._lookCurrent);
      this.syncTruckTransform();
      this.updateParticles(dt);
    } else if (this.phase === 'playing') {
      this.stepGameplay(dt);
    } else {
      // Paused, shop, or gameover: keep subtle world alive without advancing truck physics
      this.updateParticles(dt * 0.25);
    }

    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  }

  private stepGameplay(dt: number): void {
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.trauma = Math.max(0, this.trauma - dt * 1.8);
      this.updateCamera(dt);
      return;
    }

    this.runTime += dt;
    if (this.bankDisplayTimer > 0) {
      this.bankDisplayTimer -= dt;
    }

    const activeInput: InputState = {
      forward: this.input.forward || Boolean(this.touchOverride.forward),
      backward: this.input.backward || Boolean(this.touchOverride.backward),
      left: this.input.left || Boolean(this.touchOverride.left),
      right: this.input.right || Boolean(this.touchOverride.right),
      handbrake: this.input.handbrake || Boolean(this.touchOverride.handbrake),
      boost: this.input.boost || Boolean(this.touchOverride.boost),
    };

    const bump = stepTruck(this.truck, activeInput, this.stats, dt);
    if (bump.bumped) {
      this.audio.playBump(bump.bumpIntensity, bump.softPropHit);
      this.trauma = Math.min(1, this.trauma + 0.35 + bump.bumpIntensity * 0.45);
      if (bump.bumpIntensity > 0.48) {
        this.hitstopTimer = 0.035;
      }
      if (bump.bumpIntensity > 0.55 && !bump.softPropHit && this.combo.active) {
        // Hard crash banks half of the combo instead of punishing brutally
        const saved = Math.round(this.combo.points * 0.5);
        if (saved > 0) {
          this.addCoins(saved);
          this.lastBankText = `Saved +$${saved}`;
          this.lastBankSeq += 1;
          this.bankDisplayTimer = 1.4;
        }
        cancelCombo(this.combo);
      }
      this.spawnBurst(this.truck.x, 0.85, this.truck.z, 9, 0);
    }

    const plow = plowSnow(this.snowGrid, this.truck, this.stats);

    // Coins immediately earned from plowing snow
    if (plow.clearedAmount > 0.01) {
      const earned = plow.clearedAmount * 0.52 * this.stats.coinMultiplier;
      this.addCoins(Math.floor(earned) + (Math.random() < (earned % 1) ? 1 : 0));

      // Directional snow spray roostertail thrown sideways off the angled blade wings
      const rightX = Math.cos(this.truck.angle);
      const rightZ = -Math.sin(this.truck.angle);
      const sprayCount = Math.min(7, Math.max(2, Math.ceil(plow.cellsCleared * 0.9)));
      for (let i = 0; i < sprayCount; i++) {
        const side = Math.random() < 0.5 ? -1 : 1;
        const speedSide = 2.6 + Math.random() * 3.8 + this.truck.speed * 0.25;
        this.spawnParticle(
          plow.bladeCenterX + rightX * side * (Math.random() * this.stats.bladeHalfWidth),
          0.35 + Math.random() * 0.25,
          plow.bladeCenterZ + rightZ * side * (Math.random() * this.stats.bladeHalfWidth),
          rightX * side * speedSide + this.truck.vx * 0.25,
          2.0 + Math.random() * 2.8,
          rightZ * side * speedSide + this.truck.vz * 0.25,
          0.45 + Math.random() * 0.25,
          0.85 + Math.random() * 0.45,
          12,
          0
        );
      }
    }

    // Drift spark puffs when sliding fast
    if (this.truck.isDrifting && Math.random() < 0.65) {
      const backX = this.truck.x - Math.sin(this.truck.angle) * 1.1;
      const backZ = this.truck.z - Math.cos(this.truck.angle) * 1.1;
      const side = Math.random() < 0.5 ? -0.82 : 0.82;
      const rx = Math.cos(this.truck.angle) * side;
      const rz = -Math.sin(this.truck.angle) * side;
      this.spawnParticle(
        backX + rx, 0.22, backZ + rz,
        -this.truck.vx * 0.22 + (Math.random() - 0.5) * 1.8,
        1.1 + Math.random() * 1.6,
        -this.truck.vz * 0.22 + (Math.random() - 0.5) * 1.8,
        0.35, 0.58, 9, 1
      );
    }

    // Update drift combo multiplier & banking
    const comboRes = updateDriftCombo(this.combo, this.truck, this.stats, plow.clearedAmount, dt);
    if (this.combo.multiplier > this.maxRunCombo) {
      this.maxRunCombo = this.combo.multiplier;
    }
    if (comboRes.leveledUp) {
      this.audio.playComboTick(this.combo.multiplier);
    }
    if (comboRes.bankedCoins > 0) {
      this.addCoins(comboRes.bankedCoins);
      this.audio.playComboBank(comboRes.bankedMultiplier);
      this.lastBankText = `x${comboRes.bankedMultiplier} +$${comboRes.bankedCoins}`;
      this.lastBankSeq += 1;
      this.bankDisplayTimer = 1.8;
      this.spawnBurst(this.truck.x, 1.35, this.truck.z, 12, 1);
    }

    // Update snow visuals (throttled slightly for silky performance on software WebGL)
    this.snowUploadAccum += dt;
    if (this.snowGrid.dirty && this.snowUploadAccum >= (this.isSoftwareGl ? 0.14 : 0.04)) {
      this.snowUploadAccum = 0;
      this.syncSnowVisuals();
    }

    // Update continuous Web Audio
    this.audio.updateContinuous(
      true,
      this.truck.speed / this.stats.maxSpeed,
      Math.min(1, plow.clearedAmount / 2.2),
      this.truck.isDrifting,
      this.truck.isBoosting
    );

    this.syncTruckTransform();
    this.updateParticles(dt);
    this.updateCamera(dt);

    // Check day clearance victory condition!
    if (isDayComplete(this.snowGrid, TARGET_CLEAR_PCT)) {
      const dayBonus = 80 + this.save.day * 45;
      const comboFlush = Math.round(this.combo.points);
      this.addCoins(dayBonus + comboFlush);
      cancelCombo(this.combo);

      const totalEarned = this.runCoins;
      this.save = {
        ...this.save,
        bestRunCoins: Math.max(this.save.bestRunCoins, totalEarned),
        bestCombo: Math.max(this.save.bestCombo, this.maxRunCombo),
      };
      persistSaveData(this.save);

      this.summary = {
        day: this.save.day,
        clearTime: this.runTime,
        coinsEarned: totalEarned,
        dayBonus,
        maxCombo: this.maxRunCombo,
        clearedPct: Math.round(getClearedPercentage(this.snowGrid)),
      };
      this.audio.playDayClear();
      this.spawnBurst(this.truck.x, 2.2, this.truck.z, 26, 1);
      this.setPhase('gameover');
      return;
    }

    // Throttled HUD update (~12Hz) so React stays super light
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.085) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private updateCamera(dt: number): void {
    // Lead camera gently along truck heading for sightline clarity
    const leadX = Math.sin(this.truck.angle) * Math.min(3.5, this.truck.speed * 0.25);
    const leadZ = Math.cos(this.truck.angle) * Math.min(3.5, this.truck.speed * 0.25);

    this._camTarget.set(this.truck.x + leadX, 0.8, this.truck.z + leadZ);
    this._camDesired.set(this.truck.x + leadX + 12.5, 18.2, this.truck.z + leadZ + 17.5);

    const k = 1 - Math.exp(-5.4 * dt);
    this._lookCurrent.lerp(this._camTarget, k);
    this.camera.position.lerp(this._camDesired, k);

    // Subtle decaying trauma^2 impact shake
    if (this.trauma > 0.001) {
      const shake = this.trauma * this.trauma * 0.42;
      this.camera.position.x += (Math.random() - 0.5) * shake;
      this.camera.position.y += (Math.random() - 0.5) * shake * 0.6;
      this.trauma = Math.max(0, this.trauma - dt * 2.4);
    }

    this.camera.lookAt(this._lookCurrent);
  }

  private emitHud(): void {
    const nearGarage =
      Math.hypot(this.truck.x - GARAGE_PAD.x, this.truck.z - GARAGE_PAD.z) <= GARAGE_PAD.r + 0.6;
    this.onHudUpdate({
      phase: this.phase,
      day: this.save.day,
      coins: Math.floor(this.save.coins),
      runCoins: Math.floor(this.runCoins),
      clearedPct: Math.floor(getClearedPercentage(this.snowGrid)),
      targetPct: TARGET_CLEAR_PCT,
      speed: Math.round(this.truck.speed * 2.4), // playful km/h readout
      turbo: this.truck.turbo,
      combo: this.combo.multiplier,
      comboPoints: Math.round(this.combo.points),
      comboTimer: this.stats.comboGrace > 0 ? Math.max(0, Math.min(1, this.combo.graceTimer / this.stats.comboGrace)) : 0,
      isDrifting: this.truck.isDrifting,
      nearGarage,
      canAffordAny: canAffordAnyUpgrade(this.save),
      lastBankText: this.bankDisplayTimer > 0 ? this.lastBankText : '',
      lastBankSeq: this.lastBankSeq,
      upgrades: { ...this.save.upgrades },
      paintId: this.save.paintId,
      unlockedPaints: [...this.save.unlockedPaints],
      muted: this.save.muted,
      summary: this.summary,
    });
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick(performance.now()));
    } else {
      this.frameId = requestAnimationFrame((t) => this.tick(t));
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    window.removeEventListener('blur', this.boundBlur);
    document.removeEventListener('visibilitychange', this.boundBlur);
    this.resizeObserver.disconnect();
    this.audio.dispose();
    this.renderer.dispose();
  }
}
