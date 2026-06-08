import { useRef, useState } from "react";
import html2canvas from "html2canvas";
import { Check, Share2, X } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { AchievementShareCard } from "@/components/AchievementShareCard";
import type { Achievement } from "@/lib/achievements";

interface Props {
  achievement: Achievement;
  streak: number;
  totalPrayers: number;
  earnedCount: number;
  onClose: () => void;
}

const PARTICLES = Array.from({ length: 12 }, (_, i) => i);

export function AchievementCelebrationModal({
  achievement,
  streak,
  totalPrayers,
  earnedCount,
  onClose,
}: Props) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [sharing, setSharing] = useState(false);
  const Icon = achievement.icon;

  const handleShare = async () => {
    if (!cardRef.current || sharing) return;
    setSharing(true);
    try {
      const canvas = await html2canvas(cardRef.current, {
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: "#0e1520",
      });

      const blob = await new Promise<Blob | null>((res) =>
        canvas.toBlob(res, "image/png")
      );
      if (!blob) throw new Error("Falha ao gerar imagem");

      const file = new File([blob], `conquista-${achievement.id}.png`, {
        type: "image/png",
      });

      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: `Conquista: ${achievement.title}`,
          text: `Desbloqueei a conquista "${achievement.title}" na Torre de Oração! 🔥`,
        });
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `conquista-${achievement.id}.png`;
        a.click();
        URL.revokeObjectURL(url);
        toast.success("Imagem salva — compartilhe como quiser!");
      }
    } catch (err: any) {
      if (err?.name !== "AbortError") {
        toast.error("Não foi possível gerar a imagem");
      }
    } finally {
      setSharing(false);
    }
  };

  return (
    <>
      {/* card off-screen para captura */}
      <AchievementShareCard
        ref={cardRef}
        achievement={achievement}
        streak={streak}
        totalPrayers={totalPrayers}
        earnedCount={earnedCount}
      />

      <style>{`
        @keyframes spark-rise {
          0%   { transform: translate(var(--tx, 0px), 0) scale(1); opacity: 0.9; }
          100% { transform: translate(calc(var(--tx, 0px) * 1.4), -120px) scale(0.2); opacity: 0; }
        }
        .spark {
          position: absolute;
          bottom: 20%;
          left: 50%;
          width: 6px; height: 6px;
          border-radius: 50%;
          animation: spark-rise 1.4s ease-out forwards;
          pointer-events: none;
        }
      `}</style>

      <Dialog open onOpenChange={onClose}>
        <DialogContent className="glass border-secondary/30 max-w-sm p-0 overflow-hidden">
          {/* partículas */}
          <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden>
            {PARTICLES.map((i) => {
              const angle = (i / PARTICLES.length) * 360;
              const tx = Math.round(Math.cos((angle * Math.PI) / 180) * 80);
              const delay = (i * 0.08).toFixed(2);
              const color = i % 3 === 0 ? "#f59e0b" : i % 3 === 1 ? "#fbbf24" : "#d97706";
              return (
                <span
                  key={i}
                  className="spark"
                  style={
                    {
                      "--tx": `${tx}px`,
                      animationDelay: `${delay}s`,
                      background: color,
                      marginLeft: `${tx * 0.3}px`,
                    } as React.CSSProperties
                  }
                />
              );
            })}
          </div>

          {/* glow radial de fundo */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                "radial-gradient(ellipse at 50% 35%, hsl(43 60% 60% / 0.18) 0%, transparent 65%)",
            }}
            aria-hidden
          />

          <div className="relative flex flex-col items-center text-center px-8 pt-10 pb-8 gap-0">
            {/* badge */}
            <div
              className="h-24 w-24 rounded-full flex items-center justify-center mb-5"
              style={{
                background: "linear-gradient(135deg, #f59e0b 0%, #d97706 50%, #b45309 100%)",
                boxShadow:
                  "0 0 0 2px rgba(245,158,11,0.2), 0 0 0 8px rgba(245,158,11,0.08), 0 0 48px -8px rgba(245,158,11,0.75)",
                animation: "gold-glow 3s ease-in-out infinite",
              }}
            >
              <Icon className="h-11 w-11 text-background drop-shadow-sm" strokeWidth={2.2} />
            </div>

            {/* label */}
            <p className="text-[10px] uppercase tracking-[0.25em] text-secondary mb-2 flex items-center gap-1.5">
              <Check className="h-3 w-3" />
              Conquista desbloqueada!
            </p>

            {/* título */}
            <DialogTitle className="font-serif text-3xl text-foreground mb-1">{achievement.title}</DialogTitle>
            <p className="text-sm text-muted-foreground mb-8">{achievement.description}</p>

            {/* ações */}
            <div className="flex gap-3 w-full">
              <Button
                onClick={handleShare}
                disabled={sharing}
                className="flex-1 bg-gradient-gold text-secondary-foreground shadow-glow h-11"
              >
                <Share2 className="mr-2 h-4 w-4" />
                {sharing ? "Gerando…" : "Compartilhar"}
              </Button>
              <Button
                onClick={onClose}
                variant="outline"
                className="h-11 px-4 glass border-border/60"
                aria-label="Fechar"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
