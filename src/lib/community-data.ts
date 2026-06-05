// Comunidade — camada de dados.
import { supabase } from "@/integrations/supabase/client";

export type CommunityCategory =
  | "Testemunho"
  | "Reflexão"
  | "Aviso"
  | "Versículo"
  | "Gratidão"
  | "Outro";

export const COMMUNITY_CATEGORIES: CommunityCategory[] = [
  "Testemunho",
  "Reflexão",
  "Aviso",
  "Versículo",
  "Gratidão",
  "Outro",
];

export interface CommunityComment {
  id: string;
  postId: string;
  authorId: string | null;
  authorName: string;
  content: string;
  createdAt: string;
  likes: number;
  likedByMe: boolean;
}

export interface CommunityPost {
  id: string;
  authorId: string | null;
  authorName: string;
  isAnonymous: boolean;
  category: CommunityCategory;
  content: string;
  createdAt: string;
  likes: number;
  likedByMe: boolean;
  commentsCount: number;
}

const looksLikePhone = (name: string | null, phone: string | null) => {
  if (!name) return true;
  const d = (phone ?? "").replace(/\D/g, "");
  return !!d && name.replace(/\D/g, "") === d;
};

export const displayNameFromProfile = (p: any | null | undefined) => {
  if (!p) return "Intercessor";
  return looksLikePhone(p.full_name, p.phone) || !p.full_name ? "Intercessor" : p.full_name;
};

export function timeAgo(iso: string) {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return "agora";
  if (diff < 3600) return `${Math.floor(diff / 60)}min`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h`;
  return `${Math.floor(diff / 86400)}d`;
}

async function loadNames(userIds: string[]) {
  const ids = Array.from(new Set(userIds.filter(Boolean)));
  const map = new Map<string, string>();
  if (!ids.length) return map;
  const { data } = await supabase.from("profiles").select("id, full_name, phone").in("id", ids);
  (data ?? []).forEach((p: any) => map.set(p.id, displayNameFromProfile(p)));
  return map;
}

async function loadLikeData(
  targetType: "post" | "comment",
  targetIds: string[],
  myUserId: string | null,
) {
  const counts = new Map<string, number>();
  const mine = new Set<string>();
  if (!targetIds.length) return { counts, mine };
  const { data } = await supabase
    .from("community_likes")
    .select("target_id, user_id")
    .eq("target_type", targetType)
    .in("target_id", targetIds);
  (data ?? []).forEach((l: any) => {
    counts.set(l.target_id, (counts.get(l.target_id) ?? 0) + 1);
    if (myUserId && l.user_id === myUserId) mine.add(l.target_id);
  });
  return { counts, mine };
}

export async function fetchCommunityPosts(myUserId: string | null): Promise<CommunityPost[]> {
  const { data: rows, error } = await supabase
    .from("community_posts")
    .select("id, author_id, is_anonymous, category, content, created_at, deleted_at")
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) throw error;
  const list = rows ?? [];
  if (!list.length) return [];

  const ids = list.map((r: any) => r.id);
  const authorIds = list.filter((r: any) => !r.is_anonymous && r.author_id).map((r: any) => r.author_id);

  const [names, likes, commentsAgg] = await Promise.all([
    loadNames(authorIds),
    loadLikeData("post", ids, myUserId),
    supabase
      .from("community_comments")
      .select("post_id")
      .is("deleted_at", null)
      .in("post_id", ids)
      .limit(2000),
  ]);

  const commentCount = new Map<string, number>();
  (commentsAgg.data ?? []).forEach((c: any) => {
    commentCount.set(c.post_id, (commentCount.get(c.post_id) ?? 0) + 1);
  });

  return list.map((r: any) => ({
    id: r.id,
    authorId: r.author_id,
    authorName: r.is_anonymous ? "Anônimo" : names.get(r.author_id) ?? "Intercessor",
    isAnonymous: r.is_anonymous,
    category: r.category,
    content: r.content,
    createdAt: r.created_at,
    likes: likes.counts.get(r.id) ?? 0,
    likedByMe: likes.mine.has(r.id),
    commentsCount: commentCount.get(r.id) ?? 0,
  }));
}

export async function fetchPostComments(
  postId: string,
  myUserId: string | null,
): Promise<CommunityComment[]> {
  const { data, error } = await supabase
    .from("community_comments")
    .select("id, post_id, author_id, content, created_at")
    .eq("post_id", postId)
    .is("deleted_at", null)
    .order("created_at", { ascending: true });
  if (error) throw error;
  const list = data ?? [];
  if (!list.length) return [];
  const [names, likes] = await Promise.all([
    loadNames(list.map((c: any) => c.author_id)),
    loadLikeData("comment", list.map((c: any) => c.id), myUserId),
  ]);
  return list.map((c: any) => ({
    id: c.id,
    postId: c.post_id,
    authorId: c.author_id,
    authorName: names.get(c.author_id) ?? "Intercessor",
    content: c.content,
    createdAt: c.created_at,
    likes: likes.counts.get(c.id) ?? 0,
    likedByMe: likes.mine.has(c.id),
  }));
}

export async function createCommunityPost(input: {
  userId: string | null;
  category: CommunityCategory;
  content: string;
  isAnonymous: boolean;
}) {
  const { error } = await supabase.from("community_posts").insert({
    author_id: input.isAnonymous ? null : input.userId,
    is_anonymous: input.isAnonymous,
    category: input.category,
    content: input.content.trim(),
  } as any);
  if (error) throw error;
}

export async function createComment(input: { postId: string; userId: string; content: string }) {
  const { error } = await supabase.from("community_comments").insert({
    post_id: input.postId,
    author_id: input.userId,
    content: input.content.trim(),
  } as any);
  if (error) throw error;
}

export async function toggleLike(input: {
  userId: string;
  targetType: "post" | "comment";
  targetId: string;
  liked: boolean;
}) {
  if (input.liked) {
    const { error } = await supabase
      .from("community_likes")
      .delete()
      .eq("user_id", input.userId)
      .eq("target_type", input.targetType)
      .eq("target_id", input.targetId);
    if (error) throw error;
  } else {
    const { error } = await supabase.from("community_likes").insert({
      user_id: input.userId,
      target_type: input.targetType,
      target_id: input.targetId,
    } as any);
    if (error && !`${error.message}`.toLowerCase().includes("duplicate")) throw error;
  }
}

export async function softDelete(input: {
  table: "community_posts" | "community_comments";
  id: string;
}) {
  const { error } = await supabase
    .from(input.table)
    .update({ deleted_at: new Date().toISOString() } as any)
    .eq("id", input.id);
  if (error) throw error;
}

export async function reportContent(input: {
  reporterId: string;
  targetType: "post" | "comment";
  targetId: string;
  reason: string;
}) {
  const { error } = await supabase.from("community_reports").insert({
    reporter_id: input.reporterId,
    target_type: input.targetType,
    target_id: input.targetId,
    reason: input.reason.trim(),
  } as any);
  if (error) throw error;
}

export interface CommunityReport {
  id: string;
  reporterName: string;
  targetType: "post" | "comment";
  targetId: string;
  reason: string;
  status: "open" | "resolved" | "ignored";
  createdAt: string;
  targetContent: string | null;
  targetDeleted: boolean;
}

export async function fetchOpenReports(): Promise<CommunityReport[]> {
  const { data, error } = await supabase
    .from("community_reports")
    .select("id, reporter_id, target_type, target_id, reason, status, created_at")
    .eq("status", "open")
    .order("created_at", { ascending: false });
  if (error) throw error;
  const rows = data ?? [];
  if (!rows.length) return [];
  const reporterNames = await loadNames(rows.map((r: any) => r.reporter_id));

  const postIds = rows.filter((r: any) => r.target_type === "post").map((r: any) => r.target_id);
  const commentIds = rows.filter((r: any) => r.target_type === "comment").map((r: any) => r.target_id);
  const postMap = new Map<string, { content: string; deleted: boolean }>();
  const commentMap = new Map<string, { content: string; deleted: boolean }>();
  if (postIds.length) {
    const { data: ps } = await supabase
      .from("community_posts")
      .select("id, content, deleted_at")
      .in("id", postIds);
    (ps ?? []).forEach((p: any) =>
      postMap.set(p.id, { content: p.content, deleted: !!p.deleted_at }),
    );
  }
  if (commentIds.length) {
    const { data: cs } = await supabase
      .from("community_comments")
      .select("id, content, deleted_at")
      .in("id", commentIds);
    (cs ?? []).forEach((c: any) =>
      commentMap.set(c.id, { content: c.content, deleted: !!c.deleted_at }),
    );
  }
  return rows.map((r: any) => {
    const t = (r.target_type === "post" ? postMap : commentMap).get(r.target_id);
    return {
      id: r.id,
      reporterName: reporterNames.get(r.reporter_id) ?? "Anônimo",
      targetType: r.target_type,
      targetId: r.target_id,
      reason: r.reason,
      status: r.status,
      createdAt: r.created_at,
      targetContent: t?.content ?? null,
      targetDeleted: t?.deleted ?? false,
    };
  });
}

export async function resolveReport(input: {
  id: string;
  adminId: string;
  status: "resolved" | "ignored";
}) {
  const { error } = await supabase
    .from("community_reports")
    .update({
      status: input.status,
      resolved_by: input.adminId,
      resolved_at: new Date().toISOString(),
    } as any)
    .eq("id", input.id);
  if (error) throw error;
}
