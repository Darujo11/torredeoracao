import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { type HighlightColor, HIGHLIGHT_DOT_CLASS } from "@/lib/bible/use-highlights";

const COLORS: HighlightColor[] = ["gold", "blue", "green", "rose"];
const COLOR_LABEL: Record<HighlightColor, string> = {
  gold: "Dourado", blue: "Azul", green: "Verde", rose: "Rosa",
};

interface Props {
  /** Position relative to viewport */
  x: number;
  y: number;
  initialColor?: HighlightColor;
  initialNote?: string;
  showRemove?: boolean;
  onPick: (color: HighlightColor, note: string | null) => void;
  onRemove?: () => void;
  onClose: () => void;
}

export const HighlightToolbar = ({
  x, y, initialColor, initialNote = "", showRemove, onPick, onRemove, onClose,
}: Props) => {
  const [showNote, setShowNote] = useState(!!initialNote);
  const [note, setNote] = useState(initialNote);
  const [color, setColor] = useState<HighlightColor>(initialColor ?? "gold");

  // Fecha com ESC
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // Clamp à viewport
  const W = 280;
  const left = Math.max(8, Math.min(window.innerWidth - W - 8, x - W / 2));
  const top = Math.max(8, y);

  const handleColor = (c: HighlightColor) => {
    setColor(c);
    if (!showNote) {
      onPick(c, note.trim() || null);
    }
  };

  const handleSaveNote = () => {
    onPick(color, note.trim() || null);
  };

  return (
    <div
      role="dialog"
      aria-label="Destacar trecho"
      className="fixed z-50 glass rounded-xl shadow-elegant border border-border/60 p-2 w-[280px] animate-in fade-in zoom-in-95"
      style={{ left, top }}
    >
      <div className="flex items-center justify-between gap-2 px-1 pb-2">
        <div className="flex items-center gap-1.5">
          {COLORS.map((c) => (
            <button
              key={c}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => handleColor(c)}
              aria-label={COLOR_LABEL[c]}
              className={cn(
                "h-7 w-7 rounded-full ring-2 ring-offset-2 ring-offset-background transition-all",
                HIGHLIGHT_DOT_CLASS[c],
                color === c ? "ring-foreground/70 scale-110" : "ring-transparent hover:scale-105",
              )}
            />
          ))}
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-7 px-2 text-xs"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setShowNote((s) => !s)}
        >
          📝 Nota
        </Button>
      </div>

      {showNote && (
        <div className="px-1 pt-1 space-y-2">
          <Textarea
            value={note}
            onChange={(e) => setNote(e.target.value.slice(0, 2000))}
            placeholder="Sua reflexão sobre este trecho…"
            rows={3}
            className="resize-none text-sm"
          />
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] text-muted-foreground">{note.length}/2000</span>
            <div className="flex items-center gap-1">
              {showRemove && onRemove && (
                <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs text-destructive" onClick={onRemove}>
                  Remover
                </Button>
              )}
              <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={onClose}>
                Cancelar
              </Button>
              <Button type="button" size="sm" className="h-7 px-3 text-xs bg-gradient-gold text-secondary-foreground" onClick={handleSaveNote}>
                Salvar
              </Button>
            </div>
          </div>
        </div>
      )}

      {!showNote && showRemove && onRemove && (
        <div className="px-1 pt-1 flex justify-end">
          <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs text-destructive" onClick={onRemove}>
            Remover destaque
          </Button>
        </div>
      )}
    </div>
  );
};
