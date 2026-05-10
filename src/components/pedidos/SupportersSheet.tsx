import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("") || "·";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  names: string[];
}

export function SupportersSheet({ open, onOpenChange, title, names }: Props) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="glass border-secondary/30 w-full sm:max-w-md">
        <SheetHeader>
          <SheetTitle className="font-serif text-xl">Quem orou</SheetTitle>
          <p className="text-xs text-muted-foreground">"{title}"</p>
        </SheetHeader>
        <ul className="mt-6 space-y-2 overflow-y-auto max-h-[80vh]">
          {names.map((n, i) => (
            <li key={i} className="flex items-center gap-3 py-1.5">
              <Avatar className="h-9 w-9">
                <AvatarFallback className="text-xs bg-gradient-gold text-secondary-foreground">
                  {initials(n)}
                </AvatarFallback>
              </Avatar>
              <span className="text-sm">{n}</span>
            </li>
          ))}
          {names.length === 0 && (
            <li className="text-sm text-muted-foreground">Ninguém ainda. Seja o primeiro a orar.</li>
          )}
        </ul>
      </SheetContent>
    </Sheet>
  );
}
