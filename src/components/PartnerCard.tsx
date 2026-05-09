import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import {
  fetchMyPartnerships,
  fetchPrayerDaysSet,
  jointStreak,
  type Partnership,
} from "@/lib/partnerships";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Flame, Heart } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

const initials = (n: string) => n.split(/\s+/).map((s) => s[0]).slice(0, 2).join("").toUpperCase();
const today = () => new Date().toDateString();

export const PartnerCard = () => {
  const { user } = useAuth();
  const [partnership, setPartnership] = useState<Partnership | null>(null);
  const [iPrayed, setIPrayed] = useState(false);
  const [theyPrayed, setTheyPrayed] = useState(false);
  const [streak, setStreak] = useState(0);

  const load = async () => {
    if (!user) return;
    const parts = await fetchMyPartnerships(user.id);
    const active = parts.find((p) => p.status === "active") ?? null;
    setPartnership(active);
    if (!active) return;
    const [mine, theirs] = await Promise.all([
      fetchPrayerDaysSet(user.id),
      fetchPrayerDaysSet(active.partner.id),
    ]);
    setIPrayed(mine.has(today()));
    setTheyPrayed(theirs.has(today()));
    setStreak(jointStreak(mine, theirs));
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [user?.id]);

  // Realtime: refresh ao detectar oração de qualquer um dos dois
  useEffect(() => {
    if (!user || !partnership) return;
    const ch = supabase
      .channel(`partner-card:${partnership.id}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "prayer_logs" }, (payload: any) => {
        const uid = payload.new?.user_id;
        if (uid === user.id || uid === partnership.partner.id) load();
      })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [user?.id, partnership?.id]);

  const encourage = async () => {
    if (!user || !partnership) return;
    const ch = supabase.channel(`partner:${partnership.partner.id}`);
    await new Promise<void>((res) => {
      ch.subscribe(async (status) => {
        if (status !== "SUBSCRIBED") return;
        await ch.send({
          type: "broadcast",
          event: "encourage",
          payload: { from: user.id, fromName: "Seu parceiro" },
        });
        res();
      });
    });
    setTimeout(() => supabase.removeChannel(ch), 1000);
    toast("Encorajamento enviado 🕊️");
  };

  if (!partnership) return null;

  const status =
    iPrayed && theyPrayed ? { tone: "flag-green", text: "Vocês dois oraram hoje 🔥", showEncourage: false }
    : iPrayed && !theyPrayed ? { tone: "secondary", text: `Você orou — falta ${partnership.partner.name.split(" ")[0]}`, showEncourage: true }
    : !iPrayed && theyPrayed ? { tone: "secondary", text: `${partnership.partner.name.split(" ")[0]} já orou — sua vez`, showEncourage: false }
    : { tone: "muted-foreground", text: "Hora de subir à Torre juntos", showEncourage: false };

  return (
    <div className="glass rounded-2xl p-5 md:p-6 mb-6 md:mb-8 border border-secondary/20">
      <div className="flex items-center gap-4">
        <Avatar className="h-12 w-12 border border-secondary/40">
          <AvatarImage src={partnership.partner.avatar_url ?? undefined} />
          <AvatarFallback className="bg-gradient-gold text-secondary-foreground">
            {initials(partnership.partner.name)}
          </AvatarFallback>
        </Avatar>
        <div className="flex-1 min-w-0">
          <p className="text-[10px] uppercase tracking-[0.25em] text-secondary mb-0.5">Caminhada com</p>
          <p className="font-serif text-lg leading-tight truncate">{partnership.partner.name}</p>
          <p className={`text-xs text-${status.tone} mt-0.5`}>{status.text}</p>
        </div>
        {streak > 0 && (
          <div className="text-right">
            <p className="font-serif text-2xl text-gold inline-flex items-center gap-1">
              <Flame className="h-4 w-4" /> {streak}
            </p>
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">dias juntos</p>
          </div>
        )}
      </div>
      {status.showEncourage && (
        <Button size="sm" variant="outline" onClick={encourage} className="mt-3 glass border-secondary/30">
          <Heart className="h-3.5 w-3.5 mr-1.5" /> Encorajar
        </Button>
      )}
    </div>
  );
};
