import type { LucideIcon } from "lucide-react";
import { Lock } from "lucide-react";

interface AchievementBadgeProps {
  icon: LucideIcon;
  title: string;
  description: string;
  criterion?: string;
  earned: boolean;
  index?: number;
  onClick?: () => void;
}

export const AchievementBadge = ({
  icon: Icon,
  title,
  description,
  criterion,
  earned,
  index = 0,
  onClick,
}: AchievementBadgeProps) => {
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
        <Icon
          className={`h-7 w-7 md:h-8 md:w-8 ${
            earned ? "text-background drop-shadow-sm" : "text-muted-foreground"
          }`}
          strokeWidth={earned ? 2.2 : 1.8}
        />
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
