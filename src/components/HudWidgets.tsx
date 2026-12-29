import { useRef, useState } from 'react';
import { LANDMARKS, WORLD_HALF_SIZE } from '../game/data';

interface HoldSwitchButtonProps {
  activeCharacter: 'protagonist' | 'girlfriend';
  onSwitchComplete: () => void;
}

// Button the player HOLDS for 0.7s to switch between masked protagonist and girlfriend Kiraki!
export function HoldSwitchButton({ activeCharacter, onSwitchComplete }: HoldSwitchButtonProps) {
  const [progress, setProgress] = useState(0);
  const timerRef = useRef<number | null>(null);
  const startRef = useRef(0);
  const HOLD_MS = 700;

  const stop = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setProgress(0);
  };

  const start = () => {
    stop();
    startRef.current = performance.now();
    timerRef.current = window.setInterval(() => {
      const elapsed = performance.now() - startRef.current;
      const pct = Math.min(1, elapsed / HOLD_MS);
      setProgress(pct);
      if (pct >= 1) {
        stop();
        onSwitchComplete();
      }
    }, 30);
  };

  const circumference = 2 * Math.PI * 22;

  return (
    <button
      onPointerDown={start}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      title="اضغط مطولاً لتبديل الشخصية"
      className="relative flex h-13 w-13 items-center justify-center rounded-full bg-[#0c1520]/90 border border-[#e2b356]/55 text-[#f4f1ea] active:scale-95 transition-transform cursor-pointer select-none"
    >
      <svg className="absolute inset-0 -rotate-90 h-full w-full" viewBox="0 0 52 52">
        <circle cx="26" cy="26" r="22" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="3.5" />
        <circle
          cx="26"
          cy="26"
          r="22"
          fill="none"
          stroke="#e2b356"
          strokeWidth="3.5"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - progress)}
        />
      </svg>
      <span className="text-[11px] font-bold leading-none text-center">
        {activeCharacter === 'protagonist' ? 'تبديل\nلفتاة' : 'تبديل\nلشاب'}
      </span>
    </button>
  );
}

interface MiniMapProps {
  playerX: number;
  playerZ: number;
  policePositions: { x: number; z: number }[];
}

export function AlgiersMiniMap({ playerX, playerZ, policePositions }: MiniMapProps) {
  const size = 112;
  const toMap = (val: number) => ((val + WORLD_HALF_SIZE) / (WORLD_HALF_SIZE * 2)) * size;
  return (
    <div
      className="relative rounded-xl border border-white/15 bg-[#0c1520]/85 overflow-hidden shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {/* Bay of Algiers water band at top */}
        <rect x="0" y="0" width={size} height={toMap(-102)} fill="#0f4c75" opacity="0.85" />
        {/* Main roads */}
        <line x1="0" y1={toMap(-90)} x2={size} y2={toMap(-90)} stroke="#475569" strokeWidth="3" />
        <line x1="0" y1={toMap(18)} x2={size} y2={toMap(18)} stroke="#475569" strokeWidth="2.5" />
        <line x1={toMap(0)} y1={toMap(-90)} x2={toMap(0)} y2={size} stroke="#475569" strokeWidth="2.5" />
        <line x1={toMap(52)} y1={toMap(-90)} x2={toMap(52)} y2={size} stroke="#475569" strokeWidth="2" />
        <line x1={toMap(-56)} y1={toMap(-90)} x2={toMap(-56)} y2={size} stroke="#475569" strokeWidth="2" />
        {/* Landmarks */}
        {LANDMARKS.map((lm) => (
          <circle
            key={lm.id}
            cx={toMap(lm.x)}
            cy={toMap(lm.z)}
            r={lm.id === 'maqam_echahid' || lm.id === 'grande_poste' ? 3.5 : 2.5}
            fill={lm.color}
          />
        ))}
        {/* Police cars */}
        {policePositions.map((p, i) => (
          <circle key={i} cx={toMap(p.x)} cy={toMap(p.z)} r="3.2" fill="#ef4444" stroke="#3b82f6" strokeWidth="1.2" />
        ))}
        {/* Player marker */}
        <circle cx={toMap(playerX)} cy={toMap(playerZ)} r="4" fill="#facc15" stroke="#0c1520" strokeWidth="1.5" />
      </svg>
      <div className="pointer-events-none absolute bottom-1 right-1.5 text-[9px] font-bold text-[#e2b356]">
        الجزائر 16
      </div>
    </div>
  );
}
