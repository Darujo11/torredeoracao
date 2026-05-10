import { Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useFavorites, type FavoritePayload } from "@/lib/bible/use-favorites";

interface Props {
  payload: FavoritePayload;
  className?: string;
  size?: "sm" | "xs";
  ariaLabel?: string;
}

export const FavoriteButton = ({ payload, className, size = "sm", ariaLabel }: Props) => {
  const { isFavorite, toggle } = useFavorites();
  const active = isFavorite(
    payload.kind, payload.version, payload.abbrev, payload.chapter, payload.number ?? null,
  );

  const dim = size === "xs" ? "h-3.5 w-3.5" : "h-4 w-4";

  return (
    <Button
      variant="ghost"
      size="sm"
      className={cn("h-8 px-2", className)}
      onClick={(e) => { e.stopPropagation(); toggle(payload); }}
      aria-label={ariaLabel ?? (active ? "Remover dos favoritos" : "Favoritar")}
      aria-pressed={active}
    >
      <Star
        className={cn(
          dim,
          "transition-colors",
          active ? "fill-secondary text-secondary" : "text-muted-foreground",
        )}
      />
    </Button>
  );
};
