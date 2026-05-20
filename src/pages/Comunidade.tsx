import { Header } from "@/components/Header";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useEffect, useMemo, useState, useCallback } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useUserRole } from "@/hooks/useUserRole";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { Heart, MessageCircle, MoreHorizontal, Flag, Trash2, Send } from "lucide-react";
import {
  COMMUNITY_CATEGORIES,
  CommunityCategory,
  CommunityComment,
  CommunityPost,
  createComment,
  createCommunityPost,
  fetchCommunityPosts,
  fetchPostComments,
  reportContent,
  softDelete,
  timeAgo,
  toggleLike,
} from "@/lib/community-data";
import { z } from "zod";

const FILTERS = ["Todos", ...COMMUNITY_CATEGORIES] as const;
type Sort = "recentes" | "curtidos";

const postSchema = z.object({
  content: z.string().trim().min(1, "Escreva algo").max(2000, "Máximo 2000 caracteres"),
  category: z.enum(COMMUNITY_CATEGORIES as unknown as [string, ...string[]]),
});
const commentSchema = z.string().trim().min(1).max(1000);
const reasonSchema = z.string().trim().min(3, "Descreva o motivo").max(300);

const CATEGORY_STYLES: Record<CommunityCategory, string> = {
  Testemunho: "bg-emerald-500/10 text-emerald-400 border-emerald-500/30",
  "Reflexão": "bg-violet-500/10 text-violet-300 border-violet-500/30",
  Aviso: "bg-red-500/10 text-red-400 border-red-500/30",
  "Versículo": "bg-secondary/10 text-secondary border-secondary/30",
  "Gratidão": "bg-pink-500/10 text-pink-300 border-pink-500/30",
  Outro: "bg-muted/30 text-muted-foreground border-border/60",
};

const Comunidade = () => {
  const { user } = useAuth();
  const { isAdmin } = useUserRole();
  const navigate = useNavigate();
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("Todos");
  const [sort, setSort] = useState<Sort>("recentes");
  const [draft, setDraft] = useState({
    content: "",
    category: "Reflexão" as CommunityCategory,
    isAnonymous: false,
  });

  const load = useCallback(async () => {
    try {
      setPosts(await fetchCommunityPosts(user?.id ?? null));
    } catch (e: any) {
      toast.error(e?.message ?? "Erro ao carregar");
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    load();
  }, [load]);

  // realtime
  useEffect(() => {
    const ch = supabase
      .channel("community-feed")
      .on("postgres_changes", { event: "*", schema: "public", table: "community_posts" }, () => load())
      .on("postgres_changes", { event: "*", schema: "public", table: "community_likes" }, () => load())
      .on("postgres_changes", { event: "*", schema: "public", table: "community_comments" }, () => load())
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [load]);

  const visible = useMemo(() => {
    let l = filter === "Todos" ? posts : posts.filter((p) => p.category === filter);
    if (sort === "curtidos") l = [...l].sort((a, b) => b.likes - a.likes);
    return l;
  }, [posts, filter, sort]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      navigate("/login");
      return;
    }
    const parsed = postSchema.safeParse(draft);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0].message);
      return;
    }
    try {
      await createCommunityPost({
        userId: user.id,
        content: draft.content,
        category: draft.category,
        isAnonymous: draft.isAnonymous,
      });
      toast.success("Publicado!");
      setDraft({ content: "", category: draft.category, isAnonymous: false });
      load();
    } catch (e: any) {
      toast.error(e?.message ?? "Erro ao publicar");
    }
  };

  const onLike = async (post: CommunityPost) => {
    if (!user) {
      navigate("/login");
      return;
    }
    setPosts((prev) =>
      prev.map((p) =>
        p.id === post.id
          ? { ...p, likedByMe: !p.likedByMe, likes: p.likes + (p.likedByMe ? -1 : 1) }
          : p,
      ),
    );
    try {
      await toggleLike({
        userId: user.id,
        targetType: "post",
        targetId: post.id,
        liked: post.likedByMe,
      });
    } catch (e: any) {
      toast.error("Erro ao curtir");
      load();
    }
  };

  const onDelete = async (post: CommunityPost) => {
    if (!confirm("Apagar esta publicação?")) return;
    try {
      await softDelete({ table: "community_posts", id: post.id });
      toast.success("Publicação removida");
      load();
    } catch (e: any) {
      toast.error(e?.message ?? "Erro ao apagar");
    }
  };

  return (
    <div className="min-h-screen">
      <Header />
      <div className="container py-12 max-w-5xl">
        <div className="text-center mb-8">
          <p className="text-xs uppercase tracking-[0.25em] text-secondary mb-2">Comunidade</p>
          <h1 className="font-serif text-4xl md:text-5xl mb-3">Mural dos intercessores</h1>
          <p className="verse text-muted-foreground">
            "E perseveravam na doutrina dos apóstolos, e na comunhão." — Atos 2:42
          </p>
        </div>

        {/* Compose box — full width */}
        {user ? (
          <form onSubmit={submit} className="glass rounded-2xl p-5 mb-8 space-y-3">
            <Textarea
              value={draft.content}
              onChange={(e) => setDraft({ ...draft, content: e.target.value })}
              placeholder="Compartilhe um testemunho, reflexão ou aviso com a comunidade…"
              rows={3}
              maxLength={2000}
              className="bg-background/40 resize-none"
            />
            <div className="flex flex-wrap items-center gap-3">
              <Select
                value={draft.category}
                onValueChange={(v: any) => setDraft({ ...draft, category: v })}
              >
                <SelectTrigger className="w-[180px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {COMMUNITY_CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <label className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={draft.isAnonymous}
                  onCheckedChange={(v) => setDraft({ ...draft, isAnonymous: !!v })}
                />
                Anônimo
              </label>
              <Button
                type="submit"
                className="ml-auto bg-gradient-gold text-secondary-foreground shadow-glow"
              >
                <Send className="h-4 w-4 mr-1.5" /> Publicar
              </Button>
            </div>
          </form>
        ) : (
          <div className="glass rounded-2xl p-5 mb-8 text-center text-sm text-muted-foreground">
            <button onClick={() => navigate("/login")} className="text-secondary underline">
              Entre
            </button>{" "}
            para publicar, comentar e curtir.
          </div>
        )}

        {/* Two-column layout: feed + sidebar */}
        <div className="lg:grid lg:grid-cols-[1fr_220px] lg:gap-8 lg:items-start">
          {/* Feed */}
          <div>
            {/* Mobile filters */}
            <div className="flex flex-wrap items-center gap-2 mb-4 lg:hidden">
              <div className="flex flex-wrap gap-2 flex-1">
                {FILTERS.map((c) => (
                  <button
                    key={c}
                    onClick={() => setFilter(c)}
                    className={cn(
                      "px-3 py-1 rounded-full text-xs transition-all",
                      filter === c
                        ? "bg-gradient-gold text-secondary-foreground shadow-glow"
                        : "glass text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {c}
                  </button>
                ))}
              </div>
              <Select value={sort} onValueChange={(v: any) => setSort(v)}>
                <SelectTrigger className="w-[140px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="recentes">Mais recentes</SelectItem>
                  <SelectItem value="curtidos">Mais curtidos</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {loading ? (
              <p className="text-center text-muted-foreground">Carregando…</p>
            ) : visible.length === 0 ? (
              <p className="text-center text-muted-foreground">Ainda não há publicações.</p>
            ) : (
              <div className="space-y-4">
                {visible.map((p) => (
                  <PostCard
                    key={p.id}
                    post={p}
                    currentUserId={user?.id ?? null}
                    isAdmin={isAdmin}
                    onLike={() => onLike(p)}
                    onDelete={() => onDelete(p)}
                    onChange={load}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Sidebar — desktop only */}
          <aside className="hidden lg:flex flex-col gap-4 sticky top-20">
            <div className="glass rounded-xl p-4">
              <p className="text-xs uppercase tracking-wider text-muted-foreground mb-3">Categorias</p>
              <div className="space-y-0.5">
                {FILTERS.map((c) => (
                  <button
                    key={c}
                    onClick={() => setFilter(c)}
                    className={cn(
                      "w-full text-left px-3 py-2 rounded-lg text-sm transition-colors",
                      filter === c
                        ? "bg-secondary/20 text-secondary font-medium"
                        : "text-muted-foreground hover:bg-muted/50 hover:text-foreground",
                    )}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>

            <div className="glass rounded-xl p-4">
              <p className="text-xs uppercase tracking-wider text-muted-foreground mb-3">Ordenar</p>
              <div className="space-y-0.5">
                {(["recentes", "curtidos"] as const).map((s) => (
                  <button
                    key={s}
                    onClick={() => setSort(s)}
                    className={cn(
                      "w-full text-left px-3 py-2 rounded-lg text-sm transition-colors",
                      sort === s
                        ? "bg-secondary/20 text-secondary font-medium"
                        : "text-muted-foreground hover:bg-muted/50 hover:text-foreground",
                    )}
                  >
                    {s === "recentes" ? "Mais recentes" : "Mais curtidos"}
                  </button>
                ))}
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};

// ---------- PostCard ----------
const PostCard = ({
  post,
  currentUserId,
  isAdmin,
  onLike,
  onDelete,
  onChange,
}: {
  post: CommunityPost;
  currentUserId: string | null;
  isAdmin: boolean;
  onLike: () => void;
  onDelete: () => void;
  onChange: () => void;
}) => {
  const [open, setOpen] = useState(false);
  const [comments, setComments] = useState<CommunityComment[]>([]);
  const [loading, setLoading] = useState(false);
  const [reply, setReply] = useState("");
  const [reportOpen, setReportOpen] = useState(false);
  const [reason, setReason] = useState("");
  const navigate = useNavigate();
  const isMine = currentUserId && post.authorId === currentUserId;
  const canDelete = isMine || isAdmin;

  const loadComments = useCallback(async () => {
    setLoading(true);
    try {
      setComments(await fetchPostComments(post.id, currentUserId));
    } finally {
      setLoading(false);
    }
  }, [post.id, currentUserId]);

  useEffect(() => {
    if (open) loadComments();
  }, [open, loadComments]);

  const submitReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUserId) {
      navigate("/login");
      return;
    }
    const parsed = commentSchema.safeParse(reply);
    if (!parsed.success) return;
    try {
      await createComment({ postId: post.id, userId: currentUserId, content: parsed.data });
      setReply("");
      loadComments();
      onChange();
    } catch (e: any) {
      toast.error(e?.message ?? "Erro ao comentar");
    }
  };

  const onLikeComment = async (c: CommunityComment) => {
    if (!currentUserId) {
      navigate("/login");
      return;
    }
    setComments((prev) =>
      prev.map((x) =>
        x.id === c.id
          ? { ...x, likedByMe: !x.likedByMe, likes: x.likes + (x.likedByMe ? -1 : 1) }
          : x,
      ),
    );
    try {
      await toggleLike({
        userId: currentUserId,
        targetType: "comment",
        targetId: c.id,
        liked: c.likedByMe,
      });
    } catch {
      loadComments();
    }
  };

  const deleteComment = async (c: CommunityComment) => {
    if (!confirm("Apagar este comentário?")) return;
    try {
      await softDelete({ table: "community_comments", id: c.id });
      loadComments();
      onChange();
    } catch (e: any) {
      toast.error(e?.message ?? "Erro ao apagar");
    }
  };

  const submitReport = async () => {
    if (!currentUserId) {
      navigate("/login");
      return;
    }
    const parsed = reasonSchema.safeParse(reason);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0].message);
      return;
    }
    try {
      await reportContent({
        reporterId: currentUserId,
        targetType: "post",
        targetId: post.id,
        reason: parsed.data,
      });
      toast.success("Denúncia enviada. Obrigado.");
      setReason("");
      setReportOpen(false);
    } catch (e: any) {
      toast.error(e?.message ?? "Erro ao denunciar");
    }
  };

  return (
    <article className="glass rounded-xl p-5">
      <header className="flex items-start justify-between gap-3 mb-3">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span
              className={cn(
                "text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full border font-medium",
                CATEGORY_STYLES[post.category],
              )}
            >
              {post.category}
            </span>
            <span className="text-xs text-muted-foreground">• há {timeAgo(post.createdAt)}</span>
          </div>
          <p className="text-sm text-gold">{post.authorName}</p>
        </div>
        {currentUserId && (
          <DropdownMenu>
            <DropdownMenuTrigger className="text-muted-foreground hover:text-foreground p-1">
              <MoreHorizontal className="h-4 w-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {canDelete && (
                <DropdownMenuItem onClick={onDelete} className="text-destructive">
                  <Trash2 className="mr-2 h-4 w-4" /> Apagar
                </DropdownMenuItem>
              )}
              {!isMine && (
                <DropdownMenuItem onClick={() => setReportOpen(true)}>
                  <Flag className="mr-2 h-4 w-4" /> Denunciar
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </header>

      <p className="text-foreground/90 whitespace-pre-line leading-relaxed mb-4">{post.content}</p>

      <div className="flex items-center gap-4 text-sm">
        <button
          onClick={onLike}
          className={cn(
            "flex items-center gap-1.5 transition-colors",
            post.likedByMe ? "text-secondary" : "text-muted-foreground hover:text-foreground",
          )}
        >
          <Heart className={cn("h-4 w-4", post.likedByMe && "fill-current")} />
          {post.likes}
        </button>
        <button
          onClick={() => setOpen((o) => !o)}
          className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground"
        >
          <MessageCircle className="h-4 w-4" />
          {post.commentsCount}
        </button>
      </div>

      {open && (
        <div className="mt-4 pt-4 border-t border-border/40 space-y-3">
          {loading ? (
            <p className="text-xs text-muted-foreground">Carregando…</p>
          ) : comments.length === 0 ? (
            <p className="text-xs text-muted-foreground">Seja o primeiro a comentar.</p>
          ) : (
            comments.map((c) => {
              const mineC = currentUserId && c.authorId === currentUserId;
              return (
                <div key={c.id} className="text-sm">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs text-gold">{c.authorName}</span>
                    <span className="text-[11px] text-muted-foreground">
                      há {timeAgo(c.createdAt)}
                    </span>
                  </div>
                  <p className="text-foreground/90 whitespace-pre-line">{c.content}</p>
                  <div className="flex items-center gap-3 mt-1">
                    <button
                      onClick={() => onLikeComment(c)}
                      className={cn(
                        "flex items-center gap-1 text-xs",
                        c.likedByMe ? "text-secondary" : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      <Heart className={cn("h-3 w-3", c.likedByMe && "fill-current")} />
                      {c.likes}
                    </button>
                    {(mineC || isAdmin) && (
                      <button
                        onClick={() => deleteComment(c)}
                        className="text-xs text-muted-foreground hover:text-destructive"
                      >
                        Apagar
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}

          {currentUserId ? (
            <form onSubmit={submitReply} className="flex gap-2 pt-2">
              <Input
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                placeholder="Escreva um comentário…"
                maxLength={1000}
                className="bg-background/40"
              />
              <Button type="submit" size="icon" disabled={!reply.trim()}>
                <Send className="h-4 w-4" />
              </Button>
            </form>
          ) : (
            <p className="text-xs text-muted-foreground">
              <button onClick={() => navigate("/login")} className="text-secondary underline">
                Entre
              </button>{" "}
              para comentar.
            </p>
          )}
        </div>
      )}

      <Dialog open={reportOpen} onOpenChange={setReportOpen}>
        <DialogContent className="glass border-secondary/30">
          <DialogHeader>
            <DialogTitle>Denunciar publicação</DialogTitle>
          </DialogHeader>
          <Textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Conte para a moderação o que há de errado com este conteúdo."
            rows={4}
            maxLength={300}
            className="bg-background/40"
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setReportOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={submitReport}>Enviar denúncia</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </article>
  );
};

export default Comunidade;
