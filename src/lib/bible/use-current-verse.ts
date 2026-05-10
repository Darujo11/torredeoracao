import { useEffect, useState } from "react";
import pool from "./verses-pool.json";
import { getCachedVerse, loadVerse } from "./verse-cache";
import type { ApiVersion } from "./api";
import { useBibleVersion } from "./use-version";

export type VerseEntry = {
  key: string;
  ref: string;
  nvi?: string;
  acf?: string;
  aa?: string;
};

const SLOT_MS = 15 * 60 * 1000; // 15 minutos
const POOL = pool as VerseEntry[];

const slotFor = (ts: number) => Math.floor(ts / SLOT_MS);
const verseAt = (slot: number): VerseEntry | null => {
  if (POOL.length === 0) return null;
  return POOL[((slot % POOL.length) + POOL.length) % POOL.length];
};

const parseKey = (key: string): { abbrev: string; chapter: number; number: number } | null => {
  const parts = key.split("/");
  if (parts.length !== 3) return null;
  const [abbrev, c, n] = parts;
  const chapter = Number(c);
  const number = Number(n);
  if (!abbrev || !Number.isFinite(chapter) || !Number.isFinite(number)) return null;
  return { abbrev, chapter, number };
};

const localText = (verse: VerseEntry, version: ApiVersion): string | null =>
  verse[version] ?? verse.nvi ?? verse.acf ?? verse.aa ?? null;

export type VerseSource = "api" | "cache" | "local";

export function useCurrentVerse() {
  const { version } = useBibleVersion();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      const ts = Date.now();
      const next = (slotFor(ts) + 1) * SLOT_MS;
      timer = setTimeout(() => {
        setNow(Date.now());
        schedule();
      }, Math.max(500, next - ts + 50));
    };
    schedule();
    return () => clearTimeout(timer);
  }, []);

  const slot = slotFor(now);
  const verse = verseAt(slot);
  const nextChangeAt = (slot + 1) * SLOT_MS;
  const parsed = verse ? parseKey(verse.key) : null;

  // Texto inicial: cache (instantâneo) ou fallback local.
  const initialText = (() => {
    if (!verse) return null;
    if (parsed) {
      const cached = getCachedVerse(version, parsed.abbrev, parsed.chapter, parsed.number);
      if (cached) return { text: cached, source: "cache" as VerseSource };
    }
    const local = localText(verse, version);
    return local ? { text: local, source: "local" as VerseSource } : null;
  })();

  const [resolved, setResolved] = useState<{ text: string; source: VerseSource } | null>(initialText);

  useEffect(() => {
    if (!verse) {
      setResolved(null);
      return;
    }
    // Reseta para cache/local da combinação atual antes de tentar API.
    if (parsed) {
      const cached = getCachedVerse(version, parsed.abbrev, parsed.chapter, parsed.number);
      if (cached) {
        setResolved({ text: cached, source: "cache" });
      } else {
        const local = localText(verse, version);
        setResolved(local ? { text: local, source: "local" } : null);
      }
    } else {
      const local = localText(verse, version);
      setResolved(local ? { text: local, source: "local" } : null);
    }

    if (!parsed) return;
    let cancelled = false;
    loadVerse(version, parsed.abbrev, parsed.chapter, parsed.number)
      .then((text) => {
        if (!cancelled) setResolved({ text, source: "api" });
      })
      .catch((err) => {
        // Mantém o fallback já setado.
        console.warn("[bible-api] fallback local:", err?.message ?? err);
      });
    return () => {
      cancelled = true;
    };
  }, [verse?.key, version]);

  return {
    verse,
    text: resolved?.text ?? null,
    source: resolved?.source ?? null,
    slot,
    nextChangeAt,
    poolSize: POOL.length,
    loading: !resolved,
  };
}
