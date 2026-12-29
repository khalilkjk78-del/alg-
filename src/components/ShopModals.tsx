import { X } from 'lucide-react';
import { CHARACTER_SHEETS } from '../game/portraits';
import {
  FOOD_ITEMS,
  LAWYER_BAIL_DZD,
  PIZZA_SHOUTS,
  VEHICLES,
  WEAPONS,
  type VehicleSpec,
} from '../game/data';

export type ActiveModalType =
  | null
  | 'dealership'
  | 'gas_station'
  | 'pizzeria'
  | 'black_market'
  | 'lawyer'
  | 'prison'
  | 'leaderboard';

interface ShopModalsProps {
  modal: ActiveModalType;
  moneyDzd: number;
  ownedVehicles: string[];
  activeVehicleId: string;
  ownedWeapons: string[];
  activeWeaponId: string;
  hasGoffa: boolean;
  jailedMaleSeconds: number;
  jailedFemaleSeconds: number;
  loveMeter: number;
  onClose: () => void;
  onBuyOrEquipVehicle: (v: VehicleSpec) => void;
  onBuyFood: (id: string) => void;
  onRefuel: () => void;
  onBuyOrEquipWeapon: (id: string, price: number, name: string) => void;
  onPayLawyer: () => void;
  onDeliverGoffa: () => void;
  onOpenChatWith: (npcId: 'kiraki' | 'pizza' | 'dealer' | 'lawyer' | 'taxi') => void;
}

export function formatTimeMmSs(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function ShopModals(props: ShopModalsProps) {
  const { modal, onClose } = props;
  if (!modal || modal === 'leaderboard') return null;

  const isJailed = props.jailedMaleSeconds > 0 || props.jailedFemaleSeconds > 0;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-2xl max-h-[85vh] flex flex-col rounded-2xl border border-white/15 bg-[#0e1926] text-[#f4f1ea] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4 shrink-0">
          <div className="flex items-center gap-3">
            {(modal === 'pizzeria' || modal === 'lawyer' || modal === 'prison') && (
              <div className="h-12 w-12 rounded-xl overflow-hidden border border-white/20 bg-white/5 shrink-0">
                <img
                  src={
                    modal === 'pizzeria'
                      ? CHARACTER_SHEETS.pizza
                      : modal === 'lawyer'
                        ? CHARACTER_SHEETS.lawyer
                        : CHARACTER_SHEETS.judge
                  }
                  alt={modal === 'pizzeria' ? 'عمي رشيد صانع البيتزا' : modal === 'lawyer' ? 'المحامي' : 'القاضي'}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover scale-[2.6] object-[12%_24%]"
                />
              </div>
            )}
            <div>
              <h2 className="text-lg font-extrabold text-[#f4f1ea]">
                {modal === 'dealership' && 'معرض العاصمة للدراجات والسيارات'}
                {modal === 'gas_station' && 'محطة الوقود والميني مارت'}
                {modal === 'pizzeria' && 'بيتزا الجبانة — عمي رشيد'}
                {modal === 'black_market' && 'السوق السوداء — أزقة القصبة'}
                {modal === 'lawyer' && 'مكتب المحامي الأستاذ بن علي'}
                {modal === 'prison' && 'بوابة سجن العاصمة'}
              </h2>
              <p className="mt-0.5 text-xs text-[#94a3b8] tabular-nums">
                رصيدك الحالي: <span className="font-bold text-[#e2b356]">{props.moneyDzd.toLocaleString('ar-DZ')} دج</span>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 text-[#cbd5e1] hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="panel-scroll overflow-y-auto p-5 space-y-4">
          {modal === 'dealership' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {VEHICLES.map((v) => {
                const owned = props.ownedVehicles.includes(v.id);
                const active = props.activeVehicleId === v.id;
                return (
                  <div
                    key={v.id}
                    className={`flex flex-col justify-between rounded-xl border p-4 ${
                      active
                        ? 'border-[#e2b356] bg-[#162638]'
                        : 'border-white/10 bg-[#122030]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between text-xs text-[#94a3b8]">
                        <span>{v.category}</span>
                        <span className="font-mono tabular-nums text-[#e2b356]">{v.displayKmh} كم/س</span>
                      </div>
                      <h3 className="mt-1 text-base font-bold text-[#f4f1ea]">{v.name}</h3>
                      <p className="mt-1 text-xs text-[#cbd5e1] leading-relaxed">{v.description}</p>
                      <div className="mt-3 flex items-center gap-3 text-[11px] text-[#94a3b8] tabular-nums">
                        <span>تسارع {v.accel}</span>
                        <span>·</span>
                        <span>توازن {Math.round(v.balanceStability * 60)}%</span>
                      </div>
                    </div>
                    <div className="mt-4 flex items-center justify-between gap-2">
                      <span className="text-xs font-bold tabular-nums text-[#f4f1ea]">
                        {owned ? 'مملوكة' : `${v.priceDzd.toLocaleString('ar-DZ')} دج`}
                      </span>
                      <button
                        onClick={() => props.onBuyOrEquipVehicle(v)}
                        className={`rounded-lg px-4 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                          active
                            ? 'bg-emerald-700 text-white'
                            : owned
                              ? 'bg-white/10 text-[#f4f1ea] hover:bg-white/20'
                              : 'bg-[#e2b356] text-[#0c1520] hover:bg-[#efc36c]'
                        }`}
                      >
                        {active ? 'مُجهّزة' : owned ? 'تجهيز' : 'شراء'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {modal === 'gas_station' && (
            <>
              <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#122030] p-4">
                <div>
                  <h3 className="text-sm font-bold">تعبئة خزان الوقود 100%</h3>
                  <p className="text-xs text-[#94a3b8]">بنزين ممتاز لدراجتك أو سيارتك</p>
                </div>
                <button
                  onClick={props.onRefuel}
                  className="rounded-lg bg-[#e2b356] px-4 py-2 text-xs font-bold text-[#0c1520] hover:bg-[#efc36c] cursor-pointer"
                >
                  تعبئة · 800 دج
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {FOOD_ITEMS.filter((f) => f.source === 'gas' || f.source === 'both').map((f) => (
                  <div key={f.id} className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#122030] p-4">
                    <div>
                      <h3 className="text-sm font-bold text-[#f4f1ea]">{f.name}</h3>
                      <p className="mt-1 text-xs text-[#cbd5e1]">{f.description}</p>
                      <div className="mt-2 text-[11px] text-[#94a3b8] tabular-nums">
                        {f.hunger > 0 && `جوع +${f.hunger} `}
                        {f.thirst > 0 && `· عطش +${f.thirst} `}
                        {`· حب +${f.loveBonus}%`}
                      </div>
                    </div>
                    <button
                      onClick={() => props.onBuyFood(f.id)}
                      className="mt-3 w-full rounded-lg bg-white/10 py-2 text-xs font-bold text-[#f4f1ea] hover:bg-[#e2b356] hover:text-[#0c1520] transition-colors cursor-pointer"
                    >
                      شراء · {f.priceDzd.toLocaleString('ar-DZ')} دج
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}

          {modal === 'pizzeria' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-orange-500/35 bg-[#2a140d] p-4">
                <div>
                  <p className="text-sm font-extrabold text-orange-300">{PIZZA_SHOUTS[0]}</p>
                  <p className="mt-1 text-xs text-orange-100/80">تقدر تاكل في يدك وأنت تسوق الدراجة وتوازنها، أو تهديها لكيراكي!</p>
                </div>
                <button
                  onClick={() => props.onOpenChatWith('pizza')}
                  className="rounded-lg border border-orange-400/50 bg-orange-600/30 px-4 py-2 text-xs font-bold text-orange-100 hover:bg-orange-600/50 cursor-pointer"
                >
                  تحدث مع عمي رشيد
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {FOOD_ITEMS.filter((f) => f.source === 'pizza' || f.source === 'both').map((f) => (
                  <div key={f.id} className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#122030] p-4">
                    <div>
                      <h3 className="text-sm font-bold text-[#f4f1ea]">{f.name}</h3>
                      <p className="mt-1 text-xs text-[#cbd5e1]">{f.description}</p>
                      <div className="mt-2 text-[11px] text-[#e2b356] tabular-nums">
                        مؤشر الحب مع كيراكي +{f.loveBonus}%
                      </div>
                    </div>
                    <button
                      onClick={() => props.onBuyFood(f.id)}
                      className="mt-3 w-full rounded-lg bg-[#e2b356] py-2 text-xs font-bold text-[#0c1520] hover:bg-[#efc36c] cursor-pointer"
                    >
                      شراء · {f.priceDzd.toLocaleString('ar-DZ')} دج
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}

          {modal === 'black_market' && (
            <>
              <div className="flex items-center justify-between gap-3 rounded-xl border border-purple-400/30 bg-[#1c1328] p-4">
                <p className="text-xs text-purple-100/90 leading-relaxed">
                  أدوات خيالية داخل اللعبة فقط. السكاكين المطوية والمعدات الخاصة تُباع هنا فقط بعيداً عن وسط العاصمة.
                </p>
                <button
                  onClick={() => props.onOpenChatWith('dealer')}
                  className="rounded-lg border border-purple-400/40 bg-purple-700/30 px-3 py-2 text-xs font-bold text-purple-100 hover:bg-purple-700/50 shrink-0 cursor-pointer"
                >
                  حوار التاجر
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {WEAPONS.map((w) => {
                  const owned = props.ownedWeapons.includes(w.id);
                  const active = props.activeWeaponId === w.id;
                  return (
                    <div key={w.id} className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#122030] p-4">
                      <div>
                        <div className="flex items-center justify-between text-xs text-[#94a3b8]">
                          <span>{w.category}</span>
                          <span className="tabular-nums">قوة {w.damage}</span>
                        </div>
                        <h3 className="mt-1 text-sm font-bold text-[#f4f1ea]">{w.name}</h3>
                        <p className="mt-1 text-xs text-[#cbd5e1]">{w.description}</p>
                      </div>
                      <button
                        onClick={() => props.onBuyOrEquipWeapon(w.id, w.priceDzd, w.name)}
                        className={`mt-3 w-full rounded-lg py-2 text-xs font-bold cursor-pointer ${
                          active
                            ? 'bg-emerald-700 text-white'
                            : owned
                              ? 'bg-white/10 text-[#f4f1ea]'
                              : 'bg-purple-600 text-white hover:bg-purple-500'
                        }`}
                      >
                        {active ? 'مُجهّز' : owned ? 'تجهيز' : `شراء · ${w.priceDzd.toLocaleString('ar-DZ')} دج`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {modal === 'lawyer' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-amber-400/30 bg-[#1b1912] p-4">
                <p className="text-sm text-amber-100 leading-relaxed">
                  بدون توكيل المحامي، تبقى العقوبة ممتدة حتى 20 دقيقة كاملة. بدفع الكفالة بالدينار الجزائري نُخرج الشريك فوراً!
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#122030] p-4">
                <div>
                  <h3 className="text-sm font-bold">
                    {isJailed ? 'الشريك محتجز حالياً' : 'لا يوجد معتقل حالياً'}
                  </h3>
                  {props.jailedMaleSeconds > 0 && (
                    <p className="text-xs text-red-300 tabular-nums">متبقي للشاب: {formatTimeMmSs(props.jailedMaleSeconds)}</p>
                  )}
                  {props.jailedFemaleSeconds > 0 && (
                    <p className="text-xs text-red-300 tabular-nums">متبقي لكيراكي: {formatTimeMmSs(props.jailedFemaleSeconds)}</p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => props.onOpenChatWith('lawyer')}
                    className="rounded-lg border border-white/15 bg-white/5 px-4 py-2 text-xs font-bold text-[#f4f1ea] cursor-pointer"
                  >
                    محادثة المحامي
                  </button>
                  <button
                    disabled={!isJailed}
                    onClick={props.onPayLawyer}
                    className="rounded-lg bg-[#e2b356] px-4 py-2 text-xs font-bold text-[#0c1520] disabled:opacity-40 cursor-pointer"
                  >
                    دفع الكفالة · {LAWYER_BAIL_DZD.toLocaleString('ar-DZ')} دج
                  </button>
                </div>
              </div>
            </div>
          )}

          {modal === 'prison' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-white/10 bg-[#122030] p-4">
                <h3 className="text-sm font-bold text-[#f4f1ea]">حالة السجن الحالية</h3>
                <p className="mt-2 text-xs text-[#cbd5e1] leading-relaxed">
                  {props.jailedMaleSeconds > 0 && `البطل المقنع في السجن — الوقت المتبقي: ${formatTimeMmSs(props.jailedMaleSeconds)}`}
                  {props.jailedFemaleSeconds > 0 && `كيراكي في السجن — الوقت المتبقي: ${formatTimeMmSs(props.jailedFemaleSeconds)}`}
                  {!isJailed && 'لا يوجد أحد من الثنائي داخل السجن الآن.'}
                </p>
                <p className="mt-2 text-xs text-[#94a3b8]">
                  تسليم «القفة» يرفع مؤشر الحب +35% ويُقلص العقوبة إلى النصف! ويمكنك التوجه إلى مكتب المحامي لدفع الكفالة والخروج الفوري.
                </p>
              </div>
              <button
                onClick={props.onDeliverGoffa}
                disabled={!props.hasGoffa || !isJailed}
                className="w-full rounded-xl bg-[#e2b356] py-3 text-sm font-extrabold text-[#0c1520] disabled:opacity-40 cursor-pointer"
              >
                {props.hasGoffa ? 'تسليم القفة عند باب السجن' : 'اشترِ القفة أولاً من محطة الوقود (2500 دج)'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
