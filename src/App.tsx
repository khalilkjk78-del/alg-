import { useEffect, useRef, useState } from 'react';
import {
  Bike,
  ChevronLeft,
  ChevronRight,
  Flame,
  Heart,
  Home,
  Maximize2,
  MessageCircle,
  Moon,
  Phone,
  RotateCw,
  ShieldAlert,
  Store,
  Sun,
  Sunset,
  Trophy,
  Utensils,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  AlgiersGameEngine,
  type ActiveCharacter,
  type HudSnapshot,
  type TimeOfDay,
} from './game/AlgiersGameEngine';
import { LAWYER_BAIL_DZD, VEHICLES, type VehicleSpec } from './game/data';
import { CHARACTER_SHEETS } from './game/portraits';
import { AlgiersMiniMap, HoldSwitchButton } from './components/HudWidgets';
import { LeaderboardModal } from './components/LeaderboardModal';
import { OfflineBanner, PWAInstallButton } from './components/PWAInstallButton';
import {
  formatTimeMmSs,
  ShopModals,
  type ActiveModalType,
} from './components/ShopModals';
import {
  SmartphonePanel,
  type NpcPersonaId,
} from './components/SmartphonePanel';
import {
  loadUserProfile,
  saveUserProfile,
  signInWithGoogleAccount,
  signOutAccount,
  subscribeAuth,
  testConnection,
  upsertLeaderboardEntry,
} from './lib/firebase';

const INITIAL_SNAP: HudSnapshot = {
  mode: 'showcase',
  activeCharacter: 'protagonist',
  moneyDzd: 45000,
  score: 0,
  escapesCompleted: 0,
  crimesCommitted: 0,
  health: 100,
  stamina: 100,
  hunger: 82,
  thirst: 78,
  loveMeter: 60,
  wantedLevel: 0,
  escapeTimer: 0,
  speedKmh: 0,
  inVehicle: true,
  isBike: true,
  vehicleName: VEHICLES[0].name,
  activeVehicleId: VEHICLES[0].id,
  fuel: 92,
  knifeDrawn: false,
  eatingItemName: null,
  eatingProgress: 0,
  balanceValue: 0,
  hasGoffa: false,
  inventory: [],
  landmarkName: 'البريد المركزي',
  nearbyPrompt: null,
  shoutBanner: null,
  toast: null,
  jailedMaleSeconds: 0,
  jailedFemaleSeconds: 0,
  lawyerRequiredPenalty: false,
  playerX: 0,
  playerZ: 0,
  playerHeading: 0,
  policePositions: [],
  muted: false,
  wheelie: false,
  timeOfDay: 'sunset',
};

const TIME_MODES: { id: TimeOfDay; label: string; Icon: typeof Sun }[] = [
  { id: 'day', label: 'نهار', Icon: Sun },
  { id: 'sunset', label: 'غروب', Icon: Sunset },
  { id: 'night', label: 'ليل', Icon: Moon },
];

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<AlgiersGameEngine | null>(null);

  const [snap, setSnap] = useState<HudSnapshot>(INITIAL_SNAP);
  const [modal, setModal] = useState<ActiveModalType>(null);
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [phoneTab, setPhoneTab] = useState<'home' | 'chat' | 'taxi' | 'bag'>('home');
  const [phoneNpc, setPhoneNpc] = useState<NpcPersonaId>('kiraki');
  const [showCast, setShowCast] = useState(false);
  const [isPortraitMobile, setIsPortraitMobile] = useState(false);
  const [dismissRotateHint, setDismissRotateHint] = useState(false);

  // Detect narrow portrait screens so we prompt rotating to landscape (بالعرض)
  useEffect(() => {
    const check = () => {
      setIsPortraitMobile(window.innerWidth < window.innerHeight && window.innerWidth <= 900);
    };
    check();
    window.addEventListener('resize', check);
    window.addEventListener('orientationchange', check);
    return () => {
      window.removeEventListener('resize', check);
      window.removeEventListener('orientationchange', check);
    };
  }, []);

  const requestLandscapeFullscreen = async () => {
    try {
      const el = document.documentElement;
      if (el.requestFullscreen) await el.requestFullscreen();
      const orient = screen.orientation as ScreenOrientation & { lock?: (mode: string) => Promise<void> };
      if (orient?.lock) await orient.lock('landscape');
    } catch {
      // Orientation lock is only supported in certain fullscreen browsers/PWAs
    }
  };

  // Owned inventory persisted locally & synced to Firestore when signed in
  const [ownedVehicles, setOwnedVehicles] = useState<string[]>(['maxi_560']);
  const [ownedWeapons, setOwnedWeapons] = useState<string[]>(['folding_classic']);
  const [activeWeaponId, setActiveWeaponId] = useState<string>('folding_classic');

  // Auth & leaderboard
  const [userUid, setUserUid] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [nickname, setNickname] = useState<string>('ابن العاصمة');

  // Arrest / Court Trial modal with the Judge portrait
  const [trialData, setTrialData] = useState<{
    jailed: ActiveCharacter;
    sentenceSec: number;
  } | null>(null);

  // Mount Three.js engine once
  useEffect(() => {
    void testConnection();
    const mount = mountRef.current;
    if (!mount) return;

    const engine = new AlgiersGameEngine(
      mount,
      (nextSnap) => setSnap(nextSnap),
      (jailed, sentenceSec) => setTrialData({ jailed, sentenceSec }),
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Subscribe to Firebase Auth state
  useEffect(() => {
    const unsub = subscribeAuth(async (user) => {
      if (user) {
        setUserUid(user.uid);
        setUserEmail(user.email);
        const profile = await loadUserProfile(user.uid);
        if (profile) {
          setNickname(profile.nickname);
          setOwnedVehicles(profile.ownedVehicles);
          setOwnedWeapons(profile.ownedWeapons);
          setActiveWeaponId(profile.activeWeaponId);
          engineRef.current?.applyCloudProfile(profile);
        } else if (user.displayName) {
          setNickname(user.displayName.slice(0, 24));
        }
      } else {
        setUserUid(null);
        setUserEmail(null);
      }
    });
    return () => unsub();
  }, []);

  const syncCloudState = async (customNick?: string) => {
    if (!userUid) return;
    const nick = (customNick ?? nickname).trim() || 'ابن العاصمة';
    const veh = VEHICLES.find((v) => v.id === snap.activeVehicleId) ?? VEHICLES[0];
    await saveUserProfile({
      uid: userUid,
      nickname: nick,
      email: userEmail ?? undefined,
      moneyDzd: snap.moneyDzd,
      loveMeter: snap.loveMeter,
      activeVehicleId: snap.activeVehicleId,
      ownedVehicles,
      activeWeaponId,
      ownedWeapons,
      bestScore: Math.max(snap.score, 0),
      escapesCompleted: snap.escapesCompleted,
      crimesCommitted: snap.crimesCommitted,
    });
    await upsertLeaderboardEntry({
      uid: userUid,
      nickname: nick,
      score: Math.max(snap.score, 0),
      moneyDzd: snap.moneyDzd,
      escapesCompleted: snap.escapesCompleted,
      activeVehicleName: veh.name,
    });
  };

  const handleBuyOrEquipVehicle = (v: VehicleSpec) => {
    const eng = engineRef.current;
    if (!eng) return;
    if (ownedVehicles.includes(v.id)) {
      eng.equipVehicle(v.id);
      return;
    }
    if (eng.spendMoney(v.priceDzd)) {
      const nextOwned = [...ownedVehicles, v.id];
      setOwnedVehicles(nextOwned);
      eng.equipVehicle(v.id);
      void syncCloudState();
    }
  };

  const handleBuyOrEquipWeapon = (id: string, price: number, name: string) => {
    const eng = engineRef.current;
    if (!eng) return;
    if (ownedWeapons.includes(id)) {
      setActiveWeaponId(id);
      eng.showToast(`تم تجهيز: ${name}`);
      return;
    }
    if (eng.spendMoney(price)) {
      setOwnedWeapons((prev) => [...prev, id]);
      setActiveWeaponId(id);
      eng.showToast(`اشتريت ${name} من السوق السوداء!`);
    }
  };

  const openChatWith = (npcId: NpcPersonaId) => {
    setModal(null);
    setPhoneNpc(npcId);
    setPhoneTab('chat');
    setPhoneOpen(true);
  };

  const handleNearbyAction = () => {
    const p = snap.nearbyPrompt;
    if (!p) return;
    if (p.type === 'landmark') {
      if (
        p.id === 'dealership' ||
        p.id === 'gas_station' ||
        p.id === 'pizzeria' ||
        p.id === 'black_market' ||
        p.id === 'lawyer' ||
        p.id === 'prison'
      ) {
        setModal(p.id);
      }
    } else if (p.type === 'npc') {
      openChatWith('kiraki');
    }
  };

  const setDriveInput = (key: keyof NonNullable<typeof engineRef.current>['input'], val: boolean) => {
    if (!engineRef.current) return;
    engineRef.current.unlockAudio();
    engineRef.current.input[key] = val;
  };

  const isShowcase = snap.mode === 'showcase';
  const showBalanceMeter =
    snap.mode === 'playing' && snap.inVehicle && snap.isBike && (Boolean(snap.eatingItemName) || snap.wheelie);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0c1520]" dir="rtl">
      <OfflineBanner />

      {/* Isolated 3D WebGL Canvas Mount */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      {/* Soft cinematic edge gradient during Showcase */}
      {isShowcase && (
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0c1520]/90 via-transparent to-[#0c1520]/65" />
      )}

      {/* ==================== SHOWCASE MAIN MENU (الواجهة) ==================== */}
      {isShowcase && (
        <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-4 sm:p-6">
          {/* Top Bar */}
          <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-2.5">
            <div className="text-right">
              <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-[#f4f1ea] drop-shadow-md">
                الجزائر 16
              </h1>
              <p className="mt-0.5 text-[11px] sm:text-sm text-[#e2b356] font-semibold">
                مقام الشهيد · القصبة · البريد المركزي · {snap.vehicleName}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center rounded-lg border border-white/20 bg-[#0c1520]/85 p-0.5">
                {TIME_MODES.map(({ id, label, Icon }) => {
                  const active = snap.timeOfDay === id;
                  return (
                    <button
                      key={id}
                      onClick={() => engineRef.current?.setTimeOfDay(id)}
                      className={`flex items-center gap-1 rounded-md px-2 py-1.5 text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#e2b356] text-[#0c1520]'
                          : 'text-[#cbd5e1] hover:text-[#f4f1ea]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      {label}
                    </button>
                  );
                })}
              </div>
              <button
                onClick={() => void requestLandscapeFullscreen()}
                title="ملء الشاشة بالعرض"
                className="flex items-center gap-1.5 rounded-lg border border-white/20 bg-[#0c1520]/85 px-2.5 py-2 text-xs font-bold text-[#f4f1ea] hover:border-[#e2b356] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Maximize2 className="w-3.5 h-3.5 text-[#e2b356]" />
                بالعرض
              </button>
              <PWAInstallButton />
              <button
                onClick={() => setModal('leaderboard')}
                className="flex items-center gap-2 rounded-lg border border-white/20 bg-[#0c1520]/85 px-3.5 py-2 text-xs font-bold text-[#f4f1ea] hover:border-[#e2b356] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Trophy className="w-4 h-4 text-[#e2b356]" />
                الطوب / الحساب
              </button>
              <button
                onClick={() => setShowCast(true)}
                className="rounded-lg border border-white/20 bg-[#0c1520]/85 px-3.5 py-2 text-xs font-bold text-[#f4f1ea] hover:border-[#e2b356] transition-colors cursor-pointer whitespace-nowrap"
              >
                الشخصيات
              </button>
            </div>
          </div>

          {/* Bottom Showcase Action Strip */}
          <div className="pointer-events-auto flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3 text-right">
              <div className="flex -space-x-2 space-x-reverse">
                <div className="h-12 w-12 rounded-full overflow-hidden border-2 border-[#e2b356] bg-[#162230]">
                  <img
                    src={CHARACTER_SHEETS.male}
                    alt="البطل المقنع"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover scale-[2.6] object-[13%_24%]"
                  />
                </div>
                <div className="h-12 w-12 rounded-full overflow-hidden border-2 border-rose-400 bg-[#162230]">
                  <img
                    src={CHARACTER_SHEETS.female}
                    alt="كيراكي"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover scale-[2.6] object-[13%_24%]"
                  />
                </div>
              </div>
              <div>
                <p className="text-xs text-[#94a3b8]">اللاعب المسجل</p>
                <p className="text-sm font-extrabold text-[#f4f1ea]">
                  {nickname} · <span className="text-[#e2b356] tabular-nums">{snap.moneyDzd.toLocaleString('ar-DZ')} دج</span>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                onClick={() => setModal('dealership')}
                className="flex items-center gap-2 rounded-xl border border-white/20 bg-[#122030]/95 px-4 py-3 text-sm font-bold text-[#f4f1ea] hover:border-[#e2b356] transition-colors cursor-pointer"
              >
                <Store className="w-4 h-4 text-[#e2b356]" />
                المتجر والمعرض
              </button>
              <button
                onClick={() => {
                  void requestLandscapeFullscreen();
                  engineRef.current?.startGameEscape();
                }}
                className="rounded-xl bg-[#e2b356] px-8 py-3 text-base font-black text-[#0c1520] hover:bg-[#efc36c] active:scale-95 transition-all shadow-lg cursor-pointer"
              >
                ابدأ الهروب الأسطوري
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== GAMEPLAY HUD ==================== */}
      {!isShowcase && (
        <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-3 sm:p-4">
          {/* Top Row */}
          <div className="flex items-start justify-between gap-2">
            {/* Top-Right (RTL start): Minimap + Money + Wanted */}
            <div className="pointer-events-auto flex items-start gap-2.5">
              <AlgiersMiniMap
                playerX={snap.playerX}
                playerZ={snap.playerZ}
                policePositions={snap.policePositions}
              />
              <div className="space-y-1.5 text-right">
                <div className="rounded-xl border border-white/15 bg-[#0c1520]/88 px-3 py-1.5">
                  <p className="text-[11px] font-bold text-[#94a3b8]">{snap.landmarkName}</p>
                  <p className="text-sm font-black text-[#e2b356] tabular-nums">
                    {snap.moneyDzd.toLocaleString('ar-DZ')} دج
                  </p>
                  <p className="text-[10px] text-[#cbd5e1] tabular-nums">
                    النقاط: {snap.score.toLocaleString('ar-DZ')}
                  </p>
                </div>
                {snap.wantedLevel > 0 && (
                  <div className="flex items-center gap-1.5 rounded-lg border border-red-500/60 bg-red-950/90 px-2.5 py-1 text-xs font-extrabold text-red-200 tabular-nums">
                    <ShieldAlert className="w-3.5 h-3.5" />
                    مطاردة · {snap.wantedLevel} ★ · {snap.escapeTimer}ث
                  </div>
                )}
              </div>
            </div>

            {/* Top-Left (RTL end): Survival Bars (Health, Stamina, Hunger, Thirst, Love) */}
            <div className="pointer-events-auto flex flex-col items-end gap-1.5">
              <div className="w-44 rounded-xl border border-white/15 bg-[#0c1520]/88 p-2.5 space-y-1.5">
                {[
                  { label: 'الصحة والدم', val: snap.health, color: 'bg-red-500' },
                  { label: 'الطاقة', val: snap.stamina, color: 'bg-sky-400' },
                  { label: 'الجوع', val: snap.hunger, color: 'bg-amber-400' },
                  { label: 'العطش', val: snap.thirst, color: 'bg-cyan-400' },
                  { label: 'الحب', val: snap.loveMeter, color: 'bg-rose-500' },
                ].map((bar) => (
                  <div key={bar.label} className="space-y-0.5">
                    <div className="flex items-center justify-between text-[10px] text-[#cbd5e1] tabular-nums">
                      <span>{bar.label}</span>
                      <span>{bar.val}%</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                      <div className={`h-full ${bar.color}`} style={{ width: `${bar.val}%` }} />
                    </div>
                  </div>
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                <div className="flex items-center rounded-lg border border-white/15 bg-[#0c1520]/88 p-0.5">
                  {TIME_MODES.map(({ id, label, Icon }) => {
                    const active = snap.timeOfDay === id;
                    return (
                      <button
                        key={id}
                        title={label}
                        onClick={() => engineRef.current?.setTimeOfDay(id)}
                        className={`flex h-7 w-7 items-center justify-center rounded-md transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#e2b356] text-[#0c1520]'
                            : 'text-[#cbd5e1] hover:text-[#f4f1ea]'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                      </button>
                    );
                  })}
                </div>
                <button
                  onClick={() => engineRef.current?.toggleMute()}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-[#0c1520]/88 text-[#f4f1ea] cursor-pointer"
                >
                  {snap.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
                <button
                  onClick={() => setModal('leaderboard')}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-[#0c1520]/88 text-[#e2b356] cursor-pointer"
                >
                  <Trophy className="w-4 h-4" />
                </button>
                <button
                  onClick={() => engineRef.current?.returnToShowcase()}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-[#0c1520]/88 text-[#f4f1ea] cursor-pointer"
                >
                  <Home className="w-4 h-4" />
                </button>
              </div>
              {(snap.jailedMaleSeconds > 0 || snap.jailedFemaleSeconds > 0) && (
                <div className="rounded-lg border border-amber-400/50 bg-[#23190d]/95 px-2.5 py-1 text-[10px] font-bold text-amber-200 tabular-nums">
                  {snap.jailedMaleSeconds > 0 && `البطل في السجن: ${formatTimeMmSs(snap.jailedMaleSeconds)}`}
                  {snap.jailedFemaleSeconds > 0 && `كيراكي في السجن: ${formatTimeMmSs(snap.jailedFemaleSeconds)}`}
                </div>
              )}
            </div>
          </div>

          {/* Center-Top Ephemeral Banners (Pizza Vendor Shout / Toast) */}
          <div className="flex flex-col items-center gap-2 pointer-events-none">
            {snap.shoutBanner && (
              <div className="rounded-xl border border-orange-400/60 bg-[#3a160a]/92 px-4 py-2 text-xs sm:text-sm font-extrabold text-orange-200 shadow-lg">
                عمي رشيد: «{snap.shoutBanner}»
              </div>
            )}
            {snap.toast && (
              <div className="rounded-xl border border-[#e2b356]/50 bg-[#0c1520]/92 px-4 py-2 text-xs font-bold text-[#f4f1ea] shadow-lg">
                {snap.toast}
              </div>
            )}
            {showBalanceMeter && (
              <div className="w-64 rounded-xl border border-amber-400/50 bg-[#0c1520]/92 px-3 py-2 text-center">
                <p className="text-[11px] font-bold text-amber-300">
                  {snap.eatingItemName
                    ? `تأكل ${snap.eatingItemName} بيد واحدة — حافظ على التوازن!`
                    : 'رفع العجلة الأمامية — حافظ على التوازن!'}
                </p>
                <div className="relative mt-1.5 h-2.5 w-full rounded-full bg-white/15 overflow-hidden">
                  <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-1 bg-emerald-400" />
                  <div
                    className="absolute top-0 h-full w-3.5 rounded-full bg-[#e2b356]"
                    style={{
                      left: `calc(${50 + snap.balanceValue * 45}% - 7px)`,
                    }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Bottom Controls Row */}
          <div className="flex items-end justify-between gap-2">
            {/* Right side (RTL start): Mobile Touch Steering / Actions */}
            <div className="pointer-events-auto flex flex-col gap-2">
              {snap.nearbyPrompt && (
                <button
                  onClick={handleNearbyAction}
                  className="rounded-xl border border-[#e2b356] bg-[#e2b356] px-4 py-2 text-right text-[#0c1520] shadow-lg active:scale-95 transition-transform cursor-pointer"
                >
                  <p className="text-xs font-black">{snap.nearbyPrompt.label}</p>
                  <p className="text-[10px] font-bold opacity-85">{snap.nearbyPrompt.sublabel}</p>
                </button>
              )}
              <div className="flex items-center gap-1.5">
                <button
                  onPointerDown={() => setDriveInput('right', true)}
                  onPointerUp={() => setDriveInput('right', false)}
                  onPointerLeave={() => setDriveInput('right', false)}
                  className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/20 bg-[#0c1520]/85 text-[#f4f1ea] active:bg-[#e2b356] active:text-[#0c1520] cursor-pointer"
                >
                  <ChevronRight className="w-6 h-6" />
                </button>
                <button
                  onPointerDown={() => setDriveInput('left', true)}
                  onPointerUp={() => setDriveInput('left', false)}
                  onPointerLeave={() => setDriveInput('left', false)}
                  className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/20 bg-[#0c1520]/85 text-[#f4f1ea] active:bg-[#e2b356] active:text-[#0c1520] cursor-pointer"
                >
                  <ChevronLeft className="w-6 h-6" />
                </button>
                <button
                  onClick={() => engineRef.current?.toggleVehicle()}
                  className="flex h-12 px-3 items-center justify-center gap-1 rounded-xl border border-white/20 bg-[#0c1520]/88 text-xs font-bold text-[#f4f1ea] cursor-pointer"
                >
                  <Bike className="w-4 h-4 text-[#e2b356]" />
                  {snap.inVehicle ? 'نزول' : 'ركوب'}
                </button>
              </div>
            </div>

            {/* Center: Action Dock (Hold-Switch, Knife, Rob, Eat, Phone) */}
            <div className="pointer-events-auto flex items-center gap-2 rounded-2xl border border-white/15 bg-[#0c1520]/90 px-3 py-2">
              <HoldSwitchButton
                activeCharacter={snap.activeCharacter}
                onSwitchComplete={() => engineRef.current?.switchCharacter()}
              />
              <button
                onClick={() => engineRef.current?.toggleKnife()}
                className={`rounded-lg px-2.5 py-2 text-[11px] font-bold border cursor-pointer ${
                  snap.knifeDrawn
                    ? 'border-red-400 bg-red-900/70 text-red-100'
                    : 'border-white/15 bg-white/5 text-[#f4f1ea]'
                }`}
              >
                سكين
              </button>
              <button
                onClick={() => engineRef.current?.tryRobNearby()}
                className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-2 text-[11px] font-bold text-[#f4f1ea] hover:border-amber-400 cursor-pointer"
              >
                سرقة
              </button>
              <button
                onClick={() => engineRef.current?.useFirstFood()}
                className="flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-2 text-[11px] font-bold text-[#f4f1ea] hover:border-emerald-400 cursor-pointer"
              >
                <Utensils className="w-3.5 h-3.5 text-emerald-400" />
                أكل
              </button>
              <button
                onClick={() => {
                  setPhoneTab('home');
                  setPhoneOpen((o) => !o);
                }}
                className="flex items-center gap-1 rounded-lg border border-[#e2b356]/60 bg-[#e2b356]/20 px-3 py-2 text-[11px] font-extrabold text-[#e2b356] cursor-pointer"
              >
                <Phone className="w-3.5 h-3.5" />
                الهاتف
              </button>
            </div>

            {/* Left side (RTL end): Speedometer + Gas/Brake/Wheelie */}
            <div className="pointer-events-auto flex flex-col items-end gap-2">
              {snap.inVehicle && (
                <div className="rounded-xl border border-white/15 bg-[#0c1520]/90 px-3.5 py-1.5 text-left tabular-nums">
                  <span className="font-mono text-2xl font-black text-[#e2b356]">{snap.speedKmh}</span>
                  <span className="mr-1 text-[10px] text-[#94a3b8]">كم/س · وقود {snap.fuel}%</span>
                </div>
              )}
              <div className="flex items-center gap-1.5">
                <button
                  onPointerDown={() => {
                    setDriveInput('backward', true);
                    setDriveInput('wheelie', true);
                  }}
                  onPointerUp={() => {
                    setDriveInput('backward', false);
                    setDriveInput('wheelie', false);
                  }}
                  onPointerLeave={() => {
                    setDriveInput('backward', false);
                    setDriveInput('wheelie', false);
                  }}
                  className="flex h-12 px-3 items-center justify-center rounded-xl border border-white/20 bg-[#0c1520]/85 text-xs font-bold text-[#f4f1ea] active:bg-red-700 cursor-pointer"
                >
                  {snap.isBike && snap.inVehicle ? <Flame className="w-4 h-4 text-amber-400" /> : 'فرامل'}
                </button>
                <button
                  onPointerDown={() => setDriveInput('forward', true)}
                  onPointerUp={() => setDriveInput('forward', false)}
                  onPointerLeave={() => setDriveInput('forward', false)}
                  className="flex h-14 px-5 items-center justify-center rounded-xl bg-[#e2b356] text-sm font-black text-[#0c1520] active:scale-95 transition-transform cursor-pointer"
                >
                  انطلاق
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== SMARTPHONE PANEL ==================== */}
      <SmartphonePanel
        open={phoneOpen}
        initialTab={phoneTab}
        initialNpc={phoneNpc}
        snap={snap}
        onClose={() => setPhoneOpen(false)}
        onCallGirlfriend={() => engineRef.current?.callGirlfriend()}
        onCallTaxi={(id) => engineRef.current?.callTaxiTo(id)}
        onEatItem={(id) => engineRef.current?.consumeOrGiftFood(id, false)}
        onGiftItem={(id) => engineRef.current?.consumeOrGiftFood(id, true)}
        onReplayEscape={() => engineRef.current?.startGameEscape()}
      />

      {/* ==================== SHOP & WORLD MODALS ==================== */}
      <ShopModals
        modal={modal}
        moneyDzd={snap.moneyDzd}
        ownedVehicles={ownedVehicles}
        activeVehicleId={snap.activeVehicleId}
        ownedWeapons={ownedWeapons}
        activeWeaponId={activeWeaponId}
        hasGoffa={snap.hasGoffa}
        jailedMaleSeconds={snap.jailedMaleSeconds}
        jailedFemaleSeconds={snap.jailedFemaleSeconds}
        loveMeter={snap.loveMeter}
        onClose={() => setModal(null)}
        onBuyOrEquipVehicle={handleBuyOrEquipVehicle}
        onBuyFood={(id) => engineRef.current?.buyFood(id)}
        onRefuel={() => engineRef.current?.refuel()}
        onBuyOrEquipWeapon={handleBuyOrEquipWeapon}
        onPayLawyer={() => {
          if (engineRef.current?.payLawyerBail(LAWYER_BAIL_DZD)) {
            setModal(null);
            void syncCloudState();
          }
        }}
        onDeliverGoffa={() => {
          engineRef.current?.deliverGoffaToPrison();
          setModal(null);
        }}
        onOpenChatWith={openChatWith}
      />

      {/* ==================== LEADERBOARD & GOOGLE AUTH ==================== */}
      <LeaderboardModal
        open={modal === 'leaderboard'}
        userUid={userUid}
        userEmail={userEmail}
        nickname={nickname}
        onClose={() => setModal(null)}
        onSignInGoogle={async () => {
          await signInWithGoogleAccount();
        }}
        onSignOut={signOutAccount}
        onSaveNickname={async (n) => {
          setNickname(n);
          await syncCloudState(n);
        }}
        onSyncScoreNow={() => syncCloudState()}
      />

      {/* ==================== COURT TRIAL VERDICT MODAL (القاضي) ==================== */}
      {trialData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#e2b356]/50 bg-[#0f1a28] p-6 text-center shadow-2xl space-y-4">
            <div className="mx-auto h-28 w-28 rounded-2xl overflow-hidden border-2 border-[#e2b356] bg-white/10">
              <img
                src={CHARACTER_SHEETS.judge}
                alt="القاضي"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover scale-[2.6] object-[12%_28%]"
              />
            </div>
            <div>
              <h2 className="text-xl font-black text-[#e2b356]">حكم المحكمة — الجزائر العاصمة</h2>
              <p className="mt-2 text-sm text-[#f4f1ea] leading-relaxed">
                قررت المحكمة توقيف{' '}
                <strong>{trialData.jailed === 'protagonist' ? 'البطل المقنع' : 'كيراكي'}</strong> لمدة{' '}
                <strong className="tabular-nums">{formatTimeMmSs(trialData.sentenceSec)}</strong>!
              </p>
              <p className="mt-2 text-xs text-[#94a3b8] leading-relaxed">
                أكمل المهام بالشريك الآخر الآن! يمكنك شراء «القفة» من محطة الوقود وإحضارها لباب السجن، أو التوجه إلى مكتب المحامي لدفع الكفالة — وإلا قد تمتد العقوبة إلى 20 دقيقة.
              </p>
            </div>
            <button
              onClick={() => setTrialData(null)}
              className="w-full rounded-xl bg-[#e2b356] py-3 text-sm font-black text-[#0c1520] cursor-pointer"
            >
              متابعة اللعب بالشريك لإنقاذه
            </button>
          </div>
        </div>
      )}

      {/* ==================== ATTACHED CHARACTER CAST GALLERY ==================== */}
      {showCast && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-4xl max-h-[88vh] flex flex-col rounded-2xl border border-white/15 bg-[#0e1926] overflow-hidden">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-4 shrink-0">
              <h2 className="text-lg font-extrabold text-[#f4f1ea]">شخصيات الجزائر 16</h2>
              <button
                onClick={() => setShowCast(false)}
                className="rounded-lg border border-white/15 px-3 py-1.5 text-xs font-bold text-[#f4f1ea] cursor-pointer"
              >
                إغلاق
              </button>
            </div>
            <div className="panel-scroll overflow-y-auto p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[
                { title: 'البطل المقنع (لاكوست + ساكوش + سكين مطوي)', src: CHARACTER_SHEETS.male },
                { title: 'كيراكي (حبيبة البطل)', src: CHARACTER_SHEETS.female },
                { title: 'عمي رشيد (صانع بيتزا الجبانة)', src: CHARACTER_SHEETS.pizza },
                { title: 'الأستاذ بن علي (المحامي)', src: CHARACTER_SHEETS.lawyer },
                { title: 'القاضي (محكمة العاصمة)', src: CHARACTER_SHEETS.judge },
                { title: 'جميع شخصيات الشارع (NPC)', src: CHARACTER_SHEETS.npcSheet },
              ].map((c) => (
                <div key={c.title} className="rounded-xl border border-white/10 bg-[#122030] overflow-hidden">
                  <img
                    src={c.src}
                    alt={c.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-48 object-cover object-top bg-white"
                  />
                  <p className="p-3 text-xs font-bold text-[#f4f1ea]">{c.title}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Subtle quick-access icon hints for Keyboard users */}
      {!isShowcase && (
        <div className="pointer-events-none hidden lg:flex fixed bottom-2 left-1/2 -translate-x-1/2 z-10 items-center gap-3 text-[10px] text-white/55">
          <span>WASD حركة</span>
          <span>·</span>
          <span>E ركوب/نزول</span>
          <span>·</span>
          <span>K سكين</span>
          <span>·</span>
          <span>F سرقة</span>
          <span>·</span>
          <span>Q أكل</span>
          <span>·</span>
          <span>Space رفع/فرامل</span>
          <span className="inline-flex items-center gap-1">
            <Heart className="w-2.5 h-2.5 text-rose-400" />
            <MessageCircle className="w-2.5 h-2.5 text-[#e2b356]" />
          </span>
        </div>
      )}

      {/* ==================== ROTATE TO LANDSCAPE PROMPT (mobile portrait) ==================== */}
      {isPortraitMobile && !dismissRotateHint && (
        <div className="fixed inset-0 z-[70] flex flex-col items-center justify-center bg-[#0c1520]/95 p-6 text-center gap-5">
          <div className="flex h-20 w-20 items-center justify-center rounded-2xl border border-[#e2b356]/50 bg-[#162230]">
            <RotateCw className="h-10 w-10 text-[#e2b356] animate-spin" style={{ animationDuration: '5s' }} />
          </div>
          <div>
            <h2 className="text-xl font-black text-[#f4f1ea]">أدِر الهاتف بالعرض</h2>
            <p className="mt-2 text-xs text-[#94a3b8] max-w-xs leading-relaxed">
              صُممت لعبة الجزائر 16 للعب بالوضع الأفقي (بالعرض) لمتعة قيادة ورؤية أوضح لشوارع العاصمة.
            </p>
          </div>
          <div className="flex flex-col w-full max-w-xs gap-2.5">
            <button
              onClick={() => void requestLandscapeFullscreen()}
              className="w-full rounded-xl bg-[#e2b356] py-3 text-sm font-black text-[#0c1520] cursor-pointer"
            >
              تفعيل الوضع الأفقي (بالعرض)
            </button>
            <button
              onClick={() => setDismissRotateHint(true)}
              className="w-full rounded-xl border border-white/20 py-2.5 text-xs font-bold text-[#cbd5e1] cursor-pointer"
            >
              متابعة الآن
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
