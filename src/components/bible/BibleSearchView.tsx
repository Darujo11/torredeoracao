import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Search, X, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import type { BibleVersion } from "@/lib/bible/use-version";
import {
  loadFullBible,
  searchVerses,
  highlightSnippet,
  isBibleCached,
  type FullBible,
  type SearchResult,
} from "@/lib/bible/full-text";
import { cn } from "@/lib/utils";

const VERSION_LABEL: Record<BibleVersion, string> = { nvi: "NVI", acf: "ACF", aa: "ARA" };

interface Props {
  version: BibleVersion;
  setVersion: (v: BibleVersion) => void;
  initialQuery?: string;
  onClose: () => void;
}

export const BibleSearchView = ({ version, setVersion, initialQuery = "", onClose }: Props) => {
  const [query, setQuery] = useState(initialQuery);
  const [wholeWord, setWholeWord] = useState(false);
  const [bible, setBible] = useState<FullBible | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "error">(
    isBibleCached(version) ? "ready" : "idle",
  );
  const [error, setError] = useState<string | null>(null);
  const [shown, setShown] = useState(50);
  const inputRef = useRef<HTMLInputElement>(null);

  const deferredQuery = useDeferredValue(query);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // Carrega o JSON da versão selecionada (lazy + cacheado)
  useEffect(() => {
    let cancelled = false;
    setStatus("loading");
    setError(null);
    loadFullBible(version)
      .then((b) => {
        if (cancelled) return;
        setBible(b);
        setStatus("ready");
      })
      .catch((e) => {
        if (cancelled) return;
        setError(e?.message ?? "Erro ao carregar índice de busca");
        setStatus("error");
      });
    return () => { cancelled = true; };
  }, [version]);

  // Busca
  const results = useMemo<SearchResult[]>(() => {
    if (!bible || deferredQuery.trim().length < 2) return [];
    return searchVerses(bible, deferredQuery, { wholeWord, maxResults: 1000 });
  }, [bible, deferredQuery, wholeWord]);

  // Reset paginação quando muda a busca
  useEffect(() => { setShown(50); }, [deferredQuery, wholeWord, version]);

  // Agrupa por livro mantendo ordem
  const grouped = useMemo(() => {
    const visible = results.slice(0, shown);
    const map = new Map<string, { book: string; abbrev: string; items: SearchResult[] }>();
    for (const r of visible) {
      const k = r.abbrev;
      if (!map.has(k)) map.set(k, { book: r.book, abbrev: r.abbrev, items: [] });
      map.get(k)!.items.push(r);
    }
    return Array.from(map.values());
  }, [results, shown]);

  const onKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      if (query) setQuery("");
      else onClose();
    }
  };

  return (
    <section>
      {/* Header sticky */}
      <div className="sticky top-16 z-30 -mx-4 sm:-mx-6 px-4 sm:px-6 py-3 mb-4 glass border-b border-border/40">
        <div className="flex items-center gap-2 mb-2">
          <Button variant="ghost" size="sm" onClick={onClose} className="shrink-0">
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={onKey}
              placeholder="Buscar palavra ou trecho na Bíblia…"
              className="pl-9 pr-9 h-9"
              aria-label="Buscar texto na Bíblia"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 h-6 w-6 rounded grid place-items-center text-muted-foreground hover:text-foreground"
                aria-label="Limpar"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <Tabs value={version} onValueChange={(v) => setVersion(v as BibleVersion)}>
            <TabsList className="h-8">
              <TabsTrigger value="nvi" className="h-6 px-2.5 text-[11px]">NVI</TabsTrigger>
              <TabsTrigger value="acf" className="h-6 px-2.5 text-[11px]">ACF</TabsTrigger>
              <TabsTrigger value="aa" className="h-6 px-2.5 text-[11px]">ARA</TabsTrigger>
            </TabsList>
          </Tabs>
          <label className="inline-flex items-center gap-1.5 text-xs text-muted-foreground cursor-pointer select-none">
            <input
              type="checkbox"
              checked={wholeWord}
              onChange={(e) => setWholeWord(e.target.checked)}
              className="accent-secondary"
            />
            Palavra inteira
          </label>
        </div>
      </div>

      {/* Loading do índice */}
      {status === "loading" && !bible && (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground inline-flex items-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin" />
            Preparando índice de busca ({VERSION_LABEL[version]})…
          </p>
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </div>
      )}

      {status === "error" && (
        <div className="text-center py-10">
          <p className="text-sm text-destructive mb-3">{error}</p>
          <Button variant="outline" onClick={() => setVersion(version)}>Tentar novamente</Button>
        </div>
      )}

      {/* Estado vazio (sem busca) */}
      {status === "ready" && deferredQuery.trim().length < 2 && (
        <div className="text-center py-12 text-muted-foreground">
          <Search className="h-8 w-8 mx-auto mb-3 opacity-60" />
          <p className="text-sm">Digite ao menos 2 caracteres para buscar.</p>
          <p className="text-xs mt-1">Ex.: "amor", "no princípio", "fé"…</p>
        </div>
      )}

      {/* Sem resultados */}
      {status === "ready" && deferredQuery.trim().length >= 2 && results.length === 0 && (
        <div className="text-center py-12 text-muted-foreground">
          <p className="text-sm">Nenhum versículo contém "{deferredQuery}".</p>
        </div>
      )}

      {/* Resultados */}
      {status === "ready" && results.length > 0 && (
        <>
          <p className="text-xs text-muted-foreground mb-3">
            {results.length}
            {results.length >= 1000 && "+"} resultado{results.length === 1 ? "" : "s"}
            {" · "}
            {VERSION_LABEL[version]}
          </p>
          <div className="space-y-5">
            {grouped.map((g) => (
              <div key={g.abbrev}>
                <h3 className="text-xs uppercase tracking-wider text-secondary mb-2 font-semibold">
                  {g.book} <span className="text-muted-foreground/70">({g.items.length})</span>
                </h3>
                <ul className="space-y-2">
                  {g.items.map((r) => (
                    <li key={`${r.abbrev}-${r.chapter}-${r.verse}`}>
                      <Link
                        to={`/biblia?livro=${r.abbrev}&cap=${r.chapter}#v${r.verse}`}
                        className={cn(
                          "block rounded-lg border border-border/40 p-3 bg-background/30",
                          "hover:bg-background/60 hover:border-secondary/40 transition-colors",
                        )}
                      >
                        <p className="text-[11px] font-semibold text-secondary mb-1">
                          {r.book} {r.chapter}:{r.verse}
                        </p>
                        <p
                          className="text-sm font-serif text-foreground/90 leading-relaxed line-clamp-3"
                          dangerouslySetInnerHTML={{ __html: highlightSnippet(r.text, deferredQuery) }}
                        />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          {shown < results.length && (
            <div className="text-center mt-6">
              <Button variant="outline" onClick={() => setShown((n) => n + 50)}>
                Carregar mais ({results.length - shown})
              </Button>
            </div>
          )}
        </>
      )}
    </section>
  );
};
