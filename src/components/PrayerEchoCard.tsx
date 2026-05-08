import { useState } from "react";
import { Link } from "react-router-dom";
import { HandHeart, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { PrayerEcho } from "@/lib/prayer-data";

interface Props {
  data: PrayerEcho | null;
}

const shortName = (full: string) => {
  const parts = full.trim().split(/\s+/);
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1][0]}.`;
};

export const PrayerEchoCard = ({ data }: Props) => {
  const [dismissed, setDismissed] = useState(false);
  if (!data || data.totalToday === 0 || dismissed) return null;

  const plural = data.totalToday === 1 ? "irmão(ã) orou" : "irmãos(ãs) oraram";

  return (
    <div className="glass relative rounded-xl border border-flag-green/30 bg-flag-green/10 p-5 mb-6 animate-fade-in">
      <button
        aria-label="Dispensar"
        onClick={() => setDismissed(true)}
        className="absolute right-3 top-3 text-muted-foreground hover:text-foreground transition-colors"
      >
        <X className="h-4 w-4" />
      </button>

      <div className="flex items-start gap-3">
        <div className="rounded-full bg-flag-green/20 p-2 mt-0.5">
          <HandHeart className="h-5 w-5 text-flag-green" />
        </div>
        <div className="flex-1 min-w-0 pr-6">
          <p className="font-serif text-lg leading-snug">
            <span className="text-flag-green font-semibold">{data.totalToday} {plural}</span>{" "}
            pelo{data.byRequest.length > 1 ? "s" : ""} seu{data.byRequest.length > 1 ? "s" : ""} pedido{data.byRequest.length > 1 ? "s" : ""} hoje.
          </p>

          <ul className="mt-3 space-y-1.5">
            {data.byRequest.slice(0, 3).map((it) => {
              const extra = it.newToday - it.sampleNames.length;
              const names = it.sampleNames.map(shortName).join(", ");
              return (
                <li key={it.requestId} className="text-sm text-muted-foreground truncate">
                  <span className="text-foreground/90">"{it.title}"</span>
                  {" · "}
                  <span className="text-flag-green">+{it.newToday}</span>
                  {names && <span className="text-foreground/70"> ({names}{extra > 0 ? `, +${extra}` : ""})</span>}
                </li>
              );
            })}
          </ul>

          <div className="mt-3">
            <Button asChild size="sm" variant="outline" className="glass border-flag-green/40 text-flag-green hover:text-flag-green">
              <Link to="/pedidos">Ver pedidos</Link>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
