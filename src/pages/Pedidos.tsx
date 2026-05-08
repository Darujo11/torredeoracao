import { Header } from "@/components/Header";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { createPrayerRequest, fetchPrayerRequests, fetchMySupportedRequestIds, supportRequest, type PrayerRequest } from "@/lib/prayer-data";
import { Pin } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

const CATS = ["Todos", "Saúde", "Família", "Trabalho", "Espiritual", "Gratidão", "Outro"] as const;

const Pedidos = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [filter, setFilter] = useState<(typeof CATS)[number]>("Todos");
  const [requests, setRequests] = useState<PrayerRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState({ title: "", description: "", category: "Outro" as PrayerRequest["category"], isAnonymous: false });
  const [myName, setMyName] = useState<string>("Intercessor");
  const [mySupports, setMySupports] = useState<Set<string>>(new Set());
  const [justPrayed, setJustPrayed] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    supabase
      .from("profiles")
      .select("full_name, phone")
      .eq("id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        const d: any = data;
        if (!d) return;
        const digits = (d.phone ?? "").replace(/\D/g, "");
        const looksLikePhone = d.full_name && digits && d.full_name.replace(/\D/g, "") === digits;
        setMyName(!d.full_name || looksLikePhone ? "Intercessor" : d.full_name);
      });
  }, [user]);

  useEffect(() => {
    const channel = supabase
      .channel("request_supporters_changes")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "request_supporters" }, () => load())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);

  const shortName = (full: string) => {
    const parts = full.trim().split(/\s+/);
    if (parts.length === 1) return parts[0];
    return `${parts[0]} ${parts[parts.length - 1][0]}.`;
  };

  const load = async () => {
    setLoading(true);
    try {
      setRequests(await fetchPrayerRequests());
      if (user) setMySupports(new Set(await fetchMySupportedRequestIds(user.id)));
    } catch (e: any) {
      console.error("fetchPrayerRequests:", e);
      toast.error(e?.message ?? "Erro ao carregar pedidos");
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [user?.id]);

  const list = filter === "Todos" ? requests : requests.filter((r) => r.category === filter);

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
      if (r.supporterNames.includes(myName)) return r;
      return { ...r, supporterNames: [myName, ...r.supporterNames], supporters: r.supporters + 1 };
    }));
    try {
      await supportRequest(id, user.id);
      load();
    } catch (e: any) {
      console.error("supportRequest:", e);
      toast.error(e?.message ?? "Não foi possível registrar seu apoio");
      load();
    }
  };

  return (
    <div className="min-h-screen">
      <Header />
      <div className="container py-12 max-w-4xl">
        <div className="text-center mb-10">
          <p className="text-xs uppercase tracking-[0.25em] text-secondary mb-2">Mural</p>
          <h1 className="font-serif text-4xl md:text-5xl mb-3">Pedidos de oração</h1>
          <p className="verse text-muted-foreground">
            "Levai as cargas uns dos outros e cumprireis assim a lei de Cristo." — Gálatas 6:2
          </p>
        </div>

        <div className="flex flex-wrap gap-2 justify-center mb-8">
          {CATS.map((c) => (
            <button
              key={c}
              onClick={() => setFilter(c)}
              className={cn(
                "px-4 py-1.5 rounded-full text-sm transition-all",
                filter === c
                  ? "bg-gradient-gold text-secondary-foreground shadow-glow"
                  : "glass text-muted-foreground hover:text-foreground"
              )}
            >
              {c}
            </button>
          ))}
        </div>

        <div className="flex justify-end mb-4">
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button className="bg-gradient-gold text-secondary-foreground shadow-glow">+ Novo pedido</Button>
            </DialogTrigger>
            <DialogContent className="glass border-secondary/30">
              <DialogHeader><DialogTitle className="font-serif text-2xl">Compartilhe um pedido</DialogTitle></DialogHeader>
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
            </DialogContent>
          </Dialog>
        </div>

        {loading ? (
          <p className="text-center text-muted-foreground">Carregando…</p>
        ) : list.length === 0 ? (
          <p className="text-center text-muted-foreground">Nenhum pedido nesta categoria ainda.</p>
        ) : (
        <div className="space-y-4">
          {list.map((r) => (
            <article key={r.id} className="glass rounded-xl p-6">
              <div className="flex items-start justify-between gap-4 mb-3">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    {r.isPinned && <Pin className="h-3.5 w-3.5 text-secondary" />}
                    <span className="text-xs uppercase tracking-wider text-secondary">{r.category}</span>
                    <span className="text-xs text-muted-foreground">• há {r.createdAt}</span>
                  </div>
                  <h3 className="font-serif text-2xl">{r.title}</h3>
                  <p className="text-xs text-muted-foreground mt-1">por {r.author}</p>
                </div>
              </div>
              <p className="text-muted-foreground leading-relaxed mb-4">{r.description}</p>
              {(() => {
                const prayed = mySupports.has(r.id);
                const pulse = justPrayed === r.id;
                return (
                  <Button
                    onClick={() => support(r.id)}
                    variant="outline"
                    size="sm"
                    disabled={prayed}
                    className={cn(
                      "glass transition-all",
                      prayed
                        ? "border-flag-green/40 bg-flag-green/15 text-flag-green hover:text-flag-green disabled:opacity-100 cursor-default"
                        : "border-secondary/30",
                      pulse && "animate-scale-in"
                    )}
                  >
                    🙏 {prayed ? "Você orou" : "Orei por você"} · {r.supporters}
                  </Button>
                );
              })()}
              {r.supporterNames.length > 0 && (
                <div className="mt-3">
                  <p className="text-[11px] uppercase tracking-wider text-secondary mb-1.5">Quem já orou</p>
                  <div className="flex flex-wrap gap-1.5">
                    {r.supporterNames.slice(0, 12).map((n, i) => (
                      <span
                        key={i}
                        title={n}
                        className="glass rounded-full px-2.5 py-0.5 text-xs text-foreground/80 border border-secondary/20"
                      >
                        {shortName(n)}
                      </span>
                    ))}
                    {r.supporterNames.length > 12 && (
                      <span className="rounded-full px-2.5 py-0.5 text-xs text-muted-foreground">
                        +{r.supporterNames.length - 12}
                      </span>
                    )}
                  </div>
                </div>
              )}
            </article>
          ))}
        </div>
        )}
      </div>
    </div>
  );
};

export default Pedidos;
