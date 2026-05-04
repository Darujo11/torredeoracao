import { Header } from "@/components/Header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Flame } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

const Login = () => {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ name: "", phone: "", email: "", password: "", accept: false });

  const onChange = (k: string) => (e: any) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (mode === "signup") {
        if (!form.accept) { toast.error("É necessário aceitar o termo de compromisso."); return; }
        const { error } = await supabase.auth.signUp({
          email: form.email,
          password: form.password,
          options: {
            emailRedirectTo: `${window.location.origin}/dashboard`,
            data: { full_name: form.name, phone: form.phone },
          },
        });
        if (error) throw error;
        toast.success("Cadastro realizado! Confirme seu e-mail (se exigido) e faça login.");
        setMode("login");
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: form.email,
          password: form.password,
        });
        if (error) throw error;
        toast.success("Bem-vindo de volta à Torre!");
        navigate("/dashboard");
      }
    } catch (err: any) {
      toast.error(err.message ?? "Erro inesperado");
    } finally {
      setLoading(false);
    }
  };

  const google = async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/dashboard` },
    });
    if (error) toast.error(error.message);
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
            {mode === "login" ? "Bem-vindo de volta" : "Faça parte da Torre"}
          </h1>
          <p className="text-sm text-muted-foreground text-center mb-6">
            {mode === "login" ? "Entre para continuar sua vigília" : "Una-se à corrente de oração"}
          </p>

          <form className="space-y-4" onSubmit={submit}>
            {mode === "signup" && (
              <>
                <Field id="name" label="Nome completo" placeholder="Seu nome" value={form.name} onChange={onChange("name")} />
                <Field id="phone" label="WhatsApp" placeholder="(00) 00000-0000" value={form.phone} onChange={onChange("phone")} />
              </>
            )}
            <Field id="email" type="email" label="E-mail" placeholder="seu@email.com" value={form.email} onChange={onChange("email")} required />
            <Field id="password" type="password" label="Senha" placeholder="••••••••" value={form.password} onChange={onChange("password")} required />

            {mode === "signup" && (
              <label className="flex items-start gap-2 text-sm text-muted-foreground">
                <Checkbox className="mt-0.5" checked={form.accept} onCheckedChange={(v) => setForm({ ...form, accept: !!v })} />
                <span>Aceito o termo de compromisso espiritual e a política de privacidade.</span>
              </label>
            )}

            <Button type="submit" disabled={loading} className="w-full bg-gradient-gold text-secondary-foreground shadow-glow h-11">
              {loading ? "Aguarde…" : mode === "login" ? "Entrar" : "Cadastrar"}
            </Button>

            <Button onClick={google} variant="outline" type="button" className="w-full glass border-secondary/30">
              Continuar com Google
            </Button>
          </form>

          <p className="text-center text-sm text-muted-foreground mt-6">
            {mode === "login" ? "Ainda não faz parte? " : "Já é intercessor? "}
            <button
              onClick={() => setMode(mode === "login" ? "signup" : "login")}
              className="text-secondary hover:underline font-medium"
            >
              {mode === "login" ? "Cadastre-se" : "Entrar"}
            </button>
          </p>
        </div>
        <p className="verse text-center text-xs text-muted-foreground mt-6">
          "Vigiai e orai." — Mateus 26:41
        </p>
      </div>
    </div>
  );
};

const Field = ({ id, label, ...props }: any) => (
  <div className="space-y-1.5">
    <Label htmlFor={id}>{label}</Label>
    <Input id={id} className="glass border-border/60" {...props} />
  </div>
);

export default Login;
