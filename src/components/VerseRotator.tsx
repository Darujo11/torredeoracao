import { useMemo } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { BookOpen, Copy, Share2, Clock, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { useBibleVersion, type BibleVersion } from "@/lib/bible/use-version";
import { useCurrentVerse } from "@/lib/bible/use-current-verse";
import { FavoriteButton } from "@/components/bible/FavoriteButton";

const VERSION_LABEL: Record<BibleVersion, string> = {
  nvi: "NVI",
  acf: "ACF",
  aa: "ARA",
};

interface Props { className?: string }

export const VerseRotator = ({ className }: Props) => {
  const { version, setVersion } = useBibleVersion();
  const { verse, text, slot, nextChangeAt, poolSize } = useCurrentVerse();

  const nextLabel = useMemo(
    () => new Date(nextChangeAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }),
    [nextChangeAt],
  );

  if (!verse || !text) {
    return null;
  }

  const handleCopy = async () => {
    const payload = `"${text}"\n— ${verse.ref} (${VERSION_LABEL[version]})`;
    try {
      await navigator.clipboard.writeText(payload);
      toast("Versículo copiado 🙌");
    } catch {
      toast.error("Não foi possível copiar");
    }
  };

  const handleShare = async () => {
    const payload = `"${text}"\n— ${verse.ref} (${VERSION_LABEL[version]})`;
    if (navigator.share) {
      try {
        await navigator.share({ title: verse.ref, text: payload });
        return;
      } catch { /* user cancelled */ }
    }
    handleCopy();
  };

  return (
    <article
      className={cn("glass relative rounded-2xl p-5 md:p-7 overflow-hidden", className)}
      aria-label="Versículo da hora"
    >
      <div className="flex items-start justify-between gap-3 mb-4 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-lg bg-gradient-gold flex items-center justify-center shrink-0">
            <BookOpen className="h-4.5 w-4.5 text-secondary-foreground" />
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-[0.25em] text-secondary">Palavra agora</p>
            <p className="text-[11px] text-muted-foreground inline-flex items-center gap-1">
              <Clock className="h-3 w-3" /> Próximo às {nextLabel}
            </p>
          </div>
        </div>
        <Tabs value={version} onValueChange={(v) => setVersion(v as BibleVersion)}>
          <TabsList className="h-8">
            <TabsTrigger value="nvi" className="h-6 px-2.5 text-[11px]">NVI</TabsTrigger>
            <TabsTrigger value="acf" className="h-6 px-2.5 text-[11px]">ACF</TabsTrigger>
            <TabsTrigger value="aa" className="h-6 px-2.5 text-[11px]">ARA</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <div className="min-h-[120px] md:min-h-[140px]">
        <AnimatePresence mode="wait">
          <motion.div
            key={`${slot}-${version}`}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.5, ease: "easeOut" }}
          >
            <blockquote className="border-l-2 border-secondary/60 pl-4">
              <p className="verse font-serif text-lg md:text-2xl leading-relaxed text-foreground/95 italic">
                "{text}"
              </p>
              <footer className="text-xs md:text-sm text-secondary mt-3">
                — {verse.ref} <span className="text-muted-foreground/70">· {VERSION_LABEL[version]}</span>
              </footer>
            </blockquote>
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="flex items-center justify-between gap-2 mt-5">
        <Button asChild variant="outline" size="sm" className="h-8 px-3 text-xs border-secondary/40 text-secondary hover:bg-secondary hover:text-secondary-foreground hover:border-secondary transition-colors">
          <Link to="/biblia">
            <BookOpen className="h-3.5 w-3.5 mr-1.5" /> Bíblia completa
          </Link>
        </Button>
        <div className="flex items-center gap-2">
          {(() => {
            const parts = verse.key.split("/");
            if (parts.length !== 3) return null;
            const [abbrev, cStr, nStr] = parts;
            const c = Number(cStr);
            const n = Number(nStr);
            const bookName = verse.ref.replace(/\s*\d+:\d+\s*$/, "").trim();
            return (
              <>
                <FavoriteButton
                  payload={{
                    kind: "verse",
                    version,
                    abbrev,
                    book_name: bookName,
                    chapter: c,
                    number: n,
                    text_snippet: text,
                  }}
                />
                <Button asChild variant="ghost" size="sm" className="h-8 px-2" aria-label="Abrir na Bíblia">
                  <Link to={`/biblia?livro=${abbrev}&cap=${c}#v${n}`}>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                </Button>
              </>
            );
          })()}
          <Button variant="ghost" size="sm" className="h-8 px-2" onClick={handleCopy} aria-label="Copiar">
            <Copy className="h-3.5 w-3.5" />
          </Button>
          <Button variant="ghost" size="sm" className="h-8 px-2" onClick={handleShare} aria-label="Compartilhar">
            <Share2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    </article>
  );
};
