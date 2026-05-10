// Cliente da API pública de versículos: https://biblia.autozapx.com/api
// Sem autenticação (limite de 20 req/h por IP). Combine com cache local.
export const BIBLE_API_BASE = "https://biblia.autozapx.com/api";

export type ApiVersion = "nvi" | "acf" | "aa";

export type BibleBook = {
  abbrev: { pt: string; en: string };
  author: string;
  chapters: number;
  group: string;
  name: string;
  testament: "VT" | "NT";
};

export type ChapterVerse = { number: number; text: string };

export type ChapterPayload = {
  book: { abbrev: { pt: string; en: string }; name: string; group: string; version: string };
  chapter: { number: number; verses: number };
  verses: ChapterVerse[];
};

async function timedFetch(url: string, ms = 6000): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchVerseFromApi(
  version: ApiVersion,
  abbrev: string,
  chapter: number,
  number: number,
): Promise<string> {
  const url = `${BIBLE_API_BASE}/verses/${version}/${encodeURIComponent(abbrev)}/${chapter}/${number}`;
  const res = await timedFetch(url, 4000);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = (await res.json()) as { text?: string };
  if (!data?.text) throw new Error("Resposta sem campo 'text'");
  return data.text.trim();
}

export async function fetchBooks(): Promise<BibleBook[]> {
  const res = await timedFetch(`${BIBLE_API_BASE}/books`, 6000);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = (await res.json()) as BibleBook[];
  if (!Array.isArray(data)) throw new Error("Resposta inválida de /books");
  return data;
}

export async function fetchChapter(
  version: ApiVersion,
  abbrev: string,
  chapter: number,
): Promise<ChapterPayload> {
  const url = `${BIBLE_API_BASE}/verses/${version}/${encodeURIComponent(abbrev)}/${chapter}`;
  const res = await timedFetch(url, 6000);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = (await res.json()) as ChapterPayload;
  if (!data?.verses?.length) throw new Error("Capítulo sem versículos");
  return data;
}
