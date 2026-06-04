// CRUD do mural de avisos (apenas admin).
import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { Megaphone, Pencil, Trash2, Save, X, Eraser } from "lucide-react";

interface Announcement {
  id: string;
  title: string | null;
  message: string;
  active: boolean;
  created_at: string;
  updated_at: string;
}

const messageSchema = z.string().trim().min(1, "Escreva uma mensagem").max(3000, "Máximo 3000 caracteres");
const titleSchema = z.string().trim().max(80, "Título muito longo (máx. 80)").optional();

export const AnnouncementManager = () => {
  const { user } = useAuth();
  const [items, setItems] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [draftTitle, setDraftTitle] = useState("");
  const [draft, setDraft] = useState("");
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editText, setEditText] = useState("");
  const itemRefs = useRef<Record<string, HTMLLIElement | null>>({});

  const load = async () => {
    const { data, error } = await supabase
      .from("admin_announcements" as any)
      .select("id, title, message, active, created_at, updated_at")
      .order("created_at", { ascending: false });
    if (error) console.warn(error);
    setItems(((data as any) ?? []) as Announcement[]);
    setLoading(false);
  };

  useEffect(() => {
    load();
    const ch = supabase
      .channel("admin-announcements-manager")
      .on("postgres_changes", { event: "*", schema: "public", table: "admin_announcements" }, () => load())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, []);

  const create = async () => {
    if (!user) return;
    const parsedMsg = messageSchema.safeParse(draft);
    if (!parsedMsg.success) { toast.error(parsedMsg.error.issues[0].message); return; }
    const parsedTitle = titleSchema.safeParse(draftTitle);
    if (!parsedTitle.success) { toast.error(parsedTitle.error.issues[0].message); return; }
    setCreating(true);
    const { error } = await supabase.from("admin_announcements" as any).insert({
      title: parsedTitle.data?.trim() || null,
      message: parsedMsg.data,
      author_id: user.id,
      active: true,
    } as any);
    setCreating(false);
    if (error) { toast.error(error.message); return; }
    setDraft("");
    setDraftTitle("");
    toast.success("Aviso publicado para todos.");
  };

  const toggleActive = async (a: Announcement) => {
    const { error } = await supabase
      .from("admin_announcements" as any)
      .update({ active: !a.active, updated_at: new Date().toISOString() } as any)
      .eq("id", a.id);
    if (error) toast.error(error.message);
  };

  const saveEdit = async (a: Announcement) => {
    const parsedMsg = messageSchema.safeParse(editText);
    if (!parsedMsg.success) { toast.error(parsedMsg.error.issues[0].message); return; }
    const parsedTitle = titleSchema.safeParse(editTitle);
    if (!parsedTitle.success) { toast.error(parsedTitle.error.issues[0].message); return; }
    const { error } = await supabase
      .from("admin_announcements" as any)
      .update({
        title: parsedTitle.data?.trim() || null,
        message: parsedMsg.data,
        updated_at: new Date().toISOString(),
      } as any)
      .eq("id", a.id);
    if (error) { toast.error(error.message); return; }
    setEditingId(null);
    toast.success("Aviso atualizado.");
  };

  const remove = async (a: Announcement) => {
    if (!confirm("Apagar este aviso?")) return;
    const { error } = await supabase.from("admin_announcements" as any).delete().eq("id", a.id);
    if (error) { toast.error(error.message); return; }
    toast.success("Aviso apagado.");
  };

  const removeAll = async () => {
    if (!confirm("Apagar TODOS os avisos do mural? Esta ação não pode ser desfeita.")) return;
    const { error } = await supabase.from("admin_announcements" as any).delete().neq("id", "00000000-0000-0000-0000-000000000000");
    if (error) { toast.error(error.message); return; }
    toast.success("Mural limpo. Nenhum aviso visível para os usuários.");
  };

  return (
    <div className="glass rounded-2xl p-6">
      <div className="flex items-center justify-between gap-3 mb-4">
        <h2 className="font-serif text-2xl flex items-center gap-2">
          <Megaphone className="h-5 w-5 text-secondary" /> Mural de avisos (global)
        </h2>
        {items.length > 0 && (
          <Button size="sm" variant="destructive" onClick={removeAll} className="shrink-0">
            <Eraser className="mr-1.5 h-3.5 w-3.5" /> Limpar mural
          </Button>
        )}
      </div>
      <p className="text-xs text-muted-foreground mb-3">
        Publicações ficam visíveis no topo de todas as páginas para qualquer visitante.
      </p>

      <div className="space-y-2 mb-6">
        <Input
          value={draftTitle}
          onChange={(e) => setDraftTitle(e.target.value)}
          placeholder="Título do aviso (opcional). Ex: Vigília de sexta"
          maxLength={80}
          className="bg-background/40"
        />
        <Textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Ex: Essa semana vamos orar pelo irmão Fulano e sua família."
          maxLength={3000}
          rows={5}
          className="bg-background/40"
        />
        <div className="flex items-center justify-between">
          <span className="text-xs text-muted-foreground">{draft.length}/3000</span>
          <Button
            onClick={create}
            disabled={creating || !draft.trim()}
            className="bg-gradient-gold text-secondary-foreground shadow-glow"
          >
            <Megaphone className="mr-2 h-4 w-4" />
            {creating ? "Publicando…" : "Publicar aviso"}
          </Button>
        </div>
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground">Carregando…</p>
      ) : items.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhum aviso ainda.</p>
      ) : (
        <ul className="space-y-3">
          {items.map((a) => {
            const setLiRef = (el: HTMLLIElement | null) => { itemRefs.current[a.id] = el; };
            const keepInView = (id: string) => {
              requestAnimationFrame(() => {
                itemRefs.current[id]?.scrollIntoView({ block: "nearest", behavior: "smooth" });
              });
            };
            return (
            <li key={a.id} ref={setLiRef} className="rounded-lg border border-border/60 p-4">
              <div className="flex items-baseline justify-between gap-3 mb-2">
                <span className="text-xs text-muted-foreground">
                  {new Date(a.created_at).toLocaleString()}
                  {a.updated_at !== a.created_at && " (editado)"}
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">{a.active ? "Ativo" : "Oculto"}</span>
                  <Switch checked={a.active} onCheckedChange={() => toggleActive(a)} />
                </div>
              </div>

              {editingId === a.id ? (
                <div className="space-y-2">
                  <Input
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    placeholder="Título (opcional)"
                    maxLength={80}
                    className="bg-background/40"
                  />
                  <Textarea
                    value={editText}
                    onChange={(e) => setEditText(e.target.value)}
                    maxLength={3000}
                    rows={5}
                    className="bg-background/40"
                  />
                  <div className="flex gap-2">
                    <Button size="sm" onClick={() => saveEdit(a)}>
                      <Save className="mr-1.5 h-3.5 w-3.5" /> Salvar
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => { setEditingId(null); keepInView(a.id); }}
                    >
                      <X className="mr-1.5 h-3.5 w-3.5" /> Cancelar
                    </Button>
                  </div>
                </div>
              ) : (
                <>
                  {a.title && (
                    <p className="text-xs uppercase tracking-wider text-secondary font-semibold mb-1">
                      {a.title}
                    </p>
                  )}
                  <p className="text-sm whitespace-pre-line mb-3">{a.message}</p>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setEditingId(a.id);
                        setEditTitle(a.title ?? "");
                        setEditText(a.message);
                        keepInView(a.id);
                      }}
                    >
                      <Pencil className="mr-1.5 h-3.5 w-3.5" /> Editar
                    </Button>
                    <Button size="sm" variant="destructive" onClick={() => remove(a)}>
                      <Trash2 className="mr-1.5 h-3.5 w-3.5" /> Apagar
                    </Button>
                  </div>
                </>
              )}
            </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
