import { Header } from "@/components/Header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { Shield, ShieldOff, Search, ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";

interface Member {
  id: string;
  full_name: string | null;
  isAdmin: boolean;
}

const AdminMembros = () => {
  const { user } = useAuth();
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    const [{ data: profiles, error: e1 }, { data: roles, error: e2 }] = await Promise.all([
      supabase.from("profiles").select("id, full_name").order("full_name").limit(1000),
      supabase.from("user_roles").select("user_id, role").eq("role", "admin"),
    ]);
    if (e1) toast.error(e1.message);
    if (e2) toast.error(e2.message);
    const adminSet = new Set((roles ?? []).map((r: any) => r.user_id));
    setMembers((profiles ?? []).map((p: any) => ({
      id: p.id, full_name: p.full_name, isAdmin: adminSet.has(p.id),
    })));
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return members;
    return members.filter((m) => (m.full_name ?? "").toLowerCase().includes(q));
  }, [members, query]);

  const toggleAdmin = async (m: Member) => {
    if (m.id === user?.id && m.isAdmin) {
      const ok = window.confirm("Remover o seu próprio acesso de admin? Você perderá esta tela.");
      if (!ok) return;
    }
    setBusyId(m.id);
    try {
      if (m.isAdmin) {
        const { error } = await supabase
          .from("user_roles")
          .delete()
          .eq("user_id", m.id)
          .eq("role", "admin");
        if (error) throw error;
        toast.success(`${m.full_name ?? "Usuário"} não é mais admin`);
      } else {
        const { error } = await supabase
          .from("user_roles")
          .insert({ user_id: m.id, role: "admin" } as any);
        if (error) throw error;
        toast.success(`${m.full_name ?? "Usuário"} promovido a admin 🛡️`);
      }
      await load();
    } catch (e: any) {
      toast.error(e.message ?? "Não foi possível atualizar");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="min-h-screen">
      <Header />
      <div className="container py-12 max-w-3xl">
        <Link to="/admin" className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1 mb-4">
          <ArrowLeft className="h-3 w-3" /> Voltar ao painel
        </Link>
        <p className="text-xs uppercase tracking-[0.25em] text-secondary mb-2">Gestão de acesso</p>
        <h1 className="font-serif text-4xl mb-6">Administradores</h1>

        <div className="glass rounded-2xl p-6">
          <div className="relative mb-4">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar por nome…"
              className="pl-9 bg-background/40"
            />
          </div>

          {loading ? (
            <p className="text-sm text-muted-foreground">Carregando…</p>
          ) : filtered.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhum membro encontrado.</p>
          ) : (
            <ul className="divide-y divide-border/50">
              {filtered.map((m) => (
                <li key={m.id} className="flex items-center justify-between py-3 gap-3">
                  <div className="min-w-0">
                    <p className="font-medium truncate">{m.full_name ?? "Intercessor"}</p>
                    <p className="text-xs text-muted-foreground">
                      {m.isAdmin ? "Admin" : "Intercessor"}
                      {m.id === user?.id && " · você"}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant={m.isAdmin ? "outline" : "default"}
                    disabled={busyId === m.id}
                    onClick={() => toggleAdmin(m)}
                    className={m.isAdmin ? "" : "bg-gradient-gold text-secondary-foreground"}
                  >
                    {m.isAdmin ? (
                      <><ShieldOff className="mr-2 h-4 w-4" /> Remover admin</>
                    ) : (
                      <><Shield className="mr-2 h-4 w-4" /> Tornar admin</>
                    )}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};

export default AdminMembros;
