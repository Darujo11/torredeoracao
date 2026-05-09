import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { Heart } from "lucide-react";

// Notifica o autor de um pedido em tempo real quando alguém ora por ele.
// Pedidos anônimos (author_id = null) não geram notificação.
export const PrayerSupportListener = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const mountedAt = useRef<number>(Date.now());

  // Map de pedidos do usuário: id -> título
  const myRequests = useRef<Map<string, string>>(new Map());

  // Buffers de debounce por requestId
  const buffers = useRef<Map<string, { names: string[]; timer: ReturnType<typeof setTimeout> }>>(new Map());
  // Fila simples para evitar dois toasts simultâneos
  const lastToastAt = useRef<number>(0);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    mountedAt.current = Date.now();

    const loadMine = async () => {
      const { data, error } = await supabase
        .from("prayer_requests")
        .select("id, title")
        .eq("author_id", user.id)
        .eq("is_anonymous", false);
      if (error) { console.warn("PrayerSupportListener load:", error); return; }
      if (cancelled) return;
      myRequests.current = new Map((data ?? []).map((r: any) => [r.id, r.title]));
    };
    loadMine();

    const fetchName = async (uid: string): Promise<string> => {
      const { data } = await supabase
        .from("profiles")
        .select("full_name, phone")
        .eq("id", uid)
        .maybeSingle();
      const d: any = data;
      const digits = (d?.phone ?? "").replace(/\D/g, "");
      const looksLikePhone = d?.full_name && digits && d.full_name.replace(/\D/g, "") === digits;
      return !d?.full_name || looksLikePhone ? "Um(a) intercessor(a)" : d.full_name;
    };

    const showToast = (requestId: string, names: string[]) => {
      const title = myRequests.current.get(requestId);
      if (!title) return;
      const now = Date.now();
      const wait = Math.max(0, 2000 - (now - lastToastAt.current));
      setTimeout(() => {
        lastToastAt.current = Date.now();
        const first = names[0];
        const extra = names.length - 1;
        const headline = extra > 0
          ? `${first} e mais ${extra} ${extra === 1 ? "pessoa está orando" : "pessoas estão orando"} pelo seu pedido`
          : `${first} está orando agora pelo seu pedido`;
        toast(headline, {
          description: `"${title}"`,
          icon: <Heart className="h-4 w-4 text-secondary fill-secondary/40" />,
          duration: 10000,
          action: {
            label: "Ver",
            onClick: () => navigate("/pedidos"),
          },
        });
        // dispara refresh do PrayerEchoCard se estiver montado
        window.dispatchEvent(new CustomEvent("prayer:echo-refresh"));
      }, wait);
    };

    const queueSupport = (requestId: string, name: string) => {
      const existing = buffers.current.get(requestId);
      if (existing) {
        if (!existing.names.includes(name)) existing.names.push(name);
        clearTimeout(existing.timer);
        existing.timer = setTimeout(() => {
          const buf = buffers.current.get(requestId);
          if (!buf) return;
          buffers.current.delete(requestId);
          showToast(requestId, buf.names);
        }, 4000);
      } else {
        const timer = setTimeout(() => {
          const buf = buffers.current.get(requestId);
          if (!buf) return;
          buffers.current.delete(requestId);
          showToast(requestId, buf.names);
        }, 4000);
        buffers.current.set(requestId, { names: [name], timer });
      }
    };

    const channel = supabase
      .channel("prayer-support-listener")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "request_supporters" },
        async (payload: any) => {
          const row = payload.new ?? {};
          const ts = row.created_at ? new Date(row.created_at).getTime() : Date.now();
          if (ts < mountedAt.current - 5000) return;
          if (!row.user_id || row.user_id === user.id) return;
          if (!row.request_id || !myRequests.current.has(row.request_id)) return;

          const name = await fetchName(row.user_id);
          queueSupport(row.request_id, name);
        }
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "prayer_requests", filter: `author_id=eq.${user.id}` },
        (payload: any) => {
          const row = payload.new ?? {};
          if (row.is_anonymous) return;
          if (row.id && row.title) myRequests.current.set(row.id, row.title);
        }
      )
      .on(
        "postgres_changes",
        { event: "DELETE", schema: "public", table: "prayer_requests" },
        (payload: any) => {
          const row = payload.old ?? {};
          if (row.id) myRequests.current.delete(row.id);
        }
      )
      .subscribe();

    return () => {
      cancelled = true;
      buffers.current.forEach((b) => clearTimeout(b.timer));
      buffers.current.clear();
      supabase.removeChannel(channel);
    };
  }, [user?.id, navigate]);

  return null;
};
