import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { RADIO } from "./config";

const DISABLED_KEY = "radio:disabled"; // "1" = usuário desligou o rádio (não toca sozinho)
const VOLUME_KEY = "radio:volume";

const DEFAULT_VOLUME = 0.65;
const MAX_RECONNECT_DELAY_MS = 15_000;

export type RadioStatus =
  /** Parado por decisão do usuário. */
  | "idle"
  /** Conectando ao mount do Icecast. */
  | "loading"
  /** Áudio saindo nos alto-falantes. */
  | "playing"
  /** O navegador bloqueou o autoplay; falta um gesto do usuário. */
  | "blocked"
  /** Conexão caiu; tentando voltar sozinho. */
  | "reconnecting";

const readStorage = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

const writeStorage = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* modo privado / storage indisponível */
  }
};

const readInitialVolume = () => {
  const raw = Number(readStorage(VOLUME_KEY));
  return Number.isFinite(raw) && raw > 0 && raw <= 1 ? raw : DEFAULT_VOLUME;
};

/**
 * Motor de reprodução do stream ao vivo.
 *
 * Vive fora do ciclo de render do React: é criado uma única vez e só conversa com a
 * UI através do `onStatus`. Isso mantém o `<audio>` intacto durante navegação entre
 * rotas — a música não corta ao trocar de página.
 */
const createRadioEngine = (onStatus: (status: RadioStatus) => void) => {
  const audio = new Audio();
  audio.preload = "none";

  // Invalida operações antigas: um play() que resolve depois de um pause() é descartado.
  let generation = 0;
  let reconnectTimer: number | null = null;
  let reconnectAttempts = 0;
  let disarmGesture: (() => void) | null = null;

  const clearReconnect = () => {
    if (reconnectTimer !== null) {
      window.clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
  };

  const cancelGestureUnlock = () => {
    disarmGesture?.();
    disarmGesture = null;
  };

  /** Solta a conexão com o Icecast — sem isso o stream segue baixando em pausa. */
  const detachSource = () => {
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
  };

  /**
   * Navegadores só liberam áudio com som após uma interação. Em vez de exigir que o
   * usuário ache o botão de play, o primeiro toque/clique/tecla em qualquer ponto da
   * página inicia a transmissão.
   */
  function armGestureUnlock() {
    if (disarmGesture) return;

    const onGesture = () => {
      cancelGestureUnlock();
      start({ remember: false });
    };

    const events = ["pointerdown", "keydown", "touchstart"] as const;
    const options = { capture: true, passive: true } as const;
    events.forEach((event) => window.addEventListener(event, onGesture, options));
    disarmGesture = () => {
      events.forEach((event) => window.removeEventListener(event, onGesture, options));
    };
  }

  function scheduleReconnect() {
    clearReconnect();
    onStatus("reconnecting");
    const delay = Math.min(MAX_RECONNECT_DELAY_MS, 1000 * 2 ** reconnectAttempts++);
    reconnectTimer = window.setTimeout(() => {
      reconnectTimer = null;
      start({ remember: false });
    }, delay);
  }

  function start(options?: { remember?: boolean }) {
    const current = ++generation;
    clearReconnect();
    cancelGestureUnlock();
    onStatus("loading");

    // Cache-buster: garante que entramos na borda ao vivo do stream, e não em bytes
    // antigos que o navegador guardou de uma sessão anterior.
    audio.src = `${RADIO.streamUrl}?_=${Date.now()}`;
    audio.load();

    void audio.play().then(
      () => {
        if (generation !== current) return;
        reconnectAttempts = 0;
        if (options?.remember !== false) writeStorage(DISABLED_KEY, "0");
      },
      (error: unknown) => {
        if (generation !== current) return;
        const name = (error as DOMException)?.name;
        // AbortError = outro play/pause assumiu o controle; nada a fazer.
        if (name === "AbortError") return;
        detachSource();
        if (name === "NotAllowedError") {
          onStatus("blocked");
          armGestureUnlock();
          return;
        }
        scheduleReconnect();
      },
    );
  }

  function stop(options?: { remember?: boolean }) {
    generation++;
    clearReconnect();
    cancelGestureUnlock();
    reconnectAttempts = 0;
    detachSource();
    onStatus("idle");
    if (options?.remember !== false) writeStorage(DISABLED_KEY, "1");
  }

  const onPlaying = () => {
    reconnectAttempts = 0;
    onStatus("playing");
  };
  // Buffer secou: o áudio parou, mas a conexão ainda está de pé.
  const onWaiting = () => onStatus("loading");
  const onFailure = () => {
    // load() sem src dispara um erro sintético — ignorar.
    if (!audio.getAttribute("src")) return;
    scheduleReconnect();
  };
  // Pausa vinda do sistema (fone desconectado, controle de mídia do SO).
  const onPause = () => {
    if (audio.getAttribute("src")) onStatus("idle");
  };

  audio.addEventListener("playing", onPlaying);
  audio.addEventListener("waiting", onWaiting);
  audio.addEventListener("error", onFailure);
  audio.addEventListener("ended", onFailure);
  audio.addEventListener("pause", onPause);

  return {
    start,
    stop,
    setVolume: (value: number) => {
      audio.volume = value;
    },
    setMuted: (value: boolean) => {
      audio.muted = value;
    },
    destroy: () => {
      audio.removeEventListener("playing", onPlaying);
      audio.removeEventListener("waiting", onWaiting);
      audio.removeEventListener("error", onFailure);
      audio.removeEventListener("ended", onFailure);
      audio.removeEventListener("pause", onPause);
      generation++;
      clearReconnect();
      cancelGestureUnlock();
      detachSource();
    },
  };
};

type RadioEngine = ReturnType<typeof createRadioEngine>;

type RadioContextValue = {
  status: RadioStatus;
  /** True enquanto o rádio está tocando, carregando ou reconectando. */
  isPlaying: boolean;
  /** False quando o usuário desligou o rádio — o player some da tela. */
  enabled: boolean;
  volume: number;
  muted: boolean;
  play: () => void;
  pause: () => void;
  toggle: () => void;
  setVolume: (value: number) => void;
  toggleMute: () => void;
  /** Desliga o rádio e esconde o player (persistido entre visitas). */
  turnOff: () => void;
  /** Religa o rádio a partir do menu do cabeçalho. */
  turnOn: () => void;
};

const RadioContext = createContext<RadioContextValue | null>(null);

export const RadioProvider = ({ children }: { children: ReactNode }) => {
  const [status, setStatus] = useState<RadioStatus>("idle");
  const [enabled, setEnabled] = useState(() => readStorage(DISABLED_KEY) !== "1");
  const [volume, setVolumeState] = useState(readInitialVolume);
  const [muted, setMuted] = useState(false);

  const engineRef = useRef<RadioEngine | null>(null);
  const getEngine = useCallback(() => {
    if (!engineRef.current) engineRef.current = createRadioEngine(setStatus);
    return engineRef.current;
  }, []);

  const play = useCallback(() => {
    setEnabled(true);
    getEngine().start();
  }, [getEngine]);

  // Pausar não é desligar: o player continua na tela e volta a tocar na próxima
  // visita. Só `turnOff` persiste a escolha de não ouvir mais.
  const pause = useCallback(() => getEngine().stop({ remember: false }), [getEngine]);

  const toggle = useCallback(() => {
    // "blocked" significa autoplay barrado pelo navegador — o clique é justamente
    // o gesto que faltava, então ele liga o som em vez de desligar.
    if (status === "idle" || status === "blocked") play();
    else pause();
  }, [pause, play, status]);

  const turnOff = useCallback(() => {
    getEngine().stop();
    setEnabled(false);
  }, [getEngine]);

  const turnOn = useCallback(() => {
    setEnabled(true);
    getEngine().start();
  }, [getEngine]);

  const setVolume = useCallback((value: number) => {
    const clamped = Math.min(1, Math.max(0, value));
    setVolumeState(clamped);
    setMuted(clamped === 0);
    writeStorage(VOLUME_KEY, String(clamped));
  }, []);

  const toggleMute = useCallback(() => setMuted((current) => !current), []);

  useEffect(() => {
    const engine = getEngine();
    engine.setVolume(volume);
    engine.setMuted(muted);
  }, [getEngine, muted, volume]);

  useEffect(
    () => () => {
      engineRef.current?.destroy();
      engineRef.current = null;
    },
    [],
  );

  const value = useMemo<RadioContextValue>(
    () => ({
      status,
      isPlaying: status !== "idle" && status !== "blocked",
      enabled,
      volume,
      muted,
      play,
      pause,
      toggle,
      setVolume,
      toggleMute,
      turnOff,
      turnOn,
    }),
    [enabled, muted, pause, play, setVolume, status, toggle, toggleMute, turnOff, turnOn, volume],
  );

  return <RadioContext.Provider value={value}>{children}</RadioContext.Provider>;
};

export const useRadio = () => {
  const context = useContext(RadioContext);
  if (!context) throw new Error("useRadio precisa estar dentro de <RadioProvider>");
  return context;
};
