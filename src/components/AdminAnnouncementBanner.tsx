// Banner global de avisos do admin — visível em todas as páginas para todos.
import { useEffect, useState } from "react";
import { Megaphone, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

interface Announcement {
  id: string;
  message: string;
  created_at: string;
}

const DISMISS_KEY = "admin-announcement:dismissed";

export const AdminAnnouncementBanner = () => {
  const [item, setItem] = useState<Announcement | null>(null);
  const [dismissedId, setDismissedId] = useState<string | null>(() => {
    try { return localStorage.getItem(DISMISS_KEY); } catch { return null; }
  });

  const load = async () => {
    const { data } = await supabase
      .from("admin_announcements" as any)
      .select("id, message, created_at")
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

  return (
    <div className={cn(
      "sticky top-0 z-50 w-full border-b border-secondary/40",
      "bg-gradient-to-r from-secondary/15 via-secondary/10 to-secondary/15 backdrop-blur",
    )}>
      <div className="container max-w-6xl flex items-start gap-3 py-2.5 px-4">
        <Megaphone className="h-4 w-4 mt-0.5 text-secondary shrink-0 animate-pulse" />
        <p className="text-sm text-foreground/90 whitespace-pre-line flex-1 min-w-0">
          {item.message}
        </p>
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
