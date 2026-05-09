import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import {
  acceptPartnership,
  endPartnership,
  fetchMyPartnerships,
  invitePartner,
  searchProfiles,
  type Partnership,
  type PartnerProfile,
} from "@/lib/partnerships";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Users, X, Check, Hourglass, Search } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

const initials = (n: string) => n.split(/\s+/).map((s) => s[0]).slice(0, 2).join("").toUpperCase();

export const PartnerInviteSection = () => {
  const { user } = useAuth();
  const [parts, setParts] = useState<Partnership[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PartnerProfile[]>([]);
  const [searching, setSearching] = useState(false);

  const load = async () => {
    if (!user) return;
    setLoading(true);
    try { setParts(await fetchMyPartnerships(user.id)); }
    catch (e: any) { console.warn("partnerships:", e); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [user?.id]);

  // Realtime — atualiza ao receber convite ou aceite
  useEffect(() => {
    if (!user) return;
    const ch = supabase
      .channel("partnerships-self")
      .on("postgres_changes", { event: "*", schema: "public", table: "prayer_partnerships" }, () => load())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [user?.id]);

  // busca debounce
  useEffect(() => {
    if (!user) return;
    if (query.trim().length < 2) { setResults([]); return; }
    setSearching(true);
    const t = setTimeout(async () => {
      try { setResults(await searchProfiles(query, user.id)); }
      finally { setSearching(false); }
    }, 300);
    return () => clearTimeout(t);
  }, [query, user?.id]);

  const active = parts.find((p) => p.status === "active");
  const incoming = parts.find((p) => p.status === "pending" && !p.iAmRequester);
  const outgoing = parts.find((p) => p.status === "pending" && p.iAmRequester);

  const handleInvite = async (p: PartnerProfile) => {
    if (!user) return;
    if (active || outgoing) {
      toast.error("Você já tem uma parceria em aberto. Encerre antes de convidar outra pessoa.");
      return;
    }
    try {
      await invitePartner(user.id, p.id);
      toast.success(`Convite enviado para ${p.name}`);
      setQuery("");
      setResults([]);
      load();
    } catch (e: any) {
      toast.error(e?.message ?? "Não foi possível convidar.");
    }
  };

  const handleAccept = async (id: string) => {
    try { await acceptPartnership(id); toast.success("Parceria firmada! Caminhem juntos."); load(); }
    catch (e: any) { toast.error(e?.message ?? "Erro ao aceitar"); }
  };
  const handleEnd = async (id: string) => {
    if (!confirm("Encerrar a parceria?")) return;
    try { await endPartnership(id); toast("Parceria encerrada."); load(); }
    catch (e: any) { toast.error(e?.message ?? "Erro ao encerrar"); }
  };

  if (!user) return null;

  return (
    <div className="glass rounded-2xl p-8 mb-6 space-y-4">
      <div className="flex items-center gap-2">
        <Users className="h-4 w-4 text-secondary" />
        <p className="text-xs uppercase tracking-wider text-secondary">Parceiro de oração</p>
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground">Carregando…</p>
      ) : active ? (
        <div className="flex items-center gap-4">
          <Avatar className="h-12 w-12 border border-flag-green/40">
            <AvatarImage src={active.partner.avatar_url ?? undefined} />
            <AvatarFallback className="bg-gradient-gold text-secondary-foreground">
              {initials(active.partner.name)}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <p className="font-serif text-xl">{active.partner.name}</p>
            <p className="text-xs text-muted-foreground">Caminhando com você desde {new Date(active.acceptedAt ?? active.createdAt).toLocaleDateString("pt-BR")}</p>
          </div>
          <Button variant="ghost" size="sm" onClick={() => handleEnd(active.id)} className="text-muted-foreground hover:text-destructive">
            Encerrar
          </Button>
        </div>
      ) : incoming ? (
        <div className="rounded-xl border border-secondary/30 bg-secondary/5 p-4 flex items-center gap-3">
          <Avatar className="h-10 w-10">
            <AvatarImage src={incoming.partner.avatar_url ?? undefined} />
            <AvatarFallback>{initials(incoming.partner.name)}</AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <p className="text-sm"><span className="font-medium">{incoming.partner.name}</span> quer ser seu parceiro de oração.</p>
          </div>
          <Button size="sm" onClick={() => handleAccept(incoming.id)} className="bg-gradient-gold text-secondary-foreground">
            <Check className="h-3.5 w-3.5 mr-1.5" /> Aceitar
          </Button>
          <Button size="sm" variant="ghost" onClick={() => handleEnd(incoming.id)}>
            <X className="h-3.5 w-3.5" />
          </Button>
        </div>
      ) : outgoing ? (
        <div className="rounded-xl border border-border bg-muted/30 p-4 flex items-center gap-3">
          <Hourglass className="h-4 w-4 text-muted-foreground" />
          <p className="text-sm flex-1">Aguardando resposta de <span className="font-medium">{outgoing.partner.name}</span>…</p>
          <Button size="sm" variant="ghost" onClick={() => handleEnd(outgoing.id)}>Cancelar</Button>
        </div>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            Convide alguém para caminhar junto. Quando seu parceiro orar, você fica sabendo. Quando você esquecer, ele te lembra.
          </p>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar por nome…"
              className="glass border-border/60 pl-9"
            />
          </div>
          {searching && <p className="text-xs text-muted-foreground">Buscando…</p>}
          {results.length > 0 && (
            <ul className="space-y-1.5">
              {results.map((p) => (
                <li key={p.id} className="flex items-center gap-3 rounded-lg border border-border/60 px-3 py-2">
                  <Avatar className="h-8 w-8">
                    <AvatarImage src={p.avatar_url ?? undefined} />
                    <AvatarFallback className="text-xs">{initials(p.name)}</AvatarFallback>
                  </Avatar>
                  <span className="flex-1 text-sm truncate">{p.name}</span>
                  <Button size="sm" variant="outline" onClick={() => handleInvite(p)}>Convidar</Button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
};
