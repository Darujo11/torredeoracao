import { useEffect, useRef, useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Pin, MessageCircle, Share2, Trash2, HandHeart, Heart, Shield, Flame } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  addComment,
  deleteComment,
  deletePrayerRequest,
  fetchCommentsForRequest,
  type PrayerComment,
  type PrayerRequest,
} from "@/lib/prayer-data";
import { toast } from "sonner";
import { SupportersSheet } from "./SupportersSheet";

const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("") || "·";

const shortName = (full: string) => {
  const parts = full.trim().split(/\s+/);
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1][0]}.`;
};

interface Props {
  request: PrayerRequest;
  prayed: boolean;
  pulse: boolean;
  likePulse: boolean;
  currentUser: { id: string; name: string; avatar: string | null } | null;
  isAdmin?: boolean;
  onPray: (id: string) => void;
  onToggleLike: (id: string) => void;
  onCommentAdded: (c: PrayerComment) => void;
  onCommentDeleted: (commentId: string, requestId: string) => void;
  onRequireLogin: () => void;
  onRequestDeleted?: (id: string) => void;
}

export function PedidoCard({
  request: r,
  prayed,
  pulse,
  likePulse,
  currentUser,
  isAdmin,
  onPray,
  onToggleLike,
  onCommentAdded,
  onCommentDeleted,
  onRequireLogin,
  onRequestDeleted,
}: Props) {
  const [expanded, setExpanded] = useState(false);
  const [showAllComments, setShowAllComments] = useState(false);
  const [allComments, setAllComments] = useState<PrayerComment[] | null>(null);
  const [loadingComments, setLoadingComments] = useState(false);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [supportersOpen, setSupportersOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // When new recent comments come from realtime, refresh full list if open
  useEffect(() => {
    if (showAllComments) {
      fetchCommentsForRequest(r.id).then(setAllComments).catch(() => {});
    }
  }, [r.recentComments.length, showAllComments, r.id]);

  const openComments = async () => {
    if (!showAllComments) {
      setShowAllComments(true);
      if (!allComments) {
        setLoadingComments(true);
        try {
          setAllComments(await fetchCommentsForRequest(r.id));
        } finally {
          setLoadingComments(false);
        }
      }
    }
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  const send = async () => {
    if (!currentUser) { onRequireLogin(); return; }
    const value = text.trim();
    if (!value) return;
    setSending(true);
    try {
      const inserted = await addComment(r.id, currentUser.id, value);
      const optimistic: PrayerComment = {
        id: inserted?.id ?? `tmp-${Date.now()}`,
        requestId: r.id,
        userId: currentUser.id,
        authorName: currentUser.name,
        authorAvatar: currentUser.avatar,
        content: value,
        createdAt: "agora",
        createdAtIso: inserted?.created_at ?? new Date().toISOString(),
      };
      setText("");
      onCommentAdded(optimistic);
      if (showAllComments) {
        setAllComments((prev) => [...(prev ?? []), optimistic]);
      }
    } catch (e: any) {
      toast.error(e?.message ?? "Não foi possível comentar");
    } finally {
      setSending(false);
    }
  };

  const removeComment = async (c: PrayerComment) => {
    try {
      await deleteComment(c.id);
      onCommentDeleted(c.id, r.id);
      setAllComments((prev) => prev?.filter((x) => x.id !== c.id) ?? null);
    } catch (e: any) {
      toast.error(e?.message ?? "Não foi possível apagar");
    }
  };

  const removeRequest = async () => {
    if (!confirm("Apagar este pedido de oração? Esta ação não pode ser desfeita.")) return;
    try {
      await deletePrayerRequest(r.id);
      toast.success("Pedido removido.");
      onRequestDeleted?.(r.id);
    } catch (e: any) {
      toast.error(e?.message ?? "Não foi possível apagar");
    }
  };

  const share = async () => {
    const url = `${window.location.origin}/pedidos#${r.id}`;
    const data = { title: "Pedido de oração", text: r.title, url };
    try {
      if (navigator.share) await navigator.share(data);
      else {
        await navigator.clipboard.writeText(url);
        toast.success("Link copiado");
      }
    } catch {/* user cancelled */}
  };

  const visibleComments = showAllComments
    ? (allComments ?? r.recentComments)
    : r.recentComments;

  const supporterSummary = (() => {
    if (r.supporters === 0) return null;
    const names = r.supporterNames.slice(0, 2).map(shortName);
    if (r.supporters === 1) return `${names[0]} orou por este pedido`;
    if (r.supporters === 2) return `${names[0]} e ${names[1]} oraram`;
    return `${names.join(", ")} e mais ${r.supporters - 2} oraram`;
  })();

  const description = r.description.trim();
  const isLong = description.length > 220;

  return (
    <article id={r.id} className="glass rounded-2xl overflow-hidden border border-border/40">
      {/* Header */}
      <header className="flex items-center gap-3 px-4 pt-4 pb-3">
        <Avatar className="h-10 w-10 ring-1 ring-secondary/30">
          {!r.isAnonymous && r.authorAvatar && <AvatarImage src={r.authorAvatar} alt={r.author} />}
          <AvatarFallback className={cn(
            "text-xs font-semibold flex items-center justify-center",
            r.isAnonymous ? "bg-muted text-muted-foreground" : "bg-gradient-gold text-secondary-foreground",
          )}>
            {r.isAnonymous ? <Flame className="h-4 w-4" /> : initials(r.author)}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            {r.isPinned && <Pin className="h-3.5 w-3.5 text-secondary shrink-0" />}
            <span className="font-semibold text-sm truncate">{r.author}</span>
            <span className="text-xs text-muted-foreground">· há {r.createdAt}</span>
          </div>
          <span className="text-[11px] uppercase tracking-wider text-secondary">
            {r.category}
          </span>
        </div>
        {isAdmin && (
          <button
            onClick={removeRequest}
            className="text-muted-foreground hover:text-destructive p-1.5 rounded-md inline-flex items-center gap-1"
            aria-label="Apagar pedido (admin)"
            title="Apagar pedido (admin)"
          >
            <Shield className="h-3.5 w-3.5 text-secondary" />
            <Trash2 className="h-4 w-4" />
          </button>
        )}
      </header>

      {/* Body */}
      <div className="px-4 pb-3">
        <h3 className="font-serif text-xl leading-snug mb-1.5">{r.title}</h3>
        <p
          className={cn(
            "text-sm text-foreground/85 leading-relaxed whitespace-pre-line",
            !expanded && isLong && "line-clamp-3",
          )}
        >
          {description}
        </p>
        {isLong && (
          <button
            onClick={() => setExpanded((v) => !v)}
            className="text-xs text-secondary hover:underline mt-1"
          >
            {expanded ? "ver menos" : "ver mais"}
          </button>
        )}
      </div>

      {/* Primary action */}
      <div className="px-3 pb-3 pt-2 border-t border-border/40">
        <Button
          onClick={() => onPray(r.id)}
          disabled={prayed}
          className={cn(
            "w-full gap-2 h-11 disabled:opacity-100",
            prayed
              ? "bg-secondary/15 text-secondary border border-secondary/30 hover:bg-secondary/20"
              : "bg-gradient-gold text-secondary-foreground shadow-glow",
            pulse && "animate-scale-in",
          )}
        >
          <HandHeart className={cn("h-5 w-5", prayed && "fill-secondary/40")} />
          {prayed ? "Você orou por este pedido" : "Orar por este pedido"}
        </Button>
      </div>

      {/* Secondary actions */}
      <div className="flex items-center border-t border-border/40">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => (currentUser ? onToggleLike(r.id) : onRequireLogin())}
          className={cn(
            "flex-1 gap-1.5 h-10 rounded-none text-xs font-normal",
            r.likedByMe ? "text-secondary" : "text-muted-foreground",
            likePulse && "animate-scale-in",
          )}
        >
          <Heart className={cn("h-4 w-4", r.likedByMe && "fill-secondary")} />
          {r.likesCount > 0 ? r.likesCount : "Curtir"}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={openComments}
          className="flex-1 gap-1.5 h-10 rounded-none text-xs font-normal text-muted-foreground"
        >
          <MessageCircle className="h-4 w-4" />
          {r.commentsCount > 0 ? r.commentsCount : "Comentar"}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={share}
          className="h-10 px-4 rounded-none text-muted-foreground"
          aria-label="Compartilhar"
        >
          <Share2 className="h-4 w-4" />
        </Button>
      </div>

      {/* Counters */}
      {(supporterSummary || r.commentsCount > 0 || r.likesCount > 0) && (
        <div className="px-4 py-2 border-t border-border/40 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          {supporterSummary && (
            <button
              onClick={() => setSupportersOpen(true)}
              className="hover:text-foreground transition-colors text-left"
            >
              <span className="font-medium text-foreground/90">{r.supporters}</span> · {supporterSummary}
            </button>
          )}
          {r.commentsCount > 0 && !showAllComments && (
            <button
              onClick={openComments}
              className="hover:text-foreground transition-colors"
            >
              Ver {r.commentsCount === 1 ? "1 comentário" : `todos os ${r.commentsCount} comentários`}
            </button>
          )}
          {r.likesCount > 0 && (
            <span>
              <span className="font-medium text-foreground/90">{r.likesCount}</span>{" "}
              {r.likesCount === 1 ? "curtida" : "curtidas"}
            </span>
          )}
        </div>
      )}

      {/* Comments */}
      {visibleComments.length > 0 && (
        <ul className="px-4 pb-3 space-y-2">
          {loadingComments && (
            <li className="text-xs text-muted-foreground">Carregando comentários…</li>
          )}
          {visibleComments.map((c) => (
            <li key={c.id} className="flex items-start gap-2.5 text-sm group">
              <Avatar className="h-7 w-7 mt-0.5 shrink-0">
                {c.authorAvatar && <AvatarImage src={c.authorAvatar} alt={c.authorName} />}
                <AvatarFallback className="text-[10px] bg-muted">
                  {initials(c.authorName)}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <span className="font-medium mr-1.5">{shortName(c.authorName)}</span>
                <span className="text-foreground/85 break-words">{c.content}</span>
                <div className="text-[10px] text-muted-foreground mt-0.5">há {c.createdAt}</div>
              </div>
              {(currentUser?.id === c.userId || isAdmin) && (
                <button
                  onClick={() => removeComment(c)}
                  className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-destructive p-1"
                  aria-label="Apagar comentário"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {/* Composer */}
      <div className="flex items-center gap-2 px-4 py-3 border-t border-border/40 bg-background/30">
        <Avatar className="h-7 w-7 shrink-0">
          {currentUser?.avatar && <AvatarImage src={currentUser.avatar} />}
          <AvatarFallback className="text-[10px] bg-muted">
            {initials(currentUser?.name ?? "?")}
          </AvatarFallback>
        </Avatar>
        <Input
          ref={inputRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
          placeholder={currentUser ? "Adicionar comentário…" : "Entre para comentar"}
          disabled={!currentUser || sending}
          className="h-9 bg-transparent border-border/40"
          maxLength={2000}
        />
        <Button
          size="sm"
          onClick={send}
          disabled={!currentUser || !text.trim() || sending}
          className="bg-gradient-gold text-secondary-foreground h-9"
        >
          Enviar
        </Button>
      </div>

      <SupportersSheet
        open={supportersOpen}
        onOpenChange={setSupportersOpen}
        title={r.title}
        names={r.supporterNames}
      />
    </article>
  );
}
