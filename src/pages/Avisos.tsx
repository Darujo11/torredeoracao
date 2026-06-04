import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Header } from "@/components/Header";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { ArrowLeft, ExternalLink, Flame, Megaphone } from "lucide-react";

interface Announcement {
  id: string;
  title: string | null;
  message: string;
  created_at: string;
  updated_at: string;
}

interface AlvoDoc {
  church_id: string;
  church_name: string;
  church_short: string;
  drive_link: string;
  title: string;
}

const Avisos = () => {
  const [items, setItems] = useState<Announcement[]>([]);
  const [alvos, setAlvos] = useState<AlvoDoc[]>([]);
  const [loading, setLoading] = useState(true);

  const loadAlvos = async () => {
    const { data } = await supabase
      .from("documents")
      .select("church_id, drive_link, title, created_at, churches(id, name, short_name)")
      .not("church_id", "is", null)
      .order("created_at", { ascending: false });

    if (!data) return;

    // Latest document per church
    const seen = new Set<string>();
    const result: AlvoDoc[] = [];
    for (const d of data as any[]) {
      if (!d.church_id || seen.has(d.church_id)) continue;
      seen.add(d.church_id);
      result.push({
        church_id: d.church_id,
        church_name: d.churches?.name ?? "",
        church_short: d.churches?.short_name ?? d.churches?.name ?? "",
        drive_link: d.drive_link,
        title: d.title,
      });
    }
    setAlvos(result);
  };

  const load = async () => {
    const { data } = await supabase
      .from("admin_announcements" as any)
      .select("id, title, message, created_at, updated_at")
      .eq("active", true)
      .order("created_at", { ascending: false });
    setItems(((data as any) ?? []) as Announcement[]);
    setLoading(false);
  };

  useEffect(() => {
    load();
    loadAlvos();
    const ch = supabase
      .channel("avisos-page")
      .on("postgres_changes", { event: "*", schema: "public", table: "admin_announcements" }, () => load())
      .on("postgres_changes", { event: "*", schema: "public", table: "documents" }, () => loadAlvos())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, []);

  return (
    <div className="min-h-screen">
      <Header />
      <div className="container py-6 md:py-12 px-3 sm:px-6 max-w-3xl">
        <div className="mb-6 flex items-center justify-between gap-3 flex-wrap">
          <div>
            <p className="text-xs uppercase tracking-[0.25em] text-secondary mb-2">Mural</p>
            <h1 className="font-serif text-3xl md:text-5xl flex items-center gap-3">
              <Megaphone className="h-7 w-7 text-secondary" /> Avisos
            </h1>
          </div>
          <Button asChild variant="outline" size="sm" className="glass border-secondary/30">
            <Link to="/dashboard"><ArrowLeft className="mr-2 h-4 w-4" /> Voltar ao painel</Link>
          </Button>
        </div>

        {/* ── Alvos de Oração ─────────────────────────────────────────── */}
        {alvos.length > 0 && (
          <div className="mb-8">
            <p className="text-xs uppercase tracking-[0.2em] text-secondary mb-4 flex items-center gap-2">
              <Flame className="h-3.5 w-3.5" /> Alvos de Oração
            </p>
            <div className="grid sm:grid-cols-2 gap-3">
              {alvos.map((alvo) => (
                <a
                  key={alvo.church_id}
                  href={alvo.drive_link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group relative overflow-hidden rounded-2xl border border-secondary/30 bg-gradient-to-br from-secondary/10 via-background/60 to-amber-900/10 p-5 flex items-center gap-4 transition-all hover:border-secondary/60 hover:shadow-glow hover:scale-[1.02] active:scale-[0.99]"
                >
                  {/* Glow de fundo */}
                  <div className="absolute inset-0 bg-gradient-to-br from-secondary/5 to-amber-500/5 opacity-0 group-hover:opacity-100 transition-opacity" />

                  <div className="relative h-11 w-11 rounded-xl bg-gradient-to-br from-secondary/30 to-amber-600/30 border border-secondary/40 flex items-center justify-center shrink-0 shadow-glow">
                    <Flame className="h-5 w-5 text-secondary animate-flicker" />
                  </div>

                  <div className="relative flex-1 min-w-0">
                    <p className="text-[10px] uppercase tracking-[0.2em] text-secondary/70 mb-0.5">
                      Alvo de Oração
                    </p>
                    <p className="font-serif text-lg leading-tight text-foreground group-hover:text-gold transition-colors">
                      {alvo.church_short}
                    </p>
                  </div>

                  <div className="relative shrink-0 opacity-50 group-hover:opacity-100 transition-opacity">
                    <ExternalLink className="h-4 w-4 text-secondary" />
                  </div>
                </a>
              ))}
            </div>
          </div>
        )}

        {/* ── Avisos ──────────────────────────────────────────────────── */}
        {loading ? (
          <p className="text-sm text-muted-foreground">Carregando…</p>
        ) : items.length === 0 ? (
          <div className="glass rounded-2xl p-8 text-center">
            <Megaphone className="h-8 w-8 text-secondary mx-auto mb-3 opacity-70" />
            <p className="text-sm text-muted-foreground">Nenhum aviso no momento.</p>
          </div>
        ) : (
          <ul className="space-y-4">
            {items.map((a) => (
              <li key={a.id} className="glass rounded-2xl p-5 md:p-6 border border-secondary/20">
                <div className="flex items-baseline justify-between gap-3 mb-2">
                  {a.title ? (
                    <p className="text-xs uppercase tracking-wider text-secondary font-semibold">{a.title}</p>
                  ) : <span />}
                  <span className="text-xs text-muted-foreground shrink-0">
                    {new Date(a.created_at).toLocaleString()}
                    {a.updated_at !== a.created_at && " (editado)"}
                  </span>
                </div>
                <p className="text-sm md:text-base text-foreground/90 whitespace-pre-line break-words leading-relaxed">
                  {a.message}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

export default Avisos;
