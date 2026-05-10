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
import { Camera, Star, ExternalLink, Trash2, BookOpen } from "lucide-react";
import { Link } from "react-router-dom";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useFavorites } from "@/lib/bible/use-favorites";
import { PartnerInviteSection } from "@/components/PartnerInviteSection";

interface ProfileRow {
  full_name: string | null;
  avatar_url: string | null;
  phone: string | null;
}

const Perfil = () => {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);

  const [profile, setProfile] = useState<ProfileRow>({ full_name: "", avatar_url: "", phone: "" });
  const [email, setEmail] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingEmail, setSavingEmail] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [pwd, setPwd] = useState({ next: "", confirm: "" });
  const [savingPwd, setSavingPwd] = useState(false);

  useEffect(() => {
    if (!authLoading && !user) {
      navigate("/login");
      return;
    }
    if (!user) return;
    setEmail(user.email ?? "");
    supabase
      .from("profiles")
      .select("full_name, avatar_url, phone")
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
      const { error } = await supabase
        .from("profiles")
        .update({ full_name: profile.full_name?.trim() || null })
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
              {uploading && <p className="text-xs text-secondary mt-1">Enviando foto…</p>}
            </div>
          </div>
        </div>

        <PartnerInviteSection />

        <FavoritesSection />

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
          {profile.phone && (
            <div className="space-y-1.5">
              <Label>WhatsApp</Label>
              <Input value={profile.phone} disabled className="glass border-border/60 opacity-70" />
            </div>
          )}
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
      </div>
    </div>
  );
};

const VERSION_LABEL: Record<string, string> = { nvi: "NVI", acf: "ACF", aa: "ARA" };

const FavoritesSection = () => {
  const { favorites, loading, remove } = useFavorites();
  const verses = favorites.filter((f) => f.kind === "verse");
  const chapters = favorites.filter((f) => f.kind === "chapter");

  return (
    <div className="glass rounded-2xl p-8 mb-6 space-y-4">
      <div className="flex items-center gap-2">
        <Star className="h-4 w-4 text-secondary fill-secondary" />
        <p className="text-xs uppercase tracking-wider text-secondary">Meus favoritos</p>
      </div>

      <Tabs defaultValue="verses">
        <TabsList>
          <TabsTrigger value="verses">Versículos {verses.length > 0 && `(${verses.length})`}</TabsTrigger>
          <TabsTrigger value="chapters">Capítulos {chapters.length > 0 && `(${chapters.length})`}</TabsTrigger>
        </TabsList>

        <TabsContent value="verses" className="mt-4 space-y-3">
          {loading && <p className="text-sm text-muted-foreground">Carregando…</p>}
          {!loading && verses.length === 0 && (
            <EmptyState text="Nenhum versículo salvo. Toque na ⭐ ao ler a Bíblia." />
          )}
          {verses.map((f) => (
            <div key={f.id} className="rounded-lg border border-border/40 p-3 bg-background/30">
              <div className="flex items-start justify-between gap-2 mb-1">
                <p className="text-sm font-medium">
                  {f.book_name} {f.chapter}:{f.number}{" "}
                  <span className="text-[10px] text-muted-foreground/80">· {VERSION_LABEL[f.version] ?? f.version.toUpperCase()}</span>
                </p>
                <div className="flex items-center gap-1 shrink-0">
                  <Button asChild variant="ghost" size="sm" className="h-7 px-2" aria-label="Abrir">
                    <Link to={`/biblia?livro=${f.abbrev}&cap=${f.chapter}#v${f.number}`}>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Link>
                  </Button>
                  <Button
                    variant="ghost" size="sm" className="h-7 px-2 text-muted-foreground hover:text-destructive"
                    onClick={() => remove(f.id)}
                    aria-label="Remover"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
              {f.text_snippet && (
                <p className="text-sm text-foreground/80 italic font-serif line-clamp-2">"{f.text_snippet}"</p>
              )}
            </div>
          ))}
        </TabsContent>

        <TabsContent value="chapters" className="mt-4 space-y-3">
          {loading && <p className="text-sm text-muted-foreground">Carregando…</p>}
          {!loading && chapters.length === 0 && (
            <EmptyState text="Nenhum capítulo salvo. Toque na ⭐ no topo do capítulo." />
          )}
          {chapters.map((f) => (
            <div key={f.id} className="rounded-lg border border-border/40 p-3 bg-background/30 flex items-center justify-between gap-2">
              <p className="text-sm font-medium">
                {f.book_name} {f.chapter}{" "}
                <span className="text-[10px] text-muted-foreground/80">· {VERSION_LABEL[f.version] ?? f.version.toUpperCase()}</span>
              </p>
              <div className="flex items-center gap-1 shrink-0">
                <Button asChild variant="ghost" size="sm" className="h-7 px-2" aria-label="Abrir">
                  <Link to={`/biblia?livro=${f.abbrev}&cap=${f.chapter}`}>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                </Button>
                <Button
                  variant="ghost" size="sm" className="h-7 px-2 text-muted-foreground hover:text-destructive"
                  onClick={() => remove(f.id)}
                  aria-label="Remover"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </TabsContent>
      </Tabs>
    </div>
  );
};

const EmptyState = ({ text }: { text: string }) => (
  <div className="text-center py-6 text-muted-foreground">
    <BookOpen className="h-6 w-6 mx-auto mb-2 opacity-60" />
    <p className="text-sm">{text}</p>
  </div>
);

export default Perfil;
