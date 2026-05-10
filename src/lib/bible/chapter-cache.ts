import { fetchChapter, fetchBooks, type ApiVersion, type ChapterPayload, type BibleBook } from "./api";

const CH_PREFIX = "bible:ch:v1";
const BOOKS_KEY = "bible:books:v1";
const TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 dias

type Stored<T> = { data: T; fetchedAt: number };

const chInflight = new Map<string, Promise<ChapterPayload>>();
let booksInflight: Promise<BibleBook[]> | null = null;

function read<T>(key: string): T | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Stored<T>;
    if (!parsed?.data) return null;
    if (Date.now() - parsed.fetchedAt > TTL_MS) return null;
    return parsed.data;
  } catch {
    return null;
  }
}

function write<T>(key: string, data: T) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(key, JSON.stringify({ data, fetchedAt: Date.now() } satisfies Stored<T>));
  } catch {
    /* ignora quota */
  }
}

const chKey = (v: ApiVersion, abbrev: string, chapter: number) =>
  `${CH_PREFIX}:${v}:${abbrev}:${chapter}`;

export function getCachedChapter(v: ApiVersion, abbrev: string, chapter: number): ChapterPayload | null {
  return read<ChapterPayload>(chKey(v, abbrev, chapter));
}

export async function loadChapter(
  v: ApiVersion,
  abbrev: string,
  chapter: number,
): Promise<ChapterPayload> {
  const key = chKey(v, abbrev, chapter);
  const cached = read<ChapterPayload>(key);
  if (cached) return cached;
  const existing = chInflight.get(key);
  if (existing) return existing;
  const promise = fetchChapter(v, abbrev, chapter)
    .then((data) => {
      write(key, data);
      return data;
    })
    .finally(() => chInflight.delete(key));
  chInflight.set(key, promise);
  return promise;
}

export function getCachedBooks(): BibleBook[] | null {
  return read<BibleBook[]>(BOOKS_KEY);
}

export async function loadBooks(): Promise<BibleBook[]> {
  const cached = read<BibleBook[]>(BOOKS_KEY);
  if (cached) return cached;
  if (booksInflight) return booksInflight;
  booksInflight = fetchBooks()
    .then((data) => {
      write(BOOKS_KEY, data);
      return data;
    })
    .finally(() => {
      booksInflight = null;
    });
  return booksInflight;
}
