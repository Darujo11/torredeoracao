// Cliente da API pública de versículos: https://biblia.autozapx.com/api
// Sem autenticação (limite de 20 req/h por IP). Combine com cache local.
export const BIBLE_API_BASE = "https://biblia.autozapx.com/api";

export type ApiVersion = "nvi" | "acf" | "aa";

export async function fetchVerseFromApi(
  version: ApiVersion,
  abbrev: string,
  chapter: number,
  number: number,
  signal?: AbortSignal,
): Promise<string> {
  const ctrl = new AbortController();
  const timeout = setTimeout(() => ctrl.abort(), 4000);
  const composite = signal
    ? new AbortController()
    : null;
  if (composite) {
    signal!.addEventListener("abort", () => composite.abort(), { once: true });
    ctrl.signal.addEventListener("abort", () => composite.abort(), { once: true });
  }

  try {
    const url = `${BIBLE_API_BASE}/verses/${version}/${encodeURIComponent(
      abbrev,
    )}/${chapter}/${number}`;
    const res = await fetch(url, { signal: composite?.signal ?? ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as { text?: string };
    if (!data?.text) throw new Error("Resposta sem campo 'text'");
    return data.text.trim();
  } finally {
    clearTimeout(timeout);
  }
}
