import { Link } from "react-router-dom";
import { Star, ExternalLink, Trash2, BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useFavorites } from "@/lib/bible/use-favorites";
import { useHighlights, HIGHLIGHT_DOT_CLASS } from "@/lib/bible/use-highlights";
import { cn } from "@/lib/utils";

const VERSION_LABEL: Record<string, string> = { nvi: "NVI", acf: "ACF", aa: "ARA" };

interface Props {
  className?: string;
}

export const FavoritesSection = ({ className }: Props) => {
  const { favorites, loading, remove } = useFavorites();
  const { highlights, loading: hlLoading, remove: removeHighlight } = useHighlights();
  const notes = highlights.filter((h) => h.note && h.note.trim().length > 0).slice().reverse();
  const verses = favorites.filter((f) => f.kind === "verse");
  const chapters = favorites.filter((f) => f.kind === "chapter");

  return (
    <div className={cn("glass rounded-2xl p-5 md:p-8 space-y-4", className)}>
      <div className="flex items-center gap-2">
        <Star className="h-4 w-4 text-secondary fill-secondary" />
        <p className="text-xs uppercase tracking-wider text-secondary">Meus favoritos</p>
      </div>

      <Tabs defaultValue="verses">
        <TabsList>
          <TabsTrigger value="verses">Versículos {verses.length > 0 && `(${verses.length})`}</TabsTrigger>
          <TabsTrigger value="chapters">Capítulos {chapters.length > 0 && `(${chapters.length})`}</TabsTrigger>
          <TabsTrigger value="notes">Notas {notes.length > 0 && `(${notes.length})`}</TabsTrigger>
        </TabsList>

        <TabsContent value="verses" className="mt-4 space-y-3">
          {loading && <p className="text-sm text-muted-foreground">Carregando…</p>}
          {!loading && verses.length === 0 && (
            <EmptyState text="Nenhum versículo salvo. Toque na ⭐ ao ler a Bíblia." />
          )}
          {verses.map((f) => (
            <div key={f.id} className="rounded-lg border border-border/40 p-3 bg-background/30">
              <div className="flex items-start justify-between gap-2 mb-1">
                <p className="text-sm font-medium">
                  {f.book_name} {f.chapter}:{f.number}{" "}
                  <span className="text-[10px] text-muted-foreground/80">· {VERSION_LABEL[f.version] ?? f.version.toUpperCase()}</span>
                </p>
                <div className="flex items-center gap-1 shrink-0">
                  <Button asChild variant="ghost" size="sm" className="h-7 px-2" aria-label="Abrir">
                    <Link to={`/biblia?livro=${f.abbrev}&cap=${f.chapter}#v${f.number}`}>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Link>
                  </Button>
                  <Button
                    variant="ghost" size="sm" className="h-7 px-2 text-muted-foreground hover:text-destructive"
                    onClick={() => remove(f.id)}
                    aria-label="Remover"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
              {f.text_snippet && (
                <p className="text-sm text-foreground/80 italic font-serif line-clamp-2">"{f.text_snippet}"</p>
              )}
            </div>
          ))}
        </TabsContent>

        <TabsContent value="chapters" className="mt-4 space-y-3">
          {loading && <p className="text-sm text-muted-foreground">Carregando…</p>}
          {!loading && chapters.length === 0 && (
            <EmptyState text="Nenhum capítulo salvo. Toque na ⭐ no topo do capítulo." />
          )}
          {chapters.map((f) => (
            <div key={f.id} className="rounded-lg border border-border/40 p-3 bg-background/30 flex items-center justify-between gap-2">
              <p className="text-sm font-medium">
                {f.book_name} {f.chapter}{" "}
                <span className="text-[10px] text-muted-foreground/80">· {VERSION_LABEL[f.version] ?? f.version.toUpperCase()}</span>
              </p>
              <div className="flex items-center gap-1 shrink-0">
                <Button asChild variant="ghost" size="sm" className="h-7 px-2" aria-label="Abrir">
                  <Link to={`/biblia?livro=${f.abbrev}&cap=${f.chapter}`}>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                </Button>
                <Button
                  variant="ghost" size="sm" className="h-7 px-2 text-muted-foreground hover:text-destructive"
                  onClick={() => remove(f.id)}
                  aria-label="Remover"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </TabsContent>

        <TabsContent value="notes" className="mt-4 space-y-3">
          {hlLoading && <p className="text-sm text-muted-foreground">Carregando…</p>}
          {!hlLoading && notes.length === 0 && (
            <EmptyState text="Nenhuma nota ainda. Selecione um trecho e adicione uma reflexão." />
          )}
          {notes.map((h) => (
            <div key={h.id} className="rounded-lg border border-border/40 p-3 bg-background/30">
              <div className="flex items-start justify-between gap-2 mb-1">
                <div className="flex items-center gap-2 min-w-0">
                  <span className={cn("h-2.5 w-2.5 rounded-full shrink-0", HIGHLIGHT_DOT_CLASS[h.color])} />
                  <p className="text-sm font-medium truncate">
                    {h.book_name} {h.chapter}:{h.verse_number}{" "}
                    <span className="text-[10px] text-muted-foreground/80">· {VERSION_LABEL[h.version] ?? h.version.toUpperCase()}</span>
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Button asChild variant="ghost" size="sm" className="h-7 px-2" aria-label="Abrir">
                    <Link to={`/biblia?livro=${h.abbrev}&cap=${h.chapter}#v${h.verse_number}`}>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Link>
                  </Button>
                  <Button
                    variant="ghost" size="sm" className="h-7 px-2 text-muted-foreground hover:text-destructive"
                    onClick={() => removeHighlight(h.id)}
                    aria-label="Remover"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
              <p className="text-xs text-foreground/70 italic font-serif line-clamp-2 mb-1">"{h.selected_text}"</p>
              <p className="text-sm text-foreground/90 whitespace-pre-wrap">{h.note}</p>
            </div>
          ))}
        </TabsContent>
      </Tabs>
    </div>
  );
};

const EmptyState = ({ text }: { text: string }) => (
  <div className="text-center py-6 text-muted-foreground">
    <BookOpen className="h-6 w-6 mx-auto mb-2 opacity-60" />
    <p className="text-sm">{text}</p>
  </div>
);
