// Aviso global do admin — exibido como card inline (ex.: na página /torre).
import { useEffect, useState } from "react";
import { Megaphone, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

interface Announcement {
  id: string;
  title: string | null;
  message: string;
  created_at: string;
}

const DISMISS_KEY = "admin-announcement:dismissed";

interface Props {
  className?: string;
}

export const AdminAnnouncementBanner = ({ className }: Props) => {
  const [item, setItem] = useState<Announcement | null>(null);
  const [dismissedId, setDismissedId] = useState<string | null>(() => {
    try { return localStorage.getItem(DISMISS_KEY); } catch { return null; }
  });

  const load = async () => {
    const { data } = await supabase
      .from("admin_announcements" as any)
      .select("id, title, message, created_at")
      .eq("active", true)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    setItem((data as any) ?? null);
  };

  useEffect(() => {
    load();
    const ch = supabase
      .channel("admin-announcements-banner")
      .on("postgres_changes", { event: "*", schema: "public", table: "admin_announcements" }, () => load())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, []);

  if (!item || dismissedId === item.id) return null;

  const dismiss = () => {
    try { localStorage.setItem(DISMISS_KEY, item.id); } catch {}
    setDismissedId(item.id);
  };

  const label = (item.title?.trim() || "Aviso");

  return (
    <div
      role="status"
      className={cn(
        "relative rounded-2xl border border-secondary/40 overflow-hidden",
        "bg-gradient-to-r from-secondary/20 via-secondary/10 to-secondary/20",
        "shadow-sm",
        className,
      )}
    >
      <div className="flex items-start gap-3 p-4">
        <div className="rounded-full bg-secondary/20 p-2 shrink-0">
          <Megaphone className="h-4 w-4 text-secondary animate-pulse" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs uppercase tracking-wider text-secondary font-semibold mb-1">
            {label}
          </p>
          <p className="text-sm text-foreground/90 whitespace-pre-line break-words">
            {item.message}
          </p>
        </div>
        <button
          onClick={dismiss}
          aria-label="Fechar aviso"
          className="text-muted-foreground hover:text-foreground p-1 -m-1 shrink-0"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
