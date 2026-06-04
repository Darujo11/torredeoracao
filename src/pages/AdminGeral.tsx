import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft, Building2, Check, Globe, Loader2, Megaphone, Plus, RefreshCw, Send, Shield, Trash2, User,
} from "lucide-react";
import { toast } from "sonner";
import { Header } from "@/components/Header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { SlotDurationManager } from "@/components/admin/SlotDurationManager";

interface Church { id: string; name: string; slug: string; }
interface PastorAdmin { userId: string; name: string; phone: string; churchName: string; churchId: string; }

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL ?? "https://jsecszctqyneehonquia.supabase.co";

async function callFn(fnName: string, body: unknown) {
  const { data: { session } } = await supabase.auth.getSession();
  const res = await fetch(`${SUPABASE_URL}/functions/v1/${fnName}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${session?.access_token ?? ""}`,
    },
    body: JSON.stringify(body),
  });
  return res.json();
}

const AdminGeral = () => {
  // ── Webhook reservas ─────────────────────────────────────────────────
  const [webhookUrl, setWebhookUrl] = useState("");
  const [savingWebhook, setSavingWebhook] = useState(false);
  const [testingWebhook, setTestingWebhook] = useState(false);
  const [resending, setResending] = useState(false);

  // ── Webhook avisos ────────────────────────────────────────────────────
  const [webhookAvisoUrl, setWebhookAvisoUrl] = useState("");
  const [savingWebhookAviso, setSavingWebhookAviso] = useState(false);
  const [testingWebhookAviso, setTestingWebhookAviso] = useState(false);

  const loadWebhook = async () => {
    const { data } = await supabase.from("app_settings").select("value").eq("key", "webhook_url").maybeSingle();
    if (data) setWebhookUrl((data as any).value ?? "");
  };

  const loadWebhookAviso = async () => {
    const { data } = await supabase.from("app_settings").select("value").eq("key", "webhook_aviso_url").maybeSingle();
    if (data) setWebhookAvisoUrl((data as any).value ?? "");
  };

  const saveWebhookAviso = async () => {
    if (!webhookAvisoUrl.trim()) { toast.error("Informe uma URL válida"); return; }
    setSavingWebhookAviso(true);
    try {
      const { error } = await supabase.from("app_settings")
        .upsert({ key: "webhook_aviso_url", value: webhookAvisoUrl.trim(), updated_at: new Date().toISOString() });
      if (error) throw error;
      toast.success("Webhook de avisos atualizado");
    } catch (err: any) {
      toast.error(err.message ?? "Erro ao salvar");
    } finally {
      setSavingWebhookAviso(false);
    }
  };

  const testWebhookAviso = async () => {
    if (!webhookAvisoUrl.trim()) { toast.error("Salve uma URL primeiro"); return; }
    setTestingWebhookAviso(true);
    try {
      const res = await fetch(webhookAvisoUrl.trim(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          evento: "aviso",
          mensagem: "Mensagem de teste — Torre de Oração",
          igreja: "VNG",
          timestamp: new Date().toISOString(),
        }),
      });
      if (res.ok) toast.success("Webhook respondeu! Verifique o payload.");
      else toast.warning(`Webhook retornou status ${res.status}`);
    } catch {
      toast.error("Não foi possível alcançar o webhook");
    } finally {
      setTestingWebhookAviso(false);
    }
  };

  const saveWebhook = async () => {
    if (!webhookUrl.trim()) { toast.error("Informe uma URL válida"); return; }
    setSavingWebhook(true);
    try {
      const { error } = await supabase.from("app_settings")
        .upsert({ key: "webhook_url", value: webhookUrl.trim(), updated_at: new Date().toISOString() });
      if (error) throw error;
      toast.success("Webhook atualizado");
    } catch (err: any) {
      toast.error(err.message ?? "Erro ao salvar");
    } finally {
      setSavingWebhook(false);
    }
  };

  const testWebhook = async () => {
    if (!webhookUrl.trim()) { toast.error("Salve uma URL primeiro"); return; }
    setTestingWebhook(true);
    try {
      // Busca um registro real para o payload de teste
      const { data } = await supabase.rpc("get_sample_reservation_for_webhook" as any);
      const sample = (data as any) ?? {
        evento: "teste",
        nome: "Intercessor Exemplo",
        horario: "08:00",
        whatsapp: "5521999999999",
        comunidade: "Comunidade Vida Nova",
        reserva_id: "00000000-0000-0000-0000-000000000000",
        slot_id: "00000000-0000-0000-0000-000000000000",
        timestamp: new Date().toISOString(),
      };
      sample.evento = "teste";
      sample.timestamp = new Date().toISOString();

      const res = await fetch(webhookUrl.trim(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sample),
      });
      if (res.ok) toast.success("Webhook respondeu! Verifique o payload no n8n.");
      else toast.warning(`Webhook retornou status ${res.status}`);
    } catch {
      toast.error("Não foi possível alcançar o webhook");
    } finally {
      setTestingWebhook(false);
    }
  };

  const resendAll = async () => {
    setResending(true);
    try {
      const { data, error } = await supabase.rpc("send_all_reservations_to_webhook" as any);
      if (error) throw error;
      toast.success(`${data} reservas reenviadas ao webhook`);
    } catch (err: any) {
      toast.error(err.message ?? "Erro ao reenviar");
    } finally {
      setResending(false);
    }
  };

  // ── Igrejas ───────────────────────────────────────────────────────────
  const [churches, setChurches] = useState<Church[]>([]);
  const [newChurch, setNewChurch] = useState({ name: "", slug: "" });
  const [savingChurch, setSavingChurch] = useState(false);

  const loadChurches = async () => {
    const { data } = await supabase.from("churches").select("id, name, slug").order("name");
    if (data) setChurches(data as Church[]);
  };

  const slugify = (str: string) =>
    str.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

  const handleChurchNameChange = (name: string) => {
    setNewChurch({ name, slug: slugify(name) });
  };

  const addChurch = async () => {
    if (!newChurch.name.trim() || !newChurch.slug.trim()) { toast.error("Informe nome e slug"); return; }
    setSavingChurch(true);
    try {
      const { error } = await supabase.from("churches").insert({ name: newChurch.name.trim(), slug: newChurch.slug.trim() });
      if (error) throw error;
      toast.success("Igreja adicionada");
      setNewChurch({ name: "", slug: "" });
      loadChurches();
    } catch (err: any) {
      toast.error(err.message ?? "Erro ao adicionar");
    } finally {
      setSavingChurch(false);
    }
  };

  // ── Pastores ──────────────────────────────────────────────────────────
  const [pastors, setPastors] = useState<PastorAdmin[]>([]);
  const [newPastor, setNewPastor] = useState({ name: "", phone: "", password: "", churchId: "" });
  const [creatingPastor, setCreatingPastor] = useState(false);

  const loadPastors = async () => {
    const { data } = await supabase
      .from("user_roles")
      .select("user_id, church_id")
      .eq("role", "leader");
    if (!data || data.length === 0) { setPastors([]); return; }

    const userIds = (data as any[]).map((r) => r.user_id);
    const { data: profiles } = await supabase.from("profiles").select("id, full_name, phone").in("id", userIds);
    const { data: churchList } = await supabase.from("churches").select("id, name");

    const churchMap = new Map((churchList ?? []).map((c: any) => [c.id, c.name]));
    const profileMap = new Map((profiles ?? []).map((p: any) => [p.id, p]));

    setPastors(
      (data as any[]).map((r) => {
        const p = profileMap.get(r.user_id) ?? {};
        return {
          userId: r.user_id,
          name: p.full_name ?? "—",
          phone: p.phone ?? "—",
          churchId: r.church_id ?? "",
          churchName: churchMap.get(r.church_id) ?? "—",
        };
      })
    );
  };

  const createPastor = async () => {
    if (!newPastor.name.trim() || !newPastor.phone.trim() || !newPastor.password || !newPastor.churchId) {
      toast.error("Preencha todos os campos"); return;
    }
    setCreatingPastor(true);
    try {
      const res = await callFn("create-pastor-admin", {
        name: newPastor.name.trim(),
        phone: newPastor.phone,
        password: newPastor.password,
        churchId: newPastor.churchId,
      });
      if (res.error) throw new Error(res.error);
      toast.success(`Pastor ${newPastor.name} criado com sucesso`);
      setNewPastor({ name: "", phone: "", password: "", churchId: "" });
      loadPastors();
    } catch (err: any) {
      toast.error(err.message ?? "Erro ao criar pastor");
    } finally {
      setCreatingPastor(false);
    }
  };

  useEffect(() => {
    loadWebhook();
    loadWebhookAviso();
    loadChurches();
    loadPastors();
  }, []);

  return (
    <div className="min-h-screen">
      <Header />
      <div className="container py-12 max-w-3xl">
        <div className="mb-10 flex items-center gap-4">
          <Link to="/admin" className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1">
            <ArrowLeft className="h-3.5 w-3.5" /> Admin
          </Link>
        </div>

        <div className="mb-10">
          <p className="text-xs uppercase tracking-[0.25em] text-secondary mb-2">Configurações globais</p>
          <h1 className="font-serif text-4xl md:text-5xl">Admin Geral</h1>
          <p className="text-muted-foreground mt-2">Webhook, igrejas e pastores administradores.</p>
        </div>

        {/* ── Webhook ──────────────────────────────────────────────────── */}
        <div className="glass rounded-2xl p-8 mb-6 space-y-4">
          <div className="flex items-center gap-3 mb-2">
            <div className="h-10 w-10 rounded-xl bg-secondary/15 border border-secondary/30 flex items-center justify-center shrink-0">
              <Globe className="h-5 w-5 text-secondary" />
            </div>
            <div>
              <p className="font-serif text-xl">Webhook de reservas</p>
              <p className="text-sm text-muted-foreground">URL para onde os dados de novos slots reservados são enviados.</p>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="webhook_url">URL do Webhook</Label>
            <Input
              id="webhook_url"
              value={webhookUrl}
              onChange={(e) => setWebhookUrl(e.target.value)}
              placeholder="https://n8n.exemplo.com/webhook/torre"
              className="glass border-border/60 font-mono text-sm"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <Button onClick={saveWebhook} disabled={savingWebhook} className="bg-gradient-gold text-secondary-foreground shadow-glow">
              {savingWebhook ? <><Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />Salvando…</> : <><Check className="mr-2 h-3.5 w-3.5" />Salvar</>}
            </Button>
            <Button onClick={testWebhook} disabled={testingWebhook} variant="outline">
              {testingWebhook ? <><Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />Testando…</> : <><Send className="mr-2 h-3.5 w-3.5" />Testar com dado real</>}
            </Button>
            <Button onClick={resendAll} disabled={resending} variant="outline">
              {resending ? <><Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />Enviando…</> : <><RefreshCw className="mr-2 h-3.5 w-3.5" />Reenviar todas as reservas</>}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            "Testar" envia um registro real para verificar o formato. "Reenviar todas" dispara os {"{30}"} slots cobertos.
          </p>
        </div>

        {/* ── Webhook Avisos ───────────────────────────────────────────── */}
        <div className="glass rounded-2xl p-8 mb-6 space-y-4">
          <div className="flex items-center gap-3 mb-2">
            <div className="h-10 w-10 rounded-xl bg-secondary/15 border border-secondary/30 flex items-center justify-center shrink-0">
              <Megaphone className="h-5 w-5 text-secondary" />
            </div>
            <div>
              <p className="font-serif text-xl">Webhook de avisos</p>
              <p className="text-sm text-muted-foreground">URL acionada ao enviar um aviso de mobilização. Recebe mensagem e nome da igreja.</p>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="webhook_aviso_url">URL do Webhook</Label>
            <Input
              id="webhook_aviso_url"
              value={webhookAvisoUrl}
              onChange={(e) => setWebhookAvisoUrl(e.target.value)}
              placeholder="https://n8n.exemplo.com/webhook/aviso"
              className="glass border-border/60 font-mono text-sm"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <Button onClick={saveWebhookAviso} disabled={savingWebhookAviso} className="bg-gradient-gold text-secondary-foreground shadow-glow">
              {savingWebhookAviso ? <><Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />Salvando…</> : <><Check className="mr-2 h-3.5 w-3.5" />Salvar</>}
            </Button>
            <Button onClick={testWebhookAviso} disabled={testingWebhookAviso} variant="outline">
              {testingWebhookAviso ? <><Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />Testando…</> : <><Send className="mr-2 h-3.5 w-3.5" />Testar</>}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Payload enviado: <span className="font-mono">evento, mensagem, igreja, timestamp</span>
          </p>
        </div>

        {/* ── Duração dos turnos ───────────────────────────────────────── */}
        <div className="mb-6">
          <SlotDurationManager />
        </div>

        {/* ── Igrejas ───────────────────────────────────────────────────── */}
        <div className="glass rounded-2xl p-8 mb-6 space-y-5">
          <div className="flex items-center gap-3 mb-2">
            <div className="h-10 w-10 rounded-xl bg-secondary/15 border border-secondary/30 flex items-center justify-center shrink-0">
              <Building2 className="h-5 w-5 text-secondary" />
            </div>
            <div>
              <p className="font-serif text-xl">Igrejas</p>
              <p className="text-sm text-muted-foreground">Igrejas aparecem como opção no cadastro de novos membros.</p>
            </div>
          </div>

          {/* Lista */}
          <div className="rounded-xl border border-border/60 divide-y divide-border/40 overflow-hidden">
            {churches.length === 0 && (
              <p className="px-4 py-3 text-sm text-muted-foreground">Nenhuma igreja cadastrada.</p>
            )}
            {churches.map((c) => (
              <div key={c.id} className="flex items-center justify-between px-4 py-3">
                <div>
                  <p className="text-sm font-medium">{c.name}</p>
                  <p className="text-xs text-muted-foreground font-mono">{c.slug}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Adicionar */}
          <div className="space-y-3 pt-2 border-t border-border/40">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">Adicionar nova igreja</p>
            <div className="space-y-1.5">
              <Label htmlFor="church_name">Nome</Label>
              <Input
                id="church_name"
                value={newChurch.name}
                onChange={(e) => handleChurchNameChange(e.target.value)}
                placeholder="Ex: Igreja da Graça"
                className="glass border-border/60"
                maxLength={80}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="church_slug">Slug (identificador único)</Label>
              <Input
                id="church_slug"
                value={newChurch.slug}
                onChange={(e) => setNewChurch({ ...newChurch, slug: slugify(e.target.value) })}
                placeholder="igreja-da-graca"
                className="glass border-border/60 font-mono text-sm"
                maxLength={60}
              />
              <p className="text-xs text-muted-foreground">Gerado automaticamente. Não pode repetir.</p>
            </div>
            <Button onClick={addChurch} disabled={savingChurch} variant="outline">
              {savingChurch ? <><Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />Adicionando…</> : <><Plus className="mr-2 h-3.5 w-3.5" />Adicionar igreja</>}
            </Button>
          </div>
        </div>

        {/* ── Membros / Admins ─────────────────────────────────────────── */}
        <div className="glass rounded-2xl p-8 mb-6">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-secondary/15 border border-secondary/30 flex items-center justify-center shrink-0">
                <User className="h-5 w-5 text-secondary" />
              </div>
              <div>
                <p className="font-serif text-xl">Membros e admins</p>
                <p className="text-sm text-muted-foreground">Gerencie papéis e permissões dos membros.</p>
              </div>
            </div>
            <Button asChild variant="outline" className="glass border-secondary/30 shrink-0">
              <Link to="/admin/membros">Abrir</Link>
            </Button>
          </div>
        </div>

        {/* ── Pastores / Admins de Igreja ───────────────────────────────── */}
        <div className="glass rounded-2xl p-8 space-y-5">
          <div className="flex items-center gap-3 mb-2">
            <div className="h-10 w-10 rounded-xl bg-secondary/15 border border-secondary/30 flex items-center justify-center shrink-0">
              <Shield className="h-5 w-5 text-secondary" />
            </div>
            <div>
              <p className="font-serif text-xl">Pastores / Admins de Igreja</p>
              <p className="text-sm text-muted-foreground">Cada pastor tem acesso ao painel da sua comunidade.</p>
            </div>
          </div>

          {/* Lista */}
          <div className="rounded-xl border border-border/60 divide-y divide-border/40 overflow-hidden">
            {pastors.length === 0 && (
              <p className="px-4 py-3 text-sm text-muted-foreground">Nenhum pastor admin cadastrado ainda.</p>
            )}
            {pastors.map((p) => (
              <div key={p.userId} className="flex items-center gap-3 px-4 py-3">
                <div className="h-8 w-8 rounded-full bg-secondary/10 border border-secondary/30 flex items-center justify-center shrink-0">
                  <User className="h-4 w-4 text-secondary" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{p.name}</p>
                  <p className="text-xs text-muted-foreground">{p.churchName} · {p.phone}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Criar */}
          <div className="space-y-3 pt-2 border-t border-border/40">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">Criar pastor admin</p>
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="p_name">Nome completo</Label>
                <Input
                  id="p_name"
                  value={newPastor.name}
                  onChange={(e) => setNewPastor({ ...newPastor, name: e.target.value })}
                  placeholder="Pr. João Silva"
                  className="glass border-border/60"
                  maxLength={120}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p_phone">WhatsApp (login)</Label>
                <Input
                  id="p_phone"
                  inputMode="tel"
                  value={newPastor.phone}
                  onChange={(e) => setNewPastor({ ...newPastor, phone: e.target.value })}
                  placeholder="5521999999999"
                  className="glass border-border/60"
                  maxLength={20}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p_password">Senha</Label>
                <Input
                  id="p_password"
                  type="password"
                  value={newPastor.password}
                  onChange={(e) => setNewPastor({ ...newPastor, password: e.target.value })}
                  placeholder="mínimo 6 caracteres"
                  className="glass border-border/60"
                  minLength={6}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p_church">Igreja</Label>
                <select
                  id="p_church"
                  value={newPastor.churchId}
                  onChange={(e) => setNewPastor({ ...newPastor, churchId: e.target.value })}
                  className="w-full rounded-md border border-border/60 bg-background/40 px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-secondary/40"
                >
                  <option value="">Selecione a igreja…</option>
                  {churches.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              O pastor faz login com WhatsApp + senha, igual a qualquer membro.
            </p>
            <Button
              onClick={createPastor}
              disabled={creatingPastor}
              className="bg-gradient-gold text-secondary-foreground shadow-glow"
            >
              {creatingPastor
                ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Criando…</>
                : <><Plus className="mr-2 h-4 w-4" />Criar pastor admin</>}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminGeral;
