import { useEffect, useState } from 'react';
import { LogOut, Trophy, X } from 'lucide-react';
import {
  fetchLeaderboard,
  sanitizeNickname,
  type LeaderboardEntry,
} from '../lib/firebase';

interface LeaderboardModalProps {
  open: boolean;
  userUid: string | null;
  userEmail: string | null;
  nickname: string;
  onClose: () => void;
  onSignInGoogle: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSaveNickname: (name: string) => Promise<void>;
  onSyncScoreNow: () => Promise<void>;
}

export function LeaderboardModal({
  open,
  userUid,
  userEmail,
  nickname,
  onClose,
  onSignInGoogle,
  onSignOut,
  onSaveNickname,
  onSyncScoreNow,
}: LeaderboardModalProps) {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nickDraft, setNickDraft] = useState(nickname);
  const [savingNick, setSavingNick] = useState(false);

  useEffect(() => {
    setNickDraft(nickname);
  }, [nickname]);

  const loadList = async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchLeaderboard(25);
      setEntries(list);
    } catch {
      setError('تعذر جلب قائمة المتصدرين الآن.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) {
      void loadList();
    }
  }, [open]);

  if (!open) return null;

  const handleSaveNick = async () => {
    const clean = sanitizeNickname(nickDraft);
    if (clean.length < 2) {
      setError('الرجاء كتابة اسم مستعار لا يقل عن حرفين.');
      return;
    }
    setSavingNick(true);
    setError(null);
    try {
      await onSaveNickname(clean);
      await onSyncScoreNow();
      await loadList();
    } catch {
      setError('تعذر حفظ الاسم المستعار.');
    } finally {
      setSavingNick(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-xl max-h-[85vh] flex flex-col rounded-2xl border border-white/15 bg-[#0e1926] text-[#f4f1ea] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4 shrink-0">
          <div className="flex items-center gap-2.5">
            <Trophy className="w-5 h-5 text-[#e2b356]" />
            <div>
              <h2 className="text-lg font-extrabold">قائمة المتصدرين (الطوب)</h2>
              <p className="text-xs text-[#94a3b8]">سجل بحساب Google واكتب اسمك المستعار ليظهر في الصدارة</p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-lg border border-white/15 p-2 text-[#cbd5e1] cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="panel-scroll overflow-y-auto p-5 space-y-4">
          {/* Account box */}
          <div className="rounded-xl border border-white/10 bg-[#122030] p-4 space-y-3">
            {!userUid ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-[#cbd5e1]">
                  سجّل الدخول بحساب Google لحفظ تقدمك، دراجاتك، واسمك المستعار في الطوب العالمي.
                </p>
                <button
                  onClick={() => void onSignInGoogle()}
                  className="rounded-lg bg-[#e2b356] px-4 py-2 text-xs font-extrabold text-[#0c1520] hover:bg-[#efc36c] cursor-pointer"
                >
                  تسجيل الدخول بحساب Google
                </button>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-[#94a3b8] truncate">الحساب المتصل: {userEmail ?? 'Google'}</span>
                  <button
                    onClick={() => void onSignOut()}
                    className="flex items-center gap-1 text-red-300 hover:text-red-200 cursor-pointer shrink-0"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    خروج
                  </button>
                </div>
                <div className="flex gap-2">
                  <input
                    value={nickDraft}
                    onChange={(e) => setNickDraft(e.target.value)}
                    maxLength={24}
                    placeholder="اكتب اسمك المستعار للطوب..."
                    className="flex-1 rounded-lg border border-white/15 bg-[#0c1520] px-3 py-2 text-xs text-[#f4f1ea] focus:outline-none focus:border-[#e2b356]"
                  />
                  <button
                    onClick={() => void handleSaveNick()}
                    disabled={savingNick}
                    className="rounded-lg bg-[#e2b356] px-4 py-2 text-xs font-bold text-[#0c1520] disabled:opacity-50 cursor-pointer"
                  >
                    {savingNick ? 'جاري الحفظ...' : 'حفظ ونشر في الطوب'}
                  </button>
                </div>
              </>
            )}
          </div>

          {error && <p className="text-xs text-red-400">{error}</p>}

          {/* Rankings */}
          <div className="space-y-2">
            {loading && <p className="py-6 text-center text-xs text-[#94a3b8]">جاري تحميل الطوب...</p>}
            {!loading && entries.length === 0 && (
              <p className="py-6 text-center text-xs text-[#94a3b8]">
                لا توجد أسماء مسجلة بعد — كن أول من يتصدر قائمة الجزائر 16!
              </p>
            )}
            {entries.map((e, idx) => (
              <div
                key={e.uid}
                className={`flex items-center justify-between rounded-xl border px-4 py-3 ${
                  e.uid === userUid
                    ? 'border-[#e2b356]/60 bg-[#1a2b3f]'
                    : 'border-white/10 bg-[#111e2c]'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="w-6 text-center font-mono text-sm font-bold text-[#e2b356] tabular-nums">
                    #{idx + 1}
                  </span>
                  <div>
                    <p className="text-sm font-bold text-[#f4f1ea]">{e.nickname}</p>
                    <p className="text-[11px] text-[#94a3b8]">
                      {e.activeVehicleName} · {e.escapesCompleted} هروب
                    </p>
                  </div>
                </div>
                <div className="text-left tabular-nums">
                  <p className="text-sm font-extrabold text-[#e2b356]">{e.score.toLocaleString('ar-DZ')} نقطة</p>
                  <p className="text-[10px] text-[#94a3b8]">{e.moneyDzd.toLocaleString('ar-DZ')} دج</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
