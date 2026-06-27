import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Flame, Trophy } from "lucide-react";
import html2canvas from "html2canvas";
import { toast } from "sonner";
import { Header } from "@/components/Header";
import { Button } from "@/components/ui/button";
import { AchievementBadge } from "@/components/AchievementBadge";
import { AchievementCardShare } from "@/components/AchievementCardShare";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { fetchUserStreak } from "@/lib/prayer-data";
import { getAchievements, sortAchievementsByTime } from "@/lib/achievements";
import { progressToNext, STREAK_MILESTONES } from "@/lib/streak-milestones";

const Conquistas = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [streak, setStreak] = useState(0);
  const [supportedCount, setSupportedCount] = useState(0);
  const [mySlots, setMySlots] = useState<{ id: string; startMinutes: number }[]>([]);
  const [userName, setUserName] = useState("irmão(ã)");
  const [cardCopies, setCardCopies] = useState<Record<string, number>>({});
  const [sharingCardId, setSharingCardId] = useState<string | null>(null);
  const shareCardRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    const load = async () => {
      if (!user) return;
      setLoading(true);
      try {
        const [streakVal, supRes, slotsRes, profileRes, cardsRes] = await Promise.all([
          fetchUserStreak(user.id).catch(() => 0),
          supabase.from("request_supporters").select("id", { count: "exact", head: true }).eq("user_id", user.id),
          supabase
            .from("slot_reservations")
            .select("id, prayer_slots(id, start_minutes)")
            .eq("user_id", user.id),
          supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle(),
          supabase
            .from("achievement_cards" as any)
            .select("achievement_id, copies")
            .eq("user_id", user.id),
        ]);

        setStreak(streakVal);
        setSupportedCount(supRes.count ?? 0);
        setUserName(profileRes.data?.full_name?.trim() || "irmão(ã)");

        const slots = (slotsRes.data ?? [])
          .map((r: { prayer_slots?: { id?: string | null; start_minutes?: number | null } | null }) => ({
            id: r.prayer_slots?.id ?? undefined,
            startMinutes: r.prayer_slots?.start_minutes ?? undefined,
          }))
          .filter((s): s is { id: string; startMinutes: number } => !!s.id && s.startMinutes != null)
          .sort((a, b) => a.startMinutes - b.startMinutes);
        setMySlots(slots);

        const copiesMap: Record<string, number> = {};
        const cardRows = (cardsRes.data as Array<{ achievement_id?: string; copies?: number }> | null) ?? [];
        cardRows.forEach((row) => {
          if (!row.achievement_id) return;
          copiesMap[row.achievement_id] = row.copies ?? 0;
        });
        setCardCopies(copiesMap);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [user?.id]);

  const achievements = useMemo(
    () => sortAchievementsByTime(getAchievements({ streak, mySlots, supportedCount })),
    [streak, mySlots, supportedCount]
  );
  const achievementCopies = useMemo(() => {
    const entries: Record<string, number> = {};
    achievements.forEach((a) => {
      if (a.trackRepeats) {
        const fromDb = cardCopies[a.id] ?? 0;
        entries[a.id] = a.earned ? Math.max(fromDb, 1) : fromDb;
      } else {
        entries[a.id] = a.earned ? 1 : 0;
      }
    });
    return entries;
  }, [achievements, cardCopies]);
  const earnedCount = achievements.filter((a) => (achievementCopies[a.id] ?? 0) > 0).length;
  const totalCards = useMemo(
    () => Object.values(achievementCopies).reduce((sum, value) => sum + value, 0),
    [achievementCopies]
  );
  const currentAchievement = useMemo(
    () => [...STREAK_MILESTONES].reverse().find((milestone) => streak >= milestone.days) ?? null,
    [streak]
  );
  const { next, remaining } = progressToNext(streak);

  const handleShareCard = async (achievementId: string) => {
    const card = achievements.find((item) => item.id === achievementId);
    if (!card) return;
    const copies = achievementCopies[achievementId] ?? 0;
    if (copies <= 0) return;
    const target = shareCardRefs.current[achievementId];
    if (!target) {
      toast.error("Não foi possível gerar a carta para compartilhar.");
      return;
    }

    setSharingCardId(achievementId);
    try {
      const canvas = await html2canvas(target, {
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: "#0e1520",
      });

      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!blob) throw new Error("Falha ao gerar imagem");

      const file = new File([blob], `carta-${achievementId}.png`, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: `Carta: ${card.title}`,
          text: `Consegui a carta "${card.title}" na Torre de Oração!`,
        });
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `carta-${achievementId}.png`;
        a.click();
        URL.revokeObjectURL(url);
        toast.success("Carta salva para compartilhar.");
      }
    } catch (error: unknown) {
      const err = error as { name?: string };
      if (err?.name !== "AbortError") {
        toast.error("Não foi possível compartilhar a carta.");
      }
    } finally {
      setSharingCardId(null);
    }
  };

  return (
    <div className="min-h-screen">
      <Header />
      <div className="container py-6 md:py-12 px-3 sm:px-6 max-w-5xl">
        <div className="mb-6 flex items-start justify-between gap-3 flex-wrap">
          <div>
            <p className="text-xs uppercase tracking-[0.25em] text-secondary mb-2">Jornada de oração</p>
            <h1 className="font-serif text-3xl md:text-5xl">Minhas conquistas</h1>
          </div>
          <Button asChild variant="outline" size="sm" className="glass border-secondary/30">
            <Link to="/torre">Voltar para Torre</Link>
          </Button>
        </div>

        {loading ? (
          <div className="glass rounded-xl p-6 text-sm text-muted-foreground">Carregando conquistas...</div>
        ) : (
          <>
            <div className="glass rounded-xl p-5 md:p-8 mb-4 md:mb-6">
              <p className="text-xs uppercase tracking-wider text-secondary mb-3">Resumo</p>
              <div className="grid sm:grid-cols-4 gap-3">
                <div className="rounded-lg border border-border/60 p-4">
                  <p className="text-xs text-muted-foreground">Sequência atual</p>
                  <p className="font-serif text-2xl mt-1">{streak}d</p>
                </div>
                <div className="rounded-lg border border-border/60 p-4">
                  <p className="text-xs text-muted-foreground">Conquistas</p>
                  <p className="font-serif text-2xl mt-1">{earnedCount}/{achievements.length}</p>
                </div>
                <div className="rounded-lg border border-border/60 p-4">
                  <p className="text-xs text-muted-foreground">Cartas obtidas</p>
                  <p className="font-serif text-2xl mt-1">{totalCards}</p>
                </div>
                <div className="rounded-lg border border-border/60 p-4">
                  <p className="text-xs text-muted-foreground">Nome</p>
                  <p className="text-base mt-1 truncate">{userName}</p>
                </div>
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-4 md:gap-6 mb-4 md:mb-6">
              <div className="glass rounded-xl p-5 md:p-7">
                <div className="flex items-center gap-2 mb-2">
                  <Trophy className="h-4 w-4 text-secondary" />
                  <p className="text-xs uppercase tracking-wider text-secondary">Conquista alcançada</p>
                </div>
                {currentAchievement ? (
                  <>
                    <p className="font-serif text-2xl">{currentAchievement.title}</p>
                    <p className="text-sm text-muted-foreground mt-2">
                      Parabéns, {userName}! Você alcançou essa conquista com {streak} dias seguidos de oração.
                    </p>
                  </>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Você ainda não alcançou um marco de sequência. Continue firme para desbloquear a primeira fagulha.
                  </p>
                )}
              </div>

              <div className="glass rounded-xl p-5 md:p-7">
                <div className="flex items-center gap-2 mb-2">
                  <Flame className="h-4 w-4 text-secondary" />
                  <p className="text-xs uppercase tracking-wider text-secondary">Próxima conquista</p>
                </div>
                {next ? (
                  <>
                    <p className="font-serif text-2xl">{next.title}</p>
                    <p className="text-sm text-muted-foreground mt-2">
                      Faltam {remaining} {remaining === 1 ? "dia seguido" : "dias seguidos"} de oração para alcançar.
                    </p>
                  </>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Você já alcançou todos os marcos de sequência. Glória a Deus!
                  </p>
                )}
              </div>
            </div>

            <div className="glass rounded-xl p-5 md:p-8">
              <p className="text-xs uppercase tracking-wider text-secondary mb-4">Lista de conquistas</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-4">
                {achievements.map((a, i) => (
                  <AchievementBadge
                    key={a.id}
                    icon={a.icon}
                    title={a.title}
                    description={a.description}
                    criterion={a.criterion}
                    imageUrl={a.imageUrl}
                    earned={(achievementCopies[a.id] ?? 0) > 0}
                    copies={achievementCopies[a.id] ?? 0}
                    layout="card"
                    index={i}
                    onShare={(achievementCopies[a.id] ?? 0) > 0 ? () => handleShareCard(a.id) : undefined}
                    onClick={
                      sharingCardId === a.id
                        ? undefined
                        : () => {
                            if ((achievementCopies[a.id] ?? 0) > 0) {
                              toast("Carta desbloqueada", { description: `${a.title} · x${achievementCopies[a.id] ?? 0}` });
                            } else {
                              toast("Carta bloqueada", { description: a.description });
                            }
                          }
                    }
                  />
                ))}
              </div>
            </div>

            {achievements.map((a) => (
              <AchievementCardShare
                key={`share-${a.id}`}
                ref={(node) => {
                  shareCardRefs.current[a.id] = node;
                }}
                title={a.title}
                description={a.description}
                imageUrl={a.imageUrl}
                copies={achievementCopies[a.id] ?? 0}
                userName={userName}
              />
            ))}
          </>
        )}
      </div>
    </div>
  );
};

export default Conquistas;
