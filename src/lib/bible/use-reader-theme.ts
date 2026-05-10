import { useEffect, useState } from "react";

export type ReaderTheme = "default" | "sepia" | "light" | "night";

const KEY = "bible:reader-theme";
const EVT = "bible:reader-theme-change";

const read = (): ReaderTheme => {
  try {
    const v = localStorage.getItem(KEY);
    if (v === "sepia" || v === "light" || v === "night" || v === "default") return v;
  } catch {}
  return "default";
};

export function useReaderTheme() {
  const [theme, setThemeState] = useState<ReaderTheme>(read);

  useEffect(() => {
    const onChange = () => setThemeState(read());
    window.addEventListener(EVT, onChange);
    window.addEventListener("storage", onChange);
    return () => {
      window.removeEventListener(EVT, onChange);
      window.removeEventListener("storage", onChange);
    };
  }, []);

  const setTheme = (t: ReaderTheme) => {
    try { localStorage.setItem(KEY, t); } catch {}
    setThemeState(t);
    window.dispatchEvent(new Event(EVT));
  };

  return { theme, setTheme };
}

export const READER_THEMES: { value: ReaderTheme; label: string; swatch: string }[] = [
  { value: "default", label: "Padrão", swatch: "bg-background border border-border" },
  { value: "sepia", label: "Sépia", swatch: "bg-[hsl(40_35%_88%)]" },
  { value: "light", label: "Claro", swatch: "bg-[hsl(40_20%_98%)] border border-border" },
  { value: "night", label: "Noite", swatch: "bg-[hsl(222_30%_6%)]" },
];
