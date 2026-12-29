import * as THREE from 'three';
import type { VehicleSpec } from './data';

export type CharacterRole =
  | 'protagonist'
  | 'girlfriend'
  | 'pizza'
  | 'lawyer'
  | 'judge'
  | 'police'
  | 'karantika'
  | 'taxi'
  | 'dealer'
  | 'hijabi'
  | 'influencer'
  | 'traditional';

export interface VehicleRig {
  group: THREE.Group;
  wheels: THREE.Object3D[];
  bodyTilt: THREE.Group;
  seatOffset: THREE.Vector3;
  passengerOffset: THREE.Vector3;
  sirenRed?: THREE.Mesh;
  sirenBlue?: THREE.Mesh;
  headlight?: THREE.SpotLight;
  isBike: boolean;
}

// Woven matte-nylon tricolor tracksuit with embroidered green chameleon crest!
let _tracksuitTex: THREE.CanvasTexture | null = null;
let _tracksuitBump: THREE.CanvasTexture | null = null;
function getTracksuitMaps(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  if (_tracksuitTex && _tracksuitBump) return { map: _tracksuitTex, bumpMap: _tracksuitBump };
  const c = document.createElement('canvas');
  const b = document.createElement('canvas');
  c.width = b.width = 256;
  c.height = b.height = 256;
  const ctx = c.getContext('2d')!;
  const bCtx = b.getContext('2d')!;

  // Navy top
  ctx.fillStyle = '#142236';
  ctx.fillRect(0, 0, 256, 92);
  // Crisp White middle band
  ctx.fillStyle = '#edeff2';
  ctx.fillRect(0, 92, 256, 54);
  // Emerald lower half
  ctx.fillStyle = '#11634e';
  ctx.fillRect(0, 146, 256, 94);
  // Navy hem
  ctx.fillStyle = '#142236';
  ctx.fillRect(0, 240, 256, 16);

  // Subtle micro-weave nylon grain for realistic PBR cloth response
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    for (let x = 0; x < 256; x += 2) {
      const v = (x + y) % 4 === 0 ? 142 : 114;
      bCtx.fillStyle = `rgb(${v},${v},${v})`;
      bCtx.fillRect(x, y, 2, 2);
    }
  }
  // Center zipper seam
  ctx.fillStyle = '#0c131d';
  ctx.fillRect(126, 0, 4, 256);
  bCtx.fillStyle = '#303030';
  bCtx.fillRect(126, 0, 4, 256);

  // Embroidered green chameleon patch on left chest
  ctx.fillStyle = '#25b84b';
  ctx.beginPath();
  ctx.ellipse(174, 54, 16, 9.5, -0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#92e64b';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.arc(159, 61, 7.5, 0.3, Math.PI * 1.85);
  ctx.stroke();
  ctx.fillStyle = '#0e1726';
  ctx.beginPath();
  ctx.arc(185, 51, 2.1, 0, Math.PI * 2);
  ctx.fill();
  bCtx.fillStyle = '#eaeaea';
  bCtx.beginPath();
  bCtx.ellipse(174, 54, 17, 10, -0.18, 0, Math.PI * 2);
  bCtx.fill();

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.colorSpace = THREE.NoColorSpace;
  _tracksuitTex = map;
  _tracksuitBump = bumpMap;
  return { map, bumpMap };
}

let _apronTex: THREE.CanvasTexture | null = null;
function getPizzaApronTexture(): THREE.CanvasTexture {
  if (_apronTex) return _apronTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#e5dccb';
  ctx.fillRect(0, 0, 128, 192);
  ctx.fillStyle = 'rgba(255,255,255,0.48)';
  ctx.beginPath();
  ctx.ellipse(42, 120, 28, 20, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#a81919';
  ctx.beginPath();
  ctx.arc(64, 72, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c82323';
  ctx.beginPath();
  ctx.arc(44, 62, 6, 0, Math.PI * 2);
  ctx.arc(82, 82, 5, 0, Math.PI * 2);
  ctx.arc(62, 102, 4, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  _apronTex = tex;
  return tex;
}

// Brushed matte-black micro-scratched metallic fairing map for realistic T-MAX look
let _matteMetalBump: THREE.CanvasTexture | null = null;
function getMatteMetalBump(): THREE.CanvasTexture {
  if (_matteMetalBump) return _matteMetalBump;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 400; i++) {
    const v = 100 + Math.floor(Math.random() * 55);
    ctx.strokeStyle = `rgba(${v},${v},${v},0.35)`;
    ctx.lineWidth = 1;
    const y = Math.random() * 256;
    ctx.beginPath();
    ctx.moveTo(Math.random() * 256, y);
    ctx.lineTo(Math.random() * 256, y + (Math.random() - 0.5) * 4);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  _matteMetalBump = tex;
  return tex;
}

export function buildVehicleMesh(
  spec: VehicleSpec,
  variant: 'player' | 'police' | 'taxi' | 'traffic' = 'player',
): VehicleRig {
  const group = new THREE.Group();
  const bodyTilt = new THREE.Group();
  group.add(bodyTilt);

  const wheels: THREE.Object3D[] = [];
  const isBike =
    spec.kind === 'scooter' || spec.kind === 'moto' || spec.kind === 'sport' || spec.kind === 'dirt';

  // Hero default maxi-scooter is sleek matte-black with dark titanium accents!
  const bodyColor =
    variant === 'police'
      ? 0x0f2547
      : variant === 'taxi'
        ? 0xeab308
        : spec.id === 'maxi_560'
          ? 0x16191e
          : spec.color;
  const accentColor =
    variant === 'police'
      ? 0xf8fafc
      : variant === 'taxi'
        ? 0x1c2128
        : spec.id === 'maxi_560'
          ? 0x3b4048
          : spec.accent;

  const isMatteBike = spec.id === 'maxi_560' && variant === 'player';
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: bodyColor,
    roughness: isMatteBike ? 0.52 : 0.22,
    metalness: isMatteBike ? 0.65 : isBike ? 0.55 : 0.48,
    clearcoat: isMatteBike ? 0.22 : 0.92,
    clearcoatRoughness: isMatteBike ? 0.45 : 0.1,
    bumpMap: getMatteMetalBump(),
    bumpScale: 0.008,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    roughness: 0.34,
    metalness: 0.62,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.88, metalness: 0.12 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x121315, roughness: 0.94, metalness: 0.04 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd6dbe0, roughness: 0.16, metalness: 0.95 });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x1b1c1f, roughness: 0.82, metalness: 0.08 });
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xffeec2,
    emissiveIntensity: 2.2,
    roughness: 0.1,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 1.8,
    roughness: 0.18,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x13202c,
    roughness: 0.06,
    metalness: 0.15,
    transparent: true,
    opacity: 0.68,
    clearcoat: 1.0,
  });

  if (isBike) {
    const isScooter = spec.kind === 'scooter';
    const isSport = spec.kind === 'sport';
    const wheelR = isScooter ? 0.35 : 0.39;
    const wheelGeo = new THREE.TorusGeometry(wheelR, 0.105, 14, 28);
    const rimGeo = new THREE.CylinderGeometry(wheelR * 0.66, wheelR * 0.66, 0.08, 12);
    rimGeo.rotateZ(Math.PI / 2);

    const makeWheel = (zPos: number) => {
      const w = new THREE.Group();
      const tire = new THREE.Mesh(wheelGeo, tireMat);
      tire.rotation.y = Math.PI / 2;
      tire.castShadow = true;
      const rim = new THREE.Mesh(rimGeo, accentMat);
      // Dual brake discs + gold calipers
      const disc = new THREE.Mesh(
        new THREE.CylinderGeometry(wheelR * 0.48, wheelR * 0.48, 0.025, 16).rotateZ(Math.PI / 2),
        chromeMat,
      );
      disc.position.x = 0.07;
      const disc2 = disc.clone();
      disc2.position.x = -0.07;
      const caliper = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 0.1, 0.08),
        new THREE.MeshStandardMaterial({ color: 0xc2933a, metalness: 0.85, roughness: 0.28 }),
      );
      caliper.position.set(0.09, 0.1, -0.14);
      w.add(tire, rim, disc, disc2, caliper);
      w.position.set(0, wheelR + 0.03, zPos);
      bodyTilt.add(w);
      wheels.push(w);
    };

    const wb = isScooter ? 0.92 : 0.86;
    makeWheel(wb);
    makeWheel(-wb);

    // Sculpted extruded boomerang side body silhouette (T-MAX inspired!)
    const bodyShape = new THREE.Shape();
    bodyShape.moveTo(-1.02, 0.62);
    bodyShape.quadraticCurveTo(-0.4, 0.46, 0.18, 0.5);
    bodyShape.quadraticCurveTo(0.65, 0.56, 0.88, 0.94);
    bodyShape.lineTo(0.55, 1.18);
    bodyShape.quadraticCurveTo(0.15, 0.78, -0.18, 0.84);
    bodyShape.lineTo(-0.98, 0.98);
    bodyShape.closePath();

    const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
      depth: 0.42,
      bevelEnabled: true,
      bevelThickness: 0.055,
      bevelSize: 0.04,
      bevelSegments: 3,
    });
    bodyGeo.rotateY(Math.PI / 2);
    bodyGeo.translate(-0.21, 0, 0);
    const bodyMesh = new THREE.Mesh(bodyGeo, paintMat);
    bodyMesh.castShadow = true;
    bodyTilt.add(bodyMesh);

    // Signature matte metallic boomerang trim arc
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.08, 0.85), accentMat);
    trim.position.set(0, 0.72, -0.04);
    trim.rotation.x = 0.25;
    bodyTilt.add(trim);

    // Smoked sport windshield visor
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.42, isScooter ? 0.48 : 0.34, 0.04), glassMat);
    visor.position.set(0, isScooter ? 1.38 : 1.24, 0.72);
    visor.rotation.x = -0.52;
    bodyTilt.add(visor);

    // Twin sharp LED projector headlights
    const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.065, 0.07), headMat);
    hlL.position.set(-0.15, 0.98, 0.92);
    hlL.rotation.z = 0.14;
    const hlR = hlL.clone();
    hlR.position.x = 0.15;
    hlR.rotation.z = -0.14;
    bodyTilt.add(hlL, hlR);

    // Dual-tier contoured saddle with backrest bolster
    const seatBase = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.7, 6, 12), seatMat);
    seatBase.rotation.x = Math.PI / 2;
    seatBase.scale.set(1.1, 1.0, 0.52);
    seatBase.position.set(0, isScooter ? 0.94 : 0.98, -0.25);
    const bolster = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.14), seatMat);
    bolster.position.set(0, 1.04, -0.22);
    bodyTilt.add(seatBase, bolster);

    // Rear tail light bar (sleek T-shaped LED!)
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.05), tailMat);
    tl.position.set(0, 0.94, -1.04);
    bodyTilt.add(tl);

    // Upswept titanium sport exhaust
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.052, 0.88, 16), chromeMat);
    exhaust.rotation.x = Math.PI / 2 - 0.24;
    exhaust.position.set(0.29, 0.55, -0.58);
    exhaust.castShadow = true;
    const endCap = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.076, 0.08, 14), darkMat);
    endCap.rotation.x = Math.PI / 2 - 0.24;
    endCap.position.set(0.29, 0.65, -1.0);
    bodyTilt.add(exhaust, endCap);

    // Handlebar, risers, grips, & mirrors
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.82, 10), chromeMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, isScooter ? 1.2 : 1.12, 0.44);
    bodyTilt.add(bar);
    const gripL = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.033, 0.17, 10), darkMat);
    gripL.rotation.z = Math.PI / 2;
    gripL.position.set(-0.37, isScooter ? 1.2 : 1.12, 0.44);
    const gripR = gripL.clone();
    gripR.position.x = 0.37;
    bodyTilt.add(gripL, gripR);

    for (const sx of [-1, 1]) {
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.28, 6), darkMat);
      stalk.position.set(sx * 0.26, 1.32, 0.62);
      stalk.rotation.z = -sx * 0.55;
      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.03), darkMat);
      mirror.position.set(sx * 0.38, 1.4, 0.64);
      bodyTilt.add(stalk, mirror);
    }

    // Gold inverted front forks
    const forkMat = new THREE.MeshStandardMaterial({ color: 0xb08a44, metalness: 0.9, roughness: 0.22 });
    const forkL = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.028, 0.78, 10), forkMat);
    forkL.position.set(-0.15, 0.74, 0.72);
    forkL.rotation.x = -0.34;
    const forkR = forkL.clone();
    forkR.position.x = 0.15;
    bodyTilt.add(forkL, forkR);

    // Optional headlight beam for night Bab El Oued reflections
    const headlight = new THREE.SpotLight(0xfff1cc, 0, 42, Math.PI / 5, 0.5, 1.2);
    headlight.position.set(0, 1.0, 0.95);
    headlight.target.position.set(0, 0.0, 14);
    bodyTilt.add(headlight, headlight.target);

    return {
      group,
      wheels,
      bodyTilt,
      seatOffset: new THREE.Vector3(0, isScooter ? 0.98 : 1.02, -0.02),
      passengerOffset: new THREE.Vector3(0, isScooter ? 1.06 : 1.1, -0.58),
      headlight,
      isBike: true,
    };
  }

  // Sculpted unbranded Algiers traffic cars (Maruti boxy mini / Clio-208 curve / Renault sedan / SUV / Police / Taxi)
  const isSuv = spec.kind === 'suv';
  const isCompact = spec.kind === 'compact';
  const width = isSuv ? 2.08 : isCompact ? 1.72 : 1.88;
  const length = isSuv ? 4.4 : isCompact ? 3.55 : 4.15;
  const bodyH = isSuv ? 0.88 : 0.68;
  const wheelR = isSuv ? 0.44 : 0.35;

  const wGeo = new THREE.CylinderGeometry(wheelR, wheelR, 0.28, 18);
  wGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(wheelR * 0.6, wheelR * 0.6, 0.3, 12);
  rimGeo.rotateZ(Math.PI / 2);
  for (const [wx, wz] of [
    [-width * 0.48, length * 0.32],
    [width * 0.48, length * 0.32],
    [-width * 0.48, -length * 0.32],
    [width * 0.48, -length * 0.32],
  ] as [number, number][]) {
    const wg = new THREE.Group();
    const tire = new THREE.Mesh(wGeo, tireMat);
    tire.castShadow = true;
    const rim = new THREE.Mesh(rimGeo, chromeMat);
    wg.add(tire, rim);
    wg.position.set(wx, wheelR, wz);
    bodyTilt.add(wg);
    wheels.push(wg);
  }

  const lower = new THREE.Mesh(new THREE.BoxGeometry(width, bodyH, length), paintMat);
  lower.position.set(0, wheelR + bodyH * 0.46, 0);
  lower.castShadow = true;
  lower.receiveShadow = true;
  bodyTilt.add(lower);

  const cabH = isSuv ? 0.78 : isCompact ? 0.68 : 0.62;
  const cabLen = isSuv ? length * 0.64 : isCompact ? length * 0.56 : length * 0.56;
  const cab = new THREE.Mesh(new THREE.BoxGeometry(width * 0.86, cabH, cabLen), glassMat);
  cab.position.set(0, wheelR + bodyH + cabH * 0.36, -0.14);
  cab.castShadow = true;
  bodyTilt.add(cab);

  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.84, 0.11, cabLen * 0.92),
    variant === 'police' ? accentMat : paintMat,
  );
  roof.position.set(0, wheelR + bodyH + cabH * 0.74, -0.14);
  bodyTilt.add(roof);

  if (isCompact) {
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(width * 0.43, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
      paintMat,
    );
    dome.scale.set(0.95, 0.82, 1.34);
    dome.position.set(0, wheelR + bodyH * 0.78, -0.04);
    bodyTilt.add(dome);
  }

  // Headlights & Taillights
  const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.15, 0.08), headMat);
  hlL.position.set(-width * 0.32, wheelR + bodyH * 0.55, length * 0.5 + 0.01);
  const hlR = hlL.clone();
  hlR.position.x = width * 0.32;
  bodyTilt.add(hlL, hlR);

  const tlL = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.13, 0.08), tailMat);
  tlL.position.set(-width * 0.32, wheelR + bodyH * 0.55, -length * 0.5 - 0.01);
  const tlR = tlL.clone();
  tlR.position.x = width * 0.32;
  bodyTilt.add(tlL, tlR);

  // Side mirrors + bumpers + Algiers plate bar
  const fBump = new THREE.Mesh(new THREE.BoxGeometry(width * 0.98, 0.18, 0.18), darkMat);
  fBump.position.set(0, wheelR + 0.12, length * 0.5 + 0.04);
  const rBump = fBump.clone();
  rBump.position.z = -length * 0.5 - 0.04;
  const plate = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.11, 0.03),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 }),
  );
  plate.position.set(0, wheelR + 0.16, -length * 0.5 - 0.14);
  bodyTilt.add(fBump, rBump, plate);

  let sirenRed: THREE.Mesh | undefined;
  let sirenBlue: THREE.Mesh | undefined;
  if (variant === 'police') {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.12, 0.26), darkMat);
    bar.position.set(0, wheelR + bodyH + cabH * 0.88, 0.1);
    sirenRed = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.14, 0.24),
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 2.5 }),
    );
    sirenRed.position.set(-0.28, wheelR + bodyH + cabH * 0.92, 0.1);
    sirenBlue = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.14, 0.24),
      new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x2563eb, emissiveIntensity: 2.5 }),
    );
    sirenBlue.position.set(0.28, wheelR + bodyH + cabH * 0.92, 0.1);
    bodyTilt.add(bar, sirenRed, sirenBlue);
  } else if (variant === 'taxi') {
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.18, 0.22),
      new THREE.MeshStandardMaterial({ color: 0xfff8dc, emissive: 0xfacc15, emissiveIntensity: 0.8 }),
    );
    sign.position.set(0, wheelR + bodyH + cabH * 0.88, 0.15);
    bodyTilt.add(sign);
  }

  return {
    group,
    wheels,
    bodyTilt,
    seatOffset: new THREE.Vector3(-0.35, wheelR + bodyH * 0.75, 0.05),
    passengerOffset: new THREE.Vector3(0.35, wheelR + bodyH * 0.75, 0.05),
    sirenRed,
    sirenBlue,
    isBike: false,
  };
}

export interface CharacterRig {
  group: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftShin: THREE.Group;
  rightShin: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftForearm: THREE.Group;
  rightForearm: THREE.Group;
  torso: THREE.Group;
  knifeMesh: THREE.Group;
  foodMesh: THREE.Mesh;
  foodMat: THREE.MeshStandardMaterial;
}

// High-resolution procedural human face & skin PBR texture (centered at u=0.5, rotate sphere -PI/2 on Y)
const _faceTexCache = new Map<string, THREE.CanvasTexture>();
function getHumanFaceTexture(
  key: string,
  opts: {
    skinBase: string;
    skinShadow: string;
    masked: boolean;
    female: boolean;
    mustache?: boolean;
    greyHair?: boolean;
    stubble?: boolean;
  },
): THREE.CanvasTexture {
  const hit = _faceTexCache.get(key);
  if (hit) return hit;

  const w = 512;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  // Smooth warm skin tone base with natural vertical shading
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, opts.skinShadow);
  bg.addColorStop(0.28, opts.skinBase);
  bg.addColorStop(0.68, opts.skinBase);
  bg.addColorStop(1, opts.skinShadow);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Micro skin pores / natural photographic variation
  for (let i = 0; i < 1800; i++) {
    const px = Math.random() * w;
    const py = Math.random() * h;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(90,50,30,0.035)' : 'rgba(255,228,200,0.035)';
    ctx.fillRect(px, py, 2, 2);
  }

  const cx = w * 0.5;
  // Soft cheek warmth & eye socket ambient occlusion
  const cheekL = ctx.createRadialGradient(cx - 28, 134, 4, cx - 28, 134, 24);
  cheekL.addColorStop(0, opts.female ? 'rgba(210,105,95,0.28)' : 'rgba(175,90,75,0.16)');
  cheekL.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = cheekL;
  ctx.fillRect(cx - 56, 108, 56, 52);

  const cheekR = ctx.createRadialGradient(cx + 28, 134, 4, cx + 28, 134, 24);
  cheekR.addColorStop(0, opts.female ? 'rgba(210,105,95,0.28)' : 'rgba(175,90,75,0.16)');
  cheekR.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = cheekR;
  ctx.fillRect(cx, 108, 56, 52);

  // Forehead temple shading
  const eyeShadow = (ex: number) => {
    const g = ctx.createRadialGradient(ex, 108, 3, ex, 108, 22);
    g.addColorStop(0, 'rgba(55,30,20,0.28)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(ex - 24, 86, 48, 44);
  };
  eyeShadow(cx - 22);
  eyeShadow(cx + 22);

  // Natural nose bridge highlight & nostril shadows
  ctx.fillStyle = 'rgba(255,235,215,0.22)';
  ctx.beginPath();
  ctx.ellipse(cx, 124, 4.5, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(65,35,22,0.35)';
  ctx.beginPath();
  ctx.ellipse(cx - 6, 139, 4, 2.5, -0.3, 0, Math.PI * 2);
  ctx.ellipse(cx + 6, 139, 4, 2.5, 0.3, 0, Math.PI * 2);
  ctx.fill();

  // Realistic human eyes (sclera, dark iris, pupil, specular catchlight, eyelids)
  const drawEye = (ex: number, sign: number) => {
    // Sclera
    ctx.fillStyle = '#f2ede6';
    ctx.beginPath();
    ctx.ellipse(ex, 110, 10.5, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();
    // Dark brown Mediterranean iris
    ctx.fillStyle = '#332016';
    ctx.beginPath();
    ctx.arc(ex, 110, 4.6, 0, Math.PI * 2);
    ctx.fill();
    // Pupil
    ctx.fillStyle = '#0d0907';
    ctx.beginPath();
    ctx.arc(ex, 110, 2.3, 0, Math.PI * 2);
    ctx.fill();
    // Catchlight
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex - 1.5, 108.5, 1.1, 0, Math.PI * 2);
    ctx.fill();
    // Upper lash line
    ctx.strokeStyle = '#18110e';
    ctx.lineWidth = opts.female ? 2.8 : 2.1;
    ctx.beginPath();
    ctx.moveTo(ex - 11.5, 110.5);
    ctx.quadraticCurveTo(ex, 103.5, ex + 11.5, 110.5);
    ctx.stroke();
    // Lower subtle crease
    ctx.strokeStyle = 'rgba(70,42,30,0.45)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(ex - 9, 114.2);
    ctx.quadraticCurveTo(ex, 116.8, ex + 9, 114.2);
    ctx.stroke();
    // Sculpted eyebrow
    ctx.strokeStyle = opts.greyHair ? '#4d4d52' : '#1b1412';
    ctx.lineWidth = opts.female ? 3.2 : 4.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ex - 12 * sign, 98.5);
    ctx.quadraticCurveTo(ex, 93.5, ex + 13 * sign, 96.5);
    ctx.stroke();
  };
  drawEye(cx - 22, 1);
  drawEye(cx + 22, -1);

  if (opts.masked) {
    // Contoured black cloth surgical/street mask across nose bridge down to chin
    const mGrad = ctx.createLinearGradient(cx, 121, cx, 198);
    mGrad.addColorStop(0, '#1e242e');
    mGrad.addColorStop(0.5, '#11151b');
    mGrad.addColorStop(1, '#090c10');
    ctx.fillStyle = mGrad;
    ctx.beginPath();
    ctx.moveTo(cx - 72, 124);
    ctx.quadraticCurveTo(cx, 118, cx + 72, 124);
    ctx.lineTo(cx + 66, 178);
    ctx.quadraticCurveTo(cx, 204, cx - 66, 178);
    ctx.closePath();
    ctx.fill();
    // Cloth pleats / realistic folds
    ctx.strokeStyle = 'rgba(255,255,255,0.07)';
    ctx.lineWidth = 1.5;
    for (let y = 136; y <= 172; y += 10) {
      ctx.beginPath();
      ctx.moveTo(cx - 56, y);
      ctx.quadraticCurveTo(cx, y + 6, cx + 56, y);
      ctx.stroke();
    }
    // Side ear loops
    ctx.strokeStyle = '#151920';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 70, 128);
    ctx.lineTo(cx - 108, 124);
    ctx.moveTo(cx + 70, 128);
    ctx.lineTo(cx + 108, 124);
    ctx.stroke();
  } else {
    // Realistic subtle stubble for men
    if (opts.stubble) {
      ctx.fillStyle = opts.greyHair ? 'rgba(95,95,105,0.18)' : 'rgba(30,22,18,0.18)';
      for (let i = 0; i < 650; i++) {
        const ax = cx + (Math.random() - 0.5) * 68;
        const ay = 144 + Math.random() * 44;
        ctx.fillRect(ax, ay, 1.4, 1.8);
      }
    }
    // Natural lips
    ctx.fillStyle = opts.female ? '#b86868' : '#a8695f';
    ctx.beginPath();
    ctx.moveTo(cx - 14, 158);
    ctx.quadraticCurveTo(cx - 5, 153, cx, 156);
    ctx.quadraticCurveTo(cx + 5, 153, cx + 14, 158);
    ctx.quadraticCurveTo(cx, 165.5, cx - 14, 158);
    ctx.fill();
    ctx.strokeStyle = 'rgba(70,30,25,0.55)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(cx - 14, 158.2);
    ctx.quadraticCurveTo(cx, 159.5, cx + 14, 158.2);
    ctx.stroke();

    // Mustache for lawyer, judge, taxi driver
    if (opts.mustache) {
      ctx.fillStyle = opts.greyHair ? '#55585f' : '#1f1815';
      ctx.beginPath();
      ctx.moveTo(cx - 19, 152);
      ctx.quadraticCurveTo(cx, 143, cx + 19, 152);
      ctx.quadraticCurveTo(cx + 12, 156, cx, 152.5);
      ctx.quadraticCurveTo(cx - 12, 156, cx - 19, 152);
      ctx.fill();
    }
  }

  // Subtle side hairline & back of head
  ctx.fillStyle = opts.greyHair ? '#696e75' : '#171210';
  ctx.fillRect(0, 0, cx - 96, h * 0.72);
  ctx.fillRect(cx + 96, 0, cx - 96, h * 0.72);
  ctx.fillRect(0, 0, w, 62);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  _faceTexCache.set(key, tex);
  return tex;
}

// Detailed woven pants / denim texture with subtle folds & seams
let _pantsBump: THREE.CanvasTexture | null = null;
function getFabricBump(): THREE.CanvasTexture {
  if (_pantsBump) return _pantsBump;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 2) {
    for (let x = 0; x < 128; x += 2) {
      const v = (x + y) % 4 === 0 ? 140 : 115;
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 3);
  _pantsBump = tex;
  return tex;
}

// Realistic baked Margherita pizza texture
let _pizzaDiscTex: THREE.CanvasTexture | null = null;
function getPizzaDiscTexture(): THREE.CanvasTexture {
  if (_pizzaDiscTex) return _pizzaDiscTex;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#d4a359';
  ctx.fillRect(0, 0, 256, 256);
  const g = ctx.createRadialGradient(128, 128, 20, 128, 128, 124);
  g.addColorStop(0, '#c73a18');
  g.addColorStop(0.78, '#b52e14');
  g.addColorStop(0.84, '#d9a455');
  g.addColorStop(1, '#9e6228');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(128, 128, 124, 0, Math.PI * 2);
  ctx.fill();
  // Melted mozzarella patches
  ctx.fillStyle = '#f5e4b0';
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2 + (i % 3) * 0.1;
    const r = 24 + (i % 4) * 20;
    ctx.beginPath();
    ctx.ellipse(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 14, 9, a, 0, Math.PI * 2);
    ctx.fill();
  }
  // Basil leaves & olives
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    ctx.fillStyle = '#2d6e30';
    ctx.beginPath();
    ctx.ellipse(128 + Math.cos(a) * 58, 128 + Math.sin(a) * 58, 8, 4.5, a + 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1d1b1a';
    ctx.beginPath();
    ctx.arc(128 + Math.cos(a + 0.35) * 44, 128 + Math.sin(a + 0.35) * 44, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  _pizzaDiscTex = tex;
  return tex;
}

// Sculpted smooth anatomical torso geometry via LatheGeometry
function createSculptedTorsoGeometry(isFemale: boolean): THREE.LatheGeometry {
  const w = isFemale ? 0.88 : 1.0;
  const pts = [
    new THREE.Vector2(0.02, 0.0),
    new THREE.Vector2(0.14 * w, 0.01),
    new THREE.Vector2(0.165 * w, 0.08),
    new THREE.Vector2(0.145 * w, 0.19), // tapered waist
    new THREE.Vector2(0.168 * w, 0.34), // ribcage
    new THREE.Vector2(isFemale ? 0.192 : 0.215, 0.48), // chest/shoulders
    new THREE.Vector2(isFemale ? 0.16 : 0.185, 0.55), // trapezius slope
    new THREE.Vector2(0.075, 0.59), // collar opening
    new THREE.Vector2(0.068, 0.61),
  ];
  const geo = new THREE.LatheGeometry(pts, 28);
  geo.scale(1.04, 1.0, 0.66); // natural human front-to-back chest depth
  geo.computeVertexNormals();
  return geo;
}

// Sculpted smooth anatomical head & jawline via LatheGeometry
function createSculptedHeadGeometry(): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.01, -0.115), // chin bottom
    new THREE.Vector2(0.055, -0.105), // chin curve
    new THREE.Vector2(0.092, -0.065), // jawline
    new THREE.Vector2(0.11, -0.01), // cheeks
    new THREE.Vector2(0.115, 0.045), // temples
    new THREE.Vector2(0.108, 0.095), // forehead
    new THREE.Vector2(0.08, 0.132), // upper cranium
    new THREE.Vector2(0.035, 0.148),
    new THREE.Vector2(0.0, 0.152), // crown
  ];
  const geo = new THREE.LatheGeometry(pts, 28);
  geo.scale(0.95, 1.0, 1.06); // natural human skull depth front-to-back
  geo.computeVertexNormals();
  return geo;
}

// Sculpted tapering arm/leg segment via LatheGeometry
function createTaperedLimbGeometry(topR: number, midR: number, botR: number, len: number): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.005, -len),
    new THREE.Vector2(botR * 0.92, -len + 0.012),
    new THREE.Vector2(botR, -len + 0.04),
    new THREE.Vector2(midR, -len * 0.5),
    new THREE.Vector2(topR, -0.04),
    new THREE.Vector2(topR * 0.94, 0.0),
    new THREE.Vector2(0.005, 0.01),
  ];
  const geo = new THREE.LatheGeometry(pts, 18);
  geo.computeVertexNormals();
  return geo;
}

// Sculpted multi-part sneaker mesh (sole + curved upper + tongue)
function createSneakerGroup(upperColor: number, isFemale: boolean): THREE.Group {
  const shoe = new THREE.Group();
  const s = isFemale ? 0.9 : 1.0;
  const upperMat = new THREE.MeshStandardMaterial({ color: upperColor, roughness: 0.52 });
  const soleMat = new THREE.MeshStandardMaterial({ color: 0xe8e4dc, roughness: 0.72 });

  const sole = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.056 * s, 0.14 * s, 5, 10),
    soleMat,
  );
  sole.rotation.x = Math.PI / 2;
  sole.scale.set(0.96, 1.0, 0.48);
  sole.position.set(0, -0.025, 0.05);

  const upper = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.052 * s, 0.115 * s, 6, 12),
    upperMat,
  );
  upper.rotation.x = Math.PI / 2;
  upper.scale.set(0.92, 1.0, 0.85);
  upper.position.set(0, 0.01, 0.045);
  upper.castShadow = true;

  shoe.add(sole, upper);
  return shoe;
}

// Realistic articulated anatomical characters matching the user's attached sheets (ZERO cubes!)
export function buildCharacterMesh(role: CharacterRole): CharacterRig {
  const group = new THREE.Group();
  const isFemale =
    role === 'girlfriend' || role === 'hijabi' || role === 'influencer' || role === 'traditional';
  const skinHex = isFemale ? '#dcb08e' : '#c9936e';
  const skinShadowHex = isFemale ? '#b98664' : '#9c6848';
  const skinMat = new THREE.MeshStandardMaterial({
    color: skinHex,
    roughness: 0.58,
    metalness: 0.02,
  });

  const fabricBump = getFabricBump();
  const maskMat = new THREE.MeshStandardMaterial({ color: 0x11151b, roughness: 0.88, bumpMap: fabricBump, bumpScale: 0.008 });
  const leatherDarkMat = new THREE.MeshStandardMaterial({ color: 0x18171a, roughness: 0.44, metalness: 0.1 });
  const stripeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f3f5, roughness: 0.65 });
  const hairDarkMat = new THREE.MeshStandardMaterial({ color: 0x171210, roughness: 0.78 });
  const hairGreyMat = new THREE.MeshStandardMaterial({ color: 0x767b82, roughness: 0.76 });

  let torsoMat: THREE.MeshStandardMaterial;
  let pantsMat: THREE.MeshStandardMaterial;
  let sleeveMat: THREE.MeshStandardMaterial;
  let shoeColor = 0x26323d;

  switch (role) {
    case 'protagonist':
    case 'girlfriend': {
      const tMaps = getTracksuitMaps();
      torsoMat = new THREE.MeshStandardMaterial({
        map: tMaps.map,
        bumpMap: tMaps.bumpMap,
        bumpScale: 0.015,
        roughness: 0.64,
        metalness: 0.04,
      });
      sleeveMat = new THREE.MeshStandardMaterial({
        color: 0x142236,
        roughness: 0.66,
        bumpMap: tMaps.bumpMap,
        bumpScale: 0.012,
      });
      pantsMat = new THREE.MeshStandardMaterial({
        color: 0x121d2d,
        roughness: 0.76,
        bumpMap: fabricBump,
        bumpScale: 0.01,
      });
      shoeColor = role === 'girlfriend' ? 0xcfdcd6 : 0x5c6b7a;
      break;
    }
    case 'pizza':
      torsoMat = new THREE.MeshStandardMaterial({ color: 0xede6da, roughness: 0.84, bumpMap: fabricBump, bumpScale: 0.01 });
      sleeveMat = new THREE.MeshStandardMaterial({ color: 0xa63a33, roughness: 0.8, bumpMap: fabricBump, bumpScale: 0.01 });
      pantsMat = new THREE.MeshStandardMaterial({ color: 0x373a3d, roughness: 0.86, bumpMap: fabricBump, bumpScale: 0.01 });
      shoeColor = 0xb5aa99;
      break;
    case 'lawyer':
    case 'judge':
      torsoMat = new THREE.MeshStandardMaterial({ color: 0x151619, roughness: 0.74, bumpMap: fabricBump, bumpScale: 0.01 });
      sleeveMat = new THREE.MeshStandardMaterial({ color: 0x18191c, roughness: 0.72, bumpMap: fabricBump, bumpScale: 0.01 });
      pantsMat = new THREE.MeshStandardMaterial({ color: 0x2c2f34, roughness: 0.78, bumpMap: fabricBump, bumpScale: 0.008 });
      shoeColor = 0x2a1c14;
      break;
    case 'police':
      torsoMat = new THREE.MeshStandardMaterial({ color: 0x182942, roughness: 0.7, bumpMap: fabricBump, bumpScale: 0.01 });
      sleeveMat = new THREE.MeshStandardMaterial({ color: 0x182942, roughness: 0.7 });
      pantsMat = new THREE.MeshStandardMaterial({ color: 0x111d30, roughness: 0.76 });
      shoeColor = 0x111214;
      break;
    case 'karantika':
      torsoMat = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.8, bumpMap: fabricBump, bumpScale: 0.01 });
      sleeveMat = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.8 });
      pantsMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.85 });
      break;
    case 'taxi':
      torsoMat = new THREE.MeshStandardMaterial({ color: 0x6e472b, roughness: 0.48, metalness: 0.08 });
      sleeveMat = new THREE.MeshStandardMaterial({ color: 0x6e472b, roughness: 0.48, metalness: 0.08 });
      pantsMat = new THREE.MeshStandardMaterial({ color: 0x34506d, roughness: 0.82, bumpMap: fabricBump, bumpScale: 0.01 });
      shoeColor = 0x3b2c20;
      break;
    case 'dealer':
      torsoMat = new THREE.MeshStandardMaterial({ color: 0x1e2320, roughness: 0.72, bumpMap: fabricBump, bumpScale: 0.01 });
      sleeveMat = new THREE.MeshStandardMaterial({ color: 0x1e2320, roughness: 0.72 });
      pantsMat = new THREE.MeshStandardMaterial({ color: 0x2f352b, roughness: 0.88, bumpMap: fabricBump, bumpScale: 0.012 });
      shoeColor = 0x18181b;
      break;
    case 'hijabi':
      torsoMat = new THREE.MeshStandardMaterial({ color: 0xc8b59b, roughness: 0.76, bumpMap: fabricBump, bumpScale: 0.01 });
      sleeveMat = new THREE.MeshStandardMaterial({ color: 0xc8b59b, roughness: 0.76 });
      pantsMat = new THREE.MeshStandardMaterial({ color: 0x3d668f, roughness: 0.82, bumpMap: fabricBump, bumpScale: 0.01 });
      shoeColor = 0x64748b;
      break;
    case 'influencer':
      torsoMat = new THREE.MeshStandardMaterial({ color: 0xa89b89, roughness: 0.72, bumpMap: fabricBump, bumpScale: 0.01 });
      sleeveMat = new THREE.MeshStandardMaterial({ color: 0xa89b89, roughness: 0.72 });
      pantsMat = new THREE.MeshStandardMaterial({ color: 0x4a779e, roughness: 0.8, bumpMap: fabricBump, bumpScale: 0.01 });
      shoeColor = 0xf1f5f9;
      break;
    case 'traditional':
      torsoMat = new THREE.MeshStandardMaterial({ color: 0x1f1d1b, roughness: 0.82, bumpMap: fabricBump, bumpScale: 0.01 });
      sleeveMat = new THREE.MeshStandardMaterial({ color: 0x1f1d1b, roughness: 0.82 });
      pantsMat = new THREE.MeshStandardMaterial({ color: 0x1f1d1b, roughness: 0.82 });
      shoeColor = 0x33271e;
      break;
  }

  // Smooth pelvis bridging hips to sculpted torso
  const pelvis = new THREE.Mesh(
    new THREE.SphereGeometry(isFemale ? 0.145 : 0.152, 20, 14),
    role === 'lawyer' || role === 'judge' || role === 'traditional' ? torsoMat : pantsMat,
  );
  pelvis.scale.set(1.06, 0.78, 0.72);
  pelvis.position.y = 0.92;
  pelvis.castShadow = true;
  group.add(pelvis);

  const torso = new THREE.Group();
  torso.position.y = 0.92;
  group.add(torso);

  // Sculpted athletic torso (rotate Y PI so UV center u=0.5 faces +Z front!)
  const chest = new THREE.Mesh(createSculptedTorsoGeometry(isFemale), torsoMat);
  chest.rotation.y = Math.PI;
  chest.castShadow = true;
  torso.add(chest);

  // High collar rim for tracksuit jacket
  if (role === 'protagonist' || role === 'girlfriend') {
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.088, 0.095, 0.065, 20, 1, true),
      sleeveMat,
    );
    collar.position.y = 0.585;
    torso.add(collar);
  }

  // Smooth sculpted neck
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.068, 0.15, 16), skinMat);
  neck.position.y = 0.625;
  torso.add(neck);

  // Flowing judicial / traditional robe
  if (role === 'lawyer' || role === 'judge' || role === 'traditional') {
    const robePts = [
      new THREE.Vector2(0.02, -0.78),
      new THREE.Vector2(0.28, -0.74),
      new THREE.Vector2(0.24, -0.36),
      new THREE.Vector2(0.185, 0.0),
      new THREE.Vector2(0.175, 0.05),
    ];
    const skirt = new THREE.Mesh(new THREE.LatheGeometry(robePts, 24), torsoMat);
    skirt.scale.set(1.05, 1.0, 0.76);
    skirt.castShadow = true;
    torso.add(skirt);
  }

  // Sculpted head + photorealistic procedural painted face texture
  const faceTex = getHumanFaceTexture(role, {
    skinBase: skinHex,
    skinShadow: skinShadowHex,
    masked: role === 'protagonist' || role === 'girlfriend',
    female: isFemale,
    mustache: role === 'lawyer' || role === 'judge' || role === 'taxi',
    greyHair: role === 'lawyer' || role === 'judge',
    stubble: role === 'pizza' || role === 'dealer' || role === 'karantika',
  });
  const headMat = new THREE.MeshStandardMaterial({
    map: faceTex,
    roughness: 0.56,
    metalness: 0.02,
  });
  const head = new THREE.Mesh(createSculptedHeadGeometry(), headMat);
  head.rotation.y = Math.PI; // places seamless LatheGeometry UV center u=0.5 straight on +Z face!
  head.position.set(0, 0.775, 0.008);
  head.castShadow = true;
  torso.add(head);

  // Subtle sculpted nose & ears so profile silhouette looks truly human!
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.048, 10), skinMat);
  nose.rotation.x = Math.PI * 0.42;
  nose.position.set(0, 0.765, 0.125);
  torso.add(nose);
  const earGeo = new THREE.SphereGeometry(0.026, 10, 8);
  earGeo.scale(0.45, 1.25, 0.8);
  const earL = new THREE.Mesh(earGeo, skinMat);
  earL.position.set(-0.106, 0.772, 0.0);
  const earR = earL.clone();
  earR.position.x = 0.106;
  torso.add(earL, earR);

  // Role-specific sculpted accessories, hair & headgear (zero sharp boxes!)
  if (role === 'protagonist' || role === 'girlfriend') {
    // Diagonal curved leather crossbody bag (ساكوش) wrapping chest
    const strap = new THREE.Mesh(
      new THREE.TorusGeometry(0.24, 0.016, 8, 28),
      leatherDarkMat,
    );
    strap.scale.set(0.88, 1.22, 0.62);
    strap.rotation.z = -0.68;
    strap.position.set(0, 0.31, 0.01);
    const bag = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.11, 8, 14), leatherDarkMat);
    bag.scale.set(1.0, 1.0, 0.68);
    bag.rotation.z = 0.86;
    bag.position.set(-0.045, 0.295, 0.145);
    const buckle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 0.012, 10),
      new THREE.MeshStandardMaterial({ color: 0xb8bec6, metalness: 0.9, roughness: 0.25 }),
    );
    buckle.rotation.x = Math.PI / 2;
    buckle.position.set(-0.05, 0.305, 0.184);
    torso.add(strap, bag, buckle);

    if (role === 'protagonist') {
      // Sculpted baseball cap with realistic curved visor
      const capCrown = new THREE.Mesh(
        new THREE.SphereGeometry(0.118, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
        maskMat,
      );
      capCrown.scale.set(0.96, 0.96, 1.1);
      capCrown.position.set(0, 0.822, 0.002);
      const visorShape = new THREE.Shape();
      visorShape.moveTo(-0.095, 0);
      visorShape.quadraticCurveTo(0, 0.125, 0.095, 0);
      visorShape.quadraticCurveTo(0, 0.025, -0.095, 0);
      const visor = new THREE.Mesh(
        new THREE.ExtrudeGeometry(visorShape, { depth: 0.012, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2 }),
        maskMat,
      );
      visor.rotation.x = Math.PI * 0.56;
      visor.position.set(0, 0.825, 0.098);
      torso.add(capCrown, visor);
    } else {
      // Kiraki's sculpted hair crown + curved flowing ponytail!
      const crown = new THREE.Mesh(
        new THREE.SphereGeometry(0.122, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.58),
        hairDarkMat,
      );
      crown.scale.set(0.98, 1.0, 1.12);
      crown.position.set(0, 0.818, -0.008);
      const tie = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.009, 8, 14), maskMat);
      tie.position.set(0, 0.855, -0.125);
      tie.rotation.x = Math.PI * 0.35;
      const ponyCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.855, -0.125),
        new THREE.Vector3(0, 0.82, -0.2),
        new THREE.Vector3(0, 0.69, -0.225),
        new THREE.Vector3(0, 0.54, -0.2),
      ]);
      const pony = new THREE.Mesh(new THREE.TubeGeometry(ponyCurve, 14, 0.038, 10, false), hairDarkMat);
      pony.scale.set(1.1, 1.0, 0.85);
      torso.add(crown, tie, pony);
    }
  } else if (role === 'pizza' || role === 'karantika') {
    const apron = new THREE.Mesh(
      new THREE.CylinderGeometry(0.195, 0.215, 0.82, 20, 1, true, -Math.PI * 0.42, Math.PI * 0.84),
      new THREE.MeshStandardMaterial({ map: getPizzaApronTexture(), roughness: 0.9, side: THREE.DoubleSide }),
    );
    apron.scale.set(1.04, 1.0, 0.72);
    apron.position.set(0, 0.02, 0.015);
    torso.add(apron);
    if (role === 'pizza') {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.118, 0.085, 20), stripeWhiteMat);
      cap.scale.set(0.95, 1, 1.08);
      cap.position.set(0, 0.925, 0.002);
      torso.add(cap);
    }
  } else if (role === 'lawyer' || role === 'judge') {
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.118, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.5),
      hairGreyMat,
    );
    hair.scale.set(0.96, 0.98, 1.1);
    hair.position.set(0, 0.825, -0.005);
    // White pleated jabot collar
    const jabot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.072, 0.21, 14),
      stripeWhiteMat,
    );
    jabot.scale.set(0.85, 1, 0.28);
    jabot.position.set(0, 0.46, 0.13);
    // Round thin glasses rims
    const rimMat = new THREE.MeshStandardMaterial({ color: 0x18181b, metalness: 0.8, roughness: 0.28 });
    const rimL = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.003, 6, 16), rimMat);
    rimL.position.set(-0.032, 0.79, 0.122);
    const rimR = rimL.clone();
    rimR.position.x = 0.032;
    torso.add(hair, jabot, rimL, rimR);
    if (role === 'judge') {
      // Draped Algerian green-white-green sash hugging the torso curve!
      const sashGreen = new THREE.Mesh(
        new THREE.TorusGeometry(0.24, 0.042, 8, 28),
        new THREE.MeshStandardMaterial({ color: 0x0f7644, roughness: 0.48 }),
      );
      sashGreen.scale.set(0.86, 1.24, 0.68);
      sashGreen.rotation.z = 0.64;
      sashGreen.position.set(0, 0.31, 0.005);
      const sashWhite = new THREE.Mesh(
        new THREE.TorusGeometry(0.242, 0.018, 8, 28),
        stripeWhiteMat,
      );
      sashWhite.scale.set(0.86, 1.24, 0.7);
      sashWhite.rotation.z = 0.64;
      sashWhite.position.set(0, 0.31, 0.008);
      const seal = new THREE.Mesh(
        new THREE.CylinderGeometry(0.046, 0.046, 0.018, 18).rotateX(Math.PI / 2),
        new THREE.MeshStandardMaterial({ color: 0xe2b356, metalness: 0.9, roughness: 0.2 }),
      );
      seal.position.set(0, 0.31, 0.165);
      torso.add(sashGreen, sashWhite, seal);
    }
  } else if (role === 'police') {
    const kepi = new THREE.Mesh(new THREE.CylinderGeometry(0.126, 0.114, 0.085, 22), pantsMat);
    kepi.scale.set(0.96, 1, 1.1);
    kepi.position.set(0, 0.9, 0.005);
    const badge = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.028, 0.014, 14).rotateX(Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0xe2b356, metalness: 0.88, roughness: 0.2 }),
    );
    badge.position.set(0.085, 0.42, 0.135);
    torso.add(kepi, badge);
  } else if (role === 'hijabi' || role === 'traditional') {
    const hijabMat = new THREE.MeshStandardMaterial({
      color: role === 'hijabi' ? 0x7ea892 : 0xdccbb0,
      roughness: 0.84,
      bumpMap: fabricBump,
      bumpScale: 0.01,
    });
    const wrap = new THREE.Mesh(new THREE.SphereGeometry(0.132, 22, 16), hijabMat);
    wrap.scale.set(1.02, 1.12, 1.14);
    wrap.position.set(0, 0.79, -0.018);
    const drape = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.185, 0.24, 20), hijabMat);
    drape.scale.set(1.04, 1, 0.8);
    drape.position.set(0, 0.61, 0.0);
    torso.add(wrap, drape);
  } else if (role === 'dealer') {
    const beanie = new THREE.Mesh(new THREE.SphereGeometry(0.122, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), maskMat);
    beanie.scale.set(0.98, 1.0, 1.12);
    beanie.position.set(0, 0.822, 0.002);
    torso.add(beanie);
  } else if (role === 'taxi') {
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.115, 0.122, 0.072, 20),
      new THREE.MeshStandardMaterial({ color: 0x8d826e, roughness: 0.8 }),
    );
    cap.scale.set(0.96, 1, 1.1);
    cap.position.set(0, 0.89, 0.005);
    torso.add(cap);
  }

  // Articulated 2-segment arms (deltoid shoulder + upper arm + elbow pivot + forearm + sculpted hand!)
  const upperArmGeo = createTaperedLimbGeometry(isFemale ? 0.052 : 0.062, isFemale ? 0.044 : 0.052, isFemale ? 0.038 : 0.046, 0.27);
  const forearmGeo = createTaperedLimbGeometry(isFemale ? 0.039 : 0.046, isFemale ? 0.034 : 0.04, isFemale ? 0.028 : 0.033, 0.25);
  const handMat = skinMat;

  const makeArm = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * (isFemale ? 0.205 : 0.238), 0.5, 0);

    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(isFemale ? 0.056 : 0.066, 14, 12), sleeveMat);
    shoulder.castShadow = true;
    const upper = new THREE.Mesh(upperArmGeo, sleeveMat);
    upper.castShadow = true;
    pivot.add(shoulder, upper);

    if (role === 'protagonist' || role === 'girlfriend') {
      const sStripe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.051, 0.043, 0.24, 12, 1, true, side < 0 ? -Math.PI * 0.65 : Math.PI * 0.35, 0.55),
        stripeWhiteMat,
      );
      sStripe.position.y = -0.14;
      pivot.add(sStripe);
    }

    const forearm = new THREE.Group();
    forearm.position.y = -0.26;
    const elbow = new THREE.Mesh(new THREE.SphereGeometry(isFemale ? 0.039 : 0.046, 12, 10), sleeveMat);
    const lower = new THREE.Mesh(forearmGeo, sleeveMat);
    lower.castShadow = true;
    const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.026, 0.055, 10), handMat);
    wrist.position.y = -0.25;
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 10), handMat);
    palm.scale.set(0.76, 1.15, 0.95);
    palm.position.y = -0.29;
    forearm.add(elbow, lower, wrist, palm);
    pivot.add(forearm);

    torso.add(pivot);
    return { pivot, forearm };
  };

  const lArm = makeArm(-1);
  const rArm = makeArm(1);
  const leftArm = lArm.pivot;
  const rightArm = rArm.pivot;
  const leftForearm = lArm.forearm;
  const rightForearm = rArm.forearm;

  // Realistic role props attached to articulated forearms (zero boxes!)
  if (role === 'pizza') {
    const peelShape = new THREE.Shape();
    peelShape.absarc(0, 0.35, 0.19, 0, Math.PI * 2, false);
    const peelBlade = new THREE.Mesh(
      new THREE.CylinderGeometry(0.19, 0.19, 0.016, 20),
      new THREE.MeshStandardMaterial({ color: 0xa4713e, roughness: 0.8 }),
    );
    peelBlade.position.set(0, -0.28, 0.34);
    const peelHandle = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.018, 0.28, 5, 8).rotateX(Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0x8d5e32, roughness: 0.82 }),
    );
    peelHandle.position.set(0, -0.28, 0.12);
    const pizzaDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.165, 0.165, 0.022, 22),
      new THREE.MeshStandardMaterial({ map: getPizzaDiscTexture(), roughness: 0.58 }),
    );
    pizzaDisc.position.set(0, -0.26, 0.34);
    rightForearm.add(peelBlade, peelHandle, pizzaDisc);
    rightArm.rotation.x = -0.45;
    rightForearm.rotation.x = -0.8;
  } else if (role === 'lawyer') {
    const briefcase = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.055, 0.24, 6, 12),
      new THREE.MeshStandardMaterial({ color: 0x6b3f23, roughness: 0.42 }),
    );
    briefcase.scale.set(0.68, 1.0, 1.35);
    briefcase.rotation.z = Math.PI / 2;
    briefcase.position.set(0, -0.42, 0.0);
    rightForearm.add(briefcase);
  } else if (role === 'judge') {
    const gavelShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.014, 0.2, 10).rotateX(Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0x5c2c16, roughness: 0.42 }),
    );
    gavelShaft.position.set(0, -0.3, 0.06);
    const gavelHead = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.032, 0.12, 14).rotateZ(Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0x6b341c, roughness: 0.38 }),
    );
    gavelHead.position.set(0, -0.3, 0.15);
    rightForearm.add(gavelShaft, gavelHead);
  } else if (role === 'karantika') {
    const tray = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.16, 0.045, 22),
      new THREE.MeshStandardMaterial({ color: 0xb0b8c2, metalness: 0.85, roughness: 0.25 }),
    );
    tray.position.set(0, -0.28, 0.2);
    rightForearm.add(tray);
  } else if (role === 'influencer') {
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.012, 0.5, 10), maskMat);
    stick.position.set(0, -0.22, 0.2);
    stick.rotation.x = 0.85;
    const phone = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.07, 4, 8), maskMat);
    phone.scale.set(0.32, 1.0, 1.0);
    phone.position.set(0, -0.04, 0.38);
    rightForearm.add(stick, phone);
    rightArm.rotation.x = -0.35;
    rightForearm.rotation.x = -0.65;
  }

  // Curved steel folding pocket knife in right hand
  const knifeMesh = new THREE.Group();
  const handle = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.016, 0.085, 5, 10),
    new THREE.MeshStandardMaterial({ color: 0x1a1d22, roughness: 0.5 }),
  );
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(-0.014, 0);
  bladeShape.lineTo(0.014, 0);
  bladeShape.quadraticCurveTo(0.016, 0.12, 0.0, 0.175);
  bladeShape.quadraticCurveTo(-0.015, 0.11, -0.014, 0);
  const blade = new THREE.Mesh(
    new THREE.ExtrudeGeometry(bladeShape, { depth: 0.005, bevelEnabled: false }),
    new THREE.MeshStandardMaterial({ color: 0xe6edf5, metalness: 0.96, roughness: 0.1 }),
  );
  blade.rotation.y = Math.PI / 2;
  blade.position.set(0.0025, 0.05, 0);
  knifeMesh.add(handle, blade);
  knifeMesh.rotation.x = Math.PI * 0.48;
  knifeMesh.position.set(0, -0.3, 0.09);
  knifeMesh.visible = false;
  rightForearm.add(knifeMesh);

  // Realistic rounded sandwich held in LEFT hand while riding one-handed!
  const foodMat = new THREE.MeshStandardMaterial({ color: 0xe2b154, roughness: 0.72 });
  const foodMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.15, 6, 12), foodMat);
  foodMesh.rotation.x = Math.PI / 3;
  foodMesh.position.set(0, -0.29, 0.11);
  foodMesh.visible = false;
  leftForearm.add(foodMesh);

  // Articulated 2-segment legs (sculpted thigh + knee joint + calf + ankle + multi-part sneaker!)
  const thighGeo = createTaperedLimbGeometry(isFemale ? 0.082 : 0.09, isFemale ? 0.068 : 0.074, isFemale ? 0.056 : 0.062, 0.44);
  const shinGeo = createTaperedLimbGeometry(isFemale ? 0.056 : 0.062, isFemale ? 0.05 : 0.055, isFemale ? 0.038 : 0.042, 0.41);

  const makeLeg = (xOffset: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(xOffset, 0.9, 0);
    const thigh = new THREE.Mesh(thighGeo, pantsMat);
    thigh.castShadow = true;
    pivot.add(thigh);

    const shin = new THREE.Group();
    shin.position.y = -0.43;
    const knee = new THREE.Mesh(new THREE.SphereGeometry(isFemale ? 0.055 : 0.061, 12, 10), pantsMat);
    const calf = new THREE.Mesh(shinGeo, pantsMat);
    calf.castShadow = true;
    const sneaker = createSneakerGroup(shoeColor, isFemale);
    sneaker.position.set(0, -0.41, 0);
    shin.add(knee, calf, sneaker);
    pivot.add(shin);

    group.add(pivot);
    return { pivot, shin };
  };
  const lLeg = makeLeg(isFemale ? -0.092 : -0.104);
  const rLeg = makeLeg(isFemale ? 0.092 : 0.104);

  return {
    group,
    leftLeg: lLeg.pivot,
    rightLeg: rLeg.pivot,
    leftShin: lLeg.shin,
    rightShin: rLeg.shin,
    leftArm,
    rightArm,
    leftForearm,
    rightForearm,
    torso,
    knifeMesh,
    foodMesh,
    foodMat,
  };
}
