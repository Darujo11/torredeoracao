import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft, CheckCircle2, Loader2, MessageCircle, QrCode,
  RefreshCw, Smartphone, Unplug, Wifi, WifiOff,
} from "lucide-react";
import { toast } from "sonner";
import { Header } from "@/components/Header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL ?? "https://jsecszctqyneehonquia.supabase.co";
const QR_TTL_S = 40; // segundos antes de expirar

type ConnState = "unknown" | "not-found" | "close" | "connecting" | "open";

async function callEvolution(action: string, method = "GET", body?: unknown) {
  const { data: { session } } = await supabase.auth.getSession();
  const res = await fetch(`${SUPABASE_URL}/functions/v1/evolution-manager?action=${action}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${session?.access_token ?? ""}`,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return res.json();
}

const AdminLembretes = () => {
  const [instanceName, setInstanceName] = useState<string>("");
  const [churchName, setChurchName] = useState<string>("");
  const [state, setState] = useState<ConnState>("unknown");
  const [loadingState, setLoadingState] = useState(true);
  const [qrBase64, setQrBase64] = useState<string>("");
  const [qrTimer, setQrTimer] = useState(QR_TTL_S);
  const [creating, setCreating] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);

  // Pairing code
  const [mode, setMode] = useState<"qr" | "pairing">("qr");
  const [phone, setPhone] = useState("");
  const [pairingCode, setPairingCode] = useState("");
  const [generatingCode, setGeneratingCode] = useState(false);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // ── Carregar status ─────────────────────────────────────────────────────
  const checkStatus = async (quiet = false) => {
    if (!quiet) setLoadingState(true);
    try {
      const data = await callEvolution("status");
      if (data.error) {
        if (!quiet) toast.error(data.error);
        setState("not-found");
        return;
      }
      setInstanceName(data.instanceName ?? "");
      const s: ConnState = data.instance?.state ?? "not-found";
      setState(s);
      return s;
    } catch {
      setState("not-found");
    } finally {
      if (!quiet) setLoadingState(false);
    }
  };

  // ── Carregar nome da igreja ──────────────────────────────────────────────
  useEffect(() => {
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (!session) return;
      const uid = session.user.id;
      // leader role
      const { data: role } = await supabase
        .from("user_roles")
        .select("church_id, churches(name, slug)")
        .eq("user_id", uid).eq("role", "leader").maybeSingle();
      if ((role as any)?.churches?.name) {
        setChurchName((role as any).churches.name);
        return;
      }
      // fallback: profile
      const { data: profile } = await supabase
        .from("profiles")
        .select("church_id, churches(name)")
        .eq("id", uid).maybeSingle();
      if ((profile as any)?.churches?.name) setChurchName((profile as any).churches.name);
    });
    checkStatus();
  }, []);

  // ── Timer do QR ─────────────────────────────────────────────────────────
  const startQrTimer = () => {
    setQrTimer(QR_TTL_S);
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setQrTimer((t) => {
        if (t <= 1) {
          clearInterval(timerRef.current!);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
  };

  // ── Polling de status quando conectando ─────────────────────────────────
  const startPolling = () => {
    if (pollRef.current) clearInterval(pollRef.current);
    pollRef.current = setInterval(async () => {
      const s = await checkStatus(true);
      if (s === "open") {
        clearInterval(pollRef.current!);
        if (timerRef.current) clearInterval(timerRef.current);
        setQrBase64("");
        toast.success("WhatsApp conectado com sucesso! 🎉");
      }
    }, 5000);
  };

  useEffect(() => () => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (pollRef.current) clearInterval(pollRef.current);
  }, []);

  // ── Criar instância ──────────────────────────────────────────────────────
  const createInstance = async () => {
    setCreating(true);
    const data = await callEvolution("create", "POST");
    setCreating(false);
    if (data.error) { toast.error(data.error); return; }
    setState("connecting");
    const qr = data.qrcode?.base64 ?? data.base64 ?? "";
    setQrBase64(qr);
    if (qr) startQrTimer();
    startPolling();
    toast.success("Instância criada! Escaneie o QR code.");
  };

  // ── Buscar QR code ───────────────────────────────────────────────────────
  const fetchQr = async () => {
    setRefreshing(true);
    const data = await callEvolution("qrcode");
    setRefreshing(false);
    if (data.error) { toast.error(data.error); return; }
    const qr = data.base64 ?? data.qrcode?.base64 ?? "";
    if (!qr) { toast.warning("QR code não disponível no momento."); return; }
    setQrBase64(qr);
    startQrTimer();
    startPolling();
  };

  // ── Gerar código de pareamento ───────────────────────────────────────────
  const generatePairingCode = async () => {
    const digits = phone.replace(/\D/g, "");
    if (digits.length < 10) { toast.error("Informe um número válido com DDD."); return; }
    setGeneratingCode(true);
    const data = await callEvolution("pairing-code", "POST", { phone: digits });
    setGeneratingCode(false);
    if (data.error) { toast.error(data.error); return; }
    const code = data.code ?? data.pairingCode ?? "";
    if (!code) { toast.warning("Código não retornado. Tente o QR code."); return; }
    setPairingCode(code);
    startPolling();
  };

  // ── Desconectar ──────────────────────────────────────────────────────────
  const disconnect = async () => {
    if (!confirm("Desconectar e apagar a instância WhatsApp?")) return;
    setDisconnecting(true);
    const data = await callEvolution("disconnect", "DELETE");
    setDisconnecting(false);
    if (data.error && !`${data.error}`.includes("not found")) {
      toast.error(data.error); return;
    }
    setState("not-found");
    setQrBase64("");
    setPairingCode("");
    if (timerRef.current) clearInterval(timerRef.current);
    if (pollRef.current) clearInterval(pollRef.current);
    toast.success("Instância removida.");
  };

  // ── Helpers visuais ──────────────────────────────────────────────────────
  const statusLabel: Record<ConnState, { label: string; color: string }> = {
    unknown:     { label: "Verificando…", color: "text-muted-foreground" },
    "not-found": { label: "Não configurado", color: "text-muted-foreground" },
    close:       { label: "Desconectado", color: "text-destructive" },
    connecting:  { label: "Aguardando conexão", color: "text-amber-400" },
    open:        { label: "Conectado", color: "text-flag-green" },
  };
  const { label: stLabel, color: stColor } = statusLabel[state];

  const qrExpired = qrTimer === 0 && !!qrBase64;

  return (
    <div className="min-h-screen">
      <Header />
      <div className="container py-12 max-w-2xl px-4 sm:px-6">
        {/* Breadcrumb */}
        <div className="mb-8 flex items-center gap-2 text-xs text-muted-foreground">
          <Link to="/admin" className="hover:text-foreground flex items-center gap-1">
            <ArrowLeft className="h-3.5 w-3.5" /> Admin
          </Link>
        </div>

        <div className="mb-8">
          <p className="text-xs uppercase tracking-[0.25em] text-secondary mb-2">WhatsApp</p>
          <h1 className="font-serif text-4xl md:text-5xl">Configurar Lembretes</h1>
          <p className="text-muted-foreground mt-2">
            Conecte o WhatsApp da sua comunidade para enviar lembretes automáticos de turno.
          </p>
        </div>

        {/* ── Card principal ── */}
        <div className="glass rounded-2xl p-8 space-y-6">

          {/* Info da instância */}
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div>
              <p className="text-xs uppercase tracking-wider text-muted-foreground mb-0.5">Instância</p>
              <p className="font-mono text-sm font-medium">{instanceName || "—"}</p>
              {churchName && <p className="text-xs text-muted-foreground mt-0.5">{churchName}</p>}
            </div>
            <div className="flex items-center gap-2">
              {loadingState ? (
                <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
              ) : (
                <>
                  {state === "open" && <Wifi className={cn("h-4 w-4", stColor)} />}
                  {(state === "close" || state === "not-found") && <WifiOff className={cn("h-4 w-4", stColor)} />}
                  {state === "connecting" && <Loader2 className={cn("h-4 w-4 animate-spin", stColor)} />}
                  <span className={cn("text-sm font-medium", stColor)}>{stLabel}</span>
                </>
              )}
            </div>
          </div>

          {/* ── Estado: não configurado ── */}
          {!loadingState && (state === "not-found") && (
            <div className="rounded-xl border border-secondary/30 bg-secondary/5 p-6 text-center space-y-4">
              <div className="h-12 w-12 rounded-2xl bg-secondary/15 border border-secondary/30 flex items-center justify-center mx-auto">
                <Smartphone className="h-6 w-6 text-secondary" />
              </div>
              <div>
                <p className="font-medium mb-1">Nenhuma instância configurada</p>
                <p className="text-sm text-muted-foreground">
                  Clique abaixo para criar a instância <span className="font-mono">{instanceName || "…"}</span> e conectar o WhatsApp.
                </p>
              </div>
              <Button
                onClick={createInstance}
                disabled={creating || !instanceName}
                className="bg-gradient-gold text-secondary-foreground shadow-glow"
              >
                {creating
                  ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Criando…</>
                  : <><Smartphone className="mr-2 h-4 w-4" />Criar e conectar instância</>}
              </Button>
            </div>
          )}

          {/* ── Estado: conectado ── */}
          {!loadingState && state === "open" && (
            <div className="rounded-xl border border-flag-green/40 bg-flag-green/8 p-6 flex items-center gap-4">
              <CheckCircle2 className="h-8 w-8 text-flag-green shrink-0" />
              <div className="flex-1">
                <p className="font-medium text-flag-green">WhatsApp conectado</p>
                <p className="text-sm text-muted-foreground mt-0.5">
                  Lembretes automáticos serão enviados 30 min antes de cada turno.
                </p>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={disconnect}
                disabled={disconnecting}
                className="shrink-0 border-destructive/40 text-destructive hover:bg-destructive/10"
              >
                {disconnecting
                  ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  : <><Unplug className="mr-1.5 h-3.5 w-3.5" />Desconectar</>}
              </Button>
            </div>
          )}

          {/* ── Estado: conectando / desconectado — mostrar QR ou código ── */}
          {!loadingState && (state === "connecting" || state === "close") && (
            <div className="space-y-5">
              {/* Tabs QR / Código */}
              <div className="flex rounded-xl border border-border/60 overflow-hidden">
                <button
                  onClick={() => setMode("qr")}
                  className={cn(
                    "flex-1 flex items-center justify-center gap-2 py-2.5 text-sm transition-colors",
                    mode === "qr"
                      ? "bg-secondary/15 text-secondary font-medium"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <QrCode className="h-4 w-4" /> QR Code
                </button>
                <button
                  onClick={() => setMode("pairing")}
                  className={cn(
                    "flex-1 flex items-center justify-center gap-2 py-2.5 text-sm transition-colors border-l border-border/60",
                    mode === "pairing"
                      ? "bg-secondary/15 text-secondary font-medium"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <MessageCircle className="h-4 w-4" /> Código de pareamento
                </button>
              </div>

              {/* ─ QR Code ─ */}
              {mode === "qr" && (
                <div className="flex flex-col items-center gap-4">
                  {qrBase64 ? (
                    <>
                      <div className={cn(
                        "relative rounded-2xl border-2 p-2 bg-white",
                        qrExpired ? "border-destructive/50 opacity-50" : "border-secondary/40",
                      )}>
                        <img
                          src={qrBase64.startsWith("data:") ? qrBase64 : `data:image/png;base64,${qrBase64}`}
                          alt="QR Code WhatsApp"
                          className="w-56 h-56 rounded-lg"
                        />
                        {qrExpired && (
                          <div className="absolute inset-0 flex items-center justify-center rounded-2xl bg-background/80">
                            <p className="text-sm text-destructive font-medium">Expirado</p>
                          </div>
                        )}
                      </div>
                      {!qrExpired ? (
                        <p className="text-xs text-muted-foreground">
                          Expira em <span className="tabular-nums font-medium text-foreground">{qrTimer}s</span>
                        </p>
                      ) : null}
                    </>
                  ) : (
                    <div className="h-60 w-60 rounded-2xl border border-border/40 flex items-center justify-center bg-background/40">
                      <QrCode className="h-12 w-12 text-muted-foreground/30" />
                    </div>
                  )}

                  <Button
                    variant="outline"
                    onClick={fetchQr}
                    disabled={refreshing}
                    className="glass"
                  >
                    {refreshing
                      ? <><Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />Atualizando…</>
                      : <><RefreshCw className="mr-2 h-3.5 w-3.5" />{qrBase64 ? "Atualizar QR" : "Gerar QR Code"}</>}
                  </Button>

                  <ol className="text-xs text-muted-foreground space-y-1 self-start list-decimal list-inside">
                    <li>Abra o WhatsApp no celular</li>
                    <li>Vá em <strong>Aparelhos conectados → Conectar aparelho</strong></li>
                    <li>Aponte a câmera para o QR code acima</li>
                  </ol>
                </div>
              )}

              {/* ─ Código de pareamento ─ */}
              {mode === "pairing" && (
                <div className="space-y-4">
                  <p className="text-sm text-muted-foreground">
                    Use o número do WhatsApp que será vinculado à instância. Um código de 8 dígitos será gerado para digitar no app.
                  </p>
                  <div className="space-y-1.5">
                    <Label htmlFor="pairing_phone">Número do WhatsApp</Label>
                    <Input
                      id="pairing_phone"
                      inputMode="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="5521999999999"
                      className="glass border-border/60 font-mono"
                      maxLength={15}
                    />
                    <p className="text-xs text-muted-foreground">Código do país + DDD + número (sem espaços ou traços)</p>
                  </div>

                  <Button
                    onClick={generatePairingCode}
                    disabled={generatingCode || !phone.trim()}
                    className="bg-gradient-gold text-secondary-foreground shadow-glow"
                  >
                    {generatingCode
                      ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Gerando…</>
                      : <><MessageCircle className="mr-2 h-4 w-4" />Gerar código</>}
                  </Button>

                  {pairingCode && (
                    <div className="rounded-xl border border-secondary/40 bg-secondary/10 p-5 text-center">
                      <p className="text-xs uppercase tracking-wider text-muted-foreground mb-2">Código de pareamento</p>
                      <p className="font-mono text-3xl font-bold tracking-[0.3em] text-secondary">{pairingCode}</p>
                      <p className="text-xs text-muted-foreground mt-3">
                        No WhatsApp: <strong>Aparelhos conectados → Conectar com número de telefone</strong>
                      </p>
                    </div>
                  )}
                </div>
              )}

              <div className="pt-2 border-t border-border/40 flex items-center justify-between">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={disconnect}
                  disabled={disconnecting}
                  className="text-destructive/70 hover:text-destructive text-xs"
                >
                  <Unplug className="mr-1.5 h-3 w-3" /> Remover instância
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => checkStatus()}
                  className="text-xs text-muted-foreground"
                >
                  <RefreshCw className="mr-1.5 h-3 w-3" /> Verificar status
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Nota informativa */}
        <p className="text-xs text-muted-foreground text-center mt-6">
          Os lembretes são enviados automaticamente 30 minutos antes de cada turno reservado.
        </p>
      </div>
    </div>
  );
};

export default AdminLembretes;
