import { Header } from "@/components/Header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Camera, RefreshCw, Download, LayoutDashboard, Trash2, TriangleAlert } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useUserRole } from "@/hooks/useUserRole";
import { FavoritesSection } from "@/components/bible/FavoritesSection";
import { PartnerInviteSection } from "@/components/PartnerInviteSection";
import { forceAppRefresh } from "@/lib/refresh-app";
import { useInstallPrompt } from "@/hooks/useInstallPrompt";
import { InstallInstructionsDialog } from "@/components/InstallInstructionsDialog";
import { APP_VERSION } from "@/lib/app-version";
import { SUPABASE_URL } from "@/integrations/supabase/client";

interface Church {
  id: string;
  name: string;
  slug: string;
}

interface ProfileRow {
  full_name: string | null;
  avatar_url: string | null;
  phone: string | null;
  church_id: string | null;
}

const Perfil = () => {
  const { user, loading: authLoading } = useAuth();
  const { isAdmin } = useUserRole();
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);

  const [profile, setProfile] = useState<ProfileRow>({ full_name: "", avatar_url: "", phone: "", church_id: null });
  const [churches, setChurches] = useState<Church[]>([]);
  const [email, setEmail] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingEmail, setSavingEmail] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const { canInstall, isStandalone, isIOS, promptInstall } = useInstallPrompt();
  const [showHelp, setShowHelp] = useState(false);

  const handleRefresh = () => {
    if (refreshing) return;
    setRefreshing(true);
    forceAppRefresh();
  };

  const handleInstall = async () => {
    if (canInstall) {
      const outcome = await promptInstall();
      if (outcome === "accepted") toast.success("App instalado!");
    } else {
      setShowHelp(true);
    }
  };

  const [pwd, setPwd] = useState({ next: "", confirm: "" });
  const [savingPwd, setSavingPwd] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    supabase.from("churches").select("id, name, slug").order("name").then(({ data }) => {
      if (data) setChurches(data as Church[]);
    });
  }, []);

  useEffect(() => {
    if (!authLoading && !user) {
      navigate("/login");
      return;
    }
    if (!user) return;
    setEmail(user.email ?? "");
    supabase
      .from("profiles")
      .select("full_name, avatar_url, phone, church_id")
      .eq("id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (data) {
          const d = data as any;
          const digits = (d.phone ?? "").replace(/\D/g, "");
          const looksLikePhone = d.full_name && digits && d.full_name.replace(/\D/g, "") === digits;
          setProfile({ ...d, full_name: looksLikePhone ? "" : d.full_name });
        }
      });
  }, [user, authLoading, navigate]);

  const initials = (profile.full_name ?? user?.email ?? "U")
    .split(/\s+/)
    .map((s) => s[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const saveProfile = async () => {
    if (!user) return;
    setSavingProfile(true);
    try {
      const phone = profile.phone?.replace(/\D/g, "") || null;
      const { error } = await supabase
        .from("profiles")
        .update({ full_name: profile.full_name?.trim() || null, phone, church_id: profile.church_id || null })
        .eq("id", user.id);
      if (error) throw error;
      toast.success("Perfil atualizado");
    } catch (err: any) {
      toast.error(err.message ?? "Erro ao salvar perfil");
    } finally {
      setSavingProfile(false);
    }
  };

  const saveEmail = async () => {
    if (!user) return;
    const trimmed = email.trim().toLowerCase();
    if (!trimmed || !/.+@.+\..+/.test(trimmed)) {
      toast.error("E-mail inválido");
      return;
    }
    if (trimmed === user.email) {
      toast.info("Esse já é o seu e-mail atual");
      return;
    }
    setSavingEmail(true);
    try {
      const { error } = await supabase.auth.updateUser({ email: trimmed });
      if (error) throw error;
      toast.success("Confirme o novo e-mail na sua caixa de entrada para ativar");
    } catch (err: any) {
      toast.error(err.message ?? "Erro ao atualizar e-mail");
    } finally {
      setSavingEmail(false);
    }
  };

  const changePassword = async () => {
    if (pwd.next.length < 6) {
      toast.error("A senha precisa ter pelo menos 6 caracteres");
      return;
    }
    if (pwd.next !== pwd.confirm) {
      toast.error("As senhas não conferem");
      return;
    }
    setSavingPwd(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: pwd.next });
      if (error) throw error;
      setPwd({ next: "", confirm: "" });
      toast.success("Senha alterada com sucesso");
    } catch (err: any) {
      toast.error(err.message ?? "Erro ao trocar senha");
    } finally {
      setSavingPwd(false);
    }
  };

  const deleteAccount = async () => {
    if (!user) return;
    setDeleting(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch(
        `${SUPABASE_URL}/functions/v1/delete-account`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${session?.access_token}`,
            "Content-Type": "application/json",
          },
        }
      );
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? "Erro ao excluir conta");
      }
      await supabase.auth.signOut();
      navigate("/login");
      toast.success("Conta excluída. Até logo.");
    } catch (err: any) {
      toast.error(err.message ?? "Não foi possível excluir a conta");
    } finally {
      setDeleting(false);
      setShowDeleteDialog(false);
    }
  };

  const onPickAvatar = () => fileRef.current?.click();

  const onUploadAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    if (file.size > 4 * 1024 * 1024) {
      toast.error("Imagem deve ter no máximo 4MB");
      return;
    }
    setUploading(true);
    try {
      const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
      const path = `${user.id}/avatar-${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage
        .from("avatars")
        .upload(path, file, { upsert: true, contentType: file.type });
      if (upErr) throw upErr;
      const { data: pub } = supabase.storage.from("avatars").getPublicUrl(path);
      const url = pub.publicUrl;
      const { error: dbErr } = await supabase
        .from("profiles")
        .update({ avatar_url: url })
        .eq("id", user.id);
      if (dbErr) throw dbErr;
      setProfile((p) => ({ ...p, avatar_url: url }));
      toast.success("Foto atualizada");
    } catch (err: any) {
      toast.error(err.message ?? "Não foi possível enviar a foto. Verifique se o bucket 'avatars' existe.");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <div className="min-h-screen">
      <Header />
      <div className="container py-12 max-w-3xl">
        <div className="mb-10">
          <p className="text-xs uppercase tracking-[0.25em] text-secondary mb-2">Sua identidade</p>
          <h1 className="font-serif text-4xl md:text-5xl">Meu perfil</h1>
        </div>

        <div className="glass rounded-2xl p-8 mb-6">
          <div className="flex items-center gap-6">
            <div className="relative">
              <Avatar className="h-24 w-24 border border-border/60">
                <AvatarImage src={profile.avatar_url ?? undefined} />
                <AvatarFallback className="bg-gradient-gold text-secondary-foreground text-xl">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <button
                type="button"
                onClick={onPickAvatar}
                disabled={uploading}
                className="absolute -bottom-1 -right-1 h-9 w-9 rounded-full bg-gradient-gold text-secondary-foreground shadow-glow flex items-center justify-center hover:opacity-90"
                aria-label="Trocar foto"
              >
                <Camera className="h-4 w-4" />
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                hidden
                onChange={onUploadAvatar}
              />
            </div>
            <div>
              <p className="font-serif text-2xl">{profile.full_name || "Intercessor"}</p>
              <p className="text-sm text-muted-foreground">{user?.email}</p>
              <p className="text-[11px] text-muted-foreground mt-1">Versão {APP_VERSION}</p>
              {uploading && <p className="text-xs text-secondary mt-1">Enviando foto…</p>}
            </div>
          </div>
        </div>

        {isAdmin && (
          <div className="glass rounded-2xl p-6 mb-6 flex items-start gap-4 ring-1 ring-secondary/30 shadow-[0_0_24px_-8px_hsl(var(--secondary)/0.45)]">
            <div className="h-11 w-11 rounded-xl bg-gradient-gold text-secondary-foreground flex items-center justify-center shrink-0">
              <LayoutDashboard className="h-5 w-5" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-serif text-lg leading-tight">Painel de Vigília</p>
              <p className="text-sm text-muted-foreground mb-3">
                Sua agenda, sequência e conquistas.
              </p>
              <Button
                onClick={() => navigate("/dashboard")}
                className="bg-gradient-gold text-secondary-foreground shadow-glow"
              >
                <LayoutDashboard className="mr-2 h-4 w-4" />
                Abrir painel
              </Button>
            </div>
          </div>
        )}

        {!isStandalone && (
          <div className="glass rounded-2xl p-6 mb-6 flex items-start gap-4">
            <div className="h-11 w-11 rounded-xl bg-gradient-gold text-secondary-foreground flex items-center justify-center shrink-0">
              <Download className="h-5 w-5" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-serif text-lg leading-tight">Baixar app</p>
              <p className="text-sm text-muted-foreground mb-3">
                Tenha a Torre 24h sempre à mão — instale como app no seu celular.
              </p>
              <Button
                onClick={handleInstall}
                className="bg-gradient-gold text-secondary-foreground shadow-glow"
              >
                <Download className="mr-2 h-4 w-4" />
                {canInstall ? "Baixar app" : isIOS ? "Como instalar no iPhone" : "Ver instruções"}
              </Button>
              <p className="text-xs text-muted-foreground mt-3">Versão {APP_VERSION}</p>
              {!canInstall && !isIOS && (
                <p className="text-xs text-muted-foreground mt-2">
                  Abra este site no Chrome/Edge do Android ou no Safari do iPhone para o botão de instalação aparecer automaticamente.
                </p>
              )}
            </div>
          </div>
        )}
        <InstallInstructionsDialog open={showHelp} onOpenChange={setShowHelp} defaultTab={isIOS ? "ios" : "android"} />

        <PartnerInviteSection />

        <FavoritesSection className="mb-6" />

        <div className="glass rounded-2xl p-8 mb-6 space-y-4">
          <p className="text-xs uppercase tracking-wider text-secondary">Dados</p>
          <div className="space-y-1.5">
            <Label htmlFor="full_name">Nome completo</Label>
            <Input
              id="full_name"
              value={profile.full_name ?? ""}
              onChange={(e) => setProfile({ ...profile, full_name: e.target.value })}
              placeholder="Como devemos te chamar?"
              maxLength={120}
              className="glass border-border/60"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="phone">WhatsApp (para receber lembretes)</Label>
            <Input
              id="phone"
              type="tel"
              value={profile.phone ?? ""}
              onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
              placeholder="5511999999999"
              maxLength={20}
              className="glass border-border/60"
            />
            <p className="text-xs text-muted-foreground">
              Inclua código do país + DDD. Ex: 5511999999999
            </p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="church_id">Minha Igreja</Label>
            <select
              id="church_id"
              value={profile.church_id ?? ""}
              onChange={(e) => setProfile({ ...profile, church_id: e.target.value || null })}
              className="w-full rounded-md border border-border/60 bg-background/40 px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-secondary/40"
            >
              <option value="">Selecione sua igreja…</option>
              {churches.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <Button
            onClick={saveProfile}
            disabled={savingProfile}
            className="bg-gradient-gold text-secondary-foreground shadow-glow"
          >
            {savingProfile ? "Salvando…" : "Salvar perfil"}
          </Button>
        </div>

        <div className="glass rounded-2xl p-8 mb-6 space-y-4">
          <p className="text-xs uppercase tracking-wider text-secondary">E-mail</p>
          <div className="space-y-1.5">
            <Label htmlFor="email">E-mail</Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              maxLength={255}
              className="glass border-border/60"
            />
            <p className="text-xs text-muted-foreground">
              Trocar o e-mail exige confirmação na nova caixa de entrada.
            </p>
          </div>
          <Button
            onClick={saveEmail}
            disabled={savingEmail}
            variant="outline"
          >
            {savingEmail ? "Enviando…" : "Atualizar e-mail"}
          </Button>
        </div>

        <div className="glass rounded-2xl p-8 space-y-4">
          <p className="text-xs uppercase tracking-wider text-secondary">Trocar senha</p>
          <div className="space-y-1.5">
            <Label htmlFor="next">Nova senha</Label>
            <Input
              id="next"
              type="password"
              value={pwd.next}
              onChange={(e) => setPwd({ ...pwd, next: e.target.value })}
              minLength={6}
              className="glass border-border/60"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="confirm">Confirmar nova senha</Label>
            <Input
              id="confirm"
              type="password"
              value={pwd.confirm}
              onChange={(e) => setPwd({ ...pwd, confirm: e.target.value })}
              minLength={6}
              className="glass border-border/60"
            />
          </div>
          <Button
            onClick={changePassword}
            disabled={savingPwd}
            className="bg-gradient-gold text-secondary-foreground shadow-glow"
          >
            {savingPwd ? "Salvando…" : "Trocar senha"}
          </Button>
        </div>

        <div className="glass rounded-2xl p-8 mt-6 space-y-3">
          <p className="text-xs uppercase tracking-wider text-secondary">App</p>
          <p className="text-sm text-muted-foreground">
            Se algo não estiver aparecendo certo ou faltam recursos novos, atualize a versão do app.
          </p>
          <Button
            onClick={handleRefresh}
            disabled={refreshing}
            variant="outline"
          >
            <RefreshCw className={`mr-2 h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
            {refreshing ? "Atualizando…" : "Atualizar versão do app"}
          </Button>

        </div>

        {/* Zona de Perigo */}
        <div className="rounded-2xl p-8 mt-6 space-y-4 border border-destructive/30 bg-destructive/5">
          <div className="flex items-center gap-2">
            <TriangleAlert className="h-4 w-4 text-destructive" />
            <p className="text-xs uppercase tracking-wider text-destructive">Zona de perigo</p>
          </div>
          <p className="text-sm text-muted-foreground">
            Excluir sua conta remove permanentemente todos os seus dados — turnos, orações, pedidos e histórico. Essa ação não pode ser desfeita.
          </p>
          <Button
            variant="outline"
            onClick={() => { setDeleteConfirm(""); setShowDeleteDialog(true); }}
            className="border-destructive/50 text-destructive hover:bg-destructive/10 hover:text-destructive"
          >
            <Trash2 className="mr-2 h-4 w-4" />
            Excluir minha conta
          </Button>
        </div>
      </div>

      {/* Dialog de confirmação */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent className="glass border-destructive/30 max-w-sm">
          <AlertDialogHeader>
            <div className="h-12 w-12 rounded-full bg-destructive/15 flex items-center justify-center mb-2">
              <Trash2 className="h-5 w-5 text-destructive" />
            </div>
            <AlertDialogTitle className="font-serif text-2xl">Excluir conta</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-4 mt-1">
                <p className="text-sm text-muted-foreground">
                  Todos os seus dados serão apagados permanentemente. Você perderá sua sequência, histórico de orações, pedidos e conquistas.
                </p>
                <div className="space-y-1.5">
                  <Label htmlFor="delete-confirm" className="text-xs text-muted-foreground">
                    Digite <span className="font-semibold text-destructive">EXCLUIR</span> para confirmar
                  </Label>
                  <Input
                    id="delete-confirm"
                    value={deleteConfirm}
                    onChange={(e) => setDeleteConfirm(e.target.value)}
                    placeholder="EXCLUIR"
                    className="glass border-destructive/30 focus-visible:ring-destructive/50"
                    autoComplete="off"
                  />
                </div>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex gap-2 mt-2">
            <AlertDialogCancel
              onClick={() => setShowDeleteDialog(false)}
              className="flex-1"
            >
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={deleteAccount}
              disabled={deleteConfirm !== "EXCLUIR" || deleting}
              className="flex-1 bg-destructive text-destructive-foreground hover:bg-destructive/90 disabled:opacity-40"
            >
              {deleting ? "Excluindo…" : "Excluir definitivamente"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default Perfil;
