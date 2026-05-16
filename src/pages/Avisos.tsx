// Página dedicada para listar avisos do admin.
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Header } from "@/components/Header";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { ArrowLeft, Megaphone } from "lucide-react";

interface Announcement {
  id: string;
  title: string | null;
  message: string;
  created_at: string;
  updated_at: string;
}

const Avisos = () => {
  const [items, setItems] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);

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
    const ch = supabase
      .channel("avisos-page")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "admin_announcements" },
        () => load(),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, []);

  return (
    <div className="min-h-screen">
      <Header />
      <div className="container py-6 md:py-12 px-3 sm:px-6 max-w-3xl">
        <div className="mb-6 flex items-center justify-between gap-3 flex-wrap">
          <div>
            <p className="text-xs uppercase tracking-[0.25em] text-secondary mb-2">
              Mural
            </p>
            <h1 className="font-serif text-3xl md:text-5xl flex items-center gap-3">
              <Megaphone className="h-7 w-7 text-secondary" /> Avisos
            </h1>
          </div>
          <Button asChild variant="outline" size="sm" className="glass border-secondary/30">
            <Link to="/dashboard">
              <ArrowLeft className="mr-2 h-4 w-4" /> Voltar ao painel
            </Link>
          </Button>
        </div>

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
              <li
                key={a.id}
                className="glass rounded-2xl p-5 md:p-6 border border-secondary/20"
              >
                <div className="flex items-baseline justify-between gap-3 mb-2">
                  {a.title ? (
                    <p className="text-xs uppercase tracking-wider text-secondary font-semibold">
                      {a.title}
                    </p>
                  ) : (
                    <span />
                  )}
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
