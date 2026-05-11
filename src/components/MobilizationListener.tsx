import { useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { Megaphone } from "lucide-react";
import { formatSlotTime } from "@/lib/prayer-data";
import { getSlotDuration } from "@/lib/prayer-settings";

export const MobilizationListener = () => {
  const { user } = useAuth();
  const mountedAt = useRef<number>(Date.now());

  useEffect(() => {
    const channel = supabase
      .channel("mobilization-alerts")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "mobilization_alerts" },
        (payload: any) => {
          const row = payload.new ?? {};
          const ts = row.created_at ? new Date(row.created_at).getTime() : Date.now();
          if (ts < mountedAt.current - 5000) return;
          if (user && row.author_id === user.id) return;

          const slots: number[] = row.empty_slot_indexes ?? [];
          const dur = getSlotDuration();
          const preview = slots.slice(0, 4).map((i) => formatSlotTime(i * dur)).join(" • ");
          const more = slots.length > 4 ? ` (+${slots.length - 4})` : "";

          toast(row.message ?? "Mobilização da Torre", {
            description: slots.length > 0
              ? `Turnos vagos: ${preview}${more}`
              : "Vamos cobrir a Torre em oração.",
            icon: <Megaphone className="h-4 w-4 text-secondary" />,
            duration: 12000,
          });
        }
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [user?.id]);

  return null;
};
