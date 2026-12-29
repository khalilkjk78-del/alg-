import { useState } from 'react';
import { Car, Heart, MessageCircle, PhoneCall, Send, ShoppingBag, X } from 'lucide-react';
import { FOOD_ITEMS, LANDMARKS, type LandmarkId } from '../game/data';
import type { HudSnapshot } from '../game/AlgiersGameEngine';

export type NpcPersonaId = 'kiraki' | 'pizza' | 'dealer' | 'lawyer' | 'taxi';

interface ChatMsg {
  role: 'user' | 'npc';
  text: string;
}

const NPC_NAMES: Record<NpcPersonaId, string> = {
  kiraki: 'كيراكي (حبيبتك)',
  pizza: 'عمي رشيد (بيتزا الجبانة)',
  dealer: 'المخفي (السوق السوداء)',
  lawyer: 'الأستاذ بن علي (المحامي)',
  taxi: 'سفيان (سائق التاكسي)',
};

interface SmartphonePanelProps {
  open: boolean;
  initialTab: 'home' | 'chat' | 'taxi' | 'bag';
  initialNpc: NpcPersonaId;
  snap: HudSnapshot;
  onClose: () => void;
  onCallGirlfriend: () => void;
  onCallTaxi: (id: LandmarkId) => void;
  onEatItem: (id: string) => void;
  onGiftItem: (id: string) => void;
  onReplayEscape: () => void;
}

export function SmartphonePanel({
  open,
  initialTab,
  initialNpc,
  snap,
  onClose,
  onCallGirlfriend,
  onCallTaxi,
  onEatItem,
  onGiftItem,
  onReplayEscape,
}: SmartphonePanelProps) {
  const [tab, setTab] = useState<'home' | 'chat' | 'taxi' | 'bag'>(initialTab);
  const [npcId, setNpcId] = useState<NpcPersonaId>(initialNpc);
  const [messagesByNpc, setMessagesByNpc] = useState<Record<string, ChatMsg[]>>({
    kiraki: [{ role: 'npc', text: 'واش راك الزين؟ راني نستنى فيك نديرو تور بين البريد المركزي والكورنيش!' }],
    pizza: [{ role: 'npc', text: 'جبانا! الجبانا! كول هنا موت لهيه! واش تحب نوجدلك اليوم؟' }],
    dealer: [{ role: 'npc', text: 'احكي بصوت واطي... واش خصك من أدوات القصبة؟' }],
    lawyer: [{ role: 'npc', text: 'مرحباً بك في مكتب الأستاذ بن علي. كاش قضية أو كفالة؟' }],
    taxi: [{ role: 'npc', text: 'أهلاً خويا! التاكسي واجد، وين تحب نوصلك في العاصمة؟' }],
  });
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  if (!open) return null;

  const activeMsgs = messagesByNpc[npcId] ?? [];

  const sendMessage = async () => {
    const text = draft.trim();
    if (!text || sending) return;
    setDraft('');
    setChatError(null);
    const updated: ChatMsg[] = [...activeMsgs, { role: 'user', text }];
    setMessagesByNpc((prev) => ({ ...prev, [npcId]: updated }));
    setSending(true);
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          npcId,
          message: text,
          history: updated.slice(-6),
          context: {
            loveMeter: snap.loveMeter,
            activeCharacter: snap.activeCharacter,
            moneyDzd: snap.moneyDzd,
            inPrison:
              (snap.activeCharacter === 'protagonist' && snap.jailedMaleSeconds > 0) ||
              (snap.activeCharacter === 'girlfriend' && snap.jailedFemaleSeconds > 0),
            partnerInPrison:
              (snap.activeCharacter === 'protagonist' && snap.jailedFemaleSeconds > 0) ||
              (snap.activeCharacter === 'girlfriend' && snap.jailedMaleSeconds > 0),
            landmark: snap.landmarkName,
            wantedLevel: snap.wantedLevel,
          },
        }),
      });
      const data = (await res.json()) as { reply?: string; error?: string };
      if (!res.ok || !data.reply) {
        setChatError(data.error || 'تعذر الاتصال بالذكاء الاصطناعي.');
      } else {
        setMessagesByNpc((prev) => ({
          ...prev,
          [npcId]: [...(prev[npcId] ?? []), { role: 'npc', text: data.reply! }],
        }));
      }
    } catch {
      setChatError('حدث خطأ في الشبكة أثناء إرسال الرسالة.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed bottom-4 left-4 z-40 w-[min(340px,92vw)] h-[min(520px,80vh)] flex flex-col rounded-3xl border border-white/20 bg-[#0c1622] text-[#f4f1ea] shadow-2xl overflow-hidden">
      {/* Phone Top Bar */}
      <div className="flex items-center justify-between border-b border-white/10 bg-[#101e2e] px-4 py-3 shrink-0">
        <div>
          <p className="text-xs font-extrabold text-[#e2b356]">هاتف العاصمة الذكي</p>
          <p className="text-[10px] text-[#94a3b8] tabular-nums">{snap.landmarkName}</p>
        </div>
        <button onClick={onClose} className="rounded-lg p-1.5 text-[#cbd5e1] hover:bg-white/10 cursor-pointer">
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Content */}
      <div className="panel-scroll flex-1 overflow-y-auto p-3.5">
        {tab === 'home' && (
          <div className="space-y-2.5">
            <button
              onClick={() => {
                onCallGirlfriend();
                onClose();
              }}
              className="w-full flex items-center justify-between rounded-xl border border-rose-400/30 bg-rose-950/50 p-3.5 text-right hover:bg-rose-900/50 cursor-pointer"
            >
              <div>
                <p className="text-sm font-bold text-rose-100">اتصل بكيراكي</p>
                <p className="text-[11px] text-rose-200/80 tabular-nums">مؤشر الحب: {snap.loveMeter}%</p>
              </div>
              <Heart className="w-5 h-5 text-rose-400" />
            </button>

            <button
              onClick={() => setTab('chat')}
              className="w-full flex items-center justify-between rounded-xl border border-[#e2b356]/30 bg-[#162638] p-3.5 text-right hover:bg-[#1e324a] cursor-pointer"
            >
              <div>
                <p className="text-sm font-bold text-[#f4f1ea]">محادثات الذكاء الاصطناعي</p>
                <p className="text-[11px] text-[#94a3b8]">كيراكي · عمي رشيد · التاجر · المحامي</p>
              </div>
              <MessageCircle className="w-5 h-5 text-[#e2b356]" />
            </button>

            <button
              onClick={() => setTab('taxi')}
              className="w-full flex items-center justify-between rounded-xl border border-amber-400/30 bg-[#231f10] p-3.5 text-right hover:bg-[#312b15] cursor-pointer"
            >
              <div>
                <p className="text-sm font-bold text-amber-200">طلب تاكسي العاصمة</p>
                <p className="text-[11px] text-amber-100/70">توصيل فوري لأي معلم · 500 دج</p>
              </div>
              <Car className="w-5 h-5 text-amber-400" />
            </button>

            <button
              onClick={() => setTab('bag')}
              className="w-full flex items-center justify-between rounded-xl border border-emerald-400/25 bg-[#10241d] p-3.5 text-right hover:bg-[#153127] cursor-pointer"
            >
              <div>
                <p className="text-sm font-bold text-emerald-100">الحقيبة والأكل والقفة</p>
                <p className="text-[11px] text-emerald-200/70 tabular-nums">
                  {snap.inventory.reduce((s, i) => s + i.count, 0)} عناصر جاهزة
                </p>
              </div>
              <ShoppingBag className="w-5 h-5 text-emerald-400" />
            </button>

            <button
              onClick={() => {
                onReplayEscape();
                onClose();
              }}
              className="w-full rounded-xl border border-white/15 bg-white/5 p-3 text-center text-xs font-bold text-[#f4f1ea] hover:bg-white/10 cursor-pointer"
            >
              إعادة مهمة الهروب الأسطوري من مقام الشهيد
            </button>
          </div>
        )}

        {tab === 'chat' && (
          <div className="flex flex-col h-full">
            <div className="flex gap-1.5 overflow-x-auto pb-2 shrink-0">
              {(Object.keys(NPC_NAMES) as NpcPersonaId[]).map((id) => (
                <button
                  key={id}
                  onClick={() => {
                    setNpcId(id);
                    setChatError(null);
                  }}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                    npcId === id ? 'bg-[#e2b356] text-[#0c1520]' : 'bg-white/10 text-[#cbd5e1]'
                  }`}
                >
                  {id === 'kiraki'
                    ? 'كيراكي'
                    : id === 'pizza'
                      ? 'البيتزا'
                      : id === 'dealer'
                        ? 'التاجر'
                        : id === 'lawyer'
                          ? 'المحامي'
                          : 'التاكسي'}
                </button>
              ))}
            </div>
            <p className="text-[10px] text-[#94a3b8] mb-2">{NPC_NAMES[npcId]}</p>
            <div className="panel-scroll flex-1 overflow-y-auto space-y-2 pb-2">
              {activeMsgs.map((m, i) => (
                <div
                  key={i}
                  className={`rounded-xl px-3 py-2 text-xs leading-relaxed max-w-[88%] ${
                    m.role === 'user'
                      ? 'mr-auto bg-[#e2b356] text-[#0c1520] font-semibold'
                      : 'ml-auto bg-[#18293c] text-[#f4f1ea]'
                  }`}
                >
                  {m.text}
                </div>
              ))}
              {sending && <p className="text-[11px] text-[#94a3b8]">يكتب الآن...</p>}
              {chatError && <p className="text-[11px] text-red-400">{chatError}</p>}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendMessage();
              }}
              className="mt-2 flex items-center gap-1.5 shrink-0"
            >
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="اكتب رسالتك بالدارجة أو العربية..."
                className="flex-1 rounded-lg border border-white/15 bg-[#122030] px-3 py-2 text-xs text-[#f4f1ea] placeholder:text-[#64748b] focus:outline-none focus:border-[#e2b356]"
              />
              <button
                type="submit"
                disabled={sending}
                className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#e2b356] text-[#0c1520] disabled:opacity-50 cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        )}

        {tab === 'taxi' && (
          <div className="space-y-2">
            {LANDMARKS.map((lm) => (
              <button
                key={lm.id}
                onClick={() => {
                  onCallTaxi(lm.id);
                  onClose();
                }}
                className="w-full flex items-center justify-between rounded-xl border border-white/10 bg-[#122030] px-3.5 py-2.5 text-right hover:border-amber-400/50 cursor-pointer"
              >
                <span className="text-xs font-bold text-[#f4f1ea]">{lm.name}</span>
                <span className="text-[11px] text-amber-300 tabular-nums">500 دج</span>
              </button>
            ))}
          </div>
        )}

        {tab === 'bag' && (
          <div className="space-y-2.5">
            {snap.inventory.length === 0 && (
              <p className="py-8 text-center text-xs text-[#94a3b8]">
                حقيبتك فارغة — مرّ على محطة الوقود أو بيتزا الجبانة.
              </p>
            )}
            {snap.inventory.map(({ itemId, count }) => {
              const item = FOOD_ITEMS.find((f) => f.id === itemId);
              if (!item) return null;
              return (
                <div key={itemId} className="rounded-xl border border-white/10 bg-[#122030] p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#f4f1ea]">{item.name}</span>
                    <span className="text-xs text-[#e2b356] tabular-nums">×{count}</span>
                  </div>
                  <div className="mt-2.5 flex gap-2">
                    <button
                      onClick={() => onEatItem(itemId)}
                      className="flex-1 rounded-lg bg-[#e2b356] py-1.5 text-[11px] font-bold text-[#0c1520] cursor-pointer"
                    >
                      {item.isGoffa ? 'تسليم للسجن' : 'أكل بيد واحدة'}
                    </button>
                    {!item.isGoffa && (
                      <button
                        onClick={() => onGiftItem(itemId)}
                        className="flex-1 rounded-lg bg-rose-900/70 py-1.5 text-[11px] font-bold text-rose-100 cursor-pointer"
                      >
                        إهداء لكيراكي
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Bottom Tabs */}
      <div className="grid grid-cols-4 border-t border-white/10 bg-[#0a121c] shrink-0">
        {[
          { id: 'home', label: 'الرئيسية', icon: PhoneCall },
          { id: 'chat', label: 'المحادثة', icon: MessageCircle },
          { id: 'taxi', label: 'تاكسي', icon: Car },
          { id: 'bag', label: 'الحقيبة', icon: ShoppingBag },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id as 'home' | 'chat' | 'taxi' | 'bag')}
              className={`flex flex-col items-center gap-0.5 py-2.5 text-[10px] font-bold cursor-pointer ${
                tab === t.id ? 'text-[#e2b356]' : 'text-[#94a3b8]'
              }`}
            >
              <Icon className="w-4 h-4" />
              {t.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
