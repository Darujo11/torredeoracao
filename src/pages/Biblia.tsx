import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { Header } from "@/components/Header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeft, ChevronLeft, ChevronRight, Copy, BookOpen, Search, Palette, Check } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useReaderTheme, READER_THEMES } from "@/lib/bible/use-reader-theme";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useBibleVersion, type BibleVersion } from "@/lib/bible/use-version";
import {
  getCachedBooks,
  getCachedChapter,
  loadBooks,
  loadChapter,
} from "@/lib/bible/chapter-cache";
import type { BibleBook, ChapterPayload } from "@/lib/bible/api";
import { FavoriteButton } from "@/components/bible/FavoriteButton";
import { HighlightedVerse } from "@/components/bible/HighlightedVerse";
import { HighlightToolbar } from "@/components/bible/HighlightToolbar";
import { BibleSearchView } from "@/components/bible/BibleSearchView";
import { useHighlights, type BibleHighlight, type HighlightColor } from "@/lib/bible/use-highlights";

const VERSION_LABEL: Record<BibleVersion, string> = { nvi: "NVI", acf: "ACF", aa: "ARA" };

const Biblia = () => {
  const [params, setParams] = useSearchParams();
  const livro = params.get("livro");
  const cap = params.get("cap");
  const capNum = cap ? Number(cap) : null;
  const fullSearch = params.get("buscar");
  const fullSearchActive = fullSearch !== null;

  const { version, setVersion } = useBibleVersion();
  const [books, setBooks] = useState<BibleBook[] | null>(() => getCachedBooks());
  const [booksError, setBooksError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  useEffect(() => {
    let cancelled = false;
    loadBooks()
      .then((b) => !cancelled && (setBooks(b), setBooksError(null)))
      .catch((e) => !cancelled && setBooksError(e?.message ?? "Erro ao carregar livros"));
    return () => { cancelled = true; };
  }, []);

  // SEO
  const currentBook = useMemo(
    () => books?.find((b) => b.abbrev.pt === livro) ?? null,
    [books, livro],
  );

  useEffect(() => {
    const baseTitle = "Bíblia Online — Torre de Oração 24h";
    if (currentBook && capNum) {
      document.title = `${currentBook.name} ${capNum} — Bíblia ${VERSION_LABEL[version]}`;
    } else if (currentBook) {
      document.title = `${currentBook.name} — Bíblia Online`;
    } else {
      document.title = baseTitle;
    }
  }, [currentBook, capNum, version]);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0 });
  }, [livro, capNum]);

  const goHome = () => setParams({});
  const openBook = (abbrev: string) => setParams({ livro: abbrev });
  const openChapter = (abbrev: string, chapter: number) =>
    setParams({ livro: abbrev, cap: String(chapter) });

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="container px-4 sm:px-6 py-6 md:py-10 pb-24 md:pb-10 max-w-4xl">
        {!livro && fullSearchActive && (
          <BibleSearchView
            version={version}
            setVersion={setVersion}
            initialQuery={fullSearch ?? ""}
            onClose={() => setParams({})}
          />
        )}

        {!livro && !fullSearchActive && (
          <BookListView
            books={books}
            error={booksError}
            search={search}
            onSearch={setSearch}
            onOpen={openBook}
            onSearchText={(q) => setParams({ buscar: q })}
            onRetry={() => {
              setBooksError(null);
              loadBooks().then(setBooks).catch((e) => setBooksError(e?.message ?? "Erro"));
            }}
          />
        )}

        {livro && !capNum && currentBook && (
          <ChapterGridView
            book={currentBook}
            onBack={goHome}
            onOpen={(c) => openChapter(currentBook.abbrev.pt, c)}
          />
        )}

        {livro && capNum && currentBook && (
          <ChapterReaderView
            book={currentBook}
            chapter={capNum}
            version={version}
            setVersion={setVersion}
            onBackToBook={() => setParams({ livro: currentBook.abbrev.pt })}
            onPrev={() =>
              capNum > 1 && openChapter(currentBook.abbrev.pt, capNum - 1)
            }
            onNext={() =>
              capNum < currentBook.chapters &&
              openChapter(currentBook.abbrev.pt, capNum + 1)
            }
          />
        )}

        {livro && !currentBook && books && (
          <div className="text-center py-12">
            <p className="text-muted-foreground mb-4">Livro não encontrado.</p>
            <Button variant="outline" onClick={goHome}>Voltar aos livros</Button>
          </div>
        )}
      </main>
    </div>
  );
};

export default Biblia;

/* ---------------- subviews ---------------- */

function BookListView({
  books, error, search, onSearch, onOpen, onRetry, onSearchText,
}: {
  books: BibleBook[] | null;
  error: string | null;
  search: string;
  onSearch: (s: string) => void;
  onOpen: (abbrev: string) => void;
  onRetry: () => void;
  onSearchText: (q: string) => void;
}) {
  const filtered = useMemo(() => {
    if (!books) return null;
    const q = search.trim().toLowerCase();
    if (!q) return books;
    return books.filter(
      (b) =>
        b.name.toLowerCase().includes(q) ||
        b.abbrev.pt.toLowerCase().includes(q),
    );
  }, [books, search]);

  const grouped = useMemo(() => {
    if (!filtered) return null;
    const vt: Record<string, BibleBook[]> = {};
    const nt: Record<string, BibleBook[]> = {};
    filtered.forEach((b) => {
      const target = b.testament === "VT" ? vt : nt;
      (target[b.group] ||= []).push(b);
    });
    return { vt, nt };
  }, [filtered]);

  return (
    <section>
      <header className="mb-6">
        <div className="flex items-center gap-3 mb-2">
          <div className="h-10 w-10 rounded-lg bg-gradient-gold flex items-center justify-center">
            <BookOpen className="h-5 w-5 text-secondary-foreground" />
          </div>
          <h1 className="font-serif text-2xl md:text-3xl font-semibold">Bíblia</h1>
        </div>
        <p className="text-sm text-muted-foreground">
          Navegue pelos livros, capítulos e versículos.
        </p>
      </header>

      <div className="relative mb-3">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && search.trim().length >= 2) {
              onSearchText(search.trim());
            }
          }}
          placeholder="Buscar livro (ex.: Salmos, Jo, Romanos)"
          className="pl-9"
        />
      </div>

      <div className="mb-6">
        <Button
          variant="outline"
          size="sm"
          onClick={() => onSearchText(search.trim())}
          className="w-full sm:w-auto gap-2"
        >
          <Search className="h-3.5 w-3.5" />
          {search.trim().length >= 2
            ? <>Buscar "<span className="text-secondary font-semibold">{search.trim()}</span>" no texto da Bíblia</>
            : "Buscar trecho no texto da Bíblia"}
        </Button>
      </div>

      {error && !books && (
        <div className="text-center py-8">
          <p className="text-sm text-destructive mb-3">Não foi possível carregar os livros.</p>
          <Button variant="outline" onClick={onRetry}>Tentar novamente</Button>
        </div>
      )}

      {!books && !error && (
        <div className="space-y-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
      )}

      {grouped && (
        <div className="space-y-8">
          <TestamentBlock title="Antigo Testamento" groups={grouped.vt} onOpen={onOpen} />
          <TestamentBlock title="Novo Testamento" groups={grouped.nt} onOpen={onOpen} />
        </div>
      )}
    </section>
  );
}

function TestamentBlock({
  title, groups, onOpen,
}: {
  title: string;
  groups: Record<string, BibleBook[]>;
  onOpen: (abbrev: string) => void;
}) {
  const entries = Object.entries(groups);
  if (entries.length === 0) return null;
  return (
    <div>
      <h2 className="text-[11px] uppercase tracking-[0.25em] text-secondary mb-3">{title}</h2>
      <div className="space-y-5">
        {entries.map(([group, items]) => (
          <div key={group}>
            <h3 className="text-xs text-muted-foreground mb-2">{group}</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
              {items.map((b) => (
                <button
                  key={b.abbrev.pt}
                  onClick={() => onOpen(b.abbrev.pt)}
                  className="glass rounded-lg px-3 py-2.5 text-left hover:border-secondary/40 transition-colors"
                >
                  <p className="text-sm font-medium truncate">{b.name}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {b.chapters} cap · {b.abbrev.pt.toUpperCase()}
                  </p>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function ChapterGridView({
  book, onBack, onOpen,
}: {
  book: BibleBook;
  onBack: () => void;
  onOpen: (chapter: number) => void;
}) {
  return (
    <section>
      <div className="flex items-center gap-2 mb-5">
        <Button variant="ghost" size="sm" onClick={onBack}>
          <ArrowLeft className="h-4 w-4 mr-1" /> Livros
        </Button>
      </div>
      <header className="mb-6">
        <h1 className="font-serif text-2xl md:text-3xl font-semibold">{book.name}</h1>
        <p className="text-sm text-muted-foreground">
          {book.chapters} capítulos · {book.group} · {book.author}
        </p>
      </header>
      <div className="grid grid-cols-5 sm:grid-cols-7 md:grid-cols-10 gap-2">
        {Array.from({ length: book.chapters }, (_, i) => i + 1).map((c) => (
          <button
            key={c}
            onClick={() => onOpen(c)}
            className="glass aspect-square rounded-lg flex items-center justify-center text-sm font-medium hover:border-secondary/60 hover:text-secondary transition-colors"
          >
            {c}
          </button>
        ))}
      </div>
    </section>
  );
}

function ChapterReaderView({
  book, chapter, version, setVersion, onBackToBook, onPrev, onNext,
}: {
  book: BibleBook;
  chapter: number;
  version: BibleVersion;
  setVersion: (v: BibleVersion) => void;
  onBackToBook: () => void;
  onPrev: () => void;
  onNext: () => void;
}) {
  const abbrev = book.abbrev.pt;
  const { theme, setTheme } = useReaderTheme();
  const [data, setData] = useState<ChapterPayload | null>(() =>
    getCachedChapter(version, abbrev, chapter),
  );
  const [loading, setLoading] = useState(!data);
  const [error, setError] = useState<string | null>(null);

  const fetchIt = useMemo(
    () => () => {
      setError(null);
      setLoading(true);
      loadChapter(version, abbrev, chapter)
        .then((d) => { setData(d); setLoading(false); })
        .catch((e) => {
          setError(e?.message ?? "Erro ao carregar capítulo");
          setLoading(false);
        });
    },
    [version, abbrev, chapter],
  );

  useEffect(() => {
    const cached = getCachedChapter(version, abbrev, chapter);
    setData(cached);
    setError(null);
    if (!cached) {
      fetchIt();
    } else {
      setLoading(false);
    }
  }, [version, abbrev, chapter, fetchIt]);

  // Scroll para hash #vN ao carregar
  useEffect(() => {
    if (!data) return;
    const hash = window.location.hash;
    if (hash?.startsWith("#v")) {
      const el = document.getElementById(hash.slice(1));
      if (el) setTimeout(() => el.scrollIntoView({ behavior: "smooth", block: "center" }), 50);
    } else {
      window.scrollTo({ top: 0, behavior: "auto" });
    }
  }, [data]);

  const copyChapter = async () => {
    if (!data) return;
    const txt = data.verses.map((v) => `${v.number} ${v.text}`).join(" ");
    const payload = `${book.name} ${chapter} (${VERSION_LABEL[version]})\n\n${txt}`;
    try {
      await navigator.clipboard.writeText(payload);
      toast("Capítulo copiado 🙌");
    } catch {
      toast.error("Não foi possível copiar");
    }
  };

  return (
    <section className={cn("reader-scope", theme !== "default" && `reader-${theme}`)}>
      <div className="sticky top-16 z-30 -mx-4 sm:-mx-6 px-4 sm:px-6 py-3 mb-5 glass border-b border-border/40">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 min-w-0">
            <Button variant="ghost" size="sm" onClick={onBackToBook} className="shrink-0">
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <h1 className="font-serif text-lg md:text-xl font-semibold truncate">
              {book.name} <span className="text-secondary">{chapter}</span>
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <Tabs value={version} onValueChange={(v) => setVersion(v as BibleVersion)}>
              <TabsList className="h-8">
                <TabsTrigger value="nvi" className="h-6 px-2.5 text-[11px]">NVI</TabsTrigger>
                <TabsTrigger value="acf" className="h-6 px-2.5 text-[11px]">ACF</TabsTrigger>
                <TabsTrigger value="aa" className="h-6 px-2.5 text-[11px]">ARA</TabsTrigger>
              </TabsList>
            </Tabs>
            <FavoriteButton
              payload={{
                kind: "chapter",
                version,
                abbrev: book.abbrev.pt,
                book_name: book.name,
                chapter,
              }}
              ariaLabel="Favoritar capítulo"
            />
            <Button variant="ghost" size="sm" className="h-8 px-2" onClick={copyChapter} aria-label="Copiar capítulo">
              <Copy className="h-3.5 w-3.5" />
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="h-8 px-2" aria-label="Tema de leitura">
                  <Palette className="h-3.5 w-3.5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44">
                <DropdownMenuLabel className="text-xs">Tema de leitura</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {READER_THEMES.map((t) => (
                  <DropdownMenuItem
                    key={t.value}
                    onClick={() => setTheme(t.value)}
                    className="gap-2 cursor-pointer"
                  >
                    <span className={cn("h-4 w-4 rounded-full shrink-0", t.swatch)} />
                    <span className="flex-1">{t.label}</span>
                    {theme === t.value && <Check className="h-3.5 w-3.5 text-secondary" />}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>

      {loading && !data && (
        <div className="space-y-3">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-5 w-full" />
          ))}
        </div>
      )}

      {error && !data && (
        <div className="text-center py-10">
          <p className="text-sm text-destructive mb-3">{error}</p>
          <Button variant="outline" onClick={fetchIt}>Tentar novamente</Button>
        </div>
      )}

      {data && (
        <ChapterArticle
          data={data}
          book={book}
          chapter={chapter}
          version={version}
        />
      )}

      <div className="flex items-center justify-between gap-2 mt-8">
        <Button
          variant="outline"
          onClick={onPrev}
          disabled={chapter <= 1}
          className="flex-1"
        >
          <ChevronLeft className="h-4 w-4 mr-1" /> Anterior
        </Button>
        <Button
          variant="outline"
          onClick={onNext}
          disabled={chapter >= book.chapters}
          className="flex-1"
        >
          Próximo <ChevronRight className="h-4 w-4 ml-1" />
        </Button>
      </div>

      <p className="text-center mt-4">
        <Link to="/biblia" className="text-xs text-muted-foreground hover:text-secondary">
          ← Todos os livros
        </Link>
      </p>
    </section>
  );
}

/* ---------------- ChapterArticle (versículos + highlights) ---------------- */

interface ToolbarState {
  x: number;
  y: number;
  // Para criação:
  pendingRange?: {
    verse_number: number;
    start_offset: number;
    end_offset: number;
    selected_text: string;
  };
  // Para edição:
  editing?: BibleHighlight;
}

function ChapterArticle({
  data, book, chapter, version,
}: {
  data: ChapterPayload;
  book: BibleBook;
  chapter: number;
  version: BibleVersion;
}) {
  const { getForVerse, create, update, remove } = useHighlights();
  const [toolbar, setToolbar] = useState<ToolbarState | null>(null);
  const articleRef = useRef<HTMLElement>(null);

  // Detecta seleção de texto dentro de um único versículo
  useEffect(() => {
    const onUp = () => {
      setTimeout(() => {
        const sel = window.getSelection();
        if (!sel || sel.isCollapsed || !sel.rangeCount) return;
        const range = sel.getRangeAt(0);
        const article = articleRef.current;
        if (!article || !article.contains(range.commonAncestorContainer)) return;

        // Encontra o <li> pai
        let node: Node | null = range.commonAncestorContainer;
        while (node && node.nodeType !== 1) node = node.parentNode;
        const li = (node as Element | null)?.closest("li[data-verse]") as HTMLElement | null;
        if (!li) return;

        // Confere que ambos os endpoints estão no mesmo li
        const startLi = (range.startContainer.nodeType === 1
          ? (range.startContainer as Element)
          : range.startContainer.parentElement)?.closest("li[data-verse]");
        const endLi = (range.endContainer.nodeType === 1
          ? (range.endContainer as Element)
          : range.endContainer.parentElement)?.closest("li[data-verse]");
        if (startLi !== li || endLi !== li) return;

        const verseSpan = li.querySelector('[data-verse-text="true"]') as HTMLElement | null;
        if (!verseSpan) return;
        const fullText = verseSpan.textContent ?? "";
        const selectedText = range.toString();
        if (selectedText.trim().length < 2) return;

        // Calcula offset varrendo textNodes do verseSpan
        const start = computeOffset(verseSpan, range.startContainer, range.startOffset);
        const end = computeOffset(verseSpan, range.endContainer, range.endOffset);
        if (start == null || end == null) return;
        const [s, e] = start <= end ? [start, end] : [end, start];
        if (e - s < 2) return;

        const rect = range.getBoundingClientRect();
        setToolbar({
          x: rect.left + rect.width / 2,
          y: rect.top - 12,
          pendingRange: {
            verse_number: Number(li.getAttribute("data-verse") ?? "0"),
            start_offset: s,
            end_offset: e,
            selected_text: fullText.slice(s, e),
          },
        });
      }, 10);
    };
    document.addEventListener("mouseup", onUp);
    document.addEventListener("touchend", onUp);
    return () => {
      document.removeEventListener("mouseup", onUp);
      document.removeEventListener("touchend", onUp);
    };
  }, []);

  // Fechar toolbar ao clicar fora
  useEffect(() => {
    if (!toolbar) return;
    const onClick = (e: MouseEvent) => {
      const t = e.target as Element;
      if (t.closest('[role="dialog"]')) return;
      if (t.closest('mark[data-hl-id]')) return;
      setToolbar(null);
      window.getSelection()?.removeAllRanges();
    };
    setTimeout(() => document.addEventListener("mousedown", onClick), 0);
    return () => document.removeEventListener("mousedown", onClick);
  }, [toolbar]);

  const handleClickHighlight = (h: BibleHighlight, anchor: HTMLElement) => {
    const rect = anchor.getBoundingClientRect();
    setToolbar({
      x: rect.left + rect.width / 2,
      y: rect.bottom + 8,
      editing: h,
    });
  };

  const handlePick = async (color: HighlightColor, note: string | null) => {
    if (!toolbar) return;
    if (toolbar.editing) {
      await update(toolbar.editing.id, { color, note });
      toast("Destaque atualizado");
    } else if (toolbar.pendingRange) {
      const r = toolbar.pendingRange;
      const created = await create({
        version,
        abbrev: book.abbrev.pt,
        book_name: book.name,
        chapter,
        verse_number: r.verse_number,
        start_offset: r.start_offset,
        end_offset: r.end_offset,
        selected_text: r.selected_text,
        color,
        note,
      });
      if (created) toast.success("Destaque adicionado ⭐");
    }
    setToolbar(null);
    window.getSelection()?.removeAllRanges();
  };

  const handleRemove = async () => {
    if (toolbar?.editing) {
      await remove(toolbar.editing.id);
      toast("Destaque removido");
    }
    setToolbar(null);
  };

  return (
    <>
      <article ref={articleRef} className="prose-bible">
        <ol className="space-y-3">
          {data.verses.map((v) => {
            const hs = getForVerse(version, book.abbrev.pt, chapter, v.number);
            return (
              <li
                key={v.number}
                id={`v${v.number}`}
                data-verse={v.number}
                className="group font-serif text-base md:text-lg leading-relaxed text-foreground/95 scroll-mt-32 flex items-start gap-1"
              >
                <span data-verse-text="true" className="flex-1">
                  <sup className="text-secondary text-xs font-sans font-semibold mr-1.5 align-super select-none">
                    {v.number}
                  </sup>
                  <HighlightedVerse text={v.text} highlights={hs} onClickHighlight={handleClickHighlight} />
                </span>
                <FavoriteButton
                  className="opacity-60 md:opacity-0 md:group-hover:opacity-100 focus:opacity-100 -mt-1 shrink-0"
                  payload={{
                    kind: "verse",
                    version,
                    abbrev: book.abbrev.pt,
                    book_name: book.name,
                    chapter,
                    number: v.number,
                    text_snippet: v.text,
                  }}
                  ariaLabel={`Favoritar versículo ${v.number}`}
                />
              </li>
            );
          })}
        </ol>
      </article>

      {toolbar && (
        <HighlightToolbar
          x={toolbar.x}
          y={toolbar.y}
          initialColor={toolbar.editing?.color}
          initialNote={toolbar.editing?.note ?? ""}
          showRemove={!!toolbar.editing}
          onPick={handlePick}
          onRemove={handleRemove}
          onClose={() => { setToolbar(null); window.getSelection()?.removeAllRanges(); }}
        />
      )}
    </>
  );
}

/**
 * Calcula o offset de um nó+offset relativo ao textContent total do container.
 * O `data-verse-text` span pode conter <sup>, <mark>, etc — todos contam pelo seu textContent.
 * O <sup> é excluído do offset porque o highlight se refere ao texto puro do versículo
 * (sem o número). Para isso, ignoramos elementos com [data-no-offset].
 */
function computeOffset(container: HTMLElement, node: Node, offset: number): number | null {
  // Andamos no DOM pré-ordem somando textContent até chegar em `node`.
  // Pulamos qualquer subárvore marcada como [data-no-offset] (não usado hoje, mas reservado)
  // e o <sup> (número do versículo).
  let total = 0;
  let found = false;
  const walk = (n: Node): boolean => {
    if (n === node) {
      if (n.nodeType === 3) {
        total += offset;
      } else {
        // Se for elemento, pega text antes do offset-th filho
        const el = n as Element;
        for (let i = 0; i < offset && i < el.childNodes.length; i++) {
          total += (el.childNodes[i].textContent ?? "").length;
        }
      }
      found = true;
      return true;
    }
    if (n.nodeType === 1) {
      const el = n as Element;
      if (el.tagName === "SUP") return false; // ignora número do versículo
    }
    if (n.nodeType === 3) {
      total += (n.textContent ?? "").length;
      return false;
    }
    for (const child of Array.from(n.childNodes)) {
      if (walk(child)) return true;
    }
    return false;
  };
  walk(container);
  return found ? total : null;
}
