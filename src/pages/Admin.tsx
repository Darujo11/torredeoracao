import { Header } from "@/components/Header";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { useEffect, useMemo, useState } from "react";
import {
  fetchSlotsWithReservations,
  fetchRecentAlerts,
  formatSlotTime,
  sendMobilizationAlert,
  type PrayerSlot,
  type MobilizationAlert,
} from "@/lib/prayer-data";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { Megaphone, Send, Clock, Users, Flag, Trash2, X, FileText } from "lucide-react";
import { SlotDurationManager } from "@/components/admin/SlotDurationManager";
import { Link } from "react-router-dom";
import { z } from "zod";
import {
  fetchOpenReports,
  resolveReport,
  softDelete,
  type CommunityReport,
} from "@/lib/community-data";

const messageSchema = z
  .string()
  .trim()
  .min(1, "Escreva uma mensagem")
  .max(500, "Máximo 500 caracteres");

const Admin = () => {
  const { user } = useAuth();
  const [slots, setSlots] = useState<PrayerSlot[]>([]);
  const [alerts, setAlerts] = useState<MobilizationAlert[]>([]);
  const [message, setMessage] = useState("");
  const [includeList, setIncludeList] = useState(false);
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [reports, setReports] = useState<CommunityReport[]>([]);
  const [webhookAvisoUrl, setWebhookAvisoUrl] = useState<string>("");
  const [adminChurch, setAdminChurch] = useState<string>("");

  const loadReports = async () => {
    try {
      setReports(await fetchOpenReports());
    } catch (e: any) {
      console.error(e);
    }
  };

  const loadSlots = async () => {
    try { setSlots(await fetchSlotsWithReservations()); }
    catch (e: any) { console.error(e); toast.error(e.message ?? "Erro ao carregar slots"); }
    finally { setLoading(false); }
  };
  const loadAlerts = async () => {
    try { setAlerts(await fetchRecentAlerts(10)); }
    catch (e: any) { console.error(e); }
  };

  useEffect(() => {
    loadSlots();
    loadAlerts();
    loadReports();

    // Carrega webhook de avisos e igreja do admin
    supabase.from("app_settings").select("value").eq("key", "webhook_aviso_url").maybeSingle()
      .then(({ data }) => { if (data) setWebhookAvisoUrl((data as any).value ?? ""); });

    if (user) {
      supabase.from("user_roles")
        .select("church_id, churches(short_name, name)")
        .eq("user_id", user.id)
        .eq("role", "leader")
        .maybeSingle()
        .then(({ data }) => {
          if (data?.church_id) {
            const c = (data as any).churches;
            setAdminChurch(c?.short_name ?? c?.name ?? "");
          }
        });
    }
  }, [user]);

  useEffect(() => {
    const debounced = (() => {
      let t: any;
      return (fn: () => void) => { clearTimeout(t); t = setTimeout(fn, 250); };
    })();
    const channel = supabase
      .channel("admin-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "slot_reservations" },
        () => debounced(loadSlots))
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "mobilization_alerts" },
        () => debounced(loadAlerts))
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);

  const empty = useMemo(
    () => slots.filter((s) => s.intercessors.length === 0).sort((a, b) => a.index - b.index),
    [slots]
  );
  const stats = useMemo(() => {
    const total = slots.length || 96;
    const covered = total - empty.length;
    return { total, covered, empty: empty.length, pct: Math.round((covered / total) * 100) };
  }, [slots, empty]);

  // próximos vagos a partir de agora
  const nextEmpty = useMemo(() => {
    const now = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const after = empty.filter((s) => s.startMinutes >= nowMin);
    const before = empty.filter((s) => s.startMinutes < nowMin);
    return [...after, ...before].slice(0, 6);
  }, [empty]);

  const send = async () => {
    if (!user) return;
    const parsed = messageSchema.safeParse(message);
    if (!parsed.success) { toast.error(parsed.error.issues[0].message); return; }

    let finalMsg = parsed.data;
    if (includeList && nextEmpty.length > 0) {
      const list = nextEmpty.map((s) => formatSlotTime(s.startMinutes)).join(", ");
      finalMsg += `\n\nTurnos vagos urgentes: ${list}`;
    }

    setSending(true);
    try {
      await sendMobilizationAlert({
        userId: user.id,
        message: finalMsg,
        emptySlotIndexes: empty.map((s) => s.index),
      });

      // Dispara webhook de aviso (não bloqueia em caso de falha)
      if (webhookAvisoUrl) {
        fetch(webhookAvisoUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            evento: "aviso",
            mensagem: finalMsg,
            igreja: adminChurch || "Geral",
            timestamp: new Date().toISOString(),
          }),
        }).catch(() => {});
      }

      toast.success("Mobilização enviada a todos os intercessores 🔥");
      setMessage("");
      loadAlerts();
    } catch (e: any) {
      toast.error(e.message ?? "Não foi possível enviar");
    } finally {
      setSending(false);
    }
  };

  const handleResolveReport = async (r: CommunityReport, action: "delete" | "ignore") => {
    if (!user) return;
    try {
      if (action === "delete" && !r.targetDeleted) {
        await softDelete({
          table: r.targetType === "post" ? "community_posts" : "community_comments",
          id: r.targetId,
        });
      }
      await resolveReport({
        id: r.id,
        adminId: user.id,
        status: action === "delete" ? "resolved" : "ignored",
      });
      toast.success(action === "delete" ? "Conteúdo apagado" : "Denúncia ignorada");
      loadReports();
    } catch (e: any) {
      toast.error(e?.message ?? "Erro");
    }
  };

  return (
    <div className="min-h-screen">
      <Header />
      <div className="container py-12 max-w-6xl">
        <div className="mb-10 flex items-start justify-between gap-4 flex-wrap">
          <div>
            <p className="text-xs uppercase tracking-[0.25em] text-secondary mb-2">Sala de mobilização</p>
            <h1 className="font-serif text-4xl md:text-5xl">Painel do Admin</h1>
            <p className="text-muted-foreground mt-2">
              Acompanhe em tempo real os turnos vagos e convoque os intercessores.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline" className="glass border-secondary/30">
              <Link to="/admin/membros"><Users className="mr-2 h-4 w-4" /> Gerenciar admins</Link>
            </Button>
            <Button asChild variant="outline" className="glass border-secondary/30">
              <Link to="/admin/documentos"><FileText className="mr-2 h-4 w-4" /> Documentos</Link>
            </Button>
          </div>
        </div>

        <div className="grid sm:grid-cols-3 gap-4 mb-8">
          <Stat label="Turnos cobertos" value={stats.covered} />
          <Stat label="Turnos vagos" value={stats.empty} highlight />
          <Stat label="Cobertura" value={`${stats.pct}%`} />
        </div>

        <div className="grid lg:grid-cols-[1fr_380px] gap-6">
          <div className="glass rounded-2xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-serif text-2xl">Turnos vagos agora</h2>
              <span className="text-xs uppercase tracking-wider text-destructive">
                {empty.length} vagos
              </span>
            </div>
            {loading ? (
              <p className="text-sm text-muted-foreground">Carregando…</p>
            ) : empty.length === 0 ? (
              <p className="text-sm text-success">Toda a Torre está coberta. Aleluia!</p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 max-h-[420px] overflow-auto pr-1">
                {empty.map((s) => {
                  const isNext = nextEmpty.some((n) => n.id === s.id);
                  return (
                    <div
                      key={s.id}
                      className={`rounded-lg px-3 py-2 border text-sm flex items-center gap-2 ${
                        isNext
                          ? "border-secondary/60 bg-secondary/10 text-gold shadow-glow"
                          : "border-destructive/30 bg-destructive/5 text-foreground"
                      }`}
                    >
                      <Clock className="h-3.5 w-3.5 opacity-70" />
                      {formatSlotTime(s.startMinutes)}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <aside className="glass rounded-2xl p-6 space-y-4">
            <div>
              <h3 className="font-serif text-2xl flex items-center gap-2">
                <Megaphone className="h-5 w-5 text-secondary" /> Enviar aviso
              </h3>
              <p className="text-xs text-muted-foreground mt-1">
                Toast em tempo real para todos conectados.
              </p>
            </div>
            <Textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Irmãos, precisamos cobrir a Torre nas próximas horas. Quem pode reservar um turno?"
              maxLength={500}
              rows={5}
              className="bg-background/40"
            />
            <div className="flex items-center gap-2">
              <Checkbox
                id="includeList"
                checked={includeList}
                onCheckedChange={(v) => setIncludeList(!!v)}
              />
              <label htmlFor="includeList" className="text-sm cursor-pointer">
                Incluir próximos turnos vagos no aviso
              </label>
            </div>
            <Button
              onClick={send}
              disabled={sending || !message.trim()}
              className="w-full bg-gradient-gold text-secondary-foreground shadow-glow"
            >
              <Send className="mr-2 h-4 w-4" />
              {sending ? "Enviando…" : "Enviar mobilização"}
            </Button>
          </aside>
        </div>

        <div className="mt-6">
          <SlotDurationManager />
        </div>

        <div className="glass rounded-2xl p-6 mt-6">
          <h2 className="font-serif text-2xl mb-4">Avisos recentes</h2>
          {alerts.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhum aviso enviado ainda.</p>
          ) : (
            <ul className="space-y-3">
              {alerts.map((a) => (
                <li key={a.id} className="rounded-lg border border-border/60 p-4">
                  <div className="flex items-start justify-between gap-3 mb-1">
                    <div className="flex items-baseline gap-3 min-w-0">
                      <span className="text-sm text-gold shrink-0">{a.authorName}</span>
                      <span className="text-xs text-muted-foreground">{a.createdAt}</span>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 w-7 p-0 shrink-0 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                      onClick={async () => {
                        await supabase.from("mobilization_alerts").delete().eq("id", a.id);
                        loadAlerts();
                      }}
                      title="Apagar aviso"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                  <p className="text-sm whitespace-pre-line">{a.message}</p>
                  {a.emptySlotIndexes.length > 0 && (
                    <p className="text-xs text-muted-foreground mt-2">
                      Snapshot: {a.emptySlotIndexes.length} turnos vagos no momento do envio
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="glass rounded-2xl p-6 mt-6">
          <h2 className="font-serif text-2xl mb-4 flex items-center gap-2">
            <Flag className="h-5 w-5 text-destructive" /> Denúncias da comunidade
            {reports.length > 0 && (
              <span className="text-xs text-destructive">({reports.length} abertas)</span>
            )}
          </h2>
          {reports.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma denúncia pendente. 🙌</p>
          ) : (
            <ul className="space-y-3">
              {reports.map((r) => (
                <li key={r.id} className="rounded-lg border border-destructive/30 p-4">
                  <div className="flex items-baseline justify-between gap-3 mb-2">
                    <span className="text-xs uppercase tracking-wider text-destructive">
                      {r.targetType === "post" ? "Publicação" : "Comentário"} •
                      reportado por {r.reporterName}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {new Date(r.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-sm italic text-muted-foreground mb-2">
                    Motivo: {r.reason}
                  </p>
                  <div className="rounded-md bg-background/40 p-3 text-sm whitespace-pre-line mb-3">
                    {r.targetDeleted ? (
                      <span className="text-muted-foreground italic">[conteúdo já removido]</span>
                    ) : (
                      r.targetContent ?? <span className="text-muted-foreground italic">[não encontrado]</span>
                    )}
                  </div>
                  <div className="flex gap-2">
                    {!r.targetDeleted && (
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => handleResolveReport(r, "delete")}
                      >
                        <Trash2 className="mr-1.5 h-3.5 w-3.5" /> Apagar conteúdo
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleResolveReport(r, "ignore")}
                    >
                      <X className="mr-1.5 h-3.5 w-3.5" /> Ignorar
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};

const Stat = ({ label, value, highlight }: { label: string; value: any; highlight?: boolean }) => (
  <div className="glass rounded-xl p-6">
    <p className={`font-serif text-3xl ${highlight ? "text-destructive" : "text-gold"}`}>{value}</p>
    <p className="text-xs uppercase tracking-wider text-muted-foreground mt-1">{label}</p>
  </div>
);

export default Admin;
