import { fetchVerseFromApi, type ApiVersion } from "./api";

const PREFIX = "bible:v1";
const TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 dias

type CacheEntry = { text: string; fetchedAt: number };

const inflight = new Map<string, Promise<string>>();

const keyOf = (v: ApiVersion, abbrev: string, chapter: number, number: number) =>
  `${PREFIX}:${v}:${abbrev}:${chapter}:${number}`;

function readCache(key: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheEntry;
    if (!parsed?.text) return null;
    if (Date.now() - parsed.fetchedAt > TTL_MS) return null;
    return parsed.text;
  } catch {
    return null;
  }
}

function writeCache(key: string, text: string) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(
      key,
      JSON.stringify({ text, fetchedAt: Date.now() } satisfies CacheEntry),
    );
  } catch {
    /* quota cheia ou modo privado: ignora */
  }
}

/** Retorna texto do cache imediatamente (sem rede). */
export function getCachedVerse(
  version: ApiVersion,
  abbrev: string,
  chapter: number,
  number: number,
): string | null {
  return readCache(keyOf(version, abbrev, chapter, number));
}

/** Busca da API com single-flight + cache. Lança em caso de falha. */
export async function loadVerse(
  version: ApiVersion,
  abbrev: string,
  chapter: number,
  number: number,
): Promise<string> {
  const key = keyOf(version, abbrev, chapter, number);
  const cached = readCache(key);
  if (cached) return cached;

  const existing = inflight.get(key);
  if (existing) return existing;

  const promise = fetchVerseFromApi(version, abbrev, chapter, number)
    .then((text) => {
      writeCache(key, text);
      return text;
    })
    .finally(() => {
      inflight.delete(key);
    });

  inflight.set(key, promise);
  return promise;
}
