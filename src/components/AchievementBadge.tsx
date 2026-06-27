import type { LucideIcon } from "lucide-react";
import { Lock, Share2 } from "lucide-react";

interface AchievementBadgeProps {
  icon: LucideIcon;
  title: string;
  description: string;
  criterion?: string;
  imageUrl?: string;
  earned: boolean;
  copies?: number;
  layout?: "compact" | "card";
  index?: number;
  onClick?: () => void;
  onShare?: () => void;
}

export const AchievementBadge = ({
  icon: Icon,
  title,
  description,
  criterion,
  imageUrl,
  earned,
  copies = 0,
  layout = "compact",
  index = 0,
  onClick,
  onShare,
}: AchievementBadgeProps) => {
  if (layout === "card") {
    return (
      <div className="group rounded-xl border border-border/60 bg-background/40 overflow-hidden">
        <button
          type="button"
          onClick={onClick}
          className="w-full text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary/60"
          title={`${title} — toque para saber mais`}
        >
          <div className="relative aspect-[3/4] bg-muted/40">
            {imageUrl ? (
              <img
                src={imageUrl}
                alt={title}
                className={
                  earned
                    ? "h-full w-full object-contain bg-black/10"
                    : "h-full w-full object-contain bg-black/10 grayscale opacity-60"
                }
                loading="lazy"
              />
            ) : (
              <div className="h-full w-full flex items-center justify-center">
                <Icon className={earned ? "h-12 w-12 text-secondary" : "h-12 w-12 text-muted-foreground"} />
              </div>
            )}

            {!earned && (
              <div className="absolute inset-0 bg-black/25 flex items-center justify-center">
                <span className="rounded-full bg-background/90 px-3 py-1 text-xs font-medium text-muted-foreground flex items-center gap-1">
                  <Lock className="h-3.5 w-3.5" />
                  Bloqueada
                </span>
              </div>
            )}

            {earned && copies > 0 && (
              <span className="absolute top-2 right-2 rounded-full bg-background/95 px-2 py-1 text-[11px] font-semibold text-secondary ring-1 ring-secondary/30 leading-none">
                x{copies}
              </span>
            )}
          </div>

          <div className="p-3">
            <p className={earned ? "text-sm font-semibold text-foreground" : "text-sm font-semibold text-muted-foreground"}>
              {title}
            </p>
            <p className="mt-1 text-xs text-muted-foreground line-clamp-2">{description}</p>
            {criterion ? <p className="mt-2 text-[11px] text-secondary">{criterion}</p> : null}
          </div>
        </button>

        {onShare && earned ? (
          <div className="px-3 pb-3">
            <button
              type="button"
              onClick={onShare}
              className="w-full h-8 rounded-md border border-border/60 bg-background text-xs text-muted-foreground hover:text-foreground hover:border-secondary/50 transition-colors flex items-center justify-center gap-1"
            >
              <Share2 className="h-3.5 w-3.5" />
              Compartilhar carta
            </button>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className="flex flex-col items-center text-center group focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary/60 rounded-lg"
      title={`${title} — toque para saber mais`}
    >
      <div
        className={`relative h-16 w-16 md:h-[72px] md:w-[72px] rounded-full flex items-center justify-center transition-transform group-hover:scale-110 group-active:scale-95 ${
          earned
            ? "bg-gradient-to-br from-amber-400 via-yellow-500 to-amber-600 ring-2 ring-gold/40 shadow-[0_0_20px_-4px_hsl(var(--hl-gold)/0.55)] animate-in fade-in zoom-in"
            : "bg-gradient-to-br from-muted to-muted/60 ring-1 ring-border opacity-60"
        }`}
        style={earned ? { animationDelay: `${index * 60}ms` } : undefined}
      >
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={title}
            className="h-full w-full rounded-full object-cover"
            loading="lazy"
          />
        ) : (
          <Icon
            className={`h-7 w-7 md:h-8 md:w-8 ${
              earned ? "text-background drop-shadow-sm" : "text-muted-foreground"
            }`}
            strokeWidth={earned ? 2.2 : 1.8}
          />
        )}
        {!earned && (
          <Lock className="absolute -bottom-1 -right-1 h-4 w-4 text-muted-foreground bg-background rounded-full p-0.5 ring-1 ring-border" />
        )}
        {earned && criterion && (
          <span className="absolute -bottom-1 px-1.5 py-0.5 rounded-full bg-background text-[10px] font-semibold text-gold ring-1 ring-gold/40 leading-none">
            {criterion}
          </span>
        )}
      </div>
      <p
        className={`mt-2 text-[11px] md:text-xs leading-tight line-clamp-2 ${
          earned ? "text-foreground font-medium" : "text-muted-foreground"
        }`}
      >
        {title}
      </p>
    </button>
  );
};
