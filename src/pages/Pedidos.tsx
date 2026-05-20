import { Header } from "@/components/Header";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  createPrayerRequest,
  fetchPrayerRequests,
  fetchMySupportedRequestIds,
  supportRequest,
  likeRequest,
  unlikeRequest,
  type PrayerComment,
  type PrayerRequest,
} from "@/lib/prayer-data";
import { Plus, Filter } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { useAuth } from "@/hooks/useAuth";
import { useUserRole } from "@/hooks/useUserRole";
import { useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { PedidoCard } from "@/components/pedidos/PedidoCard";



const Pedidos = () => {
  const { user } = useAuth();
  const { isAdmin } = useUserRole();
  const navigate = useNavigate();
  const [requests, setRequests] = useState<PrayerRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState({ title: "", description: "", category: "Outro" as PrayerRequest["category"], isAnonymous: false });
  const [me, setMe] = useState<{ name: string; avatar: string | null }>({ name: "Intercessor", avatar: null });
  const [mySupports, setMySupports] = useState<Set<string>>(new Set());
  const [justPrayed, setJustPrayed] = useState<string | null>(null);
  const [justLiked, setJustLiked] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string>("Todos");

  useEffect(() => {
    if (!user) return;
    supabase
      .from("profiles")
      .select("full_name, phone, avatar_url")
      .eq("id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        const d: any = data;
        if (!d) return;
        const digits = (d.phone ?? "").replace(/\D/g, "");
        const looksLikePhone = d.full_name && digits && d.full_name.replace(/\D/g, "") === digits;
        setMe({
          name: !d.full_name || looksLikePhone ? "Intercessor" : d.full_name,
          avatar: d.avatar_url ?? null,
        });
      });
  }, [user]);

  const load = async () => {
    setLoading(true);
    try {
      setRequests(await fetchPrayerRequests(user?.id));
      if (user) setMySupports(new Set(await fetchMySupportedRequestIds(user.id)));
    } catch (e: any) {
      console.error("fetchPrayerRequests:", e);
      toast.error(e?.message ?? "Erro ao carregar pedidos");
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [user?.id]);

  // Realtime: comments + supporters
  useEffect(() => {
    const ch = supabase
      .channel("pedidos_feed_changes")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "request_supporters" }, () => load())
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "prayer_request_comments" }, (payload) => {
        const c: any = payload.new;
        if (!c) return;
        // Skip our own optimistic updates
        if (c.user_id === user?.id) return;
        setRequests((prev) => prev.map((r) => {
          if (r.id !== c.request_id) return r;
          if (r.recentComments.some((x) => x.id === c.id)) return r;
          return {
            ...r,
            commentsCount: r.commentsCount + 1,
            recentComments: [
              ...r.recentComments.slice(-1), // keep newest of previous as context
              {
                id: c.id,
                requestId: c.request_id,
                userId: c.user_id,
                authorName: "Intercessor",
                authorAvatar: null,
                content: c.content,
                createdAt: "agora",
                createdAtIso: c.created_at,
              },
            ],
          };
        }));
      })
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "prayer_request_comments" }, (payload) => {
        const c: any = payload.old;
        if (!c) return;
        setRequests((prev) => prev.map((r) => {
          if (r.id !== c.request_id) return r;
          if (!r.recentComments.some((x) => x.id === c.id) && r.commentsCount === 0) return r;
          return {
            ...r,
            commentsCount: Math.max(0, r.commentsCount - 1),
            recentComments: r.recentComments.filter((x) => x.id !== c.id),
          };
        }));
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "prayer_request_likes" }, (payload) => {
        const l: any = payload.new;
        if (!l || l.user_id === user?.id) return;
        setRequests((prev) => prev.map((r) =>
          r.id === l.request_id ? { ...r, likesCount: r.likesCount + 1 } : r,
        ));
      })
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "prayer_request_likes" }, (payload) => {
        const l: any = payload.old;
        if (!l || l.user_id === user?.id) return;
        setRequests((prev) => prev.map((r) =>
          r.id === l.request_id ? { ...r, likesCount: Math.max(0, r.likesCount - 1) } : r,
        ));
      })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);


  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) { navigate("/login"); return; }
    if (!draft.title.trim() || !draft.description.trim()) {
      toast.error("Preencha título e descrição.");
      return;
    }
    try {
      await createPrayerRequest({ userId: user.id, ...draft });
      toast.success("Pedido publicado. A igreja está com você em oração.");
      setOpen(false);
      setDraft({ title: "", description: "", category: "Outro", isAnonymous: false });
      load();
    } catch (e: any) {
      console.error("createPrayerRequest:", e);
      toast.error(e?.message ?? "Não foi possível publicar o pedido");
    }
  };

  const support = async (id: string) => {
    if (!user) { navigate("/login"); return; }
    if (mySupports.has(id)) return;
    setMySupports((prev) => new Set(prev).add(id));
    setJustPrayed(id);
    setTimeout(() => setJustPrayed((cur) => (cur === id ? null : cur)), 1200);
    setRequests((prev) => prev.map((r) => {
      if (r.id !== id) return r;
      if (r.supporterNames.includes(me.name)) return r;
      return { ...r, supporterNames: [me.name, ...r.supporterNames], supporters: r.supporters + 1 };
    }));
    try {
      await supportRequest(id, user.id);
    } catch (e: any) {
      console.error("supportRequest:", e);
      toast.error(e?.message ?? "Não foi possível registrar seu apoio");
      load();
    }
  };

  const toggleLike = async (id: string) => {
    if (!user) { navigate("/login"); return; }
    const target = requests.find((r) => r.id === id);
    if (!target) return;
    const wasLiked = target.likedByMe;
    setJustLiked(id);
    setTimeout(() => setJustLiked((cur) => (cur === id ? null : cur)), 600);
    setRequests((prev) => prev.map((r) =>
      r.id === id
        ? { ...r, likedByMe: !wasLiked, likesCount: Math.max(0, r.likesCount + (wasLiked ? -1 : 1)) }
        : r,
    ));
    try {
      if (wasLiked) await unlikeRequest(id, user.id);
      else await likeRequest(id, user.id);
    } catch (e: any) {
      console.error("toggleLike:", e);
      toast.error(e?.message ?? "Não foi possível curtir");
      setRequests((prev) => prev.map((r) =>
        r.id === id
          ? { ...r, likedByMe: wasLiked, likesCount: Math.max(0, r.likesCount + (wasLiked ? 1 : -1)) }
          : r,
      ));
    }
  };

  const handleCommentAdded = (c: PrayerComment) => {
    setRequests((prev) => prev.map((r) => {
      if (r.id !== c.requestId) return r;
      const next = [...r.recentComments.filter((x) => x.id !== c.id), c];
      return {
        ...r,
        commentsCount: r.commentsCount + 1,
        recentComments: next.slice(-2),
      };
    }));
  };

  const handleCommentDeleted = (commentId: string, requestId: string) => {
    setRequests((prev) => prev.map((r) => {
      if (r.id !== requestId) return r;
      const had = r.recentComments.some((x) => x.id === commentId);
      return {
        ...r,
        commentsCount: Math.max(0, r.commentsCount - 1),
        recentComments: had ? r.recentComments.filter((x) => x.id !== commentId) : r.recentComments,
      };
    }));
  };

  const currentUser = user ? { id: user.id, name: me.name, avatar: me.avatar } : null;

  const CATEGORIES = ["Todos", "Saúde", "Família", "Trabalho", "Espiritual", "Gratidão", "Outro"] as const;

  const filtered = useMemo(() => {
    if (categoryFilter === "Todos") return requests;
    return requests.filter((r) => r.category === categoryFilter);
  }, [requests, categoryFilter]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { Todos: requests.length };
    for (const r of requests) counts[r.category] = (counts[r.category] ?? 0) + 1;
    return counts;
  }, [requests]);

  const newRequestForm = (
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-1.5">
        <Label>Título</Label>
        <Input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} required />
      </div>
      <div className="space-y-1.5">
        <Label>Descrição</Label>
        <Textarea value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} required />
      </div>
      <div className="space-y-1.5">
        <Label>Categoria</Label>
        <Select value={draft.category} onValueChange={(v: any) => setDraft({ ...draft, category: v })}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            {(["Saúde","Família","Trabalho","Espiritual","Gratidão","Outro"] as const).map((c) => (
              <SelectItem key={c} value={c}>{c}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <Checkbox checked={draft.isAnonymous} onCheckedChange={(v) => setDraft({ ...draft, isAnonymous: !!v })} />
        Publicar como anônimo
      </label>
      <Button type="submit" className="w-full bg-gradient-gold text-secondary-foreground shadow-glow">Publicar</Button>
    </form>
  );

  return (
    <div className="min-h-screen pb-24">
      <Header />
      <div className="container py-10 max-w-5xl">
        <div className="text-center mb-8">
          <p className="text-xs uppercase tracking-[0.25em] text-secondary mb-2">Mural</p>
          <h1 className="font-serif text-3xl md:text-4xl mb-2">Pedidos de oração</h1>
          <p className="verse text-muted-foreground text-sm">
            "Levai as cargas uns dos outros e cumprireis assim a lei de Cristo." — Gálatas 6:2
          </p>
        </div>

        <div className="lg:grid lg:grid-cols-[1fr_260px] lg:gap-8 lg:items-start">
          {/* Main feed */}
          <div>
            {loading ? (
              <p className="text-center text-muted-foreground py-12">Carregando…</p>
            ) : filtered.length === 0 ? (
              <p className="text-center text-muted-foreground py-12">
                {categoryFilter === "Todos" ? "Nenhum pedido ainda." : `Nenhum pedido em "${categoryFilter}".`}
              </p>
            ) : (
              <div className="space-y-5">
                {filtered.map((r) => (
                  <PedidoCard
                    key={r.id}
                    request={r}
                    prayed={mySupports.has(r.id)}
                    pulse={justPrayed === r.id}
                    likePulse={justLiked === r.id}
                    currentUser={currentUser}
                    isAdmin={isAdmin}
                    onPray={support}
                    onToggleLike={toggleLike}
                    onCommentAdded={handleCommentAdded}
                    onCommentDeleted={handleCommentDeleted}
                    onRequireLogin={() => navigate("/login")}
                    onRequestDeleted={(id) => setRequests((prev) => prev.filter((x) => x.id !== id))}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Sidebar — desktop only */}
          <aside className="hidden lg:flex flex-col gap-4 sticky top-20">
            <Button
              onClick={() => setOpen(true)}
              className="w-full bg-gradient-gold text-secondary-foreground shadow-glow"
            >
              <Plus className="h-4 w-4 mr-1" /> Novo pedido
            </Button>

            <div className="glass rounded-xl p-4">
              <p className="text-xs uppercase tracking-wider text-muted-foreground mb-3 flex items-center gap-1.5">
                <Filter className="h-3 w-3" /> Filtrar por categoria
              </p>
              <div className="space-y-0.5">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setCategoryFilter(cat)}
                    className={cn(
                      "w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm transition-colors",
                      categoryFilter === cat
                        ? "bg-secondary/20 text-secondary font-medium"
                        : "text-muted-foreground hover:bg-muted/50 hover:text-foreground",
                    )}
                  >
                    <span>{cat}</span>
                    <span className="text-xs opacity-60">{categoryCounts[cat] ?? 0}</span>
                  </button>
                ))}
              </div>
            </div>
          </aside>
        </div>
      </div>

      {/* Mobile FAB */}
      <button
        onClick={() => setOpen(true)}
        className="md:hidden fixed bottom-24 right-5 z-40 h-14 w-14 rounded-full bg-gradient-gold text-secondary-foreground shadow-glow flex items-center justify-center active:scale-95 transition-transform"
        aria-label="Novo pedido"
      >
        <Plus className="h-6 w-6" />
      </button>

      {/* Single dialog for new prayer request */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="glass border-secondary/30">
          <DialogHeader><DialogTitle className="font-serif text-2xl">Compartilhe um pedido</DialogTitle></DialogHeader>
          {newRequestForm}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Pedidos;
