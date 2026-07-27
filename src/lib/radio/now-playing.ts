import { useQuery } from "@tanstack/react-query";
import { RADIO } from "./config";

export type RadioTrack = {
  title: string;
  artist: string;
  art: string | null;
};

export type NowPlaying = {
  current: RadioTrack;
  next: RadioTrack | null;
  /** Segundos já decorridos da faixa atual, segundo o servidor. */
  elapsed: number;
  /** Duração total da faixa atual em segundos (0 quando desconhecida). */
  duration: number;
  /** True quando há um locutor ao vivo no lugar da playlist automática. */
  isLive: boolean;
  streamerName: string | null;
  listeners: number;
};

const asTrack = (song: unknown): RadioTrack | null => {
  if (!song || typeof song !== "object") return null;
  const s = song as Record<string, unknown>;
  const title = typeof s.title === "string" ? s.title.trim() : "";
  const artist = typeof s.artist === "string" ? s.artist.trim() : "";
  const art = typeof s.art === "string" && s.art.trim() ? s.art.trim() : null;
  if (!title && !artist) return null;
  return { title: title || RADIO.name, artist, art };
};

const toFiniteNumber = (value: unknown): number =>
  typeof value === "number" && Number.isFinite(value) ? value : 0;

export const fetchNowPlaying = async (signal?: AbortSignal): Promise<NowPlaying> => {
  const response = await fetch(RADIO.nowPlayingUrl, { signal, cache: "no-store" });
  if (!response.ok) throw new Error(`AzuraCast respondeu ${response.status}`);

  const payload = (await response.json()) as Record<string, any>;
  const live = payload?.live ?? {};

  return {
    current: asTrack(payload?.now_playing?.song) ?? { title: RADIO.name, artist: "", art: null },
    next: asTrack(payload?.playing_next?.song),
    elapsed: toFiniteNumber(payload?.now_playing?.elapsed),
    duration: toFiniteNumber(payload?.now_playing?.duration),
    isLive: live?.is_live === true,
    streamerName: typeof live?.streamer_name === "string" && live.streamer_name.trim() ? live.streamer_name.trim() : null,
    listeners: toFiniteNumber(payload?.listeners?.current),
  };
};

const MIN_POLL_MS = 10_000;
const MAX_POLL_MS = 60_000;

/**
 * Metadados da faixa no ar.
 *
 * Em vez de um intervalo fixo, o próximo fetch é agendado para o momento em que a
 * faixa atual deve terminar (`duration - elapsed`). Isso mantém o título sincronizado
 * com o áudio gastando ~1 request por música, em vez de dezenas.
 */
export const useNowPlaying = (enabled = true) =>
  useQuery({
    queryKey: ["radio", "now-playing", RADIO.shortcode],
    queryFn: ({ signal }) => fetchNowPlaying(signal),
    enabled,
    staleTime: 0,
    retry: 2,
    refetchOnWindowFocus: true,
    // Continua atualizando com a aba em segundo plano para manter os controles
    // de tela de bloqueio (Media Session) coerentes com o que está tocando.
    refetchIntervalInBackground: true,
    refetchInterval: (query) => {
      const data = query.state.data;
      if (!data || data.duration <= 0) return 20_000;
      const remainingMs = (data.duration - data.elapsed + 2) * 1000;
      return Math.min(MAX_POLL_MS, Math.max(MIN_POLL_MS, remainingMs));
    },
  });
