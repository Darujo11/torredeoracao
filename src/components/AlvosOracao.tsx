import { useEffect, useState } from "react";
import { ExternalLink, Flame } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

interface Alvo {
  church_id: string;
  church_short: string;
  sort_order: number;
  drive_link: string;
}

const isVngChurch = (church: any) => {
  const slug = String(church?.slug ?? "").toLowerCase();
  const shortName = String(church?.short_name ?? "").toLowerCase();
  const name = String(church?.name ?? "").toLowerCase();
  return slug.includes("vng") || shortName.includes("vng") || name.includes("vng");
};

export const AlvosOracao = () => {
  const [alvos, setAlvos] = useState<Alvo[]>([]);

  const load = async () => {
    const { data } = await supabase
      .from("documents")
      .select("church_id, drive_link, created_at, churches(short_name, name, slug, sort_order)")
      .not("church_id", "is", null)
      .order("created_at", { ascending: false });

    if (!data) return;

    const seen = new Set<string>();
    const result: Alvo[] = [];
    for (const d of data as any[]) {
      if (!d.church_id || seen.has(d.church_id)) continue;
      if (!isVngChurch(d.churches)) continue;
      seen.add(d.church_id);
      result.push({
        church_id: d.church_id,
        church_short: d.churches?.short_name ?? d.churches?.name ?? "",
        sort_order: d.churches?.sort_order ?? 99,
        drive_link: d.drive_link,
      });
    }
    result.sort((a, b) => a.sort_order - b.sort_order);
    setAlvos(result);
  };

  useEffect(() => {
    load();
    const ch = supabase
      .channel("alvos-oracao")
      .on("postgres_changes", { event: "*", schema: "public", table: "documents" }, () => load())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, []);

  if (alvos.length === 0) return null;

  return (
    <div className="container px-3 sm:px-6 pt-3 pb-1">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {alvos.map((alvo) => (
          <a
            key={alvo.church_id}
            href={alvo.drive_link}
            target="_blank"
            rel="noopener noreferrer"
            className="group relative overflow-hidden rounded-2xl border border-secondary/30 bg-gradient-to-br from-secondary/10 via-background/40 to-amber-900/10 backdrop-blur-sm p-4 flex items-center gap-4 transition-all duration-200 hover:border-secondary/60 hover:shadow-glow hover:scale-[1.02] active:scale-[0.99]"
          >
            {/* glow de fundo no hover */}
            <div className="absolute inset-0 bg-gradient-to-br from-secondary/8 to-amber-500/8 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />

            {/* ícone */}
            <div className="relative h-11 w-11 rounded-xl bg-gradient-to-br from-secondary/25 to-amber-600/25 border border-secondary/40 flex items-center justify-center shrink-0 shadow-glow">
              <Flame className="h-5 w-5 text-secondary animate-flicker" />
            </div>

            {/* texto */}
            <div className="relative flex-1 min-w-0">
              <p className="text-[9px] uppercase tracking-[0.25em] text-secondary/60 mb-0.5 font-medium">
                Alvo de Oração
              </p>
              <p className="font-serif text-lg leading-tight text-foreground group-hover:text-gold transition-colors duration-200 truncate">
                {alvo.church_short}
              </p>
            </div>

            {/* seta */}
            <div className="relative shrink-0 opacity-40 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all duration-200">
              <ExternalLink className="h-4 w-4 text-secondary" />
            </div>
          </a>
        ))}
      </div>
    </div>
  );
};
