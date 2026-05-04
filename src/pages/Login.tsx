import { Header } from "@/components/Header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Flame } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";

const Login = () => {
  const [mode, setMode] = useState<"login" | "signup">("login");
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

          <form className="space-y-4" onSubmit={(e) => e.preventDefault()}>
            {mode === "signup" && (
              <>
                <Field id="name" label="Nome completo" placeholder="Seu nome" />
                <Field id="phone" label="WhatsApp" placeholder="(00) 00000-0000" />
              </>
            )}
            <Field id="email" type="email" label="E-mail" placeholder="seu@email.com" />
            <Field id="password" type="password" label="Senha" placeholder="••••••••" />

            {mode === "signup" && (
              <label className="flex items-start gap-2 text-sm text-muted-foreground">
                <Checkbox className="mt-0.5" />
                <span>Aceito o termo de compromisso espiritual e a política de privacidade.</span>
              </label>
            )}

            <Button className="w-full bg-gradient-gold text-secondary-foreground shadow-glow h-11">
              {mode === "login" ? "Entrar" : "Cadastrar"}
            </Button>

            <Button variant="outline" type="button" className="w-full glass border-secondary/30">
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
