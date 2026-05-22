import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  Bell,
  Check,
  Loader2,
  MessageSquare,
  PhoneCall,
  RefreshCw,
  Send,
  Trash2,
  Users,
  Wifi,
  WifiOff,
} from "lucide-react";
import { toast } from "sonner";
import { Header } from "@/components/Header";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

type State = "loading" | "not_created" | "connecting" | "open" | "error";

interface Intercessor {
  userId: string;
  name: string;
  phone: string;
}

async function callManager(action: string, body?: unknown) {
  const { data: { session } } = await supabase.auth.getSession();
  const res = await fetch(
    `${import.meta.env.VITE_SUPABASE_URL ?? "https://jsecszctqyneehonquia.supabase.co"}/functions/v1/whatsapp-manager?action=${action}`,
    {
      method: body ? "POST" : "GET",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session?.access_token ?? ""}`,
      },
      body: body ? JSON.stringify(body) : undefined,
    },
  );
  return res.json();
}

const AdminWhatsApp = () => {
  const [state, setState] = useState<State>("loading");
  const [qr, setQr] = useState<string | null>(null);
  const [pairingCode, setPairingCode] = useState<string | null>(null);
  const [connectedPhone, setConnectedPhone] = useState<string | null>(null);

  const [intercessors, setIntercessors] = useState<Intercessor[]>([]);
  const [loadingIntercessors, setLoadingIntercessors] = useState(false);
  const [selectedPhones, setSelectedPhones] = useState<Set<string>>(new Set());
  const [manualNumbers, setManualNumbers] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);

  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const qrRefreshRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopPolling = () => {
    if (pollRef.current) { clearInterval(pollRef.current); pollRef.current = null; }
    if (qrRefreshRef.current) { clearInterval(qrRefreshRef.current); qrRefreshRef.current = null; }
  };

  const checkStatus = async () => {
    try {
      const res = await callManager("status");
      const s: string = res?.state ?? "not_created";
      if (s === "open") {
        setState("open");
        setQr(null);
        setPairingCode(null);
        setConnectedPhone(res?.phone ?? null);
      } else {
        setState("not_created");
      }
    } catch {
      setState("not_created");
    }
    stopPolling();
  };

  useEffect(() => {
    checkStatus();
    return stopPolling;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startPolling = () => {
    if (pollRef.current) return;
    pollRef.current = setInterval(async () => {
      const res = await callManager("status");
      const s: string = res?.state ?? "close";
      if (s === "open") {
        setState("open");
        setQr(null);
        setPairingCode(null);
        setConnectedPhone(res?.phone ?? null);
        stopPolling();
        toast.success("WhatsApp conectado com sucesso!");
      }
    }, 5000);

    // Refresh QR every 20s (QR expires after ~30-60s in Evolution v2)
    qrRefreshRef.current = setInterval(async () => {
      const res = await callManager("qr");
      if (res?.state === "open") {
        setState("open");
        setQr(null);
        setPairingCode(null);
        stopPolling();
        return;
      }
      if (res?.qr) setQr(res.qr);
      if (res?.pairingCode) setPairingCode(res.pairingCode);
    }, 20_000);
  };

  const handleConnect = async () => {
    setState("connecting");
    setQr(null);
    setPairingCode(null);
    const res = await callManager("start");
    if (res?.error) {
      toast.error(res.error);
      setState("not_created");
      return;
    }
    if (res?.state === "open") {
      setState("open");
      setQr(null);
      setPairingCode(null);
      return;
    }
    if (res?.qr) setQr(res.qr);
    if (res?.pairingCode) setPairingCode(res.pairingCode);
    startPolling();
    // If start didn't return a QR, fetch one immediately so the user doesn't wait
    if (!res?.qr) {
      setTimeout(async () => {
        const r2 = await callManager("qr");
        if (r2?.qr) setQr(r2.qr);
        if (r2?.pairingCode) setPairingCode(r2.pairingCode);
        if (r2?.state === "open") { setState("open"); setQr(null); setPairingCode(null); stopPolling(); }
      }, 1500);
    }
  };

  const handleRefreshQr = async () => {
    const res = await callManager("qr");
    if (res?.qr) setQr(res.qr);
    if (res?.pairingCode) setPairingCode(res.pairingCode);
    if (res?.state === "open") { setState("open"); setQr(null); setPairingCode(null); stopPolling(); }
  };

  const handleDisconnect = async () => {
    if (!confirm("Desconectar o WhatsApp? A instância será removida e você precisará escanear o QR novamente.")) return;
    await callManager("delete");
    setState("not_created");
    setConnectedPhone(null);
    setQr(null);
    setPairingCode(null);
    toast.success("WhatsApp desconectado");
  };

  const loadIntercessors = async () => {
    setLoadingIntercessors(true);
    try {
      const res = await callManager("intercessors");
      if (res?.error) { toast.error(res.error); return; }
      setIntercessors(res?.intercessors ?? []);
      const phones = new Set<string>((res?.intercessors ?? []).map((i: Intercessor) => i.phone));
      setSelectedPhones(phones);
    } catch {
      toast.error("Erro ao carregar intercessores");
    } finally {
      setLoadingIntercessors(false);
    }
  };

  const togglePhone = (phone: string) =>
    setSelectedPhones((prev) => {
      const next = new Set(prev);
      next.has(phone) ? next.delete(phone) : next.add(phone);
      return next;
    });

  const buildRecipients = (): string[] => {
    const list = Array.from(selectedPhones);
    const manual = manualNumbers
      .split(/[\n,;]/)
      .map((n) => n.replace(/\D/g, ""))
      .filter((n) => n.length >= 10);
    return [...new Set([...list, ...manual])];
  };

  const [runningCron, setRunningCron] = useState(false);
  const [reminderEnabled, setReminderEnabled] = useState(true);
  const [reminderTemplate, setReminderTemplate] = useState("");
  const [savingReminder, setSavingReminder] = useState(false);

  const loadReminderSettings = async () => {
    try {
      const res = await callManager("reminder-settings");
      if (res?.error) return;
      setReminderEnabled(res?.enabled ?? true);
      setReminderTemplate(res?.template ?? "");
    } catch {
      // keep defaults; avoid noisy error on first load
    }
  };
  const handleRunCron = async () => {
    setRunningCron(true);
    try {
      const res = await callManager("cron-reminders");
      if (res?.error) { toast.error(res.error); return; }
      const { sent = 0, skipped = 0, failed = 0, total = 0 } = res ?? {};
      if (sent > 0) toast.success(`${sent} lembrete(s) enviado(s)`);
      else toast.info(`Nenhum turno na janela de 25-35 min. (Analisados: ${total}, pulados: ${skipped})`);
      if (failed > 0) toast.warning(`${failed} envio(s) falharam`);
    } catch {
      toast.error("Erro ao executar lembretes");
    } finally {
      setRunningCron(false);
    }
  };

  const handleSaveReminderSettings = async () => {
    setSavingReminder(true);
    try {
      const res = await callManager("reminder-settings", {
        enabled: reminderEnabled,
        template: reminderTemplate.trim() || null,
      });
      if (res?.error) { toast.error(res.error); return; }
      toast.success("Configuração de lembrete salva");
    } catch {
      toast.error("Erro ao salvar configuração");
    } finally {
      setSavingReminder(false);
    }
  };

  const handleSend = async () => {
    const recipients = buildRecipients();
    if (!message.trim()) { toast.error("Escreva a mensagem antes de enviar"); return; }
    if (recipients.length === 0) { toast.error("Selecione ao menos um destinatário"); return; }
    if (!confirm(`Enviar para ${recipients.length} número(s)?`)) return;

    setSending(true);
    try {
      const res = await callManager("send-reminders", { text: message.trim(), numbers: recipients });
      if (res?.error) { toast.error(res.error); return; }
      toast.success(`Enviado para ${res.sent} de ${res.total} contatos`);
      if (res.failed > 0) toast.warning(`${res.failed} envio(s) falharam`);
    } catch {
      toast.error("Erro ao enviar lembretes");
    } finally {
      setSending(false);
    }
  };

  useEffect(() => {
    if (state === "open") {
      loadReminderSettings();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  return (
    <div className="min-h-screen">
      <Header />
      <div className="container py-12 max-w-3xl">
        <div className="mb-10 flex items-center gap-4">
          <Link to="/admin" className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1">
            <ArrowLeft className="h-3.5 w-3.5" /> Admin
          </Link>
        </div>

        <div className="mb-8">
          <p className="text-xs uppercase tracking-[0.25em] text-secondary mb-2">Integração</p>
          <h1 className="font-serif text-4xl md:text-5xl">Lembretes WhatsApp</h1>
          <p className="text-muted-foreground mt-2">
            Conecte seu WhatsApp para enviar lembretes aos intercessores.
          </p>
        </div>

        {/* ── Connection card ─────────────────────────────────────────── */}
        <div className="glass rounded-2xl p-8 mb-6">
          {state === "loading" && (
            <div className="flex items-center gap-3 text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" />
              <span>Verificando conexão…</span>
            </div>
          )}

          {state === "not_created" && (
            <div className="flex flex-col items-center text-center gap-6 py-4">
              <div className="h-20 w-20 rounded-full bg-muted/20 border border-border/60 flex items-center justify-center">
                <WifiOff className="h-9 w-9 text-muted-foreground/50" />
              </div>
              <div>
                <p className="font-serif text-xl mb-1">Nenhum WhatsApp conectado</p>
                <p className="text-sm text-muted-foreground max-w-sm">
                  Conecte seu WhatsApp para enviar lembretes de oração diretamente pelo número cadastrado.
                </p>
              </div>
              <Button
                onClick={handleConnect}
                className="bg-gradient-gold text-secondary-foreground shadow-glow px-8"
              >
                <PhoneCall className="mr-2 h-4 w-4" />
                Conectar WhatsApp
              </Button>
            </div>
          )}

          {state === "connecting" && (
            <div className="flex flex-col items-center text-center gap-6 py-2">
              <div className="flex items-center gap-2 text-secondary text-sm">
                <Loader2 className="h-4 w-4 animate-spin" />
                Aguardando leitura do QR code…
              </div>

              {qr ? (
                <div className="relative">
                  <div className="rounded-2xl overflow-hidden border-4 border-white p-1 bg-white shadow-2xl">
                    <img
                      src={qr}
                      alt="QR Code WhatsApp"
                      className="h-56 w-56 block"
                    />
                  </div>
                </div>
              ) : (
                <div className="h-56 w-56 rounded-2xl bg-muted/20 border border-border/40 flex items-center justify-center p-4 text-center">
                  <div>
                    <Loader2 className="h-8 w-8 animate-spin text-muted-foreground mx-auto mb-2" />
                    <p className="text-xs text-muted-foreground">
                      Gerando QR code...
                    </p>
                    {pairingCode && (
                      <p className="text-[11px] text-secondary mt-2">
                        Código de pareamento: <span className="font-mono">{pairingCode}</span>
                      </p>
                    )}
                  </div>
                </div>
              )}

              <p className="text-xs text-muted-foreground max-w-xs">
                Abra o WhatsApp no celular → Dispositivos conectados → Conectar dispositivo → Aponte para o QR code
              </p>

              <Button variant="ghost" size="sm" onClick={handleRefreshQr} className="text-muted-foreground">
                <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                Atualizar QR
              </Button>
            </div>
          )}

          {state === "open" && (
            <div className="flex items-start gap-4">
              <div className="h-14 w-14 rounded-full bg-flag-green/15 border border-flag-green/40 flex items-center justify-center shrink-0">
                <Wifi className="h-6 w-6 text-flag-green" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-0.5">
                  <p className="font-serif text-xl">WhatsApp Conectado</p>
                  <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wider text-flag-green border border-flag-green/40 rounded-full px-2 py-0.5">
                    <Check className="h-3 w-3" /> Ativo
                  </span>
                </div>
                {connectedPhone && (
                  <p className="text-sm text-muted-foreground">Número: +{connectedPhone}</p>
                )}
                <p className="text-xs text-muted-foreground mt-2">
                  Pronto para enviar lembretes de oração via WhatsApp.
                </p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleDisconnect}
                className="text-destructive hover:text-destructive shrink-0"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>

        {/* ── Auto reminders (only when connected) ─────────────────────── */}
        {state === "open" && (
          <div className="glass rounded-2xl p-8 mb-6">
            <div className="flex items-start gap-4">
              <div className="h-11 w-11 rounded-xl bg-secondary/15 border border-secondary/30 flex items-center justify-center shrink-0">
                <Bell className="h-5 w-5 text-secondary" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-serif text-xl leading-tight">Lembretes automáticos</p>
                <p className="text-sm text-muted-foreground mt-1">
                  30 min antes de cada turno, o intercessor recebe uma mensagem
                  personalizada no WhatsApp (com nome e saudação pelo horário).
                </p>
                <p className="text-xs text-muted-foreground mt-2">
                  Disparo a cada 5 min via cron do Supabase. Use o botão para testar agora.
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={handleRunCron}
                disabled={runningCron}
                className="shrink-0"
              >
                {runningCron
                  ? <><Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />Testando…</>
                  : <><Bell className="mr-2 h-3.5 w-3.5" />Testar agora</>}
              </Button>
            </div>
          </div>
        )}

        {state === "open" && (
          <div className="glass rounded-2xl p-8 mb-6 space-y-4">
            <div className="flex items-start gap-3">
              <Bell className="h-5 w-5 text-secondary mt-0.5" />
              <div>
                <p className="font-serif text-xl">Mensagem automática (30 min antes)</p>
                <p className="text-sm text-muted-foreground mt-1">
                  O sistema envia automaticamente para o WhatsApp usado no cadastro do usuário.
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  Placeholders disponíveis: {"{{nome}}"}, {"{{horario}}"}, {"{{saudacao}}"}, {"{{telefone}}"}, {"{{email}}"}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <input
                id="reminder-enabled"
                type="checkbox"
                checked={reminderEnabled}
                onChange={(e) => setReminderEnabled(e.target.checked)}
              />
              <Label htmlFor="reminder-enabled">Ativar lembrete automático</Label>
            </div>

            <div className="space-y-2">
              <Label htmlFor="reminder-template">Mensagem manual (opcional)</Label>
              <Textarea
                id="reminder-template"
                value={reminderTemplate}
                onChange={(e) => setReminderTemplate(e.target.value)}
                placeholder={"{{saudacao}}, {{nome}}.\nSeu turno começa às {{horario}} (em 30 min)."}
                rows={5}
                maxLength={1200}
                className="bg-background/40 resize-none"
              />
              <p className="text-xs text-muted-foreground text-right">{reminderTemplate.length}/1200</p>
              <p className="text-xs text-muted-foreground">
                Se deixar em branco, o sistema usa mensagens automáticas variadas.
              </p>
            </div>

            <Button
              variant="outline"
              onClick={handleSaveReminderSettings}
              disabled={savingReminder}
            >
              {savingReminder
                ? <><Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />Salvando…</>
                : "Salvar configuração"}
            </Button>
          </div>
        )}

        {/* ── Send reminders (only when connected) ────────────────────── */}
        {state === "open" && (
          <div className="glass rounded-2xl p-8 space-y-6">
            <div className="flex items-center gap-3">
              <MessageSquare className="h-5 w-5 text-secondary" />
              <h2 className="font-serif text-2xl">Enviar Lembrete</h2>
            </div>

            {/* Message */}
            <div className="space-y-2">
              <Label>Mensagem</Label>
              <Textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={"Olá! Lembrete de oração: você tem um turno reservado na Torre de Oração. Deus conta com sua vigília! 🙏🔥"}
                rows={5}
                maxLength={1000}
                className="bg-background/40 resize-none"
              />
              <p className="text-xs text-muted-foreground text-right">{message.length}/1000</p>
            </div>

            {/* Recipients from DB */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label>Intercessores com WhatsApp cadastrado</Label>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={loadIntercessors}
                  disabled={loadingIntercessors}
                  className="text-secondary text-xs"
                >
                  {loadingIntercessors
                    ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    : <><Users className="h-3.5 w-3.5 mr-1" />Carregar</>}
                </Button>
              </div>

              {intercessors.length === 0 && !loadingIntercessors && (
                <p className="text-sm text-muted-foreground">
                  Nenhum intercessor com telefone cadastrado ainda. Clique em "Carregar" para buscar.
                </p>
              )}

              {intercessors.length > 0 && (
                <div className="rounded-xl border border-border/60 divide-y divide-border/40 max-h-56 overflow-auto">
                  {intercessors.map((i) => (
                    <button
                      key={i.userId}
                      type="button"
                      onClick={() => togglePhone(i.phone)}
                      className={cn(
                        "w-full flex items-center gap-3 px-4 py-3 text-left text-sm transition-colors",
                        selectedPhones.has(i.phone)
                          ? "bg-secondary/10 text-foreground"
                          : "text-muted-foreground hover:bg-muted/20",
                      )}
                    >
                      <span
                        className={cn(
                          "h-4 w-4 rounded border flex items-center justify-center shrink-0 transition-colors",
                          selectedPhones.has(i.phone)
                            ? "bg-secondary border-secondary"
                            : "border-border",
                        )}
                      >
                        {selectedPhones.has(i.phone) && <Check className="h-3 w-3 text-secondary-foreground" />}
                      </span>
                      <span className="flex-1 min-w-0 truncate">{i.name}</span>
                      <span className="text-xs tabular-nums text-muted-foreground">{i.phone}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Manual numbers */}
            <div className="space-y-2">
              <Label htmlFor="manual-numbers">Números adicionais (opcional)</Label>
              <Input
                id="manual-numbers"
                value={manualNumbers}
                onChange={(e) => setManualNumbers(e.target.value)}
                placeholder="5511999999999, 5521988887777"
                className="glass border-border/60 font-mono text-sm"
              />
              <p className="text-xs text-muted-foreground">
                Formato: código do país + DDD + número. Separe por vírgula ou nova linha.
              </p>
            </div>

            {/* Summary + send */}
            <div className="flex items-center justify-between pt-2">
              <p className="text-sm text-muted-foreground">
                {buildRecipients().length} destinatário(s)
              </p>
              <Button
                onClick={handleSend}
                disabled={sending || !message.trim() || buildRecipients().length === 0}
                className="bg-gradient-gold text-secondary-foreground shadow-glow"
              >
                {sending
                  ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Enviando…</>
                  : <><Send className="mr-2 h-4 w-4" />Enviar lembrete</>}
              </Button>
            </div>
          </div>
        )}

        {/* ── Setup instructions ───────────────────────────────────────── */}
        <div className="glass rounded-2xl p-6 mt-6 space-y-3 border border-border/40">
          <p className="text-xs uppercase tracking-wider text-muted-foreground">Como funciona</p>
          <ol className="space-y-2 text-sm text-muted-foreground list-decimal list-inside">
            <li>Clique em "Conectar WhatsApp" e escaneie o QR code com o WhatsApp do celular</li>
            <li>
              Os intercessores precisam cadastrar seu número na página{" "}
              <Link to="/perfil" className="text-secondary underline-offset-2 hover:underline">Perfil</Link>
            </li>
            <li>Escreva a mensagem e selecione quem deve receber</li>
            <li>Clique em "Enviar lembrete" — a mensagem chega via WhatsApp</li>
          </ol>
        </div>
      </div>
    </div>
  );
};

export default AdminWhatsApp;
