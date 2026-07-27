import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import * as SliderPrimitive from "@radix-ui/react-slider";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronUp, Headphones, Loader2, Pause, Play, Power, Radio, Volume2, VolumeX } from "lucide-react";
import { cn } from "@/lib/utils";
import { RADIO } from "@/lib/radio/config";
import { useNowPlaying } from "@/lib/radio/now-playing";
import { useRadio } from "@/lib/radio/use-radio";

/** Altura reservada no rodapé mobile para o dock não cobrir conteúdo. */
const DOCK_HEIGHT = "4.5rem";

const Equalizer = ({ className }: { className?: string }) => (
  <span className={cn("flex h-3 items-end gap-[2px]", className)} aria-hidden="true">
    {[0, 1, 2].map((index) => (
      <span
        key={index}
        className="h-full w-[2px] origin-bottom rounded-full bg-secondary animate-eq"
        style={{ animationDelay: `${index * 140}ms`, animationDuration: `${820 + index * 200}ms` }}
      />
    ))}
  </span>
);

const Artwork = ({ src, playing }: { src: string | null; playing: boolean }) => (
  <span className="relative h-11 w-11 shrink-0 overflow-hidden rounded-xl ring-1 ring-secondary/30">
    {src ? (
      <img
        src={src}
        alt=""
        loading="lazy"
        decoding="async"
        className={cn(
          "h-full w-full object-cover transition-all duration-500",
          playing ? "scale-100 opacity-100" : "scale-105 opacity-60 saturate-50",
        )}
      />
    ) : (
      <span className="flex h-full w-full items-center justify-center bg-gradient-gold text-secondary-foreground">
        <Radio className="h-5 w-5" />
      </span>
    )}
    {playing && (
      <span className="absolute inset-x-0 bottom-0 flex justify-center bg-gradient-to-t from-black/75 to-transparent pt-2 pb-1">
        <Equalizer />
      </span>
    )}
  </span>
);

export const RadioPlayer = () => {
  const { pathname } = useLocation();
  const { status, isPlaying, enabled, volume, muted, play, pause, toggle, setVolume, toggleMute, turnOff, turnOn } =
    useRadio();
  const [expanded, setExpanded] = useState(false);

  const onLogin = pathname.startsWith("/login");
  const visible = enabled && !onLogin;
  const { data } = useNowPlaying(visible);
  const track = data?.current ?? null;

  // Toca assim que o usuário entra. Se o navegador barrar o autoplay, o motor arma
  // o primeiro gesto na página — o som entra no primeiro toque, sem caçar botão.
  const autoplayedRef = useRef(false);
  useEffect(() => {
    if (autoplayedRef.current || !visible) return;
    autoplayedRef.current = true;
    play();
  }, [play, visible]);

  // Reserva espaço no rodapé mobile (ver --radio-dock-h em index.css).
  useEffect(() => {
    const root = document.documentElement;
    if (visible) root.style.setProperty("--radio-dock-h", DOCK_HEIGHT);
    else root.style.removeProperty("--radio-dock-h");
    return () => {
      root.style.removeProperty("--radio-dock-h");
    };
  }, [visible]);

  // Controles na tela de bloqueio / central de mídia do sistema.
  useEffect(() => {
    if (!("mediaSession" in navigator) || typeof MediaMetadata === "undefined") return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: track?.title || RADIO.name,
      artist: track?.artist || RADIO.name,
      album: RADIO.name,
      artwork: track?.art ? [96, 192, 512].map((size) => ({ src: track.art!, sizes: `${size}x${size}` })) : [],
    });
  }, [track?.art, track?.artist, track?.title]);

  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    navigator.mediaSession.setActionHandler("play", () => play());
    navigator.mediaSession.setActionHandler("pause", () => pause());
    navigator.mediaSession.setActionHandler("stop", () => pause());
    return () => {
      navigator.mediaSession.setActionHandler("play", null);
      navigator.mediaSession.setActionHandler("pause", null);
      navigator.mediaSession.setActionHandler("stop", null);
    };
  }, [pause, play]);

  useEffect(() => {
    if ("mediaSession" in navigator) {
      navigator.mediaSession.playbackState = isPlaying ? "playing" : "paused";
    }
  }, [isPlaying]);

  // Rádio desligado: em vez de sumir sem volta, deixa uma porta de entrada discreta.
  if (!enabled) {
    if (onLogin) return null;
    return (
      <button
        type="button"
        onClick={turnOn}
        aria-label="Ligar rádio"
        className={cn(
          "fixed left-2 z-40 bottom-[calc(env(safe-area-inset-bottom,0px)+5.5rem)]",
          "md:left-4 md:bottom-4",
          "glass inline-flex items-center gap-2 rounded-full border border-secondary/25 py-2 pl-3 pr-4",
          "text-xs text-muted-foreground shadow-elegant transition-colors hover:text-foreground",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        )}
      >
        <Radio className="h-4 w-4 text-gold" />
        Ouvir rádio
      </button>
    );
  }

  if (!visible) return null;

  const busy = status === "loading" || status === "reconnecting";
  const subtitle =
    status === "blocked"
      ? "Toque para começar a ouvir"
      : status === "loading"
        ? "Conectando…"
        : status === "reconnecting"
          ? "Reconectando…"
          : status === "idle"
            ? "Rádio pausada"
            : data?.isLive && data.streamerName
              ? `Ao vivo com ${data.streamerName}`
              : track?.artist || RADIO.name;

  return (
    <div
      className={cn(
        "fixed inset-x-2 z-40 bottom-[calc(env(safe-area-inset-bottom,0px)+5.5rem)]",
        "md:inset-x-auto md:left-4 md:bottom-4 md:w-[22rem]",
      )}
    >
      <div className="glass overflow-hidden rounded-2xl border border-secondary/25 shadow-elegant">
        <AnimatePresence initial={false}>
          {expanded && (
            <motion.div
              key="detalhes"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.28, ease: [0.4, 0, 0.2, 1] }}
              className="overflow-hidden"
            >
              <div className="space-y-3 border-b border-border/40 px-3 pb-3 pt-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-gold">
                    <span
                      className={cn(
                        "h-1.5 w-1.5 rounded-full bg-secondary",
                        isPlaying && "animate-pulse shadow-[0_0_8px_hsl(var(--secondary))]",
                      )}
                    />
                    {data?.isLive ? "Ao vivo" : "No ar"}
                  </span>
                  {data && data.listeners > 0 && (
                    <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                      <Headphones className="h-3 w-3" />
                      {data.listeners} {data.listeners === 1 ? "ouvinte" : "ouvintes"}
                    </span>
                  )}
                </div>

                <div>
                  <p className="font-serif text-base leading-snug line-clamp-2">{track?.title || RADIO.name}</p>
                  {track?.artist && (
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">{track.artist}</p>
                  )}
                </div>

                {data?.next && (
                  <p className="truncate text-[11px] text-muted-foreground">
                    <span className="uppercase tracking-wider text-gold/70">A seguir · </span>
                    {data.next.title}
                    {data.next.artist ? ` — ${data.next.artist}` : ""}
                  </p>
                )}

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={toggleMute}
                    aria-label={muted ? "Ativar som" : "Silenciar"}
                    className="text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {muted || volume === 0 ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                  </button>
                  <SliderPrimitive.Root
                    value={[muted ? 0 : Math.round(volume * 100)]}
                    onValueChange={([next]) => setVolume(next / 100)}
                    max={100}
                    step={1}
                    aria-label="Volume"
                    className="relative flex h-5 w-full grow touch-none select-none items-center"
                  >
                    <SliderPrimitive.Track className="relative h-1 w-full grow overflow-hidden rounded-full bg-border">
                      <SliderPrimitive.Range className="absolute h-full bg-gradient-gold" />
                    </SliderPrimitive.Track>
                    <SliderPrimitive.Thumb className="block h-3.5 w-3.5 rounded-full bg-secondary shadow-glow ring-offset-background transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2" />
                  </SliderPrimitive.Root>
                </div>

                <button
                  type="button"
                  onClick={turnOff}
                  className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground transition-colors hover:text-destructive"
                >
                  <Power className="h-3 w-3" />
                  Desligar rádio
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex items-center gap-3 p-2">
          <Artwork src={track?.art ?? null} playing={status === "playing"} />

          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-medium leading-tight">{track?.title || RADIO.name}</p>
            <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{subtitle}</p>
          </div>

          <button
            type="button"
            onClick={toggle}
            aria-label={isPlaying ? "Pausar rádio" : "Ouvir rádio"}
            className={cn(
              "flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-transform",
              "bg-gradient-gold text-secondary-foreground shadow-glow hover:scale-105 active:scale-95",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
            )}
          >
            {busy ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : isPlaying ? (
              <Pause className="h-5 w-5" />
            ) : (
              <Play className="ml-0.5 h-5 w-5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setExpanded((current) => !current)}
            aria-label={expanded ? "Recolher player" : "Expandir player"}
            aria-expanded={expanded}
            className="-mr-0.5 shrink-0 text-muted-foreground transition-colors hover:text-foreground"
          >
            <ChevronUp className={cn("h-4 w-4 transition-transform duration-300", expanded && "rotate-180")} />
          </button>
        </div>
      </div>
    </div>
  );
};
