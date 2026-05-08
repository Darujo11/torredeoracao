import { useState } from "react";
import { Flame, X } from "lucide-react";
import type { BatonInfo } from "@/lib/prayer-data";

interface Props {
  info: BatonInfo | null;
}

export const BatonBanner = ({ info }: Props) => {
  const [dismissed, setDismissed] = useState(false);
  if (!info || dismissed) return null;

  const { previous, next, minutesLeftInCurrentSlot } = info;

  const headline = previous
    ? <>{previous.name} acabou de passar o bastão pra você.</>
    : <>Você abre essa vigília. Que privilégio.</>;

  const sub = next
    ? <>Em {minutesLeftInCurrentSlot} min você entrega para <span className="text-gold font-medium">{next.name}</span>.</>
    : <>Depois de você, ninguém está escalado — convide alguém após orar.</>;

  return (
    <div
      role="status"
      className="relative glass rounded-2xl p-5 md:p-6 mb-6 border border-secondary/30 bg-gradient-gold/10 animate-fade-in overflow-hidden"
    >
      <div className="absolute inset-0 bg-gradient-radial-glow opacity-40 pointer-events-none" />
      <button
        onClick={() => setDismissed(true)}
        aria-label="Fechar aviso"
        className="absolute top-2 right-2 h-7 w-7 rounded-full inline-flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-background/50 transition-colors"
      >
        <X className="h-4 w-4" />
      </button>
      <div className="relative flex items-start gap-3 pr-6">
        <Flame className="h-6 w-6 text-secondary animate-flicker shrink-0 mt-0.5" />
        <div className="min-w-0">
          <p className="font-serif text-lg md:text-xl leading-snug">
            {previous && <span className="text-gold">{previous.name}</span>}
            {previous ? " acabou de passar o bastão pra você." : headline}
          </p>
          <p className="text-sm text-muted-foreground mt-1">{sub}</p>
        </div>
      </div>
    </div>
  );
};
