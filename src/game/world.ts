import * as THREE from 'three';
import { LANDMARKS, WORLD_HALF_SIZE } from './data';
import {
  createAsphaltPBR,
  createCasbahFacadeTexture,
  createColonialFacadePBR,
  createGrandePosteFacadeTexture,
  createPlazaTileTexture,
  createShopSignTexture,
  createWorldLabelSprite,
} from './textures';

export interface ColliderBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface AlgiersWorld {
  colliders: ColliderBox[];
  waterMesh: THREE.Mesh;
  skyUniforms: { uTop: { value: THREE.Color }; uHorizon: { value: THREE.Color }; uSunDir: { value: THREE.Vector3 } };
  lampBulbs: THREE.MeshStandardMaterial[];
  dustPoints: THREE.Points;
}

export function getGroundHeight(x: number, z: number): number {
  const dxM = x - 96;
  const dzM = z - 68;
  const distM = Math.sqrt(dxM * dxM + dzM * dzM);
  const hillM = distM < 56 ? Math.cos((distM / 56) * Math.PI * 0.5) ** 2 * 9.5 : 0;

  const dxC = x + 86;
  const dzC = z + 24;
  const distC = Math.sqrt(dxC * dxC + dzC * dzC);
  const hillC = distC < 42 ? Math.cos((distC / 42) * Math.PI * 0.5) ** 2 * 4.5 : 0;

  return hillM + hillC;
}

function addBoxCollider(colliders: ColliderBox[], x: number, z: number, w: number, d: number) {
  colliders.push({
    minX: x - w * 0.5,
    maxX: x + w * 0.5,
    minZ: z - d * 0.5,
    maxZ: z + d * 0.5,
  });
}

export function buildAlgiersWorld(scene: THREE.Scene, maxAnisotropy: number): AlgiersWorld {
  const colliders: ColliderBox[] = [];

  // 0. Atmospheric Mediterranean Sky Dome Shader
  const skyUniforms = {
    uTop: { value: new THREE.Color(0x2d6aa3) },
    uHorizon: { value: new THREE.Color(0xf0caa0) },
    uSunDir: { value: new THREE.Vector3(0.62, 0.36, 0.55).normalize() },
  };
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(390, 32, 20),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: skyUniforms,
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uTop;
        uniform vec3 uHorizon;
        uniform vec3 uSunDir;
        varying vec3 vWorldDir;
        void main() {
          float h = clamp(vWorldDir.y, 0.0, 1.0);
          vec3 col = mix(uHorizon, uTop, pow(h, 0.52));
          float sunDot = max(dot(normalize(vWorldDir), normalize(uSunDir)), 0.0);
          col += vec3(1.0, 0.88, 0.65) * pow(sunDot, 160.0) * 1.4;
          col += vec3(1.0, 0.72, 0.42) * pow(sunDot, 10.0) * 0.28;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    }),
  );
  scene.add(skyDome);

  // 1. Extended Terrain
  const terrainGeo = new THREE.PlaneGeometry(480, 480, 72, 72);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    let vy = getGroundHeight(vx, vz);
    if (vz > 135) vy += (vz - 135) * 0.25;
    if (vx < -140) vy += (-140 - vx) * 0.2;
    if (vx > 142) vy += (vx - 142) * 0.22;
    if (vz < -104) vy = Math.min(-0.6, -0.6 - (-104 - vz) * 0.08);
    posAttr.setY(i, vy);
    if (vz < -100) c.setHex(0xc4b08d);
    else if (vy > 3.5) c.setHex(0x637952);
    else c.setHex(0xaba393);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();
  const terrain = new THREE.Mesh(
    terrainGeo,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, metalness: 0.02 }),
  );
  terrain.receiveShadow = true;
  scene.add(terrain);

  // 2. Mediterranean Bay Water
  const waterGeo = new THREE.PlaneGeometry(520, 260, 24, 16);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMesh = new THREE.Mesh(
    waterGeo,
    new THREE.MeshPhysicalMaterial({
      color: 0x0c527a,
      roughness: 0.1,
      metalness: 0.25,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.92,
    }),
  );
  waterMesh.position.set(0, -1.1, -234);
  waterMesh.receiveShadow = true;
  scene.add(waterMesh);

  // 3. PBR Weathered Asphalt Roads + Red/White Algiers Curbs
  const asphaltPBR = createAsphaltPBR(maxAnisotropy);
  const roadMat = new THREE.MeshStandardMaterial({
    map: asphaltPBR.map,
    bumpMap: asphaltPBR.bumpMap,
    bumpScale: 0.08,
    roughnessMap: asphaltPBR.roughnessMap,
    roughness: 0.92,
    metalness: 0.04,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const makeRoad = (x: number, z: number, w: number, len: number, rotY = 0) => {
    const segsR = Math.max(8, Math.floor(len / 8));
    const g = new THREE.PlaneGeometry(w, len, 4, segsR);
    g.rotateX(-Math.PI / 2);
    g.rotateY(rotY);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const wx = p.getX(i) + x;
      const wz = p.getZ(i) + z;
      p.setY(i, getGroundHeight(wx, wz) + 0.06);
    }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, roadMat);
    m.position.set(x, 0, z);
    m.receiveShadow = true;
    scene.add(m);
  };
  makeRoad(0, -90, 14, 240, Math.PI / 2);
  makeRoad(0, 18, 12, 230, Math.PI / 2);
  makeRoad(0, 68, 11, 220, Math.PI / 2);
  makeRoad(0, -14, 12, 185, 0);
  makeRoad(52, 8, 10, 196, 0);
  makeRoad(-56, 12, 10, 196, 0);

  // Corniche coastal seawall
  const seawall = new THREE.Mesh(
    new THREE.BoxGeometry(280, 1.4, 1.6),
    new THREE.MeshStandardMaterial({ color: 0xddd6c8, roughness: 0.8 }),
  );
  seawall.position.set(0, 0.5, -101.5);
  seawall.castShadow = true;
  seawall.receiveShadow = true;
  scene.add(seawall);

  // 4. Grande Poste (البريد المركزي)
  const gpTex = createGrandePosteFacadeTexture(maxAnisotropy);
  const plazaTex = createPlazaTileTexture(maxAnisotropy);
  const whitePlaster = new THREE.MeshStandardMaterial({ color: 0xeee8dc, roughness: 0.72 });
  const domeMat = new THREE.MeshStandardMaterial({ color: 0xd1c3a8, roughness: 0.55, metalness: 0.12 });
  const tealTileMat = new THREE.MeshStandardMaterial({ color: 0x145e52, roughness: 0.32, metalness: 0.25 });

  const gpPlaza = new THREE.Mesh(
    new THREE.CylinderGeometry(24, 24.5, 0.18, 36),
    new THREE.MeshStandardMaterial({ map: plazaTex, roughness: 0.78 }),
  );
  gpPlaza.position.set(0, 0.09, -4);
  gpPlaza.receiveShadow = true;
  scene.add(gpPlaza);

  const gpGroup = new THREE.Group();
  const gpBody = new THREE.Mesh(new THREE.BoxGeometry(30, 12, 14), new THREE.MeshStandardMaterial({ map: gpTex, roughness: 0.65 }));
  gpBody.position.y = 6;
  gpBody.castShadow = true;
  gpBody.receiveShadow = true;
  const gpRoof = new THREE.Mesh(new THREE.BoxGeometry(31.2, 1.2, 15.2), whitePlaster);
  gpRoof.position.y = 12.2;
  const gpTrim = new THREE.Mesh(new THREE.BoxGeometry(31.4, 0.6, 15.4), tealTileMat);
  gpTrim.position.y = 13;
  const centralDome = new THREE.Mesh(new THREE.SphereGeometry(4.2, 22, 14, 0, Math.PI * 2, 0, Math.PI / 2), domeMat);
  centralDome.position.set(0, 13.1, 0);
  const domeL = new THREE.Mesh(new THREE.SphereGeometry(2.4, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), domeMat);
  domeL.position.set(-10.5, 13.1, 0);
  const domeR = domeL.clone();
  domeR.position.x = 10.5;
  gpGroup.add(gpBody, gpRoof, gpTrim, centralDome, domeL, domeR);
  gpGroup.position.set(0, 0, -14);
  scene.add(gpGroup);
  addBoxCollider(colliders, 0, -14, 30.5, 14.5);

  // 5. Maqam Echahid (مقام الشهيد)
  const mqX = 96;
  const mqZ = 68;
  const mqGroup = new THREE.Group();
  mqGroup.position.set(mqX, getGroundHeight(mqX, mqZ), mqZ);
  const mqPlaza = new THREE.Mesh(
    new THREE.CylinderGeometry(20, 22, 0.8, 36),
    new THREE.MeshStandardMaterial({ map: plazaTex, roughness: 0.72 }),
  );
  mqPlaza.receiveShadow = true;
  mqGroup.add(mqPlaza);

  const concreteMat = new THREE.MeshStandardMaterial({ color: 0xe6dfd1, roughness: 0.68, metalness: 0.06 });
  const frondShape = new THREE.Shape();
  frondShape.moveTo(-2.6, 0);
  frondShape.quadraticCurveTo(-1.2, 24, 0, 52);
  frondShape.quadraticCurveTo(2.4, 24, 2.2, 0);
  frondShape.closePath();
  const frondGeo = new THREE.ExtrudeGeometry(frondShape, {
    depth: 1.5,
    bevelEnabled: true,
    bevelThickness: 0.25,
    bevelSize: 0.2,
    bevelSegments: 2,
  });
  for (let i = 0; i < 3; i++) {
    const arm = new THREE.Group();
    arm.rotation.y = (i * Math.PI * 2) / 3;
    const frond = new THREE.Mesh(frondGeo, concreteMat);
    frond.position.set(0, 0.3, -10.5);
    frond.rotation.x = 0.2;
    frond.castShadow = true;
    arm.add(frond);
    const statueBase = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 3.8, 2.6),
      new THREE.MeshStandardMaterial({ color: 0x5c4b37, roughness: 0.52, metalness: 0.55 }),
    );
    statueBase.position.set(0, 2.1, -9.2);
    arm.add(statueBase);
    mqGroup.add(arm);
  }
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 2.4, 6.2, 8), concreteMat);
  crown.position.y = 31;
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.9, 2.4, 10),
    new THREE.MeshStandardMaterial({ color: 0xffa73b, emissive: 0xff6b1a, emissiveIntensity: 2.2 }),
  );
  flame.position.y = 1.6;
  mqGroup.add(crown, flame);
  scene.add(mqGroup);

  // 6. La Casbah (القصبة العتيقة)
  const casbahTex = createCasbahFacadeTexture(maxAnisotropy);
  const casbahMat = new THREE.MeshStandardMaterial({ map: casbahTex, roughness: 0.82 });
  const casbahBlueMat = new THREE.MeshStandardMaterial({ color: 0x245e8f, roughness: 0.72 });
  for (const [bx, bz, bw, bh, bd] of [
    [-76, -12, 10, 9, 9],
    [-92, -14, 11, 12, 10],
    [-78, -28, 9, 10, 11],
    [-98, -32, 12, 13, 10],
    [-82, -46, 10, 8.5, 9],
    [-112, -20, 11, 11, 12],
    [-74, 4, 10, 8, 9],
    [-96, 2, 12, 10, 9],
  ] as [number, number, number, number, number][]) {
    const gy = getGroundHeight(bx, bz);
    const house = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), casbahMat);
    house.position.set(bx, gy + bh * 0.5, bz);
    house.castShadow = true;
    house.receiveShadow = true;
    const roofRim = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.4, 0.5, bd + 0.4), casbahBlueMat);
    roofRim.position.set(bx, gy + bh + 0.2, bz);
    scene.add(house, roofRim);
    addBoxCollider(colliders, bx, bz, bw, bd);
  }

  // 7. French-Colonial Haussmann Blocks (Bab El Oued / Place 1er Mai / Didouche Mourad) with PBR maps!
  const colonialPBR = createColonialFacadePBR(maxAnisotropy);
  const colonialMat = new THREE.MeshStandardMaterial({
    map: colonialPBR.map,
    bumpMap: colonialPBR.bumpMap,
    bumpScale: 0.14,
    roughnessMap: colonialPBR.roughnessMap,
    roughness: 0.85,
  });
  const roofTrimMat = new THREE.MeshStandardMaterial({ color: 0xbda98a, roughness: 0.72 });
  const awningColors = [0x991b1b, 0x166534, 0x1e40af, 0xb45309];

  const blocks: [number, number, number, number, number, string?][] = [
    [22, 46, 16, 17, 12, 'مقهى العاصمة · Café'],
    [-16, 52, 16, 18, 12, 'مخبزة · Boulangerie'],
    [24, -46, 16, 15, 11, 'ساحة أول ماي · 1er Mai'],
    [-20, -48, 16, 15, 11, 'باب الواد · Bab El Oued'],
    [78, -28, 14, 14, 12],
    [76, 12, 14, 15, 12],
    [118, -12, 16, 13, 14],
    [-58, 52, 14, 14, 12],
    [32, 92, 16, 13, 13],
    [-34, 92, 15, 14, 13],
  ];
  blocks.forEach(([bx, bz, bw, bh, bd, shopTitle], idx) => {
    const gy = getGroundHeight(bx, bz);
    const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), colonialMat);
    b.position.set(bx, gy + bh * 0.5, bz);
    b.castShadow = true;
    b.receiveShadow = true;
    const top = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.6, 0.8, bd + 0.6), roofTrimMat);
    top.position.set(bx, gy + bh + 0.4, bz);
    scene.add(b, top);
    if (shopTitle) {
      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(9.2, 2.2),
        new THREE.MeshBasicMaterial({
          map: createShopSignTexture(shopTitle, 'الجزائر العاصمة 16', '#141c28', '#e2b356'),
        }),
      );
      sign.position.set(bx, gy + 4.3, bz + bd * 0.5 + 0.12);
      const awn = new THREE.Mesh(
        new THREE.BoxGeometry(bw * 0.86, 0.28, 2.4),
        new THREE.MeshStandardMaterial({ color: awningColors[idx % awningColors.length], roughness: 0.72 }),
      );
      awn.position.set(bx, gy + 3.1, bz + bd * 0.5 + 1.1);
      awn.rotation.x = 0.25;
      scene.add(sign, awn);
    }
    addBoxCollider(colliders, bx, bz, bw, bd);
  });

  // 8. Key Interactive Landmarks (Gas Station, Pizza El Djabana, Black Market, Dealership, Lawyer, Prison)
  // Gas Station
  const gasX = 52;
  const gasZ = -42;
  const gasGroup = new THREE.Group();
  gasGroup.position.set(gasX, getGroundHeight(gasX, gasZ), gasZ);
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(16, 1.1, 10), new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.35, metalness: 0.35 }));
  canopy.position.y = 5.6;
  const yBand = new THREE.Mesh(new THREE.BoxGeometry(16.2, 0.35, 10.2), new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 }));
  yBand.position.y = 5.0;
  gasGroup.add(canopy, yBand);
  for (const px of [-6.5, 6.5]) for (const pz of [-3.6, 3.6]) {
    const colM = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 5.4, 10), whitePlaster);
    colM.position.set(px, 2.7, pz);
    gasGroup.add(colM);
  }
  for (const px of [-3, 3]) {
    const pump = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.8, 0.7), new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 }));
    pump.position.set(px, 0.9, 0);
    gasGroup.add(pump);
  }
  const mart = new THREE.Mesh(new THREE.BoxGeometry(11, 4.2, 6), whitePlaster);
  mart.position.set(0, 2.1, -9);
  const gasSign = new THREE.Mesh(
    new THREE.PlaneGeometry(8.6, 2.4),
    new THREE.MeshBasicMaterial({ map: createShopSignTexture('محطة الوقود', 'وقود · كرانتيكا · فريت أوملات · قفة', '#102a4c', '#facc15') }),
  );
  gasSign.position.set(0, 6.4, 5.06);
  gasGroup.add(mart, gasSign);
  scene.add(gasGroup);
  addBoxCollider(colliders, gasX, gasZ - 9, 11, 6);

  // Pizza El Djabana
  const pzX = -34;
  const pzZ = 36;
  const pzGroup = new THREE.Group();
  pzGroup.position.set(pzX, getGroundHeight(pzX, pzZ), pzZ);
  const pzBuilding = new THREE.Mesh(new THREE.BoxGeometry(12, 6.5, 9), new THREE.MeshStandardMaterial({ color: 0xebd9c1, roughness: 0.78 }));
  pzBuilding.position.y = 3.25;
  const awning = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.5, 3.2), new THREE.MeshStandardMaterial({ color: 0xd9480f, roughness: 0.6 }));
  awning.position.set(0, 3.4, 5.6);
  awning.rotation.x = 0.25;
  const pizzaSign = new THREE.Mesh(
    new THREE.PlaneGeometry(10.5, 2.8),
    new THREE.MeshBasicMaterial({ map: createShopSignTexture('بيتزا الجبانة', 'جبانا! الجبانا! كول هنا موت لهيه!', '#3f1308', '#fb923c') }),
  );
  pizzaSign.position.set(0, 5.2, 4.62);
  pzGroup.add(pzBuilding, awning, pizzaSign);
  scene.add(pzGroup);
  addBoxCollider(colliders, pzX, pzZ, 12, 9);

  // Black Market
  const bmX = -102;
  const bmZ = -56;
  const bmGroup = new THREE.Group();
  bmGroup.position.set(bmX, getGroundHeight(bmX, bmZ), bmZ);
  const bmBooth = new THREE.Mesh(new THREE.BoxGeometry(8, 3.4, 5), new THREE.MeshStandardMaterial({ color: 0x1e1b29, roughness: 0.85 }));
  bmBooth.position.y = 1.7;
  const bmSign = new THREE.Mesh(
    new THREE.PlaneGeometry(7.2, 2.1),
    new THREE.MeshBasicMaterial({ map: createShopSignTexture('السوق السوداء', 'سكاكين مطوية · معدات خاصة', '#181024', '#c084fc') }),
  );
  bmSign.position.set(0, 4.1, 2.6);
  bmGroup.add(bmBooth, bmSign);
  scene.add(bmGroup);
  addBoxCollider(colliders, bmX, bmZ, 8, 5);

  // Dealership
  const dlX = 48;
  const dlZ = 24;
  const dlGroup = new THREE.Group();
  dlGroup.position.set(dlX, getGroundHeight(dlX, dlZ), dlZ);
  const glassShow = new THREE.Mesh(
    new THREE.BoxGeometry(16, 6.2, 10),
    new THREE.MeshPhysicalMaterial({ color: 0x12263a, roughness: 0.14, metalness: 0.35, transparent: true, opacity: 0.86 }),
  );
  glassShow.position.y = 3.1;
  const dlRoof = new THREE.Mesh(new THREE.BoxGeometry(17.2, 0.9, 11.2), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.6 }));
  dlRoof.position.y = 6.5;
  const dlSign = new THREE.Mesh(
    new THREE.PlaneGeometry(11.6, 2.6),
    new THREE.MeshBasicMaterial({ map: createShopSignTexture('معرض العاصمة للمركبات', 'دراجات · سكوترات · سيارات بدون شعارات', '#0b221a', '#34d399') }),
  );
  dlSign.position.set(0, 5.1, 5.1);
  dlGroup.add(glassShow, dlRoof, dlSign);
  scene.add(dlGroup);
  addBoxCollider(colliders, dlX, dlZ, 16, 10);

  // Lawyer Office
  const lwX = -34;
  const lwZ = -12;
  const lwGroup = new THREE.Group();
  lwGroup.position.set(lwX, getGroundHeight(lwX, lwZ), lwZ);
  const lwBuild = new THREE.Mesh(new THREE.BoxGeometry(10, 8, 8), whitePlaster);
  lwBuild.position.y = 4;
  const lwSign = new THREE.Mesh(
    new THREE.PlaneGeometry(8.5, 2.3),
    new THREE.MeshBasicMaterial({ map: createShopSignTexture('مكتب الأستاذ بن علي', 'محامي · كفالة وإطلاق سراح', '#1c180f', '#eab308') }),
  );
  lwSign.position.set(0, 5.6, 4.1);
  lwGroup.add(lwBuild, lwSign);
  scene.add(lwGroup);
  addBoxCollider(colliders, lwX, lwZ, 10, 8);

  // Prison Complex
  const prX = -92;
  const prZ = 86;
  const prGroup = new THREE.Group();
  prGroup.position.set(prX, getGroundHeight(prX, prZ), prZ);
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x7c828a, roughness: 0.92 });
  const backW = new THREE.Mesh(new THREE.BoxGeometry(28, 7.5, 2), wallMat);
  backW.position.set(0, 3.75, -12);
  const leftW = new THREE.Mesh(new THREE.BoxGeometry(2, 7.5, 24), wallMat);
  leftW.position.set(-13, 3.75, 0);
  const rightW = leftW.clone();
  rightW.position.x = 13;
  const bars = new THREE.Mesh(
    new THREE.BoxGeometry(10, 6.8, 0.3),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.3, wireframe: true }),
  );
  bars.position.set(0, 3.4, 11);
  const tower = new THREE.Mesh(new THREE.BoxGeometry(4, 11.5, 4), wallMat);
  tower.position.set(13, 5.75, -11);
  const prSign = new THREE.Mesh(
    new THREE.PlaneGeometry(11, 2.6),
    new THREE.MeshBasicMaterial({ map: createShopSignTexture('سجن العاصمة', 'زيارة القفة · انتظار المحامي', '#1e293b', '#94a3b8') }),
  );
  prSign.position.set(0, 8.6, 11.2);
  prGroup.add(backW, leftW, rightW, bars, tower, prSign);
  scene.add(prGroup);
  addBoxCollider(colliders, prX, prZ - 12, 28, 2);
  addBoxCollider(colliders, prX - 13, prZ, 2, 24);
  addBoxCollider(colliders, prX + 13, prZ, 2, 24);

  // 9. Algiers Boulevard Streetlamps (glowing warmly at Sunset & Night!)
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x1b2026, metalness: 0.85, roughness: 0.35 });
  const lampBulbs: THREE.MeshStandardMaterial[] = [];
  for (let x = -80; x <= 80; x += 28) {
    for (const z of [10, 26, -82]) {
      const gy = getGroundHeight(x, z);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 6.2, 8), poleMat);
      pole.position.set(x, gy + 3.1, z);
      const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfff3cf, emissive: 0xffb347, emissiveIntensity: 0.4 });
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), bulbMat);
      bulb.position.set(x, gy + 6.25, z);
      lampBulbs.push(bulbMat);
      scene.add(pole, bulb);
    }
  }

  // 10. Instanced Mediterranean Palms
  const palmCount = 44;
  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.38, 7.2, 7);
  const trunks = new THREE.InstancedMesh(trunkGeo, new THREE.MeshStandardMaterial({ color: 0x694d34, roughness: 0.92 }), palmCount);
  const crowns = new THREE.InstancedMesh(new THREE.ConeGeometry(2.6, 2.8, 7), new THREE.MeshStandardMaterial({ color: 0x2d6938, roughness: 0.8 }), palmCount);
  trunks.castShadow = true;
  crowns.castShadow = true;
  const dummy = new THREE.Object3D();
  let pIdx = 0;
  const placePalm = (px: number, pz: number, sc: number) => {
    if (pIdx >= palmCount) return;
    const py = getGroundHeight(px, pz);
    dummy.position.set(px, py + 3.6 * sc, pz);
    dummy.scale.set(sc, sc, sc);
    dummy.rotation.set(0, pIdx * 0.7, 0);
    dummy.updateMatrix();
    trunks.setMatrixAt(pIdx, dummy.matrix);
    dummy.position.set(px, py + 7.4 * sc, pz);
    dummy.scale.set(sc * 1.15, sc, sc * 1.15);
    dummy.updateMatrix();
    crowns.setMatrixAt(pIdx, dummy.matrix);
    pIdx++;
  };
  for (let i = -9; i <= 9; i++) placePalm(i * 12, -98, 0.9 + ((i + 12) % 3) * 0.14);
  for (let i = 0; i < 12; i++) placePalm(Math.cos((i / 12) * Math.PI * 2) * 26, -4 + Math.sin((i / 12) * Math.PI * 2) * 24, 0.95);
  for (let i = 0; i < 12; i++) placePalm(96 + Math.cos((i / 12) * Math.PI * 2) * 32, 68 + Math.sin((i / 12) * Math.PI * 2) * 32, 1.05);
  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  trunks.computeBoundingSphere();
  crowns.computeBoundingSphere();
  scene.add(trunks, crowns);

  // 11. Atmospheric Mediterranean Floating Dust Motes
  const dustCount = 260;
  const dustPositions = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPositions[i * 3] = (Math.random() - 0.5) * 220;
    dustPositions[i * 3 + 1] = 1.2 + Math.random() * 14;
    dustPositions[i * 3 + 2] = (Math.random() - 0.5) * 200;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dustPoints = new THREE.Points(
    dustGeo,
    new THREE.PointsMaterial({ color: 0xffe4b5, size: 0.35, transparent: true, opacity: 0.45, depthWrite: false }),
  );
  scene.add(dustPoints);

  // 12. Landmark Signpost Labels
  for (const lm of LANDMARKS) {
    const ly = getGroundHeight(lm.x, lm.z) + (lm.id === 'maqam_echahid' ? 28 : lm.id === 'grande_poste' ? 20 : 12);
    const sp = createWorldLabelSprite(lm.name, lm.color);
    sp.position.set(lm.x, ly, lm.z);
    scene.add(sp);
  }

  void WORLD_HALF_SIZE;
  return { colliders, waterMesh, skyUniforms, lampBulbs, dustPoints };
}
