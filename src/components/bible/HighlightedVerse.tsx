import { useMemo } from "react";
import { type BibleHighlight, HIGHLIGHT_COLOR_CLASS } from "@/lib/bible/use-highlights";
import { cn } from "@/lib/utils";

interface Props {
  text: string;
  highlights: BibleHighlight[];
  onClickHighlight: (h: BibleHighlight, anchor: HTMLElement) => void;
}

type Segment = { text: string; highlight?: BibleHighlight };

/**
 * Quebra o texto em segmentos por offsets. Em caso de overlap,
 * o highlight criado por último vence (vem depois na lista).
 */
function buildSegments(text: string, highlights: BibleHighlight[]): Segment[] {
  const len = text.length;
  // Mapa char → highlight vencedor (null = sem destaque)
  const owners: (BibleHighlight | null)[] = new Array(len).fill(null);
  // sorted por created_at já garantido pelo hook (asc); mais novo sobrescreve
  for (const h of highlights) {
    const s = Math.max(0, Math.min(len, h.start_offset));
    const e = Math.max(s, Math.min(len, h.end_offset));
    for (let i = s; i < e; i++) owners[i] = h;
  }
  const segs: Segment[] = [];
  let i = 0;
  while (i < len) {
    const cur = owners[i];
    let j = i + 1;
    while (j < len && owners[j] === cur) j++;
    segs.push({ text: text.slice(i, j), highlight: cur ?? undefined });
    i = j;
  }
  if (segs.length === 0) segs.push({ text });
  return segs;
}

export const HighlightedVerse = ({ text, highlights, onClickHighlight }: Props) => {
  const segments = useMemo(() => buildSegments(text, highlights), [text, highlights]);
  return (
    <>
      {segments.map((s, idx) => {
        if (!s.highlight) return <span key={idx}>{s.text}</span>;
        const h = s.highlight;
        return (
          <mark
            key={idx}
            data-hl-id={h.id}
            onClick={(e) => {
              e.stopPropagation();
              onClickHighlight(h, e.currentTarget);
            }}
            className={cn(
              "rounded-sm px-0.5 cursor-pointer transition-colors text-foreground",
              HIGHLIGHT_COLOR_CLASS[h.color],
            )}
          >
            {s.text}
            {h.note && idx === segments.findIndex((x) => x.highlight?.id === h.id) && (
              <span
                aria-hidden
                className="ml-0.5 text-[0.65em] align-super opacity-80"
                title="Tem nota"
              >
                📝
              </span>
            )}
          </mark>
        );
      })}
    </>
  );
};
