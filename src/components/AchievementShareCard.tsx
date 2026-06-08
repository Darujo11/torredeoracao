import { forwardRef } from "react";
import type { Achievement } from "@/lib/achievements";
import { Flame, Moon, HandHeart, ShieldCheck } from "lucide-react";

const EMOJI_MAP = new Map<Achievement["icon"], string>([
  [Flame, "🔥"],
  [Moon, "🌙"],
  [HandHeart, "🤲"],
  [ShieldCheck, "🛡️"],
]);

const VERSES: Record<string, { text: string; ref: string }> = {
  "sentinela-madrugada": {
    text: "Ó Deus, tu és o meu Deus; eu te busco intensamente.",
    ref: "Salmo 63:1",
  },
  "coracao-disponivel": {
    text: "Carregai os fardos uns dos outros.",
    ref: "Gálatas 6:2",
  },
  "guardiao-turnos": {
    text: "Busquei alguém que se pusesse na brecha diante de mim.",
    ref: "Ezequiel 22:30",
  },
};

const DEFAULT_VERSE = {
  text: "A oração do justo tem grande poder e produz resultados.",
  ref: "Tiago 5:16",
};

interface Props {
  achievement: Achievement;
  streak: number;
  totalPrayers: number;
  earnedCount: number;
}

export const AchievementShareCard = forwardRef<HTMLDivElement, Props>(
  ({ achievement, streak, totalPrayers, earnedCount }, ref) => {
    const emoji = EMOJI_MAP.get(achievement.icon) ?? "⭐";
    const verse = VERSES[achievement.id] ?? DEFAULT_VERSE;

    return (
      <div
        style={{
          position: "fixed",
          top: 0,
          left: "-9999px",
          width: "440px",
          zIndex: -1,
          pointerEvents: "none",
        }}
        aria-hidden
      >
        <div
          ref={ref}
          style={{
            width: "440px",
            background: "#0e1520",
            borderRadius: "16px",
            overflow: "hidden",
            fontFamily: "Inter, -apple-system, BlinkMacSystemFont, sans-serif",
          }}
        >
          {/* linha dourada */}
          <div
            style={{
              height: "3px",
              background:
                "linear-gradient(90deg, transparent 0%, #f59e0b 40%, #d97706 60%, transparent 100%)",
            }}
          />

          <div style={{ padding: "28px 28px 24px" }}>
            {/* badge + título */}
            <div style={{ display: "flex", alignItems: "center", gap: "16px", marginBottom: "20px" }}>
              <div
                style={{
                  width: "64px",
                  height: "64px",
                  borderRadius: "50%",
                  background: "linear-gradient(135deg, #f59e0b 0%, #d97706 100%)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "28px",
                  boxShadow: "0 0 24px -4px rgba(245,158,11,0.65)",
                  flexShrink: 0,
                }}
              >
                {emoji}
              </div>
              <div>
                <div
                  style={{
                    fontSize: "10px",
                    letterSpacing: "0.2em",
                    textTransform: "uppercase",
                    color: "#c9a227",
                    marginBottom: "4px",
                  }}
                >
                  Conquista desbloqueada
                </div>
                <div
                  style={{
                    fontSize: "22px",
                    fontWeight: 700,
                    color: "#f5ecd0",
                    lineHeight: 1.15,
                  }}
                >
                  {achievement.title}
                </div>
                <div style={{ fontSize: "12px", color: "#6b7280", marginTop: "3px" }}>
                  {achievement.description}
                </div>
              </div>
            </div>

            {/* stats */}
            <div
              style={{
                display: "flex",
                gap: "1px",
                background: "rgba(255,255,255,0.06)",
                borderRadius: "10px",
                overflow: "hidden",
                marginBottom: "20px",
              }}
            >
              {[
                { v: streak, k: streak === 1 ? "dia" : "dias" },
                { v: totalPrayers, k: "orações" },
                { v: earnedCount, k: "conquistas" },
              ].map(({ v, k }) => (
                <div
                  key={k}
                  style={{
                    flex: 1,
                    padding: "10px 8px",
                    background: "rgba(255,255,255,0.03)",
                    textAlign: "center",
                  }}
                >
                  <div style={{ fontSize: "20px", fontWeight: 700, color: "#c9a227" }}>{v}</div>
                  <div
                    style={{
                      fontSize: "9px",
                      color: "#6b7280",
                      textTransform: "uppercase",
                      letterSpacing: "0.1em",
                      marginTop: "2px",
                    }}
                  >
                    {k}
                  </div>
                </div>
              ))}
            </div>

            {/* rodapé */}
            <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
              <div
                style={{
                  fontSize: "9px",
                  color: "#374151",
                  letterSpacing: "0.15em",
                  textTransform: "uppercase",
                }}
              >
                Torre de Oração
              </div>
              <div
                style={{
                  fontSize: "9px",
                  color: "rgba(201,162,39,0.65)",
                  fontStyle: "italic",
                  textAlign: "right",
                  maxWidth: "230px",
                  lineHeight: 1.5,
                }}
              >
                "{verse.text}"
                <br />
                <span style={{ fontStyle: "normal", color: "rgba(201,162,39,0.4)" }}>
                  — {verse.ref}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }
);

AchievementShareCard.displayName = "AchievementShareCard";
