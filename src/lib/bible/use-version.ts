import { useEffect, useState } from "react";

export type BibleVersion = "nvi" | "acf" | "aa";
const STORAGE_KEY = "bible:version";
const DEFAULT: BibleVersion = "nvi";

const isValid = (v: string | null): v is BibleVersion =>
  v === "nvi" || v === "acf" || v === "aa";

export function useBibleVersion() {
  const [version, setVersionState] = useState<BibleVersion>(() => {
    if (typeof window === "undefined") return DEFAULT;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return isValid(raw) ? raw : DEFAULT;
    } catch {
      return DEFAULT;
    }
  });

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && isValid(e.newValue)) setVersionState(e.newValue);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const setVersion = (v: BibleVersion) => {
    setVersionState(v);
    try { localStorage.setItem(STORAGE_KEY, v); } catch {}
  };

  return { version, setVersion };
}
