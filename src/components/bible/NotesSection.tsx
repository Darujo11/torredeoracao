import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { format, formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
import { NotebookPen, Search, ExternalLink, Trash2, Calendar as CalendarIcon, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  useHighlights,
  HIGHLIGHT_DOT_CLASS,
  type HighlightColor,
  type BibleHighlight,
} from "@/lib/bible/use-highlights";
import { cn } from "@/lib/utils";

const VERSION_LABEL: Record<string, string> = { nvi: "NVI", acf: "ACF", aa: "ARA" };
const COLORS: HighlightColor[] = ["gold", "blue", "green", "rose"];

type Period = "all" | "today" | "7d" | "30d" | "custom";

const norm = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

interface Props {
  className?: string;
}

export const NotesSection = ({ className }: Props) => {
  const { highlights, loading, remove } = useHighlights();
  const [query, setQuery] = useState("");
  const [period, setPeriod] = useState<Period>("all");
  const [range, setRange] = useState<{ from?: Date; to?: Date }>({});
  const [colors, setColors] = useState<Set<HighlightColor>>(new Set());

  const allNotes = useMemo(
    () => highlights.filter((h) => h.note && h.note.trim().length > 0),
    [highlights],
  );

  const filtered = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    let from: Date | null = null;
    let to: Date | null = null;
    if (period === "today") from = startOfToday;
    else if (period === "7d") from = new Date(now.getTime() - 7 * 86400000);
    else if (period === "30d") from = new Date(now.getTime() - 30 * 86400000);
    else if (period === "custom") {
      from = range.from ?? null;
      to = range.to ? new Date(range.to.getTime() + 86400000 - 1) : null;
    }

    const q = norm(query.trim());

    return allNotes
      .filter((h) => {
        const t = new Date(h.created_at).getTime();
        if (from && t < from.getTime()) return false;
        if (to && t > to.getTime()) return false;
        if (colors.size > 0 && !colors.has(h.color)) return false;
        if (!q) return true;
        const hay = norm(
          [
            h.selected_text,
            h.note ?? "",
            h.book_name,
            `${h.book_name} ${h.chapter}:${h.verse_number}`,
            `${h.abbrev}${h.chapter}`,
          ].join(" "),
        );
        return hay.includes(q);
      })
      .sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      );
  }, [allNotes, query, period, range, colors]);

  const toggleColor = (c: HighlightColor) => {
    setColors((prev) => {
      const next = new Set(prev);
      next.has(c) ? next.delete(c) : next.add(c);
      return next;
    });
  };

  const hasFilter =
    query.trim().length > 0 ||
    period !== "all" ||
    colors.size > 0 ||
    !!range.from ||
    !!range.to;

  const clearFilters = () => {
    setQuery("");
    setPeriod("all");
    setRange({});
    setColors(new Set());
  };

  return (
    <div className={cn("glass rounded-2xl p-5 md:p-8 space-y-4", className)}>
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <NotebookPen className="h-4 w-4 text-secondary" />
          <p className="text-xs uppercase tracking-wider text-secondary">Minhas notas</p>
          <span className="text-xs text-muted-foreground">
            ({filtered.length}
            {filtered.length !== allNotes.length && ` de ${allNotes.length}`})
          </span>
        </div>
        {hasFilter && (
          <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={clearFilters}>
            <X className="h-3.5 w-3.5 mr-1" /> Limpar filtros
          </Button>
        )}
      </div>

      {/* Busca */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar por trecho, nota ou referência…"
          className="pl-9 h-9"
          aria-label="Buscar notas"
        />
      </div>

      {/* Filtros */}
      <div className="flex flex-wrap items-center gap-2">
        {([
          ["all", "Tudo"],
          ["today", "Hoje"],
          ["7d", "7 dias"],
          ["30d", "30 dias"],
        ] as const).map(([v, label]) => (
          <button
            key={v}
            type="button"
            onClick={() => setPeriod(v)}
            className={cn(
              "h-7 px-3 rounded-full text-xs border transition-colors",
              period === v
                ? "bg-secondary text-secondary-foreground border-secondary"
                : "border-border/60 text-muted-foreground hover:text-foreground hover:border-border",
            )}
          >
            {label}
          </button>
        ))}

        <Popover>
          <PopoverTrigger asChild>
            <button
              type="button"
              onClick={() => setPeriod("custom")}
              className={cn(
                "h-7 px-3 rounded-full text-xs border transition-colors inline-flex items-center gap-1.5",
                period === "custom"
                  ? "bg-secondary text-secondary-foreground border-secondary"
                  : "border-border/60 text-muted-foreground hover:text-foreground hover:border-border",
              )}
            >
              <CalendarIcon className="h-3 w-3" />
              {range.from && range.to
                ? `${format(range.from, "dd/MM")} – ${format(range.to, "dd/MM")}`
                : "Personalizado"}
            </button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            <Calendar
              mode="range"
              selected={range as any}
              onSelect={(r: any) => {
                setRange(r ?? {});
                setPeriod("custom");
              }}
              numberOfMonths={1}
              locale={ptBR}
              className="p-3 pointer-events-auto"
            />
          </PopoverContent>
        </Popover>

        <span className="mx-1 h-5 w-px bg-border/60" aria-hidden />

        {COLORS.map((c) => {
          const active = colors.has(c);
          return (
            <button
              key={c}
              type="button"
              onClick={() => toggleColor(c)}
              aria-pressed={active}
              aria-label={`Filtrar pela cor ${c}`}
              className={cn(
                "h-6 w-6 rounded-full ring-2 ring-offset-2 ring-offset-background transition-all",
                HIGHLIGHT_DOT_CLASS[c],
                active ? "ring-foreground/70 scale-110" : "ring-transparent hover:scale-105",
              )}
            />
          );
        })}
      </div>

      {/* Lista */}
      <div className="space-y-3 pt-1">
        {loading && (
          <p className="text-sm text-muted-foreground">Carregando…</p>
        )}
        {!loading && allNotes.length === 0 && (
          <EmptyState text="Nenhuma nota ainda. Selecione um trecho da Bíblia e toque em 📝 Nota." />
        )}
        {!loading && allNotes.length > 0 && filtered.length === 0 && (
          <EmptyState text="Nenhuma nota encontrada com esses filtros." />
        )}
        {filtered.map((h) => (
          <NoteCard key={h.id} h={h} onRemove={() => remove(h.id)} />
        ))}
      </div>
    </div>
  );
};

const NoteCard = ({ h, onRemove }: { h: BibleHighlight; onRemove: () => void }) => {
  const created = new Date(h.created_at);
  return (
    <div className="rounded-lg border border-border/40 p-3 bg-background/30">
      <div className="flex items-start justify-between gap-2 mb-1">
        <div className="flex items-center gap-2 min-w-0">
          <span className={cn("h-2.5 w-2.5 rounded-full shrink-0", HIGHLIGHT_DOT_CLASS[h.color])} />
          <p className="text-sm font-medium truncate">
            {h.book_name} {h.chapter}:{h.verse_number}{" "}
            <span className="text-[10px] text-muted-foreground/80">
              · {VERSION_LABEL[h.version] ?? h.version.toUpperCase()}
            </span>
          </p>
          <TooltipProvider delayDuration={150}>
            <Tooltip>
              <TooltipTrigger asChild>
                <span className="text-[10px] text-muted-foreground shrink-0">
                  · {formatDistanceToNow(created, { addSuffix: true, locale: ptBR })}
                </span>
              </TooltipTrigger>
              <TooltipContent>{format(created, "dd/MM/yyyy 'às' HH:mm")}</TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <Button asChild variant="ghost" size="sm" className="h-7 px-2" aria-label="Abrir">
            <Link to={`/biblia?livro=${h.abbrev}&cap=${h.chapter}#v${h.verse_number}`}>
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-muted-foreground hover:text-destructive"
            onClick={onRemove}
            aria-label="Remover"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
      <p className="text-xs text-foreground/70 italic font-serif line-clamp-2 mb-1">
        "{h.selected_text}"
      </p>
      <p className="text-sm text-foreground/90 whitespace-pre-wrap">{h.note}</p>
    </div>
  );
};

const EmptyState = ({ text }: { text: string }) => (
  <div className="text-center py-6 text-muted-foreground">
    <NotebookPen className="h-6 w-6 mx-auto mb-2 opacity-60" />
    <p className="text-sm">{text}</p>
  </div>
);
