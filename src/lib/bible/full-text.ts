// Full-text search for Bible verses.
// Loads the public JSON dataset (thiagobodruk/bible) lazily from jsDelivr,
// caches it in memory + Cache Storage API across sessions.

import type { BibleVersion } from "./use-version";

export interface FullBibleBook {
  abbrev: string;
  name: string;
  chapters: string[][]; // chapters[i][j] = verse text (1-indexed in real life)
}
export type FullBible = FullBibleBook[];

export interface SearchResult {
  abbrev: string;
  book: string;
  chapter: number;
  verse: number;
  text: string;
}

const CDN: Record<BibleVersion, string> = {
  nvi: "https://cdn.jsdelivr.net/gh/thiagobodruk/bible@master/json/pt_nvi.json",
  acf: "https://cdn.jsdelivr.net/gh/thiagobodruk/bible@master/json/pt_acf.json",
  aa: "https://cdn.jsdelivr.net/gh/thiagobodruk/bible@master/json/pt_aa.json",
};
const CACHE_NAME = "bible-fts-v1";

const memCache = new Map<BibleVersion, FullBible>();
const inflight = new Map<BibleVersion, Promise<FullBible>>();

async function fromCacheStorage(version: BibleVersion): Promise<FullBible | null> {
  if (typeof caches === "undefined") return null;
  try {
    const c = await caches.open(CACHE_NAME);
    const res = await c.match(CDN[version]);
    if (!res) return null;
    return (await res.json()) as FullBible;
  } catch { return null; }
}
async function toCacheStorage(version: BibleVersion, res: Response) {
  if (typeof caches === "undefined") return;
  try {
    const c = await caches.open(CACHE_NAME);
    await c.put(CDN[version], res.clone());
  } catch { /* quota or denied */ }
}

export async function loadFullBible(version: BibleVersion): Promise<FullBible> {
  const mem = memCache.get(version);
  if (mem) return mem;
  const existing = inflight.get(version);
  if (existing) return existing;

  const p = (async () => {
    const cached = await fromCacheStorage(version);
    if (cached) {
      memCache.set(version, cached);
      return cached;
    }
    const res = await fetch(CDN[version], { cache: "force-cache" });
    if (!res.ok) throw new Error(`Falha ao carregar (${res.status})`);
    await toCacheStorage(version, res);
    const json = (await res.json()) as FullBible;
    memCache.set(version, json);
    return json;
  })().finally(() => inflight.delete(version));

  inflight.set(version, p);
  return p;
}

export const isBibleCached = (version: BibleVersion) => memCache.has(version);

const norm = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function searchVerses(
  bible: FullBible,
  query: string,
  opts: { wholeWord?: boolean; maxResults?: number } = {},
): SearchResult[] {
  const q = norm(query.trim());
  if (q.length < 2) return [];
  const max = opts.maxResults ?? 500;
  const re = opts.wholeWord
    ? new RegExp(`\\b${escapeRegExp(q)}\\b`)
    : null;

  const out: SearchResult[] = [];
  for (const book of bible) {
    for (let ci = 0; ci < book.chapters.length; ci++) {
      const verses = book.chapters[ci];
      for (let vi = 0; vi < verses.length; vi++) {
        const text = verses[vi];
        const hay = norm(text);
        const match = re ? re.test(hay) : hay.includes(q);
        if (match) {
          out.push({
            abbrev: book.abbrev,
            book: book.name,
            chapter: ci + 1,
            verse: vi + 1,
            text,
          });
          if (out.length >= max) return out;
        }
      }
    }
  }
  return out;
}

/** Highlight all occurrences of `query` in `text`, returning HTML string. */
export function highlightSnippet(text: string, query: string): string {
  const q = query.trim();
  if (!q) return escapeHtml(text);
  // Build a case+accent-insensitive regex by walking chars.
  // Simpler approach: find indices in normalized text and reconstruct.
  const normText = norm(text);
  const normQ = norm(q);
  if (!normText.includes(normQ)) return escapeHtml(text);

  // Map normalized index back to original (NFD removes diacritics, but lengths
  // can differ). Build a length-mapping.
  const map: number[] = [];
  let acc = "";
  for (let i = 0; i < text.length; i++) {
    const piece = text[i].normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    for (let k = 0; k < piece.length; k++) map.push(i);
    acc += piece;
  }

  const parts: string[] = [];
  let cursor = 0;
  let from = 0;
  while ((from = acc.indexOf(normQ, cursor)) !== -1) {
    const oStart = map[from] ?? text.length;
    const oEnd = (map[from + normQ.length - 1] ?? text.length - 1) + 1;
    parts.push(escapeHtml(text.slice(cursor === 0 ? 0 : map[cursor - 1] + 1, oStart)));
    parts.push(`<mark class="bg-secondary/40 text-foreground rounded px-0.5">${escapeHtml(text.slice(oStart, oEnd))}</mark>`);
    cursor = from + normQ.length;
  }
  parts.push(escapeHtml(text.slice(map[cursor - 1] !== undefined ? map[cursor - 1] + 1 : 0)));
  return parts.join("");
}

function escapeHtml(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
