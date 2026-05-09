import { useEffect, useRef, useState } from "react";
import { BookOpen, Check } from "lucide-react";
import { devotionalOfDay, todayKey } from "@/lib/devotionals";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const STORAGE_PREFIX = "devotional:read:";

export const DailyDevotional = () => {
  const dev = devotionalOfDay();
  const key = todayKey();
  const storageKey = `${STORAGE_PREFIX}${key}`;
  const [read, setRead] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    try { return localStorage.getItem(storageKey) === "1"; } catch { return false; }
  });
  const endRef = useRef<HTMLDivElement | null>(null);
  const visibleSinceRef = useRef<number | null>(null);

  useEffect(() => {
    if (read || !endRef.current) return;
    const el = endRef.current;
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            if (visibleSinceRef.current == null) visibleSinceRef.current = Date.now();
            const elapsed = Date.now() - (visibleSinceRef.current ?? 0);
            const finalize = () => {
              try { localStorage.setItem(storageKey, "1"); } catch {}
              setRead(true);
              toast("Devocional de hoje concluído 🙏", {
                description: "Que a Palavra te acompanhe ao longo do dia.",
              });
            };
            if (elapsed >= 1500) finalize();
            else setTimeout(() => {
              if (visibleSinceRef.current && Date.now() - visibleSinceRef.current >= 1500) finalize();
            }, 1600);
          } else {
            visibleSinceRef.current = null;
          }
        });
      },
      { threshold: 0.6 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [read, storageKey]);

  const today = new Date();
  const dateLabel = today.toLocaleDateString("pt-BR", { day: "numeric", month: "long", weekday: "long" });

  return (
    <article
      className="glass relative rounded-2xl p-6 md:p-10 max-w-3xl mx-auto"
      aria-label="Devocional do dia"
    >
      <div className="flex items-start justify-between gap-4 mb-5 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-lg bg-gradient-gold flex items-center justify-center">
            <BookOpen className="h-5 w-5 text-secondary-foreground" />
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-[0.25em] text-secondary">Devocional do dia</p>
            <p className="text-xs text-muted-foreground capitalize">{dateLabel}</p>
          </div>
        </div>
        <span
          className={cn(
            "inline-flex items-center gap-1.5 text-[10px] uppercase tracking-wider px-2.5 py-1 rounded-full border transition-colors",
            read
              ? "border-flag-green/60 bg-flag-green/15 text-flag-green"
              : "border-border bg-muted text-muted-foreground",
          )}
          aria-live="polite"
        >
          {read ? (<><Check className="h-3 w-3" /> Lido hoje</>) : "Não lido"}
        </span>
      </div>

      <h3 className="font-serif text-2xl md:text-4xl mb-4 leading-tight">{dev.title}</h3>

      <blockquote className="border-l-2 border-secondary/60 pl-4 mb-6">
        <p className="verse text-base md:text-lg text-foreground/90 italic">"{dev.verse}"</p>
        <footer className="text-xs text-secondary mt-2">— {dev.reference}</footer>
      </blockquote>

      <div className="max-h-[420px] overflow-y-auto pr-2 space-y-4 text-muted-foreground leading-relaxed text-sm md:text-base">
        {dev.body.map((p, i) => (
          <p key={i} className={i === dev.body.length - 1 ? "text-foreground/90 italic" : ""}>{p}</p>
        ))}
        <div ref={endRef} className="h-2" aria-hidden />
      </div>

      <p className="text-[11px] text-muted-foreground/70 mt-5 text-center">
        {read ? "Você concluiu o devocional de hoje." : "Role até o fim para marcar como lido."}
      </p>
    </article>
  );
};
