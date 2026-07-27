// Rádio Vida Nova — AzuraCast.
// Todos os endpoints usados aqui são públicos por design (mount Icecast + /api/nowplaying).
// A API key da estação NUNCA deve chegar ao frontend: ela dá acesso administrativo
// à estação e qualquer valor embutido no bundle é legível por qualquer visitante.

const BASE_URL = "https://radiovidanova.vidanovaguarus.com.br";
const SHORTCODE = "vidanova";

export const RADIO = {
  name: "Rádio Vida Nova",
  baseUrl: BASE_URL,
  shortcode: SHORTCODE,
  /** Mount padrão: MP3 192kbps. */
  streamUrl: `${BASE_URL}/listen/${SHORTCODE}/radio.mp3`,
  nowPlayingUrl: `${BASE_URL}/api/nowplaying/${SHORTCODE}`,
} as const;
