import { useEffect, useState } from "react";
import pool from "./verses-pool.json";

export type VerseEntry = {
  key: string;
  ref: string;
  nvi?: string;
  acf?: string;
  aa?: string;
};

const SLOT_MS = 15 * 60 * 1000; // 15 minutes
const POOL = pool as VerseEntry[];

const slotFor = (ts: number) => Math.floor(ts / SLOT_MS);
const verseAt = (slot: number): VerseEntry | null => {
  if (POOL.length === 0) return null;
  return POOL[((slot % POOL.length) + POOL.length) % POOL.length];
};

export function useCurrentVerse() {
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
  return { verse, slot, nextChangeAt, poolSize: POOL.length };
}
