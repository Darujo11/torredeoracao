// Card persistente do alerta de mobilização — visível por 24h após o envio.
import { useEffect, useState } from "react";
import { Megaphone, X, ArrowRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { formatSlotTime } from "@/lib/prayer-data";
import { getSlotDuration, useSlotDuration } from "@/lib/prayer-settings";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface AlertRow {
  id: string;
  message: string;
  empty_slot_indexes: number[] | null;
  created_at: string;
}

const DISMISS_KEY = "mobilization-alert:dismissed";
const TTL_MS = 24 * 60 * 60 * 1000;

interface Props {
  className?: string;
}

export const MobilizationAlertCard = ({ className }: Props) => {
  useSlotDuration();
  const [item, setItem] = useState<AlertRow | null>(null);
  const [dismissedId, setDismissedId] = useState<string | null>(() => {
    try { return localStorage.getItem(DISMISS_KEY); } catch { return null; }
  });
  const [expandedMsg, setExpandedMsg] = useState(false);

  const load = async () => {
    const { data } = await supabase
      .from("mobilization_alerts")
      .select("id, message, empty_slot_indexes, created_at")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!data) { setItem(null); return; }
    const ageMs = Date.now() - new Date((data as any).created_at).getTime();
    if (ageMs > TTL_MS) { setItem(null); return; }
    setItem(data as any);
  };

  useEffect(() => {
    load();
    const ch = supabase
      .channel("mobilization-alerts-card")
      .on("postgres_changes", { event: "*", schema: "public", table: "mobilization_alerts" }, () => load())
      .subscribe();
    // Re-checar expiração a cada 10 min
    const t = setInterval(load, 10 * 60 * 1000);
    return () => { supabase.removeChannel(ch); clearInterval(t); };
  }, []);

  if (!item || dismissedId === item.id) return null;

  const slots = item.empty_slot_indexes ?? [];
  const dur = getSlotDuration();
  const preview = slots.slice(0, 4).map((i) => formatSlotTime(i * dur));
  const more = slots.length > 4 ? slots.length - 4 : 0;

  const dismiss = () => {
    try { localStorage.setItem(DISMISS_KEY, item.id); } catch {}
    setDismissedId(item.id);
  };

  const goToGrid = () => {
    document.getElementById("grade-slots")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div
      role="status"
      className={cn(
        "relative rounded-2xl border border-secondary/40 overflow-hidden",
        "bg-gradient-to-r from-secondary/25 via-secondary/10 to-secondary/25",
        "shadow-glow",
        className,
      )}
    >
      <div className="flex items-start gap-3 p-4">
        <div className="rounded-full bg-secondary/30 p-2 shrink-0">
          <Megaphone className="h-4 w-4 text-secondary animate-pulse" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs uppercase tracking-wider text-secondary font-semibold mb-1">
            Mobilização
          </p>
          <p className={cn(
            "text-sm text-foreground/90 whitespace-pre-line break-words",
            !expandedMsg && item.message.length > 200 && "line-clamp-3",
            item.message.length > 200 ? "mb-1" : "mb-2",
          )}>
            {item.message}
          </p>
          {item.message.length > 200 && (
            <button
              onClick={() => setExpandedMsg((v) => !v)}
              className="text-xs text-secondary hover:underline mb-2"
            >
              {expandedMsg ? "ver menos" : "ver mais"}
            </button>
          )}
          {slots.length > 0 && (
            <p className="text-xs text-muted-foreground mb-3">
              Turnos vagos: <span className="text-foreground/80">{preview.join(" • ")}</span>
              {more > 0 && <span> (+{more})</span>}
            </p>
          )}
          <Button size="sm" variant="outline" onClick={goToGrid}>
            Ver grade <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
          </Button>
        </div>
        <button
          onClick={dismiss}
          aria-label="Fechar mobilização"
          className="text-muted-foreground hover:text-foreground p-1 -m-1 shrink-0"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
