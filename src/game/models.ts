import * as THREE from 'three';
import {
  BuildingDef,
  GARAGE_PAD,
  PropDef,
  TOWN_BUILDINGS,
  TOWN_PROPS,
  TOWN_TREES,
  WORLD_HALF,
  groundHeightAt,
} from './townLayout';

export interface TruckRig {
  root: THREE.Group;
  body: THREE.Group;
  bladePivot: THREE.Group;
  bladeMeshGroup: THREE.Group;
  frontWheelPivots: THREE.Group[];
  wheelMeshes: THREE.Mesh[];
  beaconLight: THREE.Mesh;
  beaconGlow: THREE.Mesh;
  heaterRing: THREE.Mesh;
  paintMaterials: THREE.MeshStandardMaterial[];
  exhaustLeft: THREE.Object3D;
  exhaustRight: THREE.Object3D;
  contactShadow: THREE.Mesh;
  headlightConeL: THREE.Mesh;
  headlightConeR: THREE.Mesh;
}

export function buildSnowplowTruck(
  contactShadowTex: THREE.Texture,
  initialPaintHex: number
): TruckRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const paintMat = new THREE.MeshStandardMaterial({
    color: initialPaintHex,
    roughness: 0.34,
    metalness: 0.18,
  });
  const chassisMat = new THREE.MeshStandardMaterial({
    color: 0x242c37,
    roughness: 0.72,
    metalness: 0.35,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x1c2b3d,
    roughness: 0.1,
    metalness: 0.25,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xdce4ee,
    roughness: 0.22,
    metalness: 0.9,
  });
  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x22262b,
    roughness: 0.88,
    metalness: 0.05,
  });
  const yellowBladeMat = new THREE.MeshStandardMaterial({
    color: 0xeeb236,
    roughness: 0.38,
    metalness: 0.28,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x9aa6b4,
    roughness: 0.28,
    metalness: 0.82,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x8f623a,
    roughness: 0.84,
    metalness: 0.02,
  });
  const saltMat = new THREE.MeshStandardMaterial({
    color: 0xeaf0f6,
    roughness: 0.9,
    metalness: 0.0,
  });
  const headlightMat = new THREE.MeshBasicMaterial({ color: 0xfff0c4 });
  const taillightMat = new THREE.MeshBasicMaterial({ color: 0xff3b30 });
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xffa629,
    emissive: 0xff8c1a,
    emissiveIntensity: 1.8,
    roughness: 0.2,
    metalness: 0.1,
  });

  // Soft radial contact shadow beneath truck
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 4.7),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(0, 0.035, 0.15);
  root.add(contactShadow);

  // Subtle glowing under-truck heater halo (shown when heater >= 2)
  const heaterRing = new THREE.Mesh(
    new THREE.RingGeometry(1.45, 1.85, 28),
    new THREE.MeshBasicMaterial({
      color: 0xffa94d,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  heaterRing.rotation.x = -Math.PI / 2;
  heaterRing.position.set(0, 0.05, 0);
  heaterRing.visible = false;
  root.add(heaterRing);

  // 1) Lower chassis frame
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.34, 3.05), chassisMat);
  frame.position.set(0, 0.56, -0.05);
  frame.castShadow = true;
  frame.receiveShadow = true;
  body.add(frame);

  // Front & rear fenders
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.24, 0.32), chromeMat);
  frontBumper.position.set(0, 0.56, 1.48);
  frontBumper.castShadow = true;
  body.add(frontBumper);

  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.22, 0.24), chassisMat);
  rearBumper.position.set(0, 0.52, -1.6);
  body.add(rearBumper);

  // 2) Beveled pickup cab (primary silhouette)
  const cabLower = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.62, 1.38), paintMat);
  cabLower.position.set(0, 0.96, 0.28);
  cabLower.castShadow = true;
  cabLower.receiveShadow = true;
  body.add(cabLower);

  const cabHood = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.48, 0.88), paintMat);
  cabHood.position.set(0, 0.92, 1.15);
  cabHood.castShadow = true;
  body.add(cabHood);

  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.32, 0.08), chromeMat);
  grille.position.set(0, 0.88, 1.59);
  body.add(grille);

  const cabRoof = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.56, 1.05), paintMat);
  cabRoof.position.set(0, 1.52, 0.16);
  cabRoof.castShadow = true;
  body.add(cabRoof);

  // Subtle snow dust strip on rear cab edge so truck paint pops boldly from above
  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.05, 0.28), saltMat);
  roofCap.position.set(0, 1.81, -0.18);
  body.add(roofCap);

  // 3) Glass windshield & side windows
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.42, 0.08), glassMat);
  windshield.position.set(0, 1.48, 0.68);
  windshield.rotation.x = -0.16;
  body.add(windshield);

  const sideWinL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.38, 0.72), glassMat);
  sideWinL.position.set(-0.77, 1.5, 0.18);
  body.add(sideWinL);
  const sideWinR = sideWinL.clone();
  sideWinR.position.x = 0.77;
  body.add(sideWinR);

  const rearWin = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.32, 0.06), glassMat);
  rearWin.position.set(0, 1.52, -0.36);
  body.add(rearWin);

  // 4) Rear wooden salt bed + mounded rock salt load
  const bedBase = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.48, 1.24), paintMat);
  bedBase.position.set(0, 0.94, -0.96);
  bedBase.castShadow = true;
  bedBase.receiveShadow = true;
  body.add(bedBase);

  const railL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.28, 1.22), woodMat);
  railL.position.set(-0.78, 1.3, -0.96);
  body.add(railL);
  const railR = railL.clone();
  railR.position.x = 0.78;
  body.add(railR);

  const saltPile = new THREE.Mesh(
    new THREE.ConeGeometry(0.76, 0.46, 6),
    saltMat
  );
  saltPile.scale.set(0.95, 0.85, 1.15);
  saltPile.rotation.y = Math.PI / 6;
  saltPile.position.set(0, 1.28, -0.96);
  body.add(saltPile);

  // 5) Twin vertical chrome exhaust stacks
  const stackGeo = new THREE.CylinderGeometry(0.075, 0.085, 1.18, 10);
  const stackL = new THREE.Mesh(stackGeo, chromeMat);
  stackL.position.set(-0.76, 1.48, -0.38);
  stackL.castShadow = true;
  body.add(stackL);
  const stackR = stackL.clone();
  stackR.position.x = 0.76;
  body.add(stackR);

  const exhaustLeft = new THREE.Object3D();
  exhaustLeft.position.set(-0.76, 2.08, -0.38);
  body.add(exhaustLeft);
  const exhaustRight = new THREE.Object3D();
  exhaustRight.position.set(0.76, 2.08, -0.38);
  body.add(exhaustRight);

  // 6) Roof amber warning beacon bar
  const beaconBase = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.08, 0.22), chassisMat);
  beaconBase.position.set(0, 1.88, 0.22);
  body.add(beaconBase);

  const beaconLight = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.22, 12), beaconMat);
  beaconLight.position.set(0, 1.98, 0.22);
  body.add(beaconLight);

  const beaconGlow = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 12, 10),
    new THREE.MeshBasicMaterial({
      color: 0xffb347,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
    })
  );
  beaconGlow.position.set(0, 1.98, 0.22);
  body.add(beaconGlow);

  // 7) Headlights + warm volumetric ground cones + taillights
  const lampGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.08, 12);
  lampGeo.rotateX(Math.PI / 2);
  const headL = new THREE.Mesh(lampGeo, headlightMat);
  headL.position.set(-0.56, 0.92, 1.6);
  body.add(headL);
  const headR = headL.clone();
  headR.position.x = 0.56;
  body.add(headR);

  const tailGeo = new THREE.BoxGeometry(0.24, 0.12, 0.06);
  const tailL = new THREE.Mesh(tailGeo, taillightMat);
  tailL.position.set(-0.62, 0.88, -1.58);
  body.add(tailL);
  const tailR = tailL.clone();
  tailR.position.x = 0.62;
  body.add(tailR);

  const coneGeo = new THREE.ConeGeometry(1.15, 4.4, 16, 1, true);
  coneGeo.rotateX(-Math.PI / 2);
  const coneMat = new THREE.MeshBasicMaterial({
    color: 0xffe9b5,
    transparent: true,
    opacity: 0.11,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const headlightConeL = new THREE.Mesh(coneGeo, coneMat);
  headlightConeL.position.set(-0.56, 0.52, 3.8);
  body.add(headlightConeL);
  const headlightConeR = new THREE.Mesh(coneGeo, coneMat);
  headlightConeR.position.set(0.56, 0.52, 3.8);
  body.add(headlightConeR);

  // 8) Four detailed wheels with spinning hubs & front steering pivots
  const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.34, 16);
  wheelGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.21, 0.21, 0.37, 10);
  hubGeo.rotateZ(Math.PI / 2);

  const frontWheelPivots: THREE.Group[] = [];
  const wheelMeshes: THREE.Mesh[] = [];
  const wheelCoords: Array<[number, number, boolean]> = [
    [-0.86, 0.94, true],
    [0.86, 0.94, true],
    [-0.86, -0.96, false],
    [0.86, -0.96, false],
  ];

  for (const [wx, wz, isFront] of wheelCoords) {
    const pivot = new THREE.Group();
    pivot.position.set(wx, 0.42, wz);
    const tire = new THREE.Mesh(wheelGeo, rubberMat);
    tire.castShadow = true;
    const hub = new THREE.Mesh(hubGeo, chromeMat);
    tire.add(hub);
    pivot.add(tire);
    root.add(pivot);
    wheelMeshes.push(tire);
    if (isFront) frontWheelPivots.push(pivot);
  }

  // 9) Curved Extruded Front Snowplow Blade (scales with blade upgrade level!)
  const bladePivot = new THREE.Group();
  bladePivot.position.set(0, 0.42, 1.72);
  body.add(bladePivot);

  // Hydraulic push arms
  const armGeo = new THREE.BoxGeometry(0.14, 0.14, 0.72);
  const armL = new THREE.Mesh(armGeo, chassisMat);
  armL.position.set(-0.46, 0.04, -0.18);
  bladePivot.add(armL);
  const armR = armL.clone();
  armR.position.x = 0.46;
  bladePivot.add(armR);

  const bladeMeshGroup = new THREE.Group();
  bladePivot.add(bladeMeshGroup);

  // Curved C-profile extruded snowplow moldboard
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.34);
  shape.quadraticCurveTo(0.28, 0.02, 0.06, 0.48);
  shape.lineTo(-0.08, 0.46);
  shape.quadraticCurveTo(0.14, 0.02, -0.12, -0.34);
  shape.closePath();

  const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 2.38,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.02,
    bevelSegments: 2,
    curveSegments: 8,
  });
  extrudeGeo.center();
  // Orient extrusion along X axis so curve scoops forward (+Z)
  extrudeGeo.rotateY(Math.PI / 2);

  const bladeMain = new THREE.Mesh(extrudeGeo, yellowBladeMat);
  bladeMain.position.set(0, 0.08, 0.12);
  bladeMain.castShadow = true;
  bladeMain.receiveShadow = true;
  bladeMeshGroup.add(bladeMain);

  // Lower brushed-steel scraping edge
  const scraper = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.12, 0.08), steelMat);
  scraper.position.set(0, -0.24, 0.16);
  bladeMeshGroup.add(scraper);

  // Side wing cheeks + red/orange marker whips
  const cheekGeo = new THREE.BoxGeometry(0.08, 0.72, 0.36);
  const cheekL = new THREE.Mesh(cheekGeo, chassisMat);
  cheekL.position.set(-1.2, 0.08, 0.16);
  bladeMeshGroup.add(cheekL);
  const cheekR = cheekL.clone();
  cheekR.position.x = 1.2;
  bladeMeshGroup.add(cheekR);

  const whipGeo = new THREE.CylinderGeometry(0.022, 0.028, 0.72, 6);
  const whipMat = new THREE.MeshBasicMaterial({ color: 0xff5722 });
  const whipL = new THREE.Mesh(whipGeo, whipMat);
  whipL.position.set(-1.18, 0.68, 0.14);
  bladeMeshGroup.add(whipL);
  const whipR = whipL.clone();
  whipR.position.x = 1.18;
  bladeMeshGroup.add(whipR);

  return {
    root,
    body,
    bladePivot,
    bladeMeshGroup,
    frontWheelPivots,
    wheelMeshes,
    beaconLight,
    beaconGlow,
    heaterRing,
    paintMaterials: [paintMat],
    exhaustLeft,
    exhaustRight,
    contactShadow,
    headlightConeL,
    headlightConeR,
  };
}

export interface ChimneyAnchor {
  x: number;
  y: number;
  z: number;
}

export interface VillageSceneObjects {
  group: THREE.Group;
  chimneys: ChimneyAnchor[];
  garageSign: THREE.Group | null;
  garagePadRing: THREE.Mesh;
}

export function buildVillageBuildingsAndProps(
  contactShadowTex: THREE.Texture
): VillageSceneObjects {
  const group = new THREE.Group();
  const chimneys: ChimneyAnchor[] = [];
  let garageSign: THREE.Group | null = null;

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x7e8792, roughness: 0.9, metalness: 0.02 });
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xf4f8fc, roughness: 0.86, metalness: 0.0 });
  const woodDarkMat = new THREE.MeshStandardMaterial({ color: 0x5c3f2b, roughness: 0.85, metalness: 0.02 });
  const windowGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffc864,
    emissive: 0xff9b28,
    emissiveIntensity: 1.9,
    roughness: 0.22,
    metalness: 0.08,
  });
  const brickMat = new THREE.MeshStandardMaterial({ color: 0x8d4a3b, roughness: 0.88, metalness: 0.02 });

  for (const b of TOWN_BUILDINGS) {
    const bGroup = new THREE.Group();
    bGroup.position.set(b.x, 0, b.z);
    bGroup.rotation.y = b.rotY;

    const wallMat = new THREE.MeshStandardMaterial({
      color: b.wallColor,
      roughness: 0.82,
      metalness: 0.02,
    });
    const roofMat = new THREE.MeshStandardMaterial({
      color: b.roofColor,
      roughness: 0.72,
      metalness: 0.05,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: b.trimColor,
      roughness: 0.76,
      metalness: 0.04,
    });

    // Contact shadow grounding
    const sh = new THREE.Mesh(
      new THREE.PlaneGeometry(b.w + 2.2, b.d + 2.2),
      new THREE.MeshBasicMaterial({
        map: contactShadowTex,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      })
    );
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.025;
    bGroup.add(sh);

    // 1) Stone foundation plinth
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.26, 0.42, b.d + 0.26), stoneMat);
    plinth.position.y = 0.21;
    plinth.receiveShadow = true;
    plinth.castShadow = true;
    bGroup.add(plinth);

    // 2) Main walls
    const walls = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), wallMat);
    walls.position.y = 0.42 + b.h * 0.5;
    walls.castShadow = true;
    walls.receiveShadow = true;
    bGroup.add(walls);

    // Timber corner posts
    const postGeo = new THREE.BoxGeometry(0.24, b.h + 0.06, 0.24);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const post = new THREE.Mesh(postGeo, trimMat);
        post.position.set(sx * (b.w * 0.5 - 0.02), 0.42 + b.h * 0.5, sz * (b.d * 0.5 - 0.02));
        bGroup.add(post);
      }
    }

    // 3) Steep pitched gabled roof + thick snow cap
    const roofH = b.style === 'hall' ? 2.4 : 1.75;
    const roofShape = new THREE.Shape();
    const overhang = 0.52;
    roofShape.moveTo(-(b.w * 0.5 + overhang), 0);
    roofShape.lineTo(0, roofH);
    roofShape.lineTo(b.w * 0.5 + overhang, 0);
    roofShape.lineTo(b.w * 0.5 + overhang - 0.16, -0.22);
    roofShape.lineTo(0, roofH - 0.34);
    roofShape.lineTo(-(b.w * 0.5 + overhang - 0.16), -0.22);
    roofShape.closePath();

    const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
      depth: b.d + overhang * 1.4,
      bevelEnabled: false,
    });
    roofGeo.translate(0, 0, -(b.d + overhang * 1.4) * 0.5);
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.y = 0.42 + b.h - 0.08;
    roof.castShadow = true;
    roof.receiveShadow = true;
    bGroup.add(roof);

    // Thick cozy snow blanket resting on gable roof
    const snowRoofShape = new THREE.Shape();
    snowRoofShape.moveTo(-(b.w * 0.5 + overhang + 0.05), 0.08);
    snowRoofShape.lineTo(0, roofH + 0.32);
    snowRoofShape.lineTo(b.w * 0.5 + overhang + 0.05, 0.08);
    snowRoofShape.lineTo(b.w * 0.5 + overhang - 0.08, -0.04);
    snowRoofShape.lineTo(0, roofH + 0.04);
    snowRoofShape.lineTo(-(b.w * 0.5 + overhang - 0.08), -0.04);
    snowRoofShape.closePath();
    const snowRoofGeo = new THREE.ExtrudeGeometry(snowRoofShape, {
      depth: b.d + overhang * 1.42,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.04,
      bevelSegments: 2,
    });
    snowRoofGeo.translate(0, 0, -(b.d + overhang * 1.42) * 0.5);
    const snowRoof = new THREE.Mesh(snowRoofGeo, snowMat);
    snowRoof.position.y = 0.42 + b.h - 0.02;
    snowRoof.receiveShadow = true;
    bGroup.add(snowRoof);

    // 4) Glowing windows on front & back facades
    const winW = 0.85;
    const winH = 0.96;
    const rows = b.style === 'hall' ? 2 : 1;
    const cols = b.w > 5.2 ? 3 : 2;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const wx = (c - (cols - 1) * 0.5) * (b.w / (cols + 0.65));
        const wy = 1.65 + r * 2.1;
        if (b.style === 'garage' && r === 0 && c === 0) continue; // garage bay door occupies front
        for (const side of [1, -1]) {
          if (r === 0 && side === 1 && c === Math.floor(cols / 2) && b.style !== 'garage' && b.style !== 'bakery' && cols === 3) {
            continue;
          }
          const winFrame = new THREE.Mesh(new THREE.BoxGeometry(winW + 0.16, winH + 0.16, 0.1), woodDarkMat);
          winFrame.position.set(wx, wy, side * (b.d * 0.5 + 0.03));
          bGroup.add(winFrame);

          const winPane = new THREE.Mesh(new THREE.BoxGeometry(winW, winH, 0.12), windowGlowMat);
          winPane.position.set(wx, wy, side * (b.d * 0.5 + 0.04));
          bGroup.add(winPane);
        }
      }
    }

    // Front wooden door & porch awning (except garage)
    if (b.style !== 'garage') {
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.55, 0.14), trimMat);
      door.position.set(0, 1.18, b.d * 0.5 + 0.05);
      bGroup.add(door);

      const awningColor = b.style === 'bakery' ? 0x3b7256 : 0xb3432f;
      const awning = new THREE.Mesh(
        new THREE.BoxGeometry(b.style === 'bakery' ? b.w * 0.8 : 1.7, 0.14, 0.9),
        new THREE.MeshStandardMaterial({ color: awningColor, roughness: 0.7 })
      );
      awning.position.set(0, 2.25, b.d * 0.5 + 0.42);
      awning.rotation.x = 0.25;
      awning.castShadow = true;
      bGroup.add(awning);
    } else {
      // Garage bay door facing south (+Z) + glowing workshop sign
      const bayFrame = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.35, 0.24), trimMat);
      bayFrame.position.set(-0.5, 1.55, b.d * 0.5 + 0.05);
      bGroup.add(bayFrame);

      const bayDoor = new THREE.Mesh(
        new THREE.BoxGeometry(2.8, 2.05, 0.28),
        new THREE.MeshStandardMaterial({
          color: 0xffc66d,
          emissive: 0xd98a29,
          emissiveIntensity: 0.55,
          roughness: 0.45,
        })
      );
      bayDoor.position.set(-0.5, 1.46, b.d * 0.5 + 0.06);
      bGroup.add(bayDoor);

      // Rotating roof landmark sign above the garage
      const signGroup = new THREE.Group();
      signGroup.position.set(-0.5, 0.42 + b.h + roofH + 1.0, 0);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.1, 8), stoneMat);
      pole.position.y = -0.5;
      signGroup.add(pole);
      const badge = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.45, 0),
        new THREE.MeshStandardMaterial({
          color: 0xf4bc42,
          emissive: 0xd98a1c,
          emissiveIntensity: 0.75,
          roughness: 0.25,
          metalness: 0.75,
        })
      );
      badge.scale.set(1.0, 1.15, 0.55);
      signGroup.add(badge);
      bGroup.add(signGroup);
      garageSign = signGroup;
    }

    // Town Hall clock tower landmark!
    if (b.style === 'hall') {
      const tower = new THREE.Mesh(new THREE.BoxGeometry(2.2, 3.8, 2.2), wallMat);
      tower.position.set(0, 0.42 + b.h + 1.9, 0);
      tower.castShadow = true;
      bGroup.add(tower);

      const clockFace = new THREE.Mesh(
        new THREE.CylinderGeometry(0.68, 0.68, 0.12, 16),
        new THREE.MeshStandardMaterial({
          color: 0xfff3d4,
          emissive: 0xffc668,
          emissiveIntensity: 0.85,
          roughness: 0.3,
        })
      );
      clockFace.rotation.x = Math.PI / 2;
      clockFace.position.set(0, 0.42 + b.h + 2.5, 1.12);
      bGroup.add(clockFace);

      const spire = new THREE.Mesh(new THREE.ConeGeometry(1.75, 3.2, 4), roofMat);
      spire.rotation.y = Math.PI / 4;
      spire.position.set(0, 0.42 + b.h + 5.3, 0);
      spire.castShadow = true;
      bGroup.add(spire);

      const spireSnow = new THREE.Mesh(new THREE.ConeGeometry(1.15, 1.6, 4), snowMat);
      spireSnow.rotation.y = Math.PI / 4;
      spireSnow.position.set(0, 0.42 + b.h + 6.2, 0);
      bGroup.add(spireSnow);
    }

    // Brick chimney + world anchor for gentle rising smoke
    if (b.chimney) {
      const chimLocal = new THREE.Vector3(b.w * 0.28, 0.42 + b.h + roofH * 0.85 + 0.45, -b.d * 0.2);
      const chim = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.5, 0.68), brickMat);
      chim.position.copy(chimLocal);
      chim.castShadow = true;
      bGroup.add(chim);

      const chimRim = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.18, 0.84), snowMat);
      chimRim.position.set(chimLocal.x, chimLocal.y + 0.78, chimLocal.z);
      bGroup.add(chimRim);

      // Compute world position
      const cosR = Math.cos(b.rotY);
      const sinR = Math.sin(b.rotY);
      chimneys.push({
        x: b.x + chimLocal.x * cosR + chimLocal.z * sinR,
        y: chimLocal.y + 0.95,
        z: b.z - chimLocal.x * sinR + chimLocal.z * cosR,
      });
    }

    group.add(bGroup);
  }

  // Glowing drive-in ring on the garage pad
  const garagePadRing = new THREE.Mesh(
    new THREE.RingGeometry(2.1, 2.55, 28),
    new THREE.MeshBasicMaterial({
      color: 0xf7c152,
      transparent: true,
      opacity: 0.75,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  garagePadRing.rotation.x = -Math.PI / 2;
  garagePadRing.position.set(GARAGE_PAD.x, 0.055, GARAGE_PAD.z);
  group.add(garagePadRing);

  // Build composite pine forest using InstancedMesh for high performance
  const treeCount = TOWN_TREES.length;
  const trunkGeo = new THREE.CylinderGeometry(0.16, 0.28, 1.2, 7);
  trunkGeo.translate(0, 0.6, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3e2b, roughness: 0.92 });

  const tier1Geo = new THREE.ConeGeometry(1.45, 2.2, 7);
  tier1Geo.translate(0, 1.85, 0);
  const tier2Geo = new THREE.ConeGeometry(1.12, 1.9, 7);
  tier2Geo.translate(0, 3.05, 0);
  const tier3Geo = new THREE.ConeGeometry(0.76, 1.5, 7);
  tier3Geo.translate(0, 4.1, 0);
  const foliageMat = new THREE.MeshStandardMaterial({ color: 0xb5ccb9, roughness: 0.9, metalness: 0.02 });

  const cap1Geo = new THREE.ConeGeometry(1.06, 0.95, 7);
  cap1Geo.translate(0, 2.52, 0);
  const cap2Geo = new THREE.ConeGeometry(0.76, 0.82, 7);
  cap2Geo.translate(0, 3.68, 0);
  const cap3Geo = new THREE.ConeGeometry(0.54, 0.8, 7);
  cap3Geo.translate(0, 4.56, 0);

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const tier1 = new THREE.InstancedMesh(tier1Geo, foliageMat, treeCount);
  const tier2 = new THREE.InstancedMesh(tier2Geo, foliageMat, treeCount);
  const tier3 = new THREE.InstancedMesh(tier3Geo, foliageMat, treeCount);
  const cap1 = new THREE.InstancedMesh(cap1Geo, snowMat, treeCount);
  const cap2 = new THREE.InstancedMesh(cap2Geo, snowMat, treeCount);
  const cap3 = new THREE.InstancedMesh(cap3Geo, snowMat, treeCount);

  trunks.castShadow = true;
  tier1.castShadow = true;
  tier2.castShadow = true;
  tier3.castShadow = true;

  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();

  for (let i = 0; i < treeCount; i++) {
    const t = TOWN_TREES[i];
    const y = groundHeightAt(t.x, t.z) - 0.05;
    dummy.position.set(t.x, y, t.z);
    dummy.rotation.set(0, t.rotY, 0);
    dummy.scale.setScalar(t.scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    tier1.setMatrixAt(i, dummy.matrix);
    tier2.setMatrixAt(i, dummy.matrix);
    tier3.setMatrixAt(i, dummy.matrix);
    cap1.setMatrixAt(i, dummy.matrix);
    cap2.setMatrixAt(i, dummy.matrix);
    cap3.setMatrixAt(i, dummy.matrix);

    cTmp.setHex(t.tint);
    tier1.setColorAt(i, cTmp);
    tier2.setColorAt(i, cTmp);
    tier3.setColorAt(i, cTmp);
  }
  [trunks, tier1, tier2, tier3, cap1, cap2, cap3].forEach((m) => {
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
    group.add(m);
  });
  tier1.instanceColor!.needsUpdate = true;
  tier2.instanceColor!.needsUpdate = true;
  tier3.instanceColor!.needsUpdate = true;

  // Village props (lamps, snowmen, benches, firewood, barrels, mailboxes, rocks)
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x26313d, roughness: 0.48, metalness: 0.72 });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xffebb8,
    emissive: 0xffb84d,
    emissiveIntensity: 1.8,
    roughness: 0.2,
  });
  const carrotMat = new THREE.MeshStandardMaterial({ color: 0xe66c2c, roughness: 0.7 });
  const scarfMat = new THREE.MeshStandardMaterial({ color: 0xc83e2b, roughness: 0.8 });
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x6f7c8a, roughness: 0.92 });
  const woodLightMat = new THREE.MeshStandardMaterial({ color: 0x9b6b3e, roughness: 0.85 });

  for (const p of TOWN_PROPS) {
    const pg = buildSingleProp(p, { ironMat, bulbMat, snowMat, carrotMat, scarfMat, rockMat, woodLightMat, woodDarkMat });
    pg.position.set(p.x, 0, p.z);
    pg.rotation.y = p.rotY;
    pg.scale.setScalar(p.scale);
    group.add(pg);
  }

  // Warm town plaza festive fairy lights ring (4 subtle unshadowed amber point lights)
  const plazaLampCoords: Array<[number, number]> = [
    [-5.4, -5.4],
    [5.4, -5.4],
    [-5.4, 5.4],
    [5.4, 5.4],
  ];
  for (const [lx, lz] of plazaLampCoords) {
    const pt = new THREE.PointLight(0xffb86c, 9.5, 16, 1.8);
    pt.position.set(lx, 3.1, lz);
    group.add(pt);
  }

  return { group, chimneys, garageSign, garagePadRing };
}

function buildSingleProp(
  p: PropDef,
  mats: Record<string, THREE.MeshStandardMaterial>
): THREE.Group {
  const g = new THREE.Group();
  if (p.kind === 'lamp') {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 0.45, 8), mats.ironMat);
    base.position.y = 0.22;
    g.add(base);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 2.8, 8), mats.ironMat);
    pole.position.y = 1.65;
    pole.castShadow = true;
    g.add(pole);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.24, 6), mats.ironMat);
    cap.position.y = 3.3;
    g.add(cap);
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), mats.bulbMat);
    globe.position.y = 3.04;
    g.add(globe);
  } else if (p.kind === 'snowman') {
    const b1 = new THREE.Mesh(new THREE.SphereGeometry(0.46, 12, 10), mats.snowMat);
    b1.position.y = 0.4;
    b1.castShadow = true;
    g.add(b1);
    const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10), mats.snowMat);
    b2.position.y = 0.96;
    b2.castShadow = true;
    g.add(b2);
    const b3 = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), mats.snowMat);
    b3.position.y = 1.4;
    b3.castShadow = true;
    g.add(b3);
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.065, 8, 12), mats.scarfMat);
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 1.2;
    g.add(scarf);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.24, 6), mats.carrotMat);
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, 1.4, 0.28);
    g.add(nose);
    const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.17, 0.26, 8), mats.ironMat);
    hat.position.y = 1.72;
    g.add(hat);
  } else if (p.kind === 'bench') {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.1, 0.48), mats.woodLightMat);
    seat.position.y = 0.46;
    g.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.42, 0.08), mats.woodLightMat);
    back.position.set(0, 0.72, -0.2);
    g.add(back);
    for (const sx of [-0.6, 0.6]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.46, 0.44), mats.ironMat);
      leg.position.set(sx, 0.23, 0);
      g.add(leg);
    }
  } else if (p.kind === 'woodpile') {
    const rack = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.08, 0.56), mats.woodDarkMat);
    rack.position.y = 0.04;
    g.add(rack);
    const logGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.62, 7);
    logGeo.rotateX(Math.PI / 2);
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 3 - (row === 2 ? 1 : 0); col++) {
        const log = new THREE.Mesh(logGeo, mats.woodLightMat);
        log.position.set((col - (row === 2 ? 0.5 : 1)) * 0.24, 0.18 + row * 0.2, 0);
        g.add(log);
      }
    }
  } else if (p.kind === 'barrel') {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.78, 10), mats.woodLightMat);
    b.position.y = 0.39;
    b.castShadow = true;
    g.add(b);
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.03, 6, 12), mats.ironMat);
    hoop.rotation.x = Math.PI / 2;
    hoop.position.y = 0.56;
    g.add(hoop);
  } else if (p.kind === 'mailbox') {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.0, 0.12), mats.woodDarkMat);
    post.position.y = 0.5;
    g.add(post);
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, 0.44), mats.scarfMat);
    box.position.y = 1.05;
    g.add(box);
  } else if (p.kind === 'rock') {
    const r = new THREE.Mesh(new THREE.DodecahedronGeometry(0.85, 0), mats.rockMat);
    r.scale.set(1.2, 0.68, 0.95);
    r.position.y = 0.34;
    r.castShadow = true;
    r.receiveShadow = true;
    g.add(r);
    const cap = new THREE.Mesh(new THREE.DodecahedronGeometry(0.62, 0), mats.snowMat);
    cap.scale.set(1.2, 0.4, 0.9);
    cap.position.set(0, 0.64, 0);
    g.add(cap);
  }
  return g;
}

export function buildAlpineBackdrop(): THREE.Group {
  const group = new THREE.Group();

  // Extended undulating snow valley mesh (190m x 190m) wrapping smoothly around the playable town bowl
  const terrainGeo = new THREE.PlaneGeometry(190, 190, 64, 64);
  terrainGeo.rotateX(-Math.PI / 2);
  const pos = terrainGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const h = groundHeightAt(x, z);
    // Depress slightly underneath the flat playable square so it never z-fights with roads
    const inTown = Math.abs(x) < WORLD_HALF + 0.15 && Math.abs(z) < WORLD_HALF + 0.15;
    pos.setY(i, inTown ? -0.25 : h - 0.18);
  }
  terrainGeo.computeVertexNormals();
  const terrain = new THREE.Mesh(
    terrainGeo,
    new THREE.MeshStandardMaterial({
      color: 0xe6eff8,
      roughness: 0.9,
      metalness: 0.0,
    })
  );
  terrain.receiveShadow = true;
  group.add(terrain);

  // Sculpted snow-capped mountain peaks framing the valley horizon
  const rockPeakMat = new THREE.MeshStandardMaterial({ color: 0x62748b, roughness: 0.92, flatShading: true });
  const snowPeakMat = new THREE.MeshStandardMaterial({ color: 0xf1f6fc, roughness: 0.85, flatShading: true });

  const peakCount = 20;
  for (let i = 0; i < peakCount; i++) {
    const a = (i / peakCount) * Math.PI * 2 + 0.12;
    const dist = 70 + (i % 3) * 14;
    const px = Math.cos(a) * dist;
    const pz = Math.sin(a) * dist;
    // Lower peaks gently on the south camera entry side
    const southScale = pz > 40 ? 0.55 : 1.0;
    const h = (26 + ((i * 19) % 24)) * southScale;
    const r = 18 + ((i * 7) % 10);

    const peak = new THREE.Group();
    peak.position.set(px, -2, pz);
    const base = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), rockPeakMat);
    base.position.y = h * 0.5;
    base.rotation.y = i * 0.9;
    peak.add(base);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.44, h * 0.44, 7), snowPeakMat);
    cap.position.y = h * 0.785;
    cap.rotation.y = i * 0.9;
    peak.add(cap);
    group.add(peak);
  }

  // Soft snowbank perimeter berm framing the playable square edges
  const bermMat = new THREE.MeshStandardMaterial({ color: 0xeaf2fa, roughness: 0.88 });
  const bermSideGeo = new THREE.BoxGeometry(WORLD_HALF * 2 + 4, 1.4, 2.2);
  const bN = new THREE.Mesh(bermSideGeo, bermMat);
  bN.position.set(0, 0.25, -WORLD_HALF - 0.6);
  group.add(bN);
  const bS = bN.clone();
  bS.position.z = WORLD_HALF + 0.6;
  group.add(bS);
  const bE = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.4, WORLD_HALF * 2 + 4), bermMat);
  bE.position.set(WORLD_HALF + 0.6, 0.25, 0);
  group.add(bE);
  const bW = bE.clone();
  bW.position.x = -WORLD_HALF - 0.6;
  group.add(bW);

  return group;
}
