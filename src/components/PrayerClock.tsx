import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import { currentSlotIndex, formatSlotTime, type PrayerSlot } from "@/lib/prayer-data";
import { useSlotDuration } from "@/lib/prayer-settings";
import { cn } from "@/lib/utils";

interface Props {
  slots: PrayerSlot[];
  onSelect?: (slot: PrayerSlot) => void;
}

// Relógio circular 24h dividido conforme a duração configurada
export const PrayerClock = ({ slots, onSelect }: Props) => {
  useSlotDuration();
  const total = slots.length || 96;
  const [now, setNow] = useState(currentSlotIndex());
  useEffect(() => {
    const t = setInterval(() => setNow(currentSlotIndex()), 30000);
    return () => clearInterval(t);
  }, []);

  const size = 520;
  const cx = size / 2;
  const cy = size / 2;
  const rOuter = 240;
  const rInner = 175;

  return (
    <div className="relative w-full max-w-[560px] mx-auto aspect-square">
      <svg viewBox={`0 0 ${size} ${size}`} className="w-full h-full drop-shadow-[0_0_40px_hsl(43_60%_60%_/_0.15)]">
        <defs>
          <radialGradient id="clockBg" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="hsl(222 50% 18%)" />
            <stop offset="100%" stopColor="hsl(222 55% 10%)" />
          </radialGradient>
        </defs>
        <circle cx={cx} cy={cy} r={rOuter + 10} fill="url(#clockBg)" stroke="hsl(43 47% 53% / 0.2)" strokeWidth="1" />

        {slots.map((slot) => {
          const angle = (slot.index / total) * 2 * Math.PI - Math.PI / 2;
          const next = ((slot.index + 1) / total) * 2 * Math.PI - Math.PI / 2;
          const x1 = cx + rInner * Math.cos(angle);
          const y1 = cy + rInner * Math.sin(angle);
          const x2 = cx + rOuter * Math.cos(angle);
          const y2 = cy + rOuter * Math.sin(angle);
          const x3 = cx + rOuter * Math.cos(next);
          const y3 = cy + rOuter * Math.sin(next);
          const x4 = cx + rInner * Math.cos(next);
          const y4 = cy + rInner * Math.sin(next);
          const path = `M${x1},${y1} L${x2},${y2} A${rOuter},${rOuter} 0 0,1 ${x3},${y3} L${x4},${y4} A${rInner},${rInner} 0 0,0 ${x1},${y1} Z`;
          const isNow = slot.index === now;
          const covered = slot.intercessors.length > 0;
          const fill = isNow
            ? "hsl(43 70% 60%)"
            : covered
              ? "hsl(105 16% 51% / 0.7)"
              : "hsl(4 45% 52% / 0.45)";
          // Texto do nome no setor
          const midAngle = ((slot.index + 0.5) / total) * 2 * Math.PI - Math.PI / 2;
          const rMid = (rInner + rOuter) / 2;
          const tx = cx + rMid * Math.cos(midAngle);
          const ty = cy + rMid * Math.sin(midAngle);
          let rotDeg = (midAngle * 180) / Math.PI + 90;
          // mantém o texto legível (sem ficar de cabeça pra baixo)
          if (rotDeg > 90 && rotDeg < 270) rotDeg += 180;
          const first = covered ? slot.intercessors[0].name.split(" ")[0].slice(0, 7) : "";
          const extra = slot.intercessors.length > 1 ? `+${slot.intercessors.length - 1}` : "";
          return (
            <g key={slot.index}>
              <motion.path
                d={path}
                fill={fill}
                stroke="hsl(222 55% 10%)"
                strokeWidth="0.5"
                className={cn("cursor-pointer transition-all", isNow && "animate-pulse-glow")}
                whileHover={{ opacity: 0.85 }}
                onClick={() => onSelect?.(slot)}
              />
              {covered && (
                <text
                  x={tx}
                  y={ty}
                  transform={`rotate(${rotDeg} ${tx} ${ty})`}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  className={cn(
                    "pointer-events-none text-[7px] font-sans font-medium",
                    isNow ? "fill-secondary-foreground" : "fill-foreground",
                  )}
                >
                  {first}{extra ? ` ${extra}` : ""}
                </text>
              )}
            </g>
          );
        })}

        {/* Marcadores de horas */}
        {Array.from({ length: 24 }).map((_, h) => {
          const angle = (h / 24) * 2 * Math.PI - Math.PI / 2;
          const r = rInner - 18;
          const x = cx + r * Math.cos(angle);
          const y = cy + r * Math.sin(angle);
          return (
            <text
              key={h}
              x={x}
              y={y}
              textAnchor="middle"
              dominantBaseline="middle"
              className="fill-muted-foreground text-[11px] font-sans"
            >
              {String(h).padStart(2, "0")}
            </text>
          );
        })}
        {/* Centro */}
        <circle cx={cx} cy={cy} r={130} fill="hsl(222 55% 10%)" stroke="hsl(43 47% 53% / 0.3)" strokeWidth="1" />
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center px-12">
        <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Orando agora</p>
        <p className="font-serif text-2xl text-secondary mt-2">
          {slots[now]?.intercessors[0]?.name ?? "Vago"}
        </p>
        <p className="text-xs text-muted-foreground mt-1">
          {formatSlotTime(slots[now]?.startMinutes ?? 0)}
        </p>
      </div>
    </div>
  );
};
