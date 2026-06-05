import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft, Building2, Copy, ExternalLink, FileText, Loader2, Plus, Trash2, Upload,
} from "lucide-react";
import { toast } from "sonner";
import { Header } from "@/components/Header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL ?? "https://jsecszctqyneehonquia.supabase.co";

interface Document {
  id: string;
  title: string;
  description: string | null;
  drive_link: string;
  file_name: string;
  mime_type: string | null;
  size_bytes: number | null;
  church_id: string | null;
  uploaded_by: string;
  created_at: string;
}

interface Church {
  id: string;
  name: string;
  short_name: string | null;
}

function formatBytes(n: number | null): string {
  if (!n) return "—";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

function mimeLabel(t: string | null): string {
  if (!t) return "Arquivo";
  if (t === "application/pdf") return "PDF";
  if (t.includes("wordprocessingml") || t === "application/msword") return "Word";
  return "Arquivo";
}

const AdminDocumentos = () => {
  const { user } = useAuth();
  const [docs, setDocs] = useState<Document[]>([]);
  const [churches, setChurches] = useState<Church[]>([]);
  const [leaderChurchId, setLeaderChurchId] = useState<string | null>(null);
  const [leaderChurchName, setLeaderChurchName] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [selectedChurchId, setSelectedChurchId] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const loadData = async () => {
    setLoading(true);
    const [docsRes, churchesRes] = await Promise.all([
      supabase.from("documents").select("*").order("created_at", { ascending: false }),
      supabase.from("churches").select("id, name, short_name").order("name"),
    ]);
    if (docsRes.data) setDocs(docsRes.data as Document[]);
    if (churchesRes.data) setChurches(churchesRes.data as Church[]);
    setLoading(false);
  };

  // Detecta se o usuário é líder de alguma igreja
  useEffect(() => {
    if (!user) return;
    supabase
      .from("user_roles")
      .select("church_id, churches(id, name, short_name)")
      .eq("user_id", user.id)
      .eq("role", "leader")
      .maybeSingle()
      .then(({ data }) => {
        if (data?.church_id) {
          setLeaderChurchId(data.church_id);
          const ch = (data as any).churches;
          setLeaderChurchName(ch?.short_name ?? ch?.name ?? null);
        }
      });
  }, [user]);

  useEffect(() => { loadData(); }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] ?? null;
    setFile(f);
    if (f && !title) setTitle(f.name.replace(/\.[^.]+$/, ""));
  };

  const upload = async () => {
    if (!file) { toast.error("Selecione um arquivo"); return; }
    if (!title.trim()) { toast.error("Informe um título"); return; }
    const churchId = leaderChurchId ?? selectedChurchId;
    if (!leaderChurchId && !selectedChurchId) {
      toast.error("Selecione a igreja de destino"); return;
    }

    setUploading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const form = new FormData();
      form.append("file", file);
      form.append("title", title.trim());
      if (description.trim()) form.append("description", description.trim());
      if (churchId) form.append("church_id", churchId);

      const res = await fetch(`${SUPABASE_URL}/functions/v1/google-drive-upload`, {
        method: "POST",
        headers: { Authorization: `Bearer ${session?.access_token ?? ""}` },
        body: form,
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Erro ao enviar");

      toast.success("Documento enviado ao Google Drive!");
      setTitle("");
      setDescription("");
      setFile(null);
      setSelectedChurchId("");
      if (fileRef.current) fileRef.current.value = "";
      loadData();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Erro ao enviar");
    } finally {
      setUploading(false);
    }
  };

  const deleteDoc = async (doc: Document) => {
    setDeleting(doc.id);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch(
        `${SUPABASE_URL}/functions/v1/google-drive-upload?id=${doc.id}`,
        { method: "DELETE", headers: { Authorization: `Bearer ${session?.access_token ?? ""}` } },
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Erro ao deletar");
      toast.success("Documento removido");
      loadData();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Erro ao remover");
    } finally {
      setDeleting(null);
    }
  };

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
          <p className="text-xs uppercase tracking-[0.25em] text-secondary mb-2">Compartilhamento</p>
          <h1 className="font-serif text-4xl md:text-5xl">Documentos</h1>
          <p className="text-muted-foreground mt-2">
            Envie PDFs ou documentos Word para o Google Drive e compartilhe com a comunidade.
          </p>
        </div>

        {/* ── Upload ─────────────────────────────────────────────────────── */}
        <div className="glass rounded-2xl p-8 mb-6 space-y-4">
          <div className="flex items-center gap-3 mb-2">
            <div className="h-10 w-10 rounded-xl bg-secondary/15 border border-secondary/30 flex items-center justify-center shrink-0">
              <Upload className="h-5 w-5 text-secondary" />
            </div>
            <div>
              <p className="font-serif text-xl">Enviar documento</p>
              <p className="text-sm text-muted-foreground">PDF, DOC ou DOCX. Máximo 10 MB.</p>
            </div>
          </div>

          {/* Igreja de destino */}
          {leaderChurchId ? (
            <div className="space-y-1.5">
              <Label>Alvo de Oração</Label>
              <div className="flex items-center gap-3 rounded-xl border border-secondary/40 bg-secondary/10 px-4 py-3">
                <div className="h-8 w-8 rounded-lg bg-secondary/20 border border-secondary/30 flex items-center justify-center shrink-0">
                  <Building2 className="h-4 w-4 text-secondary" />
                </div>
                <span className="text-sm font-medium">{leaderChurchName}</span>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <Label>Igreja de destino</Label>
              <div className="grid gap-2">
                {churches.map((c) => {
                  const active = selectedChurchId === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSelectedChurchId(c.id)}
                      className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-left transition-all ${
                        active
                          ? "border-secondary/60 bg-secondary/10 shadow-glow"
                          : "border-border/50 bg-background/20 hover:border-secondary/30 hover:bg-secondary/5"
                      }`}
                    >
                      <div className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 border transition-colors ${
                        active
                          ? "bg-secondary/25 border-secondary/50"
                          : "bg-background/40 border-border/40"
                      }`}>
                        <Building2 className={`h-4 w-4 transition-colors ${active ? "text-secondary" : "text-muted-foreground"}`} />
                      </div>
                      <span className={`text-sm font-medium transition-colors ${active ? "text-foreground" : "text-muted-foreground"}`}>
                        {c.short_name ?? c.name}
                      </span>
                      {active && (
                        <div className="ml-auto h-2 w-2 rounded-full bg-secondary shadow-glow shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <Label>Arquivo</Label>
            <input
              ref={fileRef}
              type="file"
              accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              onChange={handleFileChange}
              className="w-full rounded-md border border-border/60 bg-background/40 px-3 py-2 text-sm text-foreground
                file:mr-4 file:py-1 file:px-3 file:rounded-md file:border-0
                file:bg-secondary/20 file:text-sm file:text-foreground
                hover:file:bg-secondary/30 cursor-pointer transition-colors"
            />
            {file && <p className="text-xs text-muted-foreground">{file.name} · {formatBytes(file.size)}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="doc_title">Título</Label>
            <Input
              id="doc_title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex: Alvo de Oração — Junho 2026"
              className="glass border-border/60"
              maxLength={120}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="doc_desc">
              Descrição <span className="text-muted-foreground font-normal">(opcional)</span>
            </Label>
            <Input
              id="doc_desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Breve descrição do conteúdo"
              className="glass border-border/60"
              maxLength={200}
            />
          </div>

          <Button
            onClick={upload}
            disabled={uploading || !file}
            className="bg-gradient-gold text-secondary-foreground shadow-glow"
          >
            {uploading
              ? <><Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />Enviando…</>
              : <><Plus className="mr-2 h-3.5 w-3.5" />Enviar Alvo de Oração</>}
          </Button>
        </div>

        {/* ── Lista ──────────────────────────────────────────────────────── */}
        <div className="glass rounded-2xl p-8 space-y-4">
          <div className="flex items-center gap-3 mb-2">
            <div className="h-10 w-10 rounded-xl bg-secondary/15 border border-secondary/30 flex items-center justify-center shrink-0">
              <FileText className="h-5 w-5 text-secondary" />
            </div>
            <div>
              <p className="font-serif text-xl">Documentos publicados</p>
              <p className="text-sm text-muted-foreground">
                "Copiar link" gera um link do Google Drive pronto para compartilhar.
              </p>
            </div>
          </div>

          {loading ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground py-2">
              <Loader2 className="h-4 w-4 animate-spin" /> Carregando…
            </div>
          ) : docs.length === 0 ? (
            <p className="text-sm text-muted-foreground py-2">Nenhum documento publicado ainda.</p>
          ) : (
            <div className="rounded-xl border border-border/60 divide-y divide-border/40 overflow-hidden">
              {docs.map((doc) => {
                const church = churches.find((c) => c.id === doc.church_id);
                return (
                  <div key={doc.id} className="flex items-start gap-3 px-4 py-4">
                    <div className="h-9 w-9 rounded-lg bg-secondary/10 border border-secondary/20 flex items-center justify-center shrink-0 mt-0.5">
                      <FileText className="h-4 w-4 text-secondary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium leading-snug">{doc.title}</p>
                      {doc.description && (
                        <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">{doc.description}</p>
                      )}
                      <div className="flex flex-wrap items-center gap-2 mt-1.5">
                        {church && (
                          <span className="text-xs text-secondary/80 bg-secondary/10 rounded px-1.5 py-0.5">
                            {church.short_name ?? church.name}
                          </span>
                        )}
                        <span className="text-xs text-muted-foreground">{mimeLabel(doc.mime_type)}</span>
                        <span className="text-xs text-muted-foreground">{formatBytes(doc.size_bytes)}</span>
                        <span className="text-xs text-muted-foreground">
                          {new Date(doc.created_at).toLocaleDateString("pt-BR")}
                        </span>
                      </div>
                    </div>
                    <div className="flex gap-1.5 shrink-0">
                      <Button size="sm" variant="outline" className="h-8 px-2.5"
                        onClick={() => { navigator.clipboard.writeText(doc.drive_link); toast.success("Link copiado!"); }}
                        title="Copiar link">
                        <Copy className="h-3.5 w-3.5" />
                      </Button>
                      <Button size="sm" variant="outline" className="h-8 px-2.5" asChild title="Abrir no Drive">
                        <a href={doc.drive_link} target="_blank" rel="noopener noreferrer">
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      </Button>
                      {doc.uploaded_by === user?.id && (
                        <Button size="sm" variant="outline"
                          className="h-8 px-2.5 hover:border-destructive/60 hover:text-destructive"
                          disabled={deleting === doc.id} onClick={() => deleteDoc(doc)} title="Remover">
                          {deleting === doc.id
                            ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            : <Trash2 className="h-3.5 w-3.5" />}
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AdminDocumentos;
