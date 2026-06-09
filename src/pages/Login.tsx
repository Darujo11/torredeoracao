import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Eye, EyeOff, Flame, MessageCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface Church {
  id: string;
  name: string;
  slug: string;
}

// Supabase Auth exige e-mail. Geramos um pseudo-e-mail a partir do
// WhatsApp (apenas dígitos) para que o usuário só precise informar
// telefone + senha. O número original é salvo em profiles.phone via
// trigger handle_new_user (lê raw_user_meta_data.phone).
const phoneToEmail = (phone: string) => {
  const digits = phone.replace(/\D/g, "");
  return `${digits}@torredeoracao.app`;
};

const ADMIN_EMAIL = "admin@torre.local";
const ADMINGERAL_EMAIL = "admingeral@torre.local";
const JEOVASHAMMAH_EMAIL = "jeovashammah@torre.local";

const Login = () => {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"login" | "signup" | "admin" | "admingeral" | "jeovashammah">("login");
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ name: "", phone: "", password: "", churchId: "" });
  const [adminPassword, setAdminPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showAdminPassword, setShowAdminPassword] = useState(false);
  const [churches, setChurches] = useState<Church[]>([]);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotPhone, setForgotPhone] = useState("");
  const [forgotLoading, setForgotLoading] = useState(false);

  useEffect(() => {
    supabase.from("churches").select("id, name, slug").order("name").then(({ data }) => {
      if (data) setChurches(data as Church[]);
    });
  }, []);

  const onChange = (k: string) => (e: any) => setForm({ ...form, [k]: e.target.value });

  const adminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminPassword) { toast.error("Informe a senha do admin."); return; }
    setLoading(true);
    try {
      const email = mode === "admingeral" ? ADMINGERAL_EMAIL
        : mode === "jeovashammah" ? JEOVASHAMMAH_EMAIL
        : ADMIN_EMAIL;
      const { error } = await supabase.auth.signInWithPassword({ email, password: adminPassword });
      if (error) throw error;
      if (mode === "admin") {
        const { error: rpcErr } = await supabase.rpc("bootstrap_fixed_admin" as any);
        if (rpcErr) console.warn("bootstrap_fixed_admin:", rpcErr);
      }
      toast.success(
        mode === "admingeral" ? "Bem-vindo, Admin Geral."
        : mode === "jeovashammah" ? "Bem-vindo, Jeová Shammah!"
        : "Bem-vindo, admin."
      );
      navigate(
        mode === "admingeral" ? "/admin"
        : mode === "jeovashammah" ? "/admin/documentos"
        : "/admin"
      );
    } catch {
      toast.error("Credenciais inválidas.");
    } finally {
      setLoading(false);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const digits = form.phone.replace(/\D/g, "");
    if (digits.length < 10) {
      toast.error("Informe um WhatsApp válido com DDD.");
      return;
    }
    if (form.password.length < 6) {
      toast.error("A senha precisa ter pelo menos 6 caracteres.");
      return;
    }
    const fullName = form.name.trim();
    if (mode === "signup" && fullName.length < 2) {
      toast.error("Informe seu nome completo.");
      return;
    }
    if (mode === "signup" && !form.churchId) {
      toast.error("Selecione a sua comunidade.");
      return;
    }
    const email = phoneToEmail(form.phone);
    setLoading(true);
    try {
      if (mode === "signup") {
        const { error } = await supabase.auth.signUp({
          email,
          password: form.password,
          options: {
            emailRedirectTo: `${window.location.origin}/torre`,
            data: { phone: digits, full_name: fullName },
          },
        });
        if (error) throw error;
        // Tenta logar imediatamente (caso "Confirm email" esteja desligado no Supabase).
        const { data: signInData, error: signInErr } = await supabase.auth.signInWithPassword({ email, password: form.password });
        if (signInErr) {
          toast.success("Cadastro realizado! Faça login para continuar.");
          setMode("login");
        } else {
          // Salva church_id no profile recém-criado
          if (signInData.user && form.churchId) {
            await supabase.from("profiles").update({ church_id: form.churchId }).eq("id", signInData.user.id);
          }
          toast.success("Bem-vindo à Torre!");
          navigate("/torre");
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password: form.password });
        if (error) throw error;
        toast.success("Bem-vindo de volta à Torre!");
        navigate("/torre");
      }
    } catch (err: any) {
      toast.error(err.message ?? "Erro inesperado");
    } finally {
      setLoading(false);
    }
  };

  const forgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const digits = forgotPhone.replace(/\D/g, "");
    if (digits.length < 10) {
      toast.error("Informe um número de WhatsApp válido com DDD.");
      return;
    }
    setForgotLoading(true);
    try {
      const { error } = await supabase.functions.invoke("recover-password", {
        body: { phone: digits },
      });
      if (error) throw error;
      toast.success("Se esse número estiver cadastrado, você receberá uma nova senha no WhatsApp em instantes.");
      setForgotOpen(false);
      setForgotPhone("");
    } catch {
      toast.error("Erro ao processar sua solicitação. Tente novamente.");
    } finally {
      setForgotLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="w-full max-w-md">
        <Link to="/" className="flex items-center gap-2 justify-center mb-8">
          <Flame className="h-7 w-7 text-secondary animate-flicker" />
          <span className="font-serif text-2xl">Torre de Oração <span className="text-gold">24h</span></span>
        </Link>
        <div className="glass rounded-2xl p-8 shadow-elegant">
          <h1 className="font-serif text-3xl text-center mb-1">
            {mode === "admin" ? "Acesso administrativo" : mode === "login" ? "Bem-vindo de volta" : "Faça parte da Torre"}
          </h1>
          <p className="text-sm text-muted-foreground text-center mb-6">
            {mode === "admin"
              ? "Use a senha do admin para entrar"
              : mode === "login"
              ? "Entre para continuar sua vigília"
              : "Una-se à corrente de oração"}
          </p>

          {(mode === "admin" || mode === "admingeral" || mode === "jeovashammah") ? (
            <form className="space-y-4" onSubmit={adminSubmit}>
              <div className="space-y-1.5">
                <Label>Usuário</Label>
                <Input
                value={mode === "admingeral" ? "Admingeral" : mode === "jeovashammah" ? "Jeova" : "admin"}
                disabled className="glass border-border/60"
              />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="adminPassword">Senha</Label>
                <div className="relative">
                  <Input
                    id="adminPassword"
                    type={showAdminPassword ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="••••••••"
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    className="glass border-border/60 pr-10"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowAdminPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                    tabIndex={-1}
                  >
                    {showAdminPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              <Button type="submit" disabled={loading} className="w-full bg-gradient-gold text-secondary-foreground shadow-glow h-11">
                {loading ? "Aguarde…"
                : mode === "admingeral" ? "Entrar como Admin Geral"
                : mode === "jeovashammah" ? "Entrar como Jeová Shammah"
                : "Entrar como admin"}
              </Button>
            </form>
          ) : (
            <form className="space-y-4" onSubmit={submit}>
              {mode === "signup" && (
                <>
                  <div className="space-y-1.5">
                    <Label htmlFor="name">Nome completo</Label>
                    <Input
                      id="name"
                      autoComplete="name"
                      placeholder="Como devemos te chamar?"
                      value={form.name}
                      onChange={onChange("name")}
                      className="glass border-border/60"
                      maxLength={120}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Minha comunidade</Label>
                    <div className="grid gap-2">
                      {churches.map((c) => (
                        <label
                          key={c.id}
                          className={`flex items-center gap-3 rounded-xl border px-4 py-3 cursor-pointer transition-colors ${
                            form.churchId === c.id
                              ? "border-secondary/60 bg-secondary/10 text-foreground"
                              : "border-border/50 bg-background/20 text-muted-foreground hover:border-border"
                          }`}
                        >
                          <input
                            type="radio"
                            name="church"
                            value={c.id}
                            checked={form.churchId === c.id}
                            onChange={() => setForm({ ...form, churchId: c.id })}
                            className="accent-secondary h-4 w-4 shrink-0"
                          />
                          <span className="text-sm font-medium">{c.name}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="phone">WhatsApp</Label>
                <Input
                  id="phone"
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="(00) 00000-0000"
                  value={form.phone}
                  onChange={onChange("phone")}
                  className="glass border-border/60"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password">Senha</Label>
                  {mode === "login" && (
                    <button
                      type="button"
                      onClick={() => setForgotOpen(true)}
                      className="text-xs text-muted-foreground hover:text-secondary transition-colors"
                    >
                      Esqueceu a senha?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete={mode === "login" ? "current-password" : "new-password"}
                    placeholder="••••••••"
                    value={form.password}
                    onChange={onChange("password")}
                    className="glass border-border/60 pr-10"
                    required
                    minLength={6}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                    tabIndex={-1}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <Button type="submit" disabled={loading} className="w-full bg-gradient-gold text-secondary-foreground shadow-glow h-11">
                {loading ? "Aguarde…" : mode === "login" ? "Entrar" : "Cadastrar"}
              </Button>
            </form>
          )}

          <p className="text-center text-sm text-muted-foreground mt-6">
            {(mode === "admin" || mode === "admingeral" || mode === "jeovashammah") ? (
              <button onClick={() => setMode("login")} className="text-secondary hover:underline font-medium">
                Voltar ao login normal
              </button>
            ) : (
              <>
                {mode === "login" ? "Ainda não faz parte? " : "Já é intercessor? "}
                <button
                  onClick={() => setMode(mode === "login" ? "signup" : "login")}
                  className="text-secondary hover:underline font-medium"
                >
                  {mode === "login" ? "Cadastre-se" : "Entrar"}
                </button>
              </>
            )}
          </p>
          {mode !== "admin" && mode !== "admingeral" && (
            <p className="text-center text-xs text-muted-foreground mt-3 flex justify-center gap-4">
              <button onClick={() => setMode("admin")} className="hover:text-foreground underline">
                Admin
              </button>
              <button onClick={() => setMode("admingeral")} className="hover:text-foreground underline">
                Admin Geral
              </button>
              <button onClick={() => setMode("jeovashammah")} className="hover:text-foreground underline">
                Jeová Shammah
              </button>
            </p>
          )}
        </div>
        <p className="verse text-center text-xs text-muted-foreground mt-6">
          "Vigiai e orai." — Mateus 26:41
        </p>
      </div>

      <Dialog open={forgotOpen} onOpenChange={(open) => { setForgotOpen(open); if (!open) setForgotPhone(""); }}>
        <DialogContent className="glass border-border/60 max-w-sm">
          <DialogHeader>
            <div className="flex items-center gap-2 mb-1">
              <MessageCircle className="h-5 w-5 text-secondary" />
              <DialogTitle className="font-serif text-xl">Recuperar Senha</DialogTitle>
            </div>
            <DialogDescription className="text-sm text-muted-foreground leading-relaxed">
              Digite seu número de WhatsApp cadastrado. Uma nova senha será enviada para o seu WhatsApp.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={forgotSubmit} className="space-y-4 mt-2">
            <div className="space-y-1.5">
              <Label htmlFor="forgotPhone">Número do WhatsApp</Label>
              <Input
                id="forgotPhone"
                inputMode="tel"
                autoComplete="tel"
                placeholder="Ex: 22999491428"
                value={forgotPhone}
                onChange={(e) => setForgotPhone(e.target.value.replace(/\D/g, ""))}
                className="glass border-border/60"
                maxLength={15}
                required
              />
              <p className="text-xs text-muted-foreground">
                Use apenas números, sem espaços ou caracteres especiais.
              </p>
            </div>
            <Button
              type="submit"
              disabled={forgotLoading}
              className="w-full bg-gradient-gold text-secondary-foreground shadow-glow h-11"
            >
              {forgotLoading ? "Enviando…" : "Enviar nova senha"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Login;
