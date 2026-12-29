import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SoundEngine } from './audio';
import {
  FOOD_ITEMS,
  LANDMARKS,
  PIZZA_SHOUTS,
  PRISON_DEFAULT_SECONDS,
  VEHICLES,
  WORLD_HALF_SIZE,
  type FoodItem,
  type Landmark,
  type LandmarkId,
  type VehicleSpec,
} from './data';
import { buildCharacterMesh, buildVehicleMesh, type CharacterRig, type VehicleRig } from './models';
import { buildAlgiersWorld, getGroundHeight, type AlgiersWorld } from './world';

export type GameMode = 'showcase' | 'playing';
export type ActiveCharacter = 'protagonist' | 'girlfriend';
export type TimeOfDay = 'day' | 'sunset' | 'night';

export interface NearbyPrompt {
  type: 'landmark' | 'npc' | 'vehicle';
  id: string;
  label: string;
  sublabel?: string;
}

export interface HudSnapshot {
  mode: GameMode;
  activeCharacter: ActiveCharacter;
  moneyDzd: number;
  score: number;
  escapesCompleted: number;
  crimesCommitted: number;
  health: number;
  stamina: number;
  hunger: number;
  thirst: number;
  loveMeter: number;
  wantedLevel: number;
  escapeTimer: number; // >0 during active chase
  speedKmh: number;
  inVehicle: boolean;
  isBike: boolean;
  vehicleName: string;
  activeVehicleId: string;
  fuel: number;
  knifeDrawn: boolean;
  eatingItemName: string | null;
  eatingProgress: number; // 0..1
  balanceValue: number; // -1..1 (safe inside -0.78..0.78)
  hasGoffa: boolean;
  inventory: { itemId: string; count: number }[];
  landmarkName: string;
  nearbyPrompt: NearbyPrompt | null;
  shoutBanner: string | null;
  toast: string | null;
  jailedMaleSeconds: number;
  jailedFemaleSeconds: number;
  lawyerRequiredPenalty: boolean;
  playerX: number;
  playerZ: number;
  playerHeading: number;
  policePositions: { x: number; z: number }[];
  muted: boolean;
  wheelie: boolean;
  timeOfDay: TimeOfDay;
}

export interface InputState {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  sprint: boolean;
  brake: boolean;
  wheelie: boolean;
}

interface TrafficUnit {
  rig: VehicleRig;
  axis: 'x' | 'z';
  lanePos: number;
  dir: number;
  speed: number;
  pos: number;
}

interface NpcUnit {
  rig: CharacterRig;
  x: number;
  z: number;
  homeX: number;
  homeZ: number;
  angle: number;
  walkTimer: number;
  robbable: boolean;
  robCooldown: number;
}

interface PoliceUnit {
  rig: VehicleRig;
  x: number;
  z: number;
  heading: number;
  speed: number;
  flashPhase: number;
}

const _vec3 = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();

export class AlgiersGameEngine {
  private container: HTMLElement;
  private onSnapshot: (snap: HudSnapshot) => void;
  private onArrestEvent: (jailed: ActiveCharacter, sentenceSec: number) => void;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private sound = new SoundEngine();
  private world: AlgiersWorld;
  private hemiLight: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private timeOfDay: TimeOfDay = 'sunset';

  private frameId = 0;
  private disposed = false;
  private lastTime = 0;
  private hudEmitAccum = 0;
  private clockElapsed = 0;

  // Showcase turntable
  private showcaseGroup = new THREE.Group();
  private showcaseVehicleRig: VehicleRig | null = null;
  private showcaseMale: CharacterRig;
  private showcaseFemale: CharacterRig;

  // Active actors
  private playerVehicleRig: VehicleRig;
  private activeVehicleSpec: VehicleSpec = VEHICLES[0];
  private maleRig: CharacterRig;
  private femaleRig: CharacterRig;

  // Dynamic traffic, NPCs, police
  private traffic: TrafficUnit[] = [];
  private npcs: NpcUnit[] = [];
  private police: PoliceUnit[] = [];

  // Input state
  public input: InputState = {
    forward: false,
    backward: false,
    left: false,
    right: false,
    sprint: false,
    brake: false,
    wheelie: false,
  };

  // Gameplay state
  private mode: GameMode = 'showcase';
  private activeCharacter: ActiveCharacter = 'protagonist';
  private moneyDzd = 45000;
  private score = 0;
  private escapesCompleted = 0;
  private crimesCommitted = 0;
  private health = 100;
  private stamina = 100;
  private hunger = 82;
  private thirst = 78;
  private loveMeter = 60;
  private wantedLevel = 0;
  private escapeTimer = 0;
  private inVehicle = true;
  private fuel = 92;
  private knifeDrawn = false;
  private wheelieActive = false;

  // Eating & one-hand balance physics
  private eatingItem: FoodItem | null = null;
  private eatingRemaining = 0;
  private eatingDuration = 4.2;
  private balanceValue = 0;
  private balanceDriftVel = 0;

  // Positions
  private playerX = 96;
  private playerZ = 56;
  private playerHeading = -Math.PI * 0.72;
  private playerSpeed = 0;

  private vehX = 96;
  private vehZ = 56;
  private vehHeading = -Math.PI * 0.72;
  private vehSpeed = 0;

  private partnerX = 93;
  private partnerZ = 57;
  private partnerHeading = -Math.PI * 0.72;
  private partnerFollowing = true;

  // Prison timers (in seconds)
  private jailedMaleSeconds = 0;
  private jailedFemaleSeconds = 0;
  private lawyerRequiredPenalty = false;

  // Inventory
  private inventory = new Map<string, number>([
    ['karantika', 1],
    ['water_bottle', 1],
  ]);

  // Ephemeral UI banners
  private shoutBanner: string | null = null;
  private shoutTimer = 0;
  private shoutCooldown = 6;
  private toast: string | null = null;
  private toastTimer = 0;
  private camYawOffset = 0;

  constructor(
    container: HTMLElement,
    onSnapshot: (snap: HudSnapshot) => void,
    onArrestEvent: (jailed: ActiveCharacter, sentenceSec: number) => void,
  ) {
    this.container = container;
    this.onSnapshot = onSnapshot;
    this.onArrestEvent = onArrestEvent;

    // Software WebGL guard (affects rendering cost only, never scene content!)
    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const skyColor = new THREE.Color(0xc8dcf0);
    this.scene.background = skyColor;
    this.scene.fog = new THREE.FogExp2(0xd8c8b6, 0.0042);

    this.camera = new THREE.PerspectiveCamera(
      58,
      (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight),
      0.5,
      520,
    );

    // Studio environment map for PBR reflections on bikes & domes
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Warm Mediterranean sunlight + cool sky hemisphere fill
    this.hemiLight = new THREE.HemisphereLight(0xaad4f5, 0x8d7252, 0.72);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffe7c2, 1.85);
    this.sunLight.position.set(85, 110, 45);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.width = 1024;
    this.sunLight.shadow.mapSize.height = 1024;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 280;
    this.sunLight.shadow.camera.left = -95;
    this.sunLight.shadow.camera.right = 95;
    this.sunLight.shadow.camera.top = 95;
    this.sunLight.shadow.camera.bottom = -95;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight(0x7fb5e6, 0.55);
    this.rimLight.position.set(-60, 40, -100);
    this.scene.add(this.rimLight);

    // Build Algiers World
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.world = buildAlgiersWorld(this.scene, maxAniso);

    // Build Showcase turntable positioned overlooking Grande Poste & Maqam Echahid
    const podium = new THREE.Mesh(
      new THREE.CylinderGeometry(3.4, 3.8, 0.4, 36),
      new THREE.MeshStandardMaterial({ color: 0x162230, roughness: 0.35, metalness: 0.5 }),
    );
    podium.position.y = 0.2;
    const goldRing = new THREE.Mesh(
      new THREE.TorusGeometry(3.45, 0.06, 10, 48),
      new THREE.MeshStandardMaterial({ color: 0xe2b356, roughness: 0.25, metalness: 0.9 }),
    );
    goldRing.rotation.x = Math.PI / 2;
    goldRing.position.y = 0.41;
    this.showcaseGroup.add(podium, goldRing);
    this.showcaseGroup.position.set(14, 0.2, 6);
    this.scene.add(this.showcaseGroup);

    this.showcaseMale = buildCharacterMesh('protagonist');
    this.showcaseFemale = buildCharacterMesh('girlfriend');
    this.showcaseGroup.add(this.showcaseMale.group, this.showcaseFemale.group);
    this.rebuildShowcaseVehicle(this.activeVehicleSpec);

    // Build active gameplay actors
    this.playerVehicleRig = buildVehicleMesh(this.activeVehicleSpec, 'player');
    this.scene.add(this.playerVehicleRig.group);
    this.maleRig = buildCharacterMesh('protagonist');
    this.femaleRig = buildCharacterMesh('girlfriend');
    this.scene.add(this.maleRig.group, this.femaleRig.group);

    this.initTraffic();
    this.initNpcs();
    this.initPolice(2);

    this.syncActorsToShowcase(true);
    this.setTimeOfDay('sunset');

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.handleResize = this.handleResize.bind(this);
    this.handleKeyDown = this.handleKeyDown.bind(this);
    this.handleKeyUp = this.handleKeyUp.bind(this);
    this.handleContextLost = this.handleContextLost.bind(this);
    this.tick = this.tick.bind(this);

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);

    this.lastTime = performance.now();
    this.emitHud();
    this.frameId = requestAnimationFrame(this.tick);
  }

  private handleContextLost(e: Event) {
    e.preventDefault();
  }

  private handleResize() {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private handleKeyDown(e: KeyboardEvent) {
    if (document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'TEXTAREA') return;
    this.sound.unlock();
    const k = e.key.toLowerCase();
    if (k === 'w' || e.key === 'ArrowUp') this.input.forward = true;
    if (k === 's' || e.key === 'ArrowDown') this.input.backward = true;
    if (k === 'a' || e.key === 'ArrowLeft') this.input.left = true;
    if (k === 'd' || e.key === 'ArrowRight') this.input.right = true;
    if (e.key === 'Shift') this.input.sprint = true;
    if (k === ' ') {
      this.input.brake = true;
      this.input.wheelie = true;
    }
    if (k === 'e' && this.mode === 'playing') this.toggleVehicle();
    if (k === 'k' && this.mode === 'playing') this.toggleKnife();
    if (k === 'h' && this.mode === 'playing') this.sound.playHorn();
    if (k === 'f' && this.mode === 'playing') this.tryRobNearby();
    if (k === 'q' && this.mode === 'playing') this.useFirstFood();
  }

  private handleKeyUp(e: KeyboardEvent) {
    const k = e.key.toLowerCase();
    if (k === 'w' || e.key === 'ArrowUp') this.input.forward = false;
    if (k === 's' || e.key === 'ArrowDown') this.input.backward = false;
    if (k === 'a' || e.key === 'ArrowLeft') this.input.left = false;
    if (k === 'd' || e.key === 'ArrowRight') this.input.right = false;
    if (e.key === 'Shift') this.input.sprint = false;
    if (k === ' ') {
      this.input.brake = false;
      this.input.wheelie = false;
    }
  }

  public unlockAudio() {
    this.sound.unlock();
  }

  public toggleMute(): boolean {
    this.sound.setMuted(!this.sound.muted);
    this.emitHud();
    return this.sound.muted;
  }

  public setTimeOfDay(tod: TimeOfDay) {
    this.timeOfDay = tod;
    const { uTop, uHorizon, uSunDir } = this.world.skyUniforms;
    const fog = this.scene.fog as THREE.FogExp2;
    const dustMat = this.world.dustPoints.material as THREE.PointsMaterial;
    let lampGlow = 0;
    let headlightIntensity = 0;

    if (tod === 'day') {
      uTop.value.setHex(0x2f7bc4);
      uHorizon.value.setHex(0xdce8f2);
      uSunDir.value.set(0.55, 0.72, 0.42).normalize();
      (this.scene.background as THREE.Color).setHex(0xbfd8ee);
      fog.color.setHex(0xd4e2ee);
      fog.density = 0.0032;
      this.sunLight.color.setHex(0xfff4dc);
      this.sunLight.intensity = 2.1;
      this.sunLight.position.set(80, 120, 62);
      this.hemiLight.color.setHex(0xb8dcf7);
      this.hemiLight.groundColor.setHex(0x8d7252);
      this.hemiLight.intensity = 0.8;
      this.rimLight.color.setHex(0x8fc4f0);
      this.rimLight.intensity = 0.5;
      this.renderer.toneMappingExposure = 1.05;
      lampGlow = 0.0;
      headlightIntensity = 0.0;
      dustMat.opacity = 0.45;
    } else if (tod === 'sunset') {
      uTop.value.setHex(0x2d4a7a);
      uHorizon.value.setHex(0xf0b37e);
      uSunDir.value.set(0.72, 0.24, 0.55).normalize();
      (this.scene.background as THREE.Color).setHex(0xd9a882);
      fog.color.setHex(0xd9b89c);
      fog.density = 0.0042;
      this.sunLight.color.setHex(0xffcf8c);
      this.sunLight.intensity = 1.95;
      this.sunLight.position.set(110, 42, 82);
      this.hemiLight.color.setHex(0x8faed4);
      this.hemiLight.groundColor.setHex(0x7a593d);
      this.hemiLight.intensity = 0.65;
      this.rimLight.color.setHex(0xffb36b);
      this.rimLight.intensity = 0.55;
      this.renderer.toneMappingExposure = 1.12;
      lampGlow = 1.8;
      headlightIntensity = 4.0;
      dustMat.opacity = 0.6;
    } else {
      uTop.value.setHex(0x050b16);
      uHorizon.value.setHex(0x182840);
      uSunDir.value.set(-0.4, 0.6, -0.5).normalize();
      (this.scene.background as THREE.Color).setHex(0x0b1526);
      fog.color.setHex(0x0f1c2e);
      fog.density = 0.0055;
      this.sunLight.color.setHex(0x6f92c7);
      this.sunLight.intensity = 0.55;
      this.sunLight.position.set(-60, 90, -75);
      this.hemiLight.color.setHex(0x2c4870);
      this.hemiLight.groundColor.setHex(0x1c1a18);
      this.hemiLight.intensity = 0.38;
      this.rimLight.color.setHex(0xffb85c);
      this.rimLight.intensity = 0.4;
      this.renderer.toneMappingExposure = 1.18;
      lampGlow = 3.6;
      headlightIntensity = 16.0;
      dustMat.opacity = 0.22;
    }

    for (const bulb of this.world.lampBulbs) {
      bulb.emissiveIntensity = lampGlow;
    }
    if (this.playerVehicleRig?.headlight) {
      this.playerVehicleRig.headlight.intensity = headlightIntensity;
    }
    if (this.showcaseVehicleRig?.headlight) {
      this.showcaseVehicleRig.headlight.intensity = headlightIntensity;
    }
    this.emitHud();
  }

  private getCurrentHeadlightIntensity(): number {
    return this.timeOfDay === 'night' ? 16.0 : this.timeOfDay === 'sunset' ? 4.0 : 0.0;
  }

  private initTraffic() {
    const colors = [0xdc2626, 0xf8fafc, 0x2563eb, 0x64748b, 0xeab308, 0x16a34a];
    const baseSpec = VEHICLES.find((v) => v.kind === 'car') ?? VEHICLES[0];
    const routes: { axis: 'x' | 'z'; lanePos: number; dir: number; speed: number; pos: number }[] = [
      { axis: 'x', lanePos: -93, dir: 1, speed: 12, pos: -60 },
      { axis: 'x', lanePos: -87, dir: -1, speed: 14, pos: 50 },
      { axis: 'x', lanePos: 15, dir: 1, speed: 11, pos: -20 },
      { axis: 'x', lanePos: 21, dir: -1, speed: 10, pos: 65 },
      { axis: 'x', lanePos: 65, dir: 1, speed: 13, pos: -40 },
      { axis: 'z', lanePos: -3, dir: -1, speed: 12, pos: 40 },
      { axis: 'z', lanePos: 55, dir: 1, speed: 11, pos: -60 },
      { axis: 'z', lanePos: -59, dir: 1, speed: 10, pos: -20 },
    ];
    for (let i = 0; i < routes.length; i++) {
      const r = routes[i];
      const spec = { ...baseSpec, color: colors[i % colors.length] };
      const isTaxi = i === 4;
      const rig = buildVehicleMesh(spec, isTaxi ? 'taxi' : 'traffic');
      this.scene.add(rig.group);
      this.traffic.push({ rig, ...r });
    }
  }

  private initNpcs() {
    const spots: [number, number, Parameters<typeof buildCharacterMesh>[0]][] = [
      [10, 8, 'hijabi'], // Grande Poste
      [-10, 12, 'influencer'], // Grande Poste / Didouche Mourad
      [-28, 39, 'pizza'], // Pizza El Djabana vendor holding peel!
      [48, -32, 'karantika'], // Karantika seller at Gas station
      [-74, -18, 'traditional'], // Casbah traditional woman
      [-98, -50, 'dealer'], // Black market dealer in Casbah
      [26, -86, 'influencer'], // Corniche content creator
      [-18, -86, 'taxi'], // Taxi driver near Corniche/Center
      [84, 58, 'police'], // Police officer at Maqam Echahid
      [-32, -6, 'lawyer'], // Lawyer outside office!
      [-86, 98, 'judge'], // Judge near prison courthouse gate!
    ];
    for (const [x, z, role] of spots) {
      const rig = buildCharacterMesh(role);
      rig.group.position.set(x, getGroundHeight(x, z), z);
      this.scene.add(rig.group);
      this.npcs.push({
        rig,
        x,
        z,
        homeX: x,
        homeZ: z,
        angle: Math.random() * Math.PI * 2,
        walkTimer: 2 + Math.random() * 4,
        robbable: role !== 'judge' && role !== 'lawyer' && role !== 'police',
        robCooldown: 0,
      });
    }
  }

  private initPolice(count: number) {
    const carSpec = VEHICLES.find((v) => v.kind === 'car') ?? VEHICLES[0];
    for (let i = 0; i < count; i++) {
      const rig = buildVehicleMesh(carSpec, 'police');
      rig.group.visible = false;
      this.scene.add(rig.group);
      this.police.push({
        rig,
        x: 112 + i * 10,
        z: 74 + i * 8,
        heading: -Math.PI * 0.72,
        speed: 0,
        flashPhase: i * 1.6,
      });
    }
  }

  private rebuildShowcaseVehicle(spec: VehicleSpec) {
    if (this.showcaseVehicleRig) {
      this.showcaseGroup.remove(this.showcaseVehicleRig.group);
    }
    this.showcaseVehicleRig = buildVehicleMesh(spec, 'player');
    this.showcaseVehicleRig.group.position.y = 0.4;
    if (this.showcaseVehicleRig.headlight) {
      this.showcaseVehicleRig.headlight.intensity = this.getCurrentHeadlightIntensity();
    }
    this.showcaseGroup.add(this.showcaseVehicleRig.group);

    // Pose protagonist & Kiraki TOGETHER on the current bike/car with natural bent elbows & knees!
    if (this.showcaseVehicleRig.isBike) {
      this.showcaseMale.group.position.copy(this.showcaseVehicleRig.seatOffset).add(new THREE.Vector3(0, -0.35, 0.08));
      this.showcaseMale.group.rotation.set(0.08, 0, 0);
      this.showcaseMale.leftLeg.rotation.x = -1.02;
      this.showcaseMale.rightLeg.rotation.x = -1.02;
      this.showcaseMale.leftShin.rotation.x = 1.15;
      this.showcaseMale.rightShin.rotation.x = 1.15;
      this.showcaseMale.leftArm.rotation.x = -0.68;
      this.showcaseMale.rightArm.rotation.x = -0.68;
      this.showcaseMale.leftForearm.rotation.x = -0.5;
      this.showcaseMale.rightForearm.rotation.x = -0.5;
      this.showcaseMale.knifeMesh.visible = true;

      this.showcaseFemale.group.position.copy(this.showcaseVehicleRig.passengerOffset).add(new THREE.Vector3(0, -0.32, 0));
      this.showcaseFemale.group.rotation.set(0.06, 0, 0);
      this.showcaseFemale.leftLeg.rotation.x = -0.95;
      this.showcaseFemale.rightLeg.rotation.x = -0.95;
      this.showcaseFemale.leftShin.rotation.x = 1.08;
      this.showcaseFemale.rightShin.rotation.x = 1.08;
      this.showcaseFemale.leftArm.rotation.x = -0.45;
      this.showcaseFemale.rightArm.rotation.x = -0.45;
      this.showcaseFemale.leftForearm.rotation.x = -0.62;
      this.showcaseFemale.rightForearm.rotation.x = -0.62;
    } else {
      // Standing stylishly beside / leaning on the owned car together!
      this.showcaseMale.group.position.set(1.55, 0.4, 0.4);
      this.showcaseMale.group.rotation.set(0, 0.35, 0);
      this.showcaseMale.leftLeg.rotation.x = -0.05;
      this.showcaseMale.rightLeg.rotation.x = 0.05;
      this.showcaseMale.leftShin.rotation.x = 0.05;
      this.showcaseMale.rightShin.rotation.x = 0;
      this.showcaseMale.leftArm.rotation.x = -0.1;
      this.showcaseMale.rightArm.rotation.x = -0.25;
      this.showcaseMale.leftForearm.rotation.x = -0.22;
      this.showcaseMale.rightForearm.rotation.x = -0.65;
      this.showcaseMale.knifeMesh.visible = true;

      this.showcaseFemale.group.position.set(-1.55, 0.4, 0.3);
      this.showcaseFemale.group.rotation.set(0, -0.35, 0);
      this.showcaseFemale.leftLeg.rotation.x = 0;
      this.showcaseFemale.rightLeg.rotation.x = -0.04;
      this.showcaseFemale.leftShin.rotation.x = 0;
      this.showcaseFemale.rightShin.rotation.x = 0.06;
      this.showcaseFemale.leftArm.rotation.x = -0.12;
      this.showcaseFemale.rightArm.rotation.x = -0.08;
      this.showcaseFemale.leftForearm.rotation.x = -0.3;
      this.showcaseFemale.rightForearm.rotation.x = -0.22;
    }
  }

  private syncActorsToShowcase(isShowcase: boolean) {
    this.showcaseGroup.visible = isShowcase;
    this.playerVehicleRig.group.visible = !isShowcase;
    this.maleRig.group.visible = !isShowcase;
    this.femaleRig.group.visible = !isShowcase;
  }

  public startGameEscape() {
    this.sound.unlock();
    this.mode = 'playing';
    this.activeCharacter = 'protagonist';
    this.inVehicle = true;
    this.vehX = 96;
    this.vehZ = 52;
    this.vehHeading = -Math.PI * 0.78;
    this.vehSpeed = 12;
    this.playerX = this.vehX;
    this.playerZ = this.vehZ;
    this.playerHeading = this.vehHeading;
    this.partnerX = this.vehX;
    this.partnerZ = this.vehZ;
    this.partnerFollowing = true;
    this.wantedLevel = 2;
    this.escapeTimer = 28;
    this.health = 100;
    this.stamina = 100;
    this.fuel = Math.max(this.fuel, 85);
    this.syncActorsToShowcase(false);

    // Spawn pursuing police behind Maqam Echahid!
    this.police.forEach((p, idx) => {
      p.x = 112 + idx * 8;
      p.z = 72 + idx * 6;
      p.heading = -Math.PI * 0.78;
      p.speed = 15;
      p.rig.group.visible = true;
    });
    this.showToast('بداية الهروب الأسطوري من مقام الشهيد! اهرب من الشرطة نحو وسط العاصمة!');
    this.emitHud();
  }

  public returnToShowcase() {
    this.mode = 'showcase';
    this.syncActorsToShowcase(true);
    this.rebuildShowcaseVehicle(this.activeVehicleSpec);
    this.emitHud();
  }

  public applyCloudProfile(data: {
    moneyDzd: number;
    loveMeter: number;
    activeVehicleId: string;
    escapesCompleted: number;
    crimesCommitted: number;
  }) {
    this.moneyDzd = data.moneyDzd;
    this.loveMeter = data.loveMeter;
    this.escapesCompleted = data.escapesCompleted;
    this.crimesCommitted = data.crimesCommitted;
    this.equipVehicle(data.activeVehicleId, true);
    this.emitHud();
  }

  public equipVehicle(vehicleId: string, silent = false) {
    const spec = VEHICLES.find((v) => v.id === vehicleId) ?? VEHICLES[0];
    this.activeVehicleSpec = spec;
    this.scene.remove(this.playerVehicleRig.group);
    this.playerVehicleRig = buildVehicleMesh(spec, 'player');
    this.playerVehicleRig.group.visible = this.mode === 'playing';
    this.playerVehicleRig.group.position.set(this.vehX, getGroundHeight(this.vehX, this.vehZ), this.vehZ);
    this.playerVehicleRig.group.rotation.y = this.vehHeading;
    if (this.playerVehicleRig.headlight) {
      this.playerVehicleRig.headlight.intensity = this.getCurrentHeadlightIntensity();
    }
    this.scene.add(this.playerVehicleRig.group);
    this.rebuildShowcaseVehicle(spec);
    if (!silent) {
      this.sound.playCash();
      this.showToast(`تم تجهيز: ${spec.name}`);
    }
    this.emitHud();
  }

  public spendMoney(amount: number): boolean {
    if (this.moneyDzd < amount) {
      this.showToast('الرصيد بالدينار الجزائري غير كافٍ!');
      return false;
    }
    this.moneyDzd -= amount;
    this.sound.playCash();
    this.emitHud();
    return true;
  }

  public addMoney(amount: number) {
    this.moneyDzd += amount;
    this.emitHud();
  }

  public refuel() {
    if (!this.spendMoney(800)) return;
    this.fuel = 100;
    this.showToast('تم ملء الخزان بالوقود!');
    this.emitHud();
  }

  public buyFood(itemId: string) {
    const item = FOOD_ITEMS.find((f) => f.id === itemId);
    if (!item) return;
    if (!this.spendMoney(item.priceDzd)) return;
    this.inventory.set(item.id, (this.inventory.get(item.id) ?? 0) + 1);
    this.showToast(`تم شراء ${item.name}`);
    this.emitHud();
  }

  public consumeOrGiftFood(itemId: string, giftToPartner = false) {
    const count = this.inventory.get(itemId) ?? 0;
    if (count <= 0) {
      this.showToast('لا تملك هذا العنصر بعد.');
      return;
    }
    const item = FOOD_ITEMS.find((f) => f.id === itemId);
    if (!item) return;

    if (item.isGoffa) {
      this.deliverGoffaToPrison();
      return;
    }

    if (giftToPartner) {
      this.inventory.set(itemId, count - 1);
      this.loveMeter = Math.min(100, this.loveMeter + item.loveBonus);
      this.score += item.loveBonus * 10;
      this.sound.playLove();
      this.showToast(`أعطيت ${item.name} لكيراكي! مؤشر الحب +${item.loveBonus}%`);
      this.emitHud();
      return;
    }

    this.inventory.set(itemId, count - 1);
    this.eatingItem = item;
    this.eatingDuration = 4.5;
    this.eatingRemaining = this.eatingDuration;
    this.sound.playEat();
    const msg =
      this.inVehicle && this.playerVehicleRig.isBike
        ? `تأكل ${item.name} بيد واحدة! حافظ على توازن الدراجة!`
        : `تتناول ${item.name}... بالصحة والهناء!`;
    this.showToast(msg);
    this.emitHud();
  }

  public useFirstFood() {
    for (const [id, cnt] of this.inventory.entries()) {
      if (cnt > 0 && id !== 'qoffa_basket') {
        this.consumeOrGiftFood(id, false);
        return;
      }
    }
    this.showToast('حقيبتك فارغة — اشترِ طعاماً من محطة الوقود أو بيتزا الجبانة.');
  }

  public deliverGoffaToPrison() {
    const count = this.inventory.get('qoffa_basket') ?? 0;
    if (count <= 0) {
      this.showToast('اشترِ القفة أولاً من محطة الوقود (2500 دج)!');
      return;
    }
    if (this.jailedMaleSeconds <= 0 && this.jailedFemaleSeconds <= 0) {
      this.showToast('لا يوجد أحد في السجن حالياً.');
      return;
    }
    this.inventory.set('qoffa_basket', count - 1);
    this.loveMeter = Math.min(100, this.loveMeter + 35);
    this.health = Math.min(100, this.health + 25);
    this.hunger = Math.min(100, this.hunger + 30);
    this.thirst = Math.min(100, this.thirst + 30);
    // Delivering Qoffa cuts remaining sentence in half!
    if (this.jailedMaleSeconds > 0) this.jailedMaleSeconds = Math.max(30, Math.floor(this.jailedMaleSeconds * 0.5));
    if (this.jailedFemaleSeconds > 0) this.jailedFemaleSeconds = Math.max(30, Math.floor(this.jailedFemaleSeconds * 0.5));
    this.score += 400;
    this.sound.playLove();
    this.showToast('تم تسليم القفة! ارتفع الحب +35% وانخفضت مدة السجن للنصف!');
    this.emitHud();
  }

  public payLawyerBail(bailAmount: number): boolean {
    if (this.jailedMaleSeconds <= 0 && this.jailedFemaleSeconds <= 0) {
      this.showToast('كلاكما حران طليقان حالياً!');
      return false;
    }
    if (!this.spendMoney(bailAmount)) return false;
    this.jailedMaleSeconds = 0;
    this.jailedFemaleSeconds = 0;
    this.lawyerRequiredPenalty = false;
    this.wantedLevel = 0;
    this.police.forEach((p) => (p.rig.group.visible = false));
    this.partnerFollowing = true;
    this.score += 300;
    this.showToast('الأستاذ بن علي أخرج الشريك بكفالة! أصبحتما معاً من جديد.');
    this.emitHud();
    return true;
  }

  public toggleVehicle() {
    if (this.inVehicle) {
      this.inVehicle = false;
      this.playerX = this.vehX + Math.cos(this.vehHeading) * 1.9;
      this.playerZ = this.vehZ - Math.sin(this.vehHeading) * 1.9;
      this.playerHeading = this.vehHeading;
      this.playerSpeed = 0;
      this.wheelieActive = false;
      this.showToast('نزلت من المركبة.');
    } else {
      const dist = Math.hypot(this.playerX - this.vehX, this.playerZ - this.vehZ);
      if (dist < 6.5) {
        this.inVehicle = true;
        this.showToast(`ركبت ${this.activeVehicleSpec.name}.`);
      } else {
        this.showToast('اقترب من دراجتك أو سيارتك للركوب.');
      }
    }
    this.emitHud();
  }

  public toggleKnife() {
    this.knifeDrawn = !this.knifeDrawn;
    this.sound.playKnifeFlick();
    this.showToast(this.knifeDrawn ? 'أخرجت السكين المطوي!' : 'طويت السكين.');
    this.emitHud();
  }

  public switchCharacter() {
    const next: ActiveCharacter = this.activeCharacter === 'protagonist' ? 'girlfriend' : 'protagonist';
    if (next === 'protagonist' && this.jailedMaleSeconds > 0) {
      this.showToast('الشاب في السجن حالياً! أكمل المهمة بكيراكي لإخراجه.');
      return;
    }
    if (next === 'girlfriend' && this.jailedFemaleSeconds > 0) {
      this.showToast('كيراكي في السجن حالياً! أكمل المهمة بالبطل لإخراجها.');
      return;
    }
    // Swap positions seamlessly
    const tmpX = this.playerX;
    const tmpZ = this.playerZ;
    this.playerX = this.partnerX;
    this.playerZ = this.partnerZ;
    this.partnerX = tmpX;
    this.partnerZ = tmpZ;
    this.activeCharacter = next;
    this.sound.playSwitch();
    this.showToast(next === 'girlfriend' ? 'أنت تلعب الآن بحبيبته: كيراكي' : 'أنت تلعب الآن بالبطل المقنع');
    this.emitHud();
  }

  public callGirlfriend() {
    if (this.jailedFemaleSeconds > 0) {
      this.showToast('كيراكي محتجزة في السجن! خذ لها القفة أو اذهب للمحامي.');
      return;
    }
    this.partnerFollowing = true;
    this.partnerX = this.playerX + 3.2;
    this.partnerZ = this.playerZ + 2.4;
    this.sound.playLove();
    this.showToast('كيراكي: راني جاية عندك دك!');
    this.emitHud();
  }

  public callTaxiTo(landmarkId: LandmarkId) {
    const lm = LANDMARKS.find((l) => l.id === landmarkId);
    if (!lm) return;
    if (!this.spendMoney(500)) return;
    this.vehX = lm.x + 4;
    this.vehZ = lm.z + 6;
    this.playerX = this.vehX;
    this.playerZ = this.vehZ;
    this.partnerX = this.vehX - 2;
    this.partnerZ = this.vehZ;
    this.vehSpeed = 0;
    this.playerSpeed = 0;
    this.sound.playHorn();
    this.showToast(`سائق التاكسي: وصلنا لـ ${lm.name}! 500 دج بصحتك.`);
    this.emitHud();
  }

  public tryRobNearby() {
    let bestNpc: NpcUnit | null = null;
    let bestDist = 7.5;
    for (const npc of this.npcs) {
      if (npc.robCooldown > 0) continue;
      const d = Math.hypot(npc.x - this.playerX, npc.z - this.playerZ);
      if (d < bestDist) {
        bestDist = d;
        bestNpc = npc;
      }
    }
    if (!bestNpc) {
      this.showToast('اقترب من أحد المارة لتنفيذ العملية (أو اضغط على F).');
      return;
    }
    const loot = 1800 + Math.floor(Math.random() * 3200);
    this.moneyDzd += loot;
    this.score += 180;
    this.crimesCommitted += 1;
    bestNpc.robCooldown = 40;
    this.knifeDrawn = true;
    this.sound.playKnifeFlick();
    this.wantedLevel = Math.min(3, this.wantedLevel + 1);
    this.escapeTimer = 35;

    // Activate police chase!
    this.police.forEach((p, idx) => {
      if (!p.rig.group.visible) {
        p.x = this.playerX + (idx === 0 ? 38 : -36);
        p.z = this.playerZ + (idx === 0 ? 28 : -30);
        p.speed = 13;
        p.rig.group.visible = true;
      }
    });
    this.showToast(`حصلت على ${loot.toLocaleString('ar-DZ')} دج! المواطن اتصل بالشرطة — اهرب!`);
    this.emitHud();
  }

  public triggerArrest(skipToLawyerPenalty = false) {
    const sentence = skipToLawyerPenalty ? 1200 : PRISON_DEFAULT_SECONDS + Math.floor(Math.random() * 240);
    const arrested = this.activeCharacter;
    if (arrested === 'protagonist') {
      this.jailedMaleSeconds = sentence;
      this.activeCharacter = 'girlfriend';
    } else {
      this.jailedFemaleSeconds = sentence;
      this.activeCharacter = 'protagonist';
    }
    this.lawyerRequiredPenalty = true;
    this.wantedLevel = 0;
    this.escapeTimer = 0;
    this.health = 80;
    this.police.forEach((p) => (p.rig.group.visible = false));
    this.partnerFollowing = false;

    // Spawn free partner outside prison gate so player can continue missions!
    this.playerX = -92;
    this.playerZ = 104;
    this.vehX = -86;
    this.vehZ = 104;
    this.vehSpeed = 0;
    this.playerSpeed = 0;
    this.sound.playBusted();
    this.onArrestEvent(arrested, sentence);
    this.emitHud();
  }

  public showToast(msg: string) {
    this.toast = msg;
    this.toastTimer = 3.8;
  }

  public getNearestLandmark(): Landmark {
    let best = LANDMARKS[0];
    let bestD = Infinity;
    for (const lm of LANDMARKS) {
      const d = Math.hypot(this.playerX - lm.x, this.playerZ - lm.z);
      if (d < bestD) {
        bestD = d;
        best = lm;
      }
    }
    return best;
  }

  public getNearbyPrompt(): NearbyPrompt | null {
    for (const lm of LANDMARKS) {
      if (!lm.actionLabel) continue;
      const d = Math.hypot(this.playerX - lm.x, this.playerZ - lm.z);
      if (d < lm.radius + 3.5) {
        return {
          type: 'landmark',
          id: lm.id,
          label: lm.name,
          sublabel: lm.actionLabel,
        };
      }
    }
    for (let i = 0; i < this.npcs.length; i++) {
      const n = this.npcs[i];
      const d = Math.hypot(this.playerX - n.x, this.playerZ - n.z);
      if (d < 6.5) {
        return {
          type: 'npc',
          id: String(i),
          label: 'مواطن في الشارع',
          sublabel: 'تحدث بالذكاء الاصطناعي · أو اضغط F',
        };
      }
    }
    return null;
  }

  private resolveCollisions(nx: number, nz: number, radius: number): { x: number; z: number; hit: boolean } {
    let x = THREE.MathUtils.clamp(nx, -WORLD_HALF_SIZE + 8, WORLD_HALF_SIZE - 8);
    let z = THREE.MathUtils.clamp(nz, -98.5, WORLD_HALF_SIZE - 8); // stay south of Mediterranean seawall
    let hit = false;
    for (const b of this.world.colliders) {
      if (x + radius > b.minX && x - radius < b.maxX && z + radius > b.minZ && z - radius < b.maxZ) {
        const dl = Math.abs(x + radius - b.minX);
        const dr = Math.abs(b.maxX - (x - radius));
        const dt = Math.abs(z + radius - b.minZ);
        const db = Math.abs(b.maxZ - (z - radius));
        const m = Math.min(dl, dr, dt, db);
        if (m === dl) x = b.minX - radius;
        else if (m === dr) x = b.maxX + radius;
        else if (m === dt) z = b.minZ - radius;
        else z = b.maxZ + radius;
        hit = true;
      }
    }
    return { x, z, hit };
  }

  private updateShowcase(dt: number) {
    this.showcaseGroup.rotation.y += dt * 0.22;
    const isWide = this.camera.aspect >= 1.25;
    const distZ = isWide ? 11.4 : 13.6;
    const targetPos = _camTarget.set(14, isWide ? 2.45 : 2.9, distZ);
    this.camera.position.lerp(targetPos, 1 - Math.exp(-3.5 * dt));
    _lookTarget.set(14, 1.48, 6);
    this.camera.lookAt(_lookTarget);
  }

  private updateGameplay(dt: number) {
    // Survival decay (gentle so player enjoys exploring!)
    this.hunger = Math.max(0, this.hunger - dt * 0.26);
    this.thirst = Math.max(0, this.thirst - dt * 0.34);
    if (this.hunger <= 5 || this.thirst <= 5) {
      this.health = Math.max(0, this.health - dt * 0.65);
    }

    // Prison timers tick down in real time
    if (this.jailedMaleSeconds > 0) this.jailedMaleSeconds = Math.max(0, this.jailedMaleSeconds - dt);
    if (this.jailedFemaleSeconds > 0) this.jailedFemaleSeconds = Math.max(0, this.jailedFemaleSeconds - dt);

    // Pizza vendor shouts near بيتزا الجبانة!
    this.shoutCooldown -= dt;
    const distPizza = Math.hypot(this.playerX - -34, this.playerZ - 36);
    if (distPizza < 28 && this.shoutCooldown <= 0) {
      this.shoutBanner = PIZZA_SHOUTS[Math.floor(Math.random() * PIZZA_SHOUTS.length)];
      this.shoutTimer = 4.2;
      this.shoutCooldown = 11;
    }
    if (this.shoutTimer > 0) {
      this.shoutTimer -= dt;
      if (this.shoutTimer <= 0) this.shoutBanner = null;
    }
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toast = null;
    }

    // Active eating timer & balance wobble while driving one-handed
    if (this.eatingItem) {
      this.eatingRemaining -= dt;
      if (this.eatingRemaining <= 0) {
        this.hunger = Math.min(100, this.hunger + this.eatingItem.hunger);
        this.thirst = Math.min(100, this.thirst + this.eatingItem.thirst);
        this.health = Math.min(100, this.health + this.eatingItem.health);
        this.score += 40;
        this.eatingItem = null;
        this.balanceValue = 0;
        this.balanceDriftVel = 0;
        this.showToast('أتممت وجبتك بنجاح!');
      }
    }

    const activeRig = this.activeCharacter === 'protagonist' ? this.maleRig : this.femaleRig;
    const partnerRig = this.activeCharacter === 'protagonist' ? this.femaleRig : this.maleRig;

    if (this.inVehicle) {
      const spec = this.activeVehicleSpec;
      const fuelFactor = this.fuel > 0 ? 1 : 0.35;
      const throttle = (this.input.forward ? 1 : 0) - (this.input.backward ? 0.7 : 0);
      if (throttle > 0) {
        this.vehSpeed += spec.accel * fuelFactor * dt;
        this.fuel = Math.max(0, this.fuel - dt * 0.45);
      } else if (throttle < 0) {
        this.vehSpeed -= spec.accel * 0.9 * dt;
      } else {
        this.vehSpeed *= Math.exp(-2.2 * dt);
      }
      if (this.input.brake && !this.playerVehicleRig.isBike) {
        this.vehSpeed *= Math.exp(-5.0 * dt);
      }
      this.vehSpeed = THREE.MathUtils.clamp(this.vehSpeed, -spec.maxSpeed * 0.35, spec.maxSpeed * fuelFactor);

      const steerInput = (this.input.left ? 1 : 0) - (this.input.right ? 1 : 0);
      const speedTurnFactor = Math.min(1, Math.abs(this.vehSpeed) / 7);
      if (Math.abs(this.vehSpeed) > 0.4) {
        const dirSign = this.vehSpeed >= 0 ? 1 : -1;
        this.vehHeading += steerInput * spec.handling * speedTurnFactor * dirSign * dt;
      }

      // One-handed eating / wheelie BALANCE PHYSICS on motorcycles & scooters!
      const isBike = this.playerVehicleRig.isBike;
      this.wheelieActive = isBike && this.input.wheelie && this.vehSpeed > 8;
      if (isBike && (this.eatingItem || this.wheelieActive) && Math.abs(this.vehSpeed) > 5) {
        const instability = (1.25 - spec.balanceStability) * (this.wheelieActive ? 1.55 : 1.0);
        this.balanceDriftVel += (Math.sin(this.clockElapsed * 3.1) * 0.85 + (Math.random() - 0.5) * 0.9) * instability * dt;
        this.balanceDriftVel -= steerInput * 2.1 * dt;
        this.balanceDriftVel *= Math.exp(-1.4 * dt);
        this.balanceValue += this.balanceDriftVel * dt;

        if (Math.abs(this.balanceValue) >= 1.0) {
          // Wipeout! Fell off bike!
          this.inVehicle = false;
          this.playerX = this.vehX + 1.8;
          this.playerZ = this.vehZ + 1.2;
          this.vehSpeed = 0;
          this.health = Math.max(10, this.health - 12);
          this.balanceValue = 0;
          this.balanceDriftVel = 0;
          this.eatingItem = null;
          this.wheelieActive = false;
          this.sound.playCrash();
          this.showToast('فقدت توازنك وسقطت من الدراجة!');
        }
      } else {
        this.balanceValue = THREE.MathUtils.damp(this.balanceValue, 0, 5, dt);
        this.balanceDriftVel = 0;
      }

      const nx = this.vehX + Math.sin(this.vehHeading) * this.vehSpeed * dt;
      const nz = this.vehZ + Math.cos(this.vehHeading) * this.vehSpeed * dt;
      const res = this.resolveCollisions(nx, nz, isBike ? 0.95 : 1.55);
      if (res.hit && Math.abs(this.vehSpeed) > 8) {
        this.vehSpeed *= -0.2;
        this.health = Math.max(5, this.health - 4);
        this.sound.playCrash();
      }
      this.vehX = res.x;
      this.vehZ = res.z;
      this.playerX = this.vehX;
      this.playerZ = this.vehZ;
      this.playerHeading = this.vehHeading;
      this.partnerX = this.vehX;
      this.partnerZ = this.vehZ;

      const vy = getGroundHeight(this.vehX, this.vehZ);
      this.playerVehicleRig.group.position.set(this.vehX, vy, this.vehZ);
      this.playerVehicleRig.group.rotation.y = this.vehHeading;

      // Lean & wheelie tilt!
      const targetLean = isBike
        ? -steerInput * 0.28 * speedTurnFactor + this.balanceValue * 0.42
        : -steerInput * 0.04 * speedTurnFactor;
      const targetPitch = this.wheelieActive ? -0.32 : 0;
      this.playerVehicleRig.bodyTilt.rotation.z = THREE.MathUtils.damp(this.playerVehicleRig.bodyTilt.rotation.z, targetLean, 9, dt);
      this.playerVehicleRig.bodyTilt.rotation.x = THREE.MathUtils.damp(this.playerVehicleRig.bodyTilt.rotation.x, targetPitch, 8, dt);

      // Spin wheels
      const wheelRot = this.vehSpeed * dt * 2.1;
      for (const w of this.playerVehicleRig.wheels) w.rotation.x += wheelRot;

      // Position active rider on vehicle
      activeRig.group.visible = !isBike ? false : true;
      if (isBike) {
        _vec3.copy(this.playerVehicleRig.seatOffset);
        _vec3.applyEuler(new THREE.Euler(targetPitch, this.vehHeading, targetLean, 'YXZ'));
        activeRig.group.position.set(this.vehX + _vec3.x, vy + _vec3.y - 0.65, this.vehZ + _vec3.z);
        activeRig.group.rotation.set(targetPitch * 0.6 + 0.08, this.vehHeading, targetLean * 0.65);
        activeRig.leftLeg.rotation.x = -1.0;
        activeRig.rightLeg.rotation.x = -1.0;
        activeRig.leftShin.rotation.x = 1.15;
        activeRig.rightShin.rotation.x = 1.15;
        activeRig.rightArm.rotation.x = -0.68; // steering hand!
        activeRig.rightForearm.rotation.x = -0.5;
        // LEFT arm lifts food to mouth with natural elbow bend while driving one-handed!
        if (this.eatingItem) {
          activeRig.leftArm.rotation.x = -0.75;
          activeRig.leftForearm.rotation.x = -1.35 + Math.sin(this.clockElapsed * 6) * 0.16;
        } else {
          activeRig.leftArm.rotation.x = -0.68;
          activeRig.leftForearm.rotation.x = -0.5;
        }
      }

      // Partner rides on passenger seat if free!
      const partnerFree =
        this.activeCharacter === 'protagonist' ? this.jailedFemaleSeconds <= 0 : this.jailedMaleSeconds <= 0;
      partnerRig.group.visible = isBike && this.partnerFollowing && partnerFree;
      if (partnerRig.group.visible) {
        _vec3.copy(this.playerVehicleRig.passengerOffset);
        _vec3.applyEuler(new THREE.Euler(targetPitch, this.vehHeading, targetLean, 'YXZ'));
        partnerRig.group.position.set(this.vehX + _vec3.x, vy + _vec3.y - 0.65, this.vehZ + _vec3.z);
        partnerRig.group.rotation.set(targetPitch * 0.6 + 0.06, this.vehHeading, targetLean * 0.65);
        partnerRig.leftLeg.rotation.x = -0.95;
        partnerRig.rightLeg.rotation.x = -0.95;
        partnerRig.leftShin.rotation.x = 1.08;
        partnerRig.rightShin.rotation.x = 1.08;
        partnerRig.leftArm.rotation.x = -0.45;
        partnerRig.rightArm.rotation.x = -0.45;
        partnerRig.leftForearm.rotation.x = -0.62;
        partnerRig.rightForearm.rotation.x = -0.62;
      }

      // Smooth chase camera with FOV kick!
      const targetFov = 58 + (Math.abs(this.vehSpeed) / Math.max(20, spec.maxSpeed)) * 12;
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 4, dt);
      this.camera.updateProjectionMatrix();

      const camDist = isBike ? 7.4 : 9.2;
      const camH = isBike ? 3.5 : 4.2;
      _camTarget.set(
        this.vehX - Math.sin(this.vehHeading + this.camYawOffset) * camDist,
        vy + camH,
        this.vehZ - Math.cos(this.vehHeading + this.camYawOffset) * camDist,
      );
      this.camera.position.lerp(_camTarget, 1 - Math.exp(-6.5 * dt));
      _lookTarget.set(
        this.vehX + Math.sin(this.vehHeading) * 3.5,
        vy + 1.45,
        this.vehZ + Math.cos(this.vehHeading) * 3.5,
      );
      this.camera.lookAt(_lookTarget);
    } else {
      // On-foot open world movement
      const walkSpeed = this.input.sprint ? 10.5 : 6.2;
      const move = (this.input.forward ? 1 : 0) - (this.input.backward ? 0.65 : 0);
      const turn = (this.input.left ? 1 : 0) - (this.input.right ? 1 : 0);
      this.playerHeading += turn * 2.6 * dt;
      this.playerSpeed = move * walkSpeed;
      if (this.input.sprint && Math.abs(move) > 0) this.stamina = Math.max(0, this.stamina - dt * 12);
      else this.stamina = Math.min(100, this.stamina + dt * 9);

      const nx = this.playerX + Math.sin(this.playerHeading) * this.playerSpeed * dt;
      const nz = this.playerZ + Math.cos(this.playerHeading) * this.playerSpeed * dt;
      const res = this.resolveCollisions(nx, nz, 0.55);
      this.playerX = res.x;
      this.playerZ = res.z;

      const py = getGroundHeight(this.playerX, this.playerZ);
      activeRig.group.visible = true;
      activeRig.group.position.set(this.playerX, py, this.playerZ);
      activeRig.group.rotation.set(0, this.playerHeading, 0);

      const swing = Math.abs(this.playerSpeed) > 0.2 ? Math.sin(this.clockElapsed * 10) * 0.55 : 0;
      activeRig.leftLeg.rotation.x = swing;
      activeRig.rightLeg.rotation.x = -swing;
      activeRig.leftShin.rotation.x = Math.max(0, -swing) * 0.7;
      activeRig.rightShin.rotation.x = Math.max(0, swing) * 0.7;
      if (this.eatingItem) {
        activeRig.leftArm.rotation.x = -0.75;
        activeRig.leftForearm.rotation.x = -1.35 + Math.sin(this.clockElapsed * 6) * 0.14;
      } else {
        activeRig.leftArm.rotation.x = -swing * 0.65;
        activeRig.leftForearm.rotation.x = -0.18;
      }
      if (this.knifeDrawn) {
        activeRig.rightArm.rotation.x = -0.35;
        activeRig.rightForearm.rotation.x = -0.78;
      } else {
        activeRig.rightArm.rotation.x = swing * 0.65;
        activeRig.rightForearm.rotation.x = -0.18;
      }

      // Partner walks beside you when free
      const partnerFree =
        this.activeCharacter === 'protagonist' ? this.jailedFemaleSeconds <= 0 : this.jailedMaleSeconds <= 0;
      partnerRig.group.visible = partnerFree;
      if (partnerFree) {
        const dx = this.playerX - 1.8 - this.partnerX;
        const dz = this.playerZ - 1.5 - this.partnerZ;
        const dist = Math.hypot(dx, dz);
        if (this.partnerFollowing && dist > 1.2) {
          const ps = Math.min(dist, 6.2 * dt);
          this.partnerX += (dx / dist) * ps;
          this.partnerZ += (dz / dist) * ps;
          this.partnerHeading = Math.atan2(dx, dz);
          const pSwing = Math.sin(this.clockElapsed * 9) * 0.45;
          partnerRig.leftLeg.rotation.x = pSwing;
          partnerRig.rightLeg.rotation.x = -pSwing;
          partnerRig.leftShin.rotation.x = Math.max(0, -pSwing) * 0.65;
          partnerRig.rightShin.rotation.x = Math.max(0, pSwing) * 0.65;
          partnerRig.leftArm.rotation.x = -pSwing * 0.5;
          partnerRig.rightArm.rotation.x = pSwing * 0.5;
          partnerRig.leftForearm.rotation.x = -0.18;
          partnerRig.rightForearm.rotation.x = -0.18;
        } else {
          partnerRig.leftLeg.rotation.x = 0;
          partnerRig.rightLeg.rotation.x = 0;
          partnerRig.leftShin.rotation.x = 0;
          partnerRig.rightShin.rotation.x = 0;
          partnerRig.leftArm.rotation.x = -0.05;
          partnerRig.rightArm.rotation.x = -0.05;
          partnerRig.leftForearm.rotation.x = -0.16;
          partnerRig.rightForearm.rotation.x = -0.16;
        }
        partnerRig.group.position.set(this.partnerX, getGroundHeight(this.partnerX, this.partnerZ), this.partnerZ);
        partnerRig.group.rotation.set(0, this.partnerHeading, 0);
      }

      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 58, 5, dt);
      this.camera.updateProjectionMatrix();
      _camTarget.set(
        this.playerX - Math.sin(this.playerHeading) * 6.2,
        py + 3.0,
        this.playerZ - Math.cos(this.playerHeading) * 6.2,
      );
      this.camera.position.lerp(_camTarget, 1 - Math.exp(-7 * dt));
      _lookTarget.set(this.playerX, py + 1.4, this.playerZ);
      this.camera.lookAt(_lookTarget);
    }

    // Show knife & food meshes cleanly
    activeRig.knifeMesh.visible = this.knifeDrawn && !this.eatingItem;
    activeRig.foodMesh.visible = Boolean(this.eatingItem);
    if (this.eatingItem) {
      activeRig.foodMat.color.setHex(this.eatingItem.handColor);
    }

    // Update traffic cars
    for (const t of this.traffic) {
      t.pos += t.dir * t.speed * dt;
      if (t.pos > 118) t.pos = -118;
      if (t.pos < -118) t.pos = 118;
      const tx = t.axis === 'x' ? t.pos : t.lanePos;
      const tz = t.axis === 'x' ? t.lanePos : t.pos;
      t.rig.group.position.set(tx, getGroundHeight(tx, tz), tz);
      t.rig.group.rotation.y = t.axis === 'x' ? (t.dir > 0 ? Math.PI / 2 : -Math.PI / 2) : t.dir > 0 ? 0 : Math.PI;
    }

    // Update walking NPCs
    for (const n of this.npcs) {
      if (n.robCooldown > 0) n.robCooldown -= dt;
      n.walkTimer -= dt;
      if (n.walkTimer <= 0) {
        n.angle = Math.random() * Math.PI * 2;
        n.walkTimer = 2.5 + Math.random() * 4;
      }
      const nx = n.x + Math.sin(n.angle) * 1.4 * dt;
      const nz = n.z + Math.cos(n.angle) * 1.4 * dt;
      if (Math.hypot(nx - n.homeX, nz - n.homeZ) < 10) {
        n.x = nx;
        n.z = nz;
      } else {
        n.angle += Math.PI;
      }
      n.rig.group.position.set(n.x, getGroundHeight(n.x, n.z), n.z);
      n.rig.group.rotation.y = n.angle;
      const s = Math.sin(this.clockElapsed * 4.5 + n.homeX) * 0.28;
      n.rig.leftLeg.rotation.x = s;
      n.rig.rightLeg.rotation.x = -s;
    }

    // Update Police Chase & Escape Timer!
    let closestPolice = 999;
    if (this.wantedLevel > 0) {
      this.escapeTimer = Math.max(0, this.escapeTimer - dt);
      for (const p of this.police) {
        if (!p.rig.group.visible) continue;
        p.flashPhase += dt * 11;
        if (p.rig.sirenRed && p.rig.sirenBlue) {
          const rOn = Math.sin(p.flashPhase) > 0;
          (p.rig.sirenRed.material as THREE.MeshStandardMaterial).emissiveIntensity = rOn ? 3.2 : 0.2;
          (p.rig.sirenBlue.material as THREE.MeshStandardMaterial).emissiveIntensity = rOn ? 0.2 : 3.2;
        }
        const dx = this.playerX - p.x;
        const dz = this.playerZ - p.z;
        const dist = Math.hypot(dx, dz);
        if (dist < closestPolice) closestPolice = dist;

        const targetAngle = Math.atan2(dx, dz);
        let diff = targetAngle - p.heading;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        p.heading += diff * Math.min(1, dt * 2.4);
        const pSpeed = 14 + this.wantedLevel * 2.2;
        const res = this.resolveCollisions(
          p.x + Math.sin(p.heading) * pSpeed * dt,
          p.z + Math.cos(p.heading) * pSpeed * dt,
          1.4,
        );
        p.x = res.x;
        p.z = res.z;
        p.rig.group.position.set(p.x, getGroundHeight(p.x, p.z), p.z);
        p.rig.group.rotation.y = p.heading;

        // Bust if police stay right on top of player while slow!
        if (dist < 4.2 && Math.abs(this.vehSpeed) < 11) {
          this.triggerArrest(false);
          break;
        }
      }

      if (this.escapeTimer <= 0 && closestPolice > 16) {
        // Successful Escape!
        this.wantedLevel = 0;
        this.escapesCompleted += 1;
        this.moneyDzd += 5000;
        this.score += 500;
        this.police.forEach((p) => (p.rig.group.visible = false));
        this.sound.playLove();
        this.showToast('هربت من الشرطة بنجاح! +5,000 دج و +500 نقطة في الطوب!');
      }
    }

    // Subtle Mediterranean bay shimmer
    this.world.waterMesh.position.y = -1.1 + Math.sin(this.clockElapsed * 1.4) * 0.14;

    // Update procedural audio loops
    const sirenLevel = this.wantedLevel > 0 ? Math.max(0.15, 1 - closestPolice / 80) : 0;
    this.sound.updateLoops(
      dt,
      this.inVehicle,
      Math.abs(this.vehSpeed) / Math.max(18, this.activeVehicleSpec.maxSpeed),
      this.playerVehicleRig.isBike,
      sirenLevel,
    );
  }

  private emitHud() {
    const lm = this.getNearestLandmark();
    const inv: { itemId: string; count: number }[] = [];
    this.inventory.forEach((count, itemId) => {
      if (count > 0) inv.push({ itemId, count });
    });

    this.onSnapshot({
      mode: this.mode,
      activeCharacter: this.activeCharacter,
      moneyDzd: Math.floor(this.moneyDzd),
      score: Math.floor(this.score),
      escapesCompleted: this.escapesCompleted,
      crimesCommitted: this.crimesCommitted,
      health: Math.round(this.health),
      stamina: Math.round(this.stamina),
      hunger: Math.round(this.hunger),
      thirst: Math.round(this.thirst),
      loveMeter: Math.round(this.loveMeter),
      wantedLevel: this.wantedLevel,
      escapeTimer: Math.ceil(this.escapeTimer),
      speedKmh: this.inVehicle
        ? Math.round((Math.abs(this.vehSpeed) / Math.max(1, this.activeVehicleSpec.maxSpeed)) * this.activeVehicleSpec.displayKmh)
        : 0,
      inVehicle: this.inVehicle,
      isBike: this.playerVehicleRig.isBike,
      vehicleName: this.activeVehicleSpec.name,
      activeVehicleId: this.activeVehicleSpec.id,
      fuel: Math.round(this.fuel),
      knifeDrawn: this.knifeDrawn,
      eatingItemName: this.eatingItem?.name ?? null,
      eatingProgress: this.eatingItem ? 1 - this.eatingRemaining / this.eatingDuration : 0,
      balanceValue: this.balanceValue,
      hasGoffa: (this.inventory.get('qoffa_basket') ?? 0) > 0,
      inventory: inv,
      landmarkName: lm.name,
      nearbyPrompt: this.mode === 'playing' ? this.getNearbyPrompt() : null,
      shoutBanner: this.shoutBanner,
      toast: this.toast,
      jailedMaleSeconds: Math.ceil(this.jailedMaleSeconds),
      jailedFemaleSeconds: Math.ceil(this.jailedFemaleSeconds),
      lawyerRequiredPenalty: this.lawyerRequiredPenalty,
      playerX: this.playerX,
      playerZ: this.playerZ,
      playerHeading: this.playerHeading,
      policePositions: this.police.filter((p) => p.rig.group.visible).map((p) => ({ x: p.x, z: p.z })),
      muted: this.sound.muted,
      wheelie: this.wheelieActive,
      timeOfDay: this.timeOfDay,
    });
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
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

  private tick() {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    this.clockElapsed += dt;

    if (this.mode === 'showcase') {
      this.updateShowcase(dt);
    } else {
      this.updateGameplay(dt);
    }
    this.world.dustPoints.rotation.y += dt * 0.015;

    this.renderer.render(this.scene, this.camera);

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.12) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.sound.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
