export type VehicleKind = 'scooter' | 'moto' | 'sport' | 'dirt' | 'car' | 'compact' | 'suv';

export interface VehicleSpec {
  id: string;
  name: string;
  category: 'سكوتر' | 'دراجة شارع' | 'دراجة رياضية' | 'كروس' | 'سيارة';
  kind: VehicleKind;
  priceDzd: number;
  maxSpeed: number; // m/s internal scale
  displayKmh: number;
  accel: number;
  handling: number;
  balanceStability: number; // Higher = easier one-hand balance while eating
  color: number;
  accent: number;
  description: string;
}

// Completely unbranded vehicles inspired by popular Algiers silhouettes (no real logos!)
export const VEHICLES: VehicleSpec[] = [
  {
    id: 'maxi_560',
    name: 'ماكسي 560 — الإصدار الأخير',
    category: 'سكوتر',
    kind: 'scooter',
    priceDzd: 0,
    maxSpeed: 34,
    displayKmh: 178,
    accel: 18,
    handling: 2.8,
    balanceStability: 0.9,
    color: 0x16212c,
    accent: 0xd9a441,
    description: 'سكوتر ماكسي أنيق وخفيف بين أزقة العاصمة وسريع في الهروب.',
  },
  {
    id: 'scooty_125',
    name: 'سكوتي سيتي 125',
    category: 'سكوتر',
    kind: 'scooter',
    priceDzd: 18000,
    maxSpeed: 23,
    displayKmh: 110,
    accel: 12,
    handling: 3.1,
    balanceStability: 1.0,
    color: 0x2b6cb0,
    accent: 0xf4f1ea,
    description: 'اقتصادي في الوقود وسهل التوازن أثناء الأكل بيد واحدة.',
  },
  {
    id: 'vista_300',
    name: 'فيستا 300 كلاسيك',
    category: 'سكوتر',
    kind: 'scooter',
    priceDzd: 36000,
    maxSpeed: 28,
    displayKmh: 142,
    accel: 15,
    handling: 2.9,
    balanceStability: 0.95,
    color: 0xc53030,
    accent: 0xe6e0d4,
    description: 'سكوتر يومي بمقعد مريح مناسب للجولات الثنائية على الكورنيش.',
  },
  {
    id: 'street_700',
    name: 'إم-ستريت 700',
    category: 'دراجة شارع',
    kind: 'moto',
    priceDzd: 65000,
    maxSpeed: 37,
    displayKmh: 198,
    accel: 22,
    handling: 2.75,
    balanceStability: 0.78,
    color: 0x1e293b,
    accent: 0x10b981,
    description: 'نيكد قوية بعزم عالٍ للمنحدرات الحادة نحو مقام الشهيد.',
  },
  {
    id: 'zed_850',
    name: 'زد-باور 850',
    category: 'دراجة شارع',
    kind: 'moto',
    priceDzd: 95000,
    maxSpeed: 40,
    displayKmh: 222,
    accel: 24,
    handling: 2.65,
    balanceStability: 0.72,
    color: 0x0f766e,
    accent: 0xfacc15,
    description: 'محرك رباعي الاسطوانات صوته يرعد في شوارع ديدوش مراد.',
  },
  {
    id: 'super_r1000',
    name: 'آر-توربو 1000',
    category: 'دراجة رياضية',
    kind: 'sport',
    priceDzd: 145000,
    maxSpeed: 47,
    displayKmh: 285,
    accel: 29,
    handling: 2.55,
    balanceStability: 0.62,
    color: 0x0a5c36,
    accent: 0xeef2f6,
    description: 'أسرع دراجة رياضية في المدينة — تحتاج تحكماً دقيقاً في التوازن!',
  },
  {
    id: 'cosmo_600',
    name: 'كوزمو رايسر 600',
    category: 'دراجة رياضية',
    kind: 'sport',
    priceDzd: 112000,
    maxSpeed: 43,
    displayKmh: 256,
    accel: 26,
    handling: 2.85,
    balanceStability: 0.7,
    color: 0xb91c1c,
    accent: 0x111827,
    description: 'هيكل انسيابي خفيف للمراوغة السريعة من دوريات الشرطة.',
  },
  {
    id: 'dirt_x450',
    name: 'ديرت إكس 450',
    category: 'كروس',
    kind: 'dirt',
    priceDzd: 52000,
    maxSpeed: 31,
    displayKmh: 155,
    accel: 23,
    handling: 3.3,
    balanceStability: 0.85,
    color: 0xd97706,
    accent: 0x18181b,
    description: 'تصعد أدراج القصبة والتلال بمرونة فائقة.',
  },
  {
    id: 'coxy_retro',
    name: 'كلاسيك كوكسي',
    category: 'سيارة',
    kind: 'compact',
    priceDzd: 120000,
    maxSpeed: 30,
    displayKmh: 150,
    accel: 15,
    handling: 2.4,
    balanceStability: 1.5,
    color: 0x2f855a,
    accent: 0xf6f1e6,
    description: 'سيارة كلاسيكية دائرية المحبوبة في العاصمة — ثبات كامل بدون سقوط.',
  },
  {
    id: 'hatch_city',
    name: 'هاتش سيتي سبورت',
    category: 'سيارة',
    kind: 'car',
    priceDzd: 175000,
    maxSpeed: 36,
    displayKmh: 195,
    accel: 20,
    handling: 2.35,
    balanceStability: 1.6,
    color: 0xf5f5f4,
    accent: 0x1d4ed8,
    description: 'سيارة عصرية سريعة مع مساحة مريحة لك ولكيراكي.',
  },
  {
    id: 'atlas_suv',
    name: 'أطلس 4x4 كروس',
    category: 'سيارة',
    kind: 'suv',
    priceDzd: 260000,
    maxSpeed: 34,
    displayKmh: 185,
    accel: 18,
    handling: 2.1,
    balanceStability: 1.8,
    color: 0x18181b,
    accent: 0xc8a45e,
    description: 'دفع رباعي فخم يقاوم الصدمات خلال مطاردات الشرطة.',
  },
];

export interface FoodItem {
  id: string;
  name: string;
  priceDzd: number;
  hunger: number;
  thirst: number;
  health: number;
  loveBonus: number;
  source: 'gas' | 'pizza' | 'both';
  handColor: number;
  isDrink?: boolean;
  isGoffa?: boolean;
  description: string;
}

export const FOOD_ITEMS: FoodItem[] = [
  {
    id: 'karantika',
    name: 'سندويش كران (كرانتيكا)',
    priceDzd: 150,
    hunger: 38,
    thirst: -4,
    health: 8,
    loveBonus: 14,
    source: 'both',
    handColor: 0xe6b85c,
    description: 'سخونة بالكمون والهريسة — ترفع مؤشر الحب بقوة مع كيراكي!',
  },
  {
    id: 'frites_omelette',
    name: 'فريت أوملات',
    priceDzd: 250,
    hunger: 48,
    thirst: -6,
    health: 12,
    loveBonus: 18,
    source: 'both',
    handColor: 0xd9a13b,
    description: 'سندويش العاصمة الأصيل بالبطاطا والبيض والجبن.',
  },
  {
    id: 'pizza_djabana',
    name: 'بيتزا الجبانة (سبيسيال)',
    priceDzd: 400,
    hunger: 58,
    thirst: -5,
    health: 18,
    loveBonus: 22,
    source: 'pizza',
    handColor: 0xd94f2b,
    description: 'كول هنا موت لهيه! بيتزا كاري ومغطاة بالجبن الساخن.',
  },
  {
    id: 'soda_hamoud',
    name: 'مشروب غازي أبيض',
    priceDzd: 120,
    hunger: 4,
    thirst: 45,
    health: 6,
    loveBonus: 8,
    source: 'both',
    handColor: 0xe2e8f0,
    isDrink: true,
    description: 'بارد ومنعش بعد السياقة تحت شمس الجزائر.',
  },
  {
    id: 'water_bottle',
    name: 'قارورة ماء معدني',
    priceDzd: 80,
    hunger: 0,
    thirst: 55,
    health: 10,
    loveBonus: 4,
    source: 'gas',
    handColor: 0x38bdf8,
    isDrink: true,
    description: 'يروي العطش بسرعة ويثبت طاقة الهروب.',
  },
  {
    id: 'qoffa_basket',
    name: 'قفة السجن (سلة الزيارة)',
    priceDzd: 2500,
    hunger: 30,
    thirst: 30,
    health: 25,
    loveBonus: 35,
    source: 'gas',
    handColor: 0xc29258,
    isGoffa: true,
    description: 'تُشترى من محطة الوقود وتُسلم في باب السجن لشريكك المحبوس!',
  },
];

export interface WeaponSpec {
  id: string;
  name: string;
  priceDzd: number;
  damage: number;
  category: string;
  color: number;
  description: string;
}

export const WEAPONS: WeaponSpec[] = [
  {
    id: 'folding_classic',
    name: 'سكين ينطوي كلاسيكي',
    priceDzd: 0,
    damage: 25,
    category: 'سلاح أبيض',
    color: 0x9ca3af,
    description: 'سكين الجيب المطوي الأساسي السريع الإخفاء.',
  },
  {
    id: 'folding_steel',
    name: 'سكين فولاذي مزدوج',
    priceDzd: 8500,
    damage: 42,
    category: 'السوق السوداء',
    color: 0xd1d5db,
    description: 'شفرة مصقولة ومقبض خشبي من أزقة القصبة.',
  },
  {
    id: 'tactical_blade',
    name: 'خنجر تكتيكي أسود',
    priceDzd: 18000,
    damage: 58,
    category: 'السوق السوداء',
    color: 0x1f2937,
    description: 'أداة سريعة ومرعبة ترفع هيبتك في السوق السوداء.',
  },
  {
    id: 'street_bat',
    name: 'مضرب ألومنيوم',
    priceDzd: 12000,
    damage: 48,
    category: 'السوق السوداء',
    color: 0xcbd5e1,
    description: 'مثالي للدفاع السريع في الشوارع.',
  },
  {
    id: 'ghost_pistol',
    name: 'مسدس إنذار صوتي',
    priceDzd: 45000,
    damage: 85,
    category: 'السوق السوداء',
    color: 0x27272a,
    description: 'يرعب الخصوم فوراً لكنه يستدعي الشرطة سريعاً.',
  },
];

export type LandmarkId =
  | 'grande_poste'
  | 'maqam_echahid'
  | 'casbah'
  | 'gas_station'
  | 'pizzeria'
  | 'black_market'
  | 'dealership'
  | 'lawyer'
  | 'prison'
  | 'corniche';

export interface Landmark {
  id: LandmarkId;
  name: string;
  x: number;
  z: number;
  radius: number;
  color: string;
  actionLabel?: string;
}

export const LANDMARKS: Landmark[] = [
  { id: 'grande_poste', name: 'البريد المركزي', x: 0, z: 0, radius: 18, color: '#f4f1ea' },
  { id: 'corniche', name: 'الكورنيش وخليج الجزائر', x: 0, z: -96, radius: 22, color: '#38bdf8' },
  { id: 'maqam_echahid', name: 'مقام الشهيد', x: 96, z: 68, radius: 26, color: '#e2b356' },
  { id: 'casbah', name: 'القصبة العتيقة', x: -86, z: -24, radius: 22, color: '#93c5fd' },
  { id: 'gas_station', name: 'محطة الوقود والميني مارت', x: 52, z: -42, radius: 14, color: '#ef4444', actionLabel: 'تسوق طعام ووقود وقفة' },
  { id: 'pizzeria', name: 'بيتزا الجبانة', x: -34, z: 36, radius: 12, color: '#f97316', actionLabel: 'اطلب بيتزا / كرانتيكا' },
  { id: 'black_market', name: 'السوق السوداء', x: -102, z: -56, radius: 12, color: '#a855f7', actionLabel: 'دخول السوق السوداء' },
  { id: 'dealership', name: 'معرض الدراجات والسيارات', x: 48, z: 24, radius: 14, color: '#10b981', actionLabel: 'شراء وتجربة المركبات' },
  { id: 'lawyer', name: 'مكتب المحامي', x: -34, z: -12, radius: 11, color: '#eab308', actionLabel: 'التفاوض مع المحامي' },
  { id: 'prison', name: 'سجن العاصمة', x: -92, z: 86, radius: 18, color: '#94a3b8', actionLabel: 'بوابة السجن (تسليم القفة)' },
];

export const PIZZA_SHOUTS = [
  'جبانا! الجبانا! كول هنا موت لهيه!',
  'سخونة كي الجمر! بيتزا كاري على أصولها!',
  'يا الخو أرواح تدوق الكران بالكمون والهريسة!',
  'فريت أوملات معمرة بالفرماج — ما تلقاش كيفها في العاصمة!',
  'جبانا يا خويا! الجبانا تسخن القلب!',
];

export const LAWYER_BAIL_DZD = 12000;
export const PRISON_DEFAULT_SECONDS = 360; // 6 minutes (5-10 min range)
export const PRISON_MAX_PENALTY_SECONDS = 1200; // 20 minutes without lawyer
export const WORLD_HALF_SIZE = 148;
