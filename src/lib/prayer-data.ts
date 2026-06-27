// Camada de dados: integração com Supabase + utilitários locais.
import { supabase } from "@/integrations/supabase/client";

export type SlotStatus = "covered" | "empty" | "active";

export const CHURCH_JEOVA_ID = "96fff236-efaa-4c9e-88a7-12113cc36db3";

export interface Intercessor {
  id: string;
  name: string;
  churchId?: string;
}

export interface PrayerSlot {
  id: string;             // uuid no banco
  index: number;          // 0..95
  startMinutes: number;   // minutos desde 00:00
  intercessors: Intercessor[];
}

export interface PrayerRequest {
  id: string;
  authorId: string | null;
  author: string;
  authorAvatar: string | null;
  isAnonymous: boolean;
  title: string;
  description: string;
  category: "Saúde" | "Família" | "Trabalho" | "Espiritual" | "Gratidão" | "Outro";
  supporters: number;
  supporterNames: string[];
  isPinned?: boolean;
  createdAt: string;
  createdAtIso: string;
  commentsCount: number;
  recentComments: PrayerComment[];
  likesCount: number;
  likedByMe: boolean;
}

export interface PrayerComment {
  id: string;
  requestId: string;
  userId: string;
  authorName: string;
  authorAvatar: string | null;
  content: string;
  createdAt: string;
  createdAtIso: string;
}

const PROFILE_NAME_CACHE_TTL_MS = 5 * 60 * 1000;
const profileNameCache = new Map<string, { name: string; ts: number }>();

function getCachedProfileName(userId: string): string | null {
  const hit = profileNameCache.get(userId);
  if (!hit) return null;
  if (Date.now() - hit.ts > PROFILE_NAME_CACHE_TTL_MS) {
    profileNameCache.delete(userId);
    return null;
  }
  return hit.name;
}

function setCachedProfileName(userId: string, name: string) {
  profileNameCache.set(userId, { name, ts: Date.now() });
}

// ---------- Utilitários locais ----------
import { getSlotDuration, getSlotsPerDay } from "./prayer-settings";

export const formatSlotTime = (startMinutes: number, durationOverride?: number) => {
  const dur = durationOverride ?? getSlotDuration();
  const h = Math.floor(startMinutes / 60);
  const m = startMinutes % 60;
  const eh = Math.floor((startMinutes + dur) / 60) % 24;
  const em = (startMinutes + dur) % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(h)}:${pad(m)} – ${pad(eh)}:${pad(em)}`;
};

// Calcula o slot atual com base no relógio local (timezone do usuário)
export const currentSlotIndex = (durationOverride?: number) => {
  const dur = durationOverride ?? getSlotDuration();
  const now = new Date();
  return Math.floor((now.getHours() * 60 + now.getMinutes()) / dur);
};

export const VERSES = [
  { text: "Sobre os teus muros, ó Jerusalém, pus atalaias que todo o dia e toda a noite jamais se calarão.", ref: "Isaías 62:6" },
  { text: "Orai sem cessar.", ref: "1 Tessalonicenses 5:17" },
  { text: "Vigiai e orai, para que não entreis em tentação.", ref: "Mateus 26:41" },
  { text: "Se o Senhor não edificar a casa, em vão trabalham os que a edificam.", ref: "Salmos 127:1" },
  { text: "Buscai ao Senhor enquanto se pode achar, invocai-o enquanto está perto.", ref: "Isaías 55:6" },
  { text: "Sua oração subiu como incenso diante do Senhor.", ref: "Apocalipse 5:8" },
  { text: "As misericórdias do Senhor se renovam a cada manhã.", ref: "Lamentações 3:23" },
  { text: "O Senhor é meu pastor, nada me faltará.", ref: "Salmos 23:1" },
];
export const verseOfDay = () => VERSES[new Date().getDate() % VERSES.length];

// ---------- Supabase: slots + reservas ----------
export async function fetchSlotsWithReservations(): Promise<PrayerSlot[]> {
  const [{ data: slots, error: e1 }, { data: reservs, error: e2 }] = await Promise.all([
    supabase.from("prayer_slots").select("id, slot_index, start_minutes").order("slot_index"),
    supabase.from("slot_reservations").select("id, slot_id, user_id").limit(5000),
  ]);
  if (e1) console.error("prayer_slots:", e1);
  if (e2) console.warn("slot_reservations:", e2);

  // Fallback: se a leitura do banco falhar (RLS/rede), ainda renderiza a grade vazia
  const dur = getSlotDuration();
  const total = getSlotsPerDay();
  const slotsList = (slots && slots.length > 0)
    ? slots
    : Array.from({ length: total }, (_, i) => ({ id: `local-${i}`, slot_index: i, start_minutes: i * dur }));

  const reservList = reservs ?? [];
  const userIds = Array.from(new Set(reservList.map((r: any) => r.user_id).filter(Boolean)));
  const nameById = new Map<string, string>();
  const missingUserIds: string[] = [];
  userIds.forEach((uid) => {
    const cached = getCachedProfileName(uid);
    if (cached) nameById.set(uid, cached);
    else missingUserIds.push(uid);
  });

  const churchById = new Map<string, string>();

  if (missingUserIds.length > 0) {
    const { data: profiles, error: e3 } = await supabase
      .from("profiles")
      .select("id, full_name, church_id")
      .in("id", missingUserIds);
    if (e3) console.warn("profiles:", e3);
    (profiles ?? []).forEach((p: any) => {
      const name = p.full_name ?? "Intercessor";
      nameById.set(p.id, name);
      setCachedProfileName(p.id, name);
      if (p.church_id) churchById.set(p.id, p.church_id);
    });
  }

  const byId = new Map<string, Intercessor[]>();
  reservList.forEach((r: any) => {
    const arr = byId.get(r.slot_id) ?? [];
    arr.push({
      id: r.id,
      name: nameById.get(r.user_id) ?? "Intercessor",
      churchId: churchById.get(r.user_id),
    });
    byId.set(r.slot_id, arr);
  });

  return slotsList.map((s: any) => ({
    id: s.id,
    index: s.slot_index,
    startMinutes: s.start_minutes,
    intercessors: byId.get(s.id) ?? [],
  }));
}

export async function reserveSlot(slotId: string, userId: string) {
  const { error } = await supabase.from("slot_reservations").insert({
    slot_id: slotId, user_id: userId, recurring: true,
  } as any);
  if (error) {
    const msg = `${error.message ?? ""}`.toLowerCase();
    if ((error as any).code === "23505" || msg.includes("duplicate") || msg.includes("unique")) {
      throw new Error("Você já reservou este turno.");
    }
    throw error;
  }
}

export async function cancelReservation(slotId: string, userId: string) {
  const { error } = await supabase
    .from("slot_reservations")
    .delete()
    .eq("slot_id", slotId)
    .eq("user_id", userId);
  if (error) throw error;
}

// ---------- Supabase: pedidos ----------
export async function fetchPrayerRequests(currentUserId?: string): Promise<PrayerRequest[]> {
  const { data: rows, error } = await supabase
    .from("prayer_requests")
    .select("id, title, description, category, is_anonymous, is_pinned, created_at, author_id")
    .order("is_pinned", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw error;
  const list = rows ?? [];
  if (list.length === 0) return [];

  const ids = list.map((r: any) => r.id);
  const { data: supporters } = await supabase
    .from("request_supporters")
    .select("request_id, user_id, created_at")
    .in("request_id", ids)
    .order("created_at", { ascending: false })
    .limit(2000);

  const authorIds = list
    .filter((r: any) => !r.is_anonymous && r.author_id)
    .map((r: any) => r.author_id as string);
  const supporterIds = (supporters ?? []).map((s: any) => s.user_id as string);
  const allUserIds = Array.from(new Set([...authorIds, ...supporterIds]));

  const nameById = new Map<string, string>();
  const avatarById = new Map<string, string | null>();
  if (allUserIds.length > 0) {
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, full_name, phone, avatar_url")
      .in("id", allUserIds);
    (profiles ?? []).forEach((p: any) => {
      const digits = (p.phone ?? "").replace(/\D/g, "");
      const looksLikePhone =
        p.full_name && digits && p.full_name.replace(/\D/g, "") === digits;
      nameById.set(p.id, !p.full_name || looksLikePhone ? "Intercessor" : p.full_name);
      avatarById.set(p.id, p.avatar_url ?? null);
    });
  }

  const namesByRequest = new Map<string, string[]>();
  (supporters ?? []).forEach((s: any) => {
    const arr = namesByRequest.get(s.request_id) ?? [];
    arr.push(nameById.get(s.user_id) ?? "Intercessor");
    namesByRequest.set(s.request_id, arr);
  });

  // Comments: fetch all (we'll keep recent 2 + count). Cap to keep payload small.
  const { data: commentRows } = await supabase
    .from("prayer_request_comments" as any)
    .select("id, request_id, user_id, content, created_at")
    .in("request_id", ids)
    .order("created_at", { ascending: false })
    .limit(2000);

  const commentUserIds = Array.from(
    new Set((commentRows ?? []).map((c: any) => c.user_id as string)),
  );
  const newCommentUsers = commentUserIds.filter((id) => !nameById.has(id));
  if (newCommentUsers.length > 0) {
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, full_name, phone, avatar_url")
      .in("id", newCommentUsers);
    (profiles ?? []).forEach((p: any) => {
      const digits = (p.phone ?? "").replace(/\D/g, "");
      const looksLikePhone =
        p.full_name && digits && p.full_name.replace(/\D/g, "") === digits;
      nameById.set(p.id, !p.full_name || looksLikePhone ? "Intercessor" : p.full_name);
      avatarById.set(p.id, p.avatar_url ?? null);
    });
  }

  const commentsByRequest = new Map<string, PrayerComment[]>();
  (commentRows ?? []).forEach((c: any) => {
    const arr = commentsByRequest.get(c.request_id) ?? [];
    arr.push({
      id: c.id,
      requestId: c.request_id,
      userId: c.user_id,
      authorName: nameById.get(c.user_id) ?? "Intercessor",
      authorAvatar: avatarById.get(c.user_id) ?? null,
      content: c.content,
      createdAt: timeAgo(c.created_at),
      createdAtIso: c.created_at,
    });
    commentsByRequest.set(c.request_id, arr);
  });

  // Likes: count + likedByMe
  const { data: likeRows } = await supabase
    .from("prayer_request_likes" as any)
    .select("request_id, user_id")
    .in("request_id", ids)
    .limit(2000);
  const likesByRequest = new Map<string, number>();
  const likedByMe = new Set<string>();
  (likeRows ?? []).forEach((l: any) => {
    likesByRequest.set(l.request_id, (likesByRequest.get(l.request_id) ?? 0) + 1);
    if (currentUserId && l.user_id === currentUserId) likedByMe.add(l.request_id);
  });

  return list.map((r: any) => {
    const names = namesByRequest.get(r.id) ?? [];
    const allComments = commentsByRequest.get(r.id) ?? [];
    return {
      id: r.id,
      authorId: r.author_id ?? null,
      title: r.title,
      description: r.description,
      category: r.category,
      isAnonymous: r.is_anonymous,
      isPinned: r.is_pinned,
      author: r.is_anonymous ? "Anônimo" : (nameById.get(r.author_id) ?? "Intercessor"),
      authorAvatar: r.is_anonymous ? null : (avatarById.get(r.author_id) ?? null),
      supporters: names.length,
      supporterNames: names,
      createdAt: timeAgo(r.created_at),
      createdAtIso: r.created_at,
      commentsCount: allComments.length,
      recentComments: allComments.slice(0, 2).reverse(),
      likesCount: likesByRequest.get(r.id) ?? 0,
      likedByMe: likedByMe.has(r.id),
    };
  });
}

export async function createPrayerRequest(input: {
  userId: string | null;
  title: string;
  description: string;
  category: PrayerRequest["category"];
  isAnonymous: boolean;
}) {
  // O envio ao webhook do n8n é feito server-side por um trigger
  // (notify_prayer_request) em prayer_requests — sem CORS e sem expor a URL.
  const { error } = await supabase.from("prayer_requests").insert({
    author_id: input.isAnonymous ? null : input.userId,
    is_anonymous: input.isAnonymous,
    title: input.title.trim(),
    description: input.description.trim(),
    category: input.category,
  } as any);
  if (error) throw error;
}

export async function supportRequest(requestId: string, userId: string) {
  const { error } = await supabase.from("request_supporters").insert({
    request_id: requestId, user_id: userId,
  } as any);
  if (error && !`${error.message}`.toLowerCase().includes("duplicate")) throw error;
}

export async function fetchMySupportedRequestIds(userId: string): Promise<string[]> {
  const { data, error } = await supabase
    .from("request_supporters")
    .select("request_id")
    .eq("user_id", userId);
  if (error) { console.warn("fetchMySupportedRequestIds:", error); return []; }
  return (data ?? []).map((r: any) => r.request_id);
}

// ---------- Curtidas ----------
export async function likeRequest(requestId: string, userId: string) {
  const { error } = await supabase
    .from("prayer_request_likes" as any)
    .insert({ request_id: requestId, user_id: userId } as any);
  if (error && !`${error.message}`.toLowerCase().includes("duplicate")) throw error;
}

export async function unlikeRequest(requestId: string, userId: string) {
  const { error } = await supabase
    .from("prayer_request_likes" as any)
    .delete()
    .eq("request_id", requestId)
    .eq("user_id", userId);
  if (error) throw error;
}

// ---------- Comentários ----------
export async function fetchCommentsForRequest(requestId: string): Promise<PrayerComment[]> {
  const { data, error } = await supabase
    .from("prayer_request_comments" as any)
    .select("id, request_id, user_id, content, created_at")
    .eq("request_id", requestId)
    .order("created_at", { ascending: true });
  if (error) { console.warn("fetchCommentsForRequest:", error); return []; }
  const rows = (data ?? []) as any[];
  if (rows.length === 0) return [];
  const userIds = Array.from(new Set(rows.map((r) => r.user_id)));
  const nameById = new Map<string, string>();
  const avatarById = new Map<string, string | null>();
  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, full_name, phone, avatar_url")
    .in("id", userIds);
  (profiles ?? []).forEach((p: any) => {
    const digits = (p.phone ?? "").replace(/\D/g, "");
    const looksLikePhone =
      p.full_name && digits && p.full_name.replace(/\D/g, "") === digits;
    nameById.set(p.id, !p.full_name || looksLikePhone ? "Intercessor" : p.full_name);
    avatarById.set(p.id, p.avatar_url ?? null);
  });
  return rows.map((c) => ({
    id: c.id,
    requestId: c.request_id,
    userId: c.user_id,
    authorName: nameById.get(c.user_id) ?? "Intercessor",
    authorAvatar: avatarById.get(c.user_id) ?? null,
    content: c.content,
    createdAt: timeAgo(c.created_at),
    createdAtIso: c.created_at,
  }));
}

export async function addComment(requestId: string, userId: string, content: string) {
  const text = content.trim();
  if (!text) throw new Error("Comentário vazio");
  if (text.length > 2000) throw new Error("Comentário muito longo (máx. 2000)");
  const { data, error } = await supabase
    .from("prayer_request_comments" as any)
    .insert({ request_id: requestId, user_id: userId, content: text } as any)
    .select("id, created_at")
    .maybeSingle();
  if (error) throw error;
  return data as { id: string; created_at: string } | null;
}

export async function deleteComment(commentId: string) {
  const { error } = await supabase
    .from("prayer_request_comments" as any)
    .delete()
    .eq("id", commentId);
  if (error) throw error;
}

export async function deletePrayerRequest(requestId: string) {
  const { error } = await supabase
    .from("prayer_requests")
    .delete()
    .eq("id", requestId);
  if (error) throw error;
}

// ---------- Eco de oração: quem orou pelos meus pedidos hoje ----------
export interface PrayerEchoItem {
  requestId: string;
  title: string;
  newToday: number;
  sampleNames: string[]; // até 3 nomes mais recentes
}
export interface PrayerEcho {
  totalToday: number;
  byRequest: PrayerEchoItem[];
}

export async function fetchPrayerEcho(userId: string): Promise<PrayerEcho | null> {
  const { data: mine, error: e1 } = await supabase
    .from("prayer_requests")
    .select("id, title")
    .eq("author_id", userId)
    .eq("is_anonymous", false);
  if (e1) { console.warn("echo requests:", e1); return null; }
  const list = mine ?? [];
  if (list.length === 0) return { totalToday: 0, byRequest: [] };

  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const ids = list.map((r: any) => r.id);
  const { data: sup, error: e2 } = await supabase
    .from("request_supporters")
    .select("request_id, user_id, created_at")
    .in("request_id", ids)
    .gte("created_at", startOfDay.toISOString())
    .neq("user_id", userId)
    .order("created_at", { ascending: false });
  if (e2) { console.warn("echo supporters:", e2); return null; }

  const supList = sup ?? [];
  if (supList.length === 0) return { totalToday: 0, byRequest: [] };

  const userIds = Array.from(new Set(supList.map((s: any) => s.user_id)));
  const nameById = new Map<string, string>();
  if (userIds.length > 0) {
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, full_name, phone")
      .in("id", userIds);
    (profiles ?? []).forEach((p: any) => {
      const digits = (p.phone ?? "").replace(/\D/g, "");
      const looksLikePhone =
        p.full_name && digits && p.full_name.replace(/\D/g, "") === digits;
      nameById.set(p.id, !p.full_name || looksLikePhone ? "Intercessor(a)" : p.full_name);
    });
  }

  const titleById = new Map<string, string>(list.map((r: any) => [r.id, r.title]));
  const grouped = new Map<string, PrayerEchoItem>();
  supList.forEach((s: any) => {
    const cur = grouped.get(s.request_id) ?? {
      requestId: s.request_id,
      title: titleById.get(s.request_id) ?? "",
      newToday: 0,
      sampleNames: [],
    };
    cur.newToday += 1;
    if (cur.sampleNames.length < 3) {
      cur.sampleNames.push(nameById.get(s.user_id) ?? "Intercessor(a)");
    }
    grouped.set(s.request_id, cur);
  });

  return {
    totalToday: supList.length,
    byRequest: Array.from(grouped.values()).sort((a, b) => b.newToday - a.newToday),
  };
}

// ---------- Streak (cálculo local com base nos logs) ----------

/**
 * Calcula a sequência de dias consecutivos a partir de um array de timestamps ISO.
 * Exportado separado para ser testável sem Supabase.
 *
 * Regra: se ainda não houve oração hoje, o streak continua vivo desde ontem
 * (o usuário não perdeu a sequência apenas por não ter orado ainda hoje).
 */
export function computeStreak(timestamps: string[]): number {
  if (!timestamps.length) return 0;
  const days = new Set(timestamps.map((t) => new Date(t).toDateString()));
  let streak = 0;
  const cursor = new Date();
  // Sem oração hoje → começa a contar a partir de ontem
  if (!days.has(cursor.toDateString())) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (days.has(cursor.toDateString())) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export async function fetchUserStreak(userId: string): Promise<number> {
  const { data, error } = await supabase
    .from("prayer_logs")
    .select("prayed_at")
    .eq("user_id", userId)
    .order("prayed_at", { ascending: false })
    .limit(365);
  if (error) throw error;
  if (!data || data.length === 0) return 0;
  return computeStreak(data.map((r: any) => r.prayed_at as string));
}

export interface PrayerWeekDay {
  dateKey: string;
  label: string;
  prayed: boolean;
  isToday: boolean;
}

const WEEKDAY_SHORT_PT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sab"] as const;

function toLocalDayKey(value: string | Date) {
  const d = typeof value === "string" ? new Date(value) : value;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export async function fetchUserPrayerWeek(userId: string): Promise<PrayerWeekDay[]> {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - 6);

  const { data, error } = await supabase
    .from("prayer_logs")
    .select("prayed_at")
    .eq("user_id", userId)
    .gte("prayed_at", start.toISOString())
    .order("prayed_at", { ascending: true });

  if (error) throw error;

  const prayedKeys = new Set((data ?? []).map((row: any) => toLocalDayKey(row.prayed_at as string)));
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayKey = toLocalDayKey(today);

  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    const dateKey = toLocalDayKey(date);
    return {
      dateKey,
      label: WEEKDAY_SHORT_PT[date.getDay()],
      prayed: prayedKeys.has(dateKey),
      isToday: dateKey === todayKey,
    };
  });
}

// ---------- Mobilization alerts ----------
export interface MobilizationAlert {
  id: string;
  message: string;
  emptySlotIndexes: number[];
  authorName: string;
  createdAt: string;
}

export async function sendMobilizationAlert(input: {
  userId: string;
  message: string;
  emptySlotIndexes: number[];
}) {
  const { error } = await supabase.from("mobilization_alerts").insert({
    author_id: input.userId,
    message: input.message.trim(),
    empty_slot_indexes: input.emptySlotIndexes,
  } as any);
  if (error) throw error;
}

export async function fetchRecentAlerts(limit = 10): Promise<MobilizationAlert[]> {
  const { data, error } = await supabase
    .from("mobilization_alerts")
    .select("id, message, empty_slot_indexes, author_id, created_at")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  const rows = data ?? [];
  const ids = Array.from(new Set(rows.map((r: any) => r.author_id).filter(Boolean)));
  const nameById = new Map<string, string>();
  if (ids.length > 0) {
    const { data: profiles } = await supabase.from("profiles").select("id, full_name").in("id", ids);
    (profiles ?? []).forEach((p: any) => nameById.set(p.id, p.full_name ?? "Admin"));
  }
  return rows.map((r: any) => ({
    id: r.id,
    message: r.message,
    emptySlotIndexes: r.empty_slot_indexes ?? [],
    authorName: nameById.get(r.author_id) ?? "Admin",
    createdAt: timeAgo(r.created_at),
  }));
}

// ---------- Passagem do bastão ----------
export interface BatonInfo {
  previous: { name: string; slotIndex: number } | null;
  next: { name: string; slotIndex: number } | null;
  minutesLeftInCurrentSlot: number;
}

export async function fetchBatonForUser(userId: string): Promise<BatonInfo | null> {
  const total = getSlotsPerDay();
  const nowIdx = currentSlotIndex();
  const prevIdx = (nowIdx + total - 1) % total;
  const nextIdx = (nowIdx + 1) % total;

  const { data: slots } = await supabase
    .from("prayer_slots")
    .select("id, slot_index")
    .in("slot_index", [prevIdx, nowIdx, nextIdx]);
  if (!slots || slots.length === 0) return null;

  const idByIdx = new Map<number, string>();
  slots.forEach((s: any) => idByIdx.set(s.slot_index, s.id));
  const currentSlotId = idByIdx.get(nowIdx);
  if (!currentSlotId) return null;

  const slotIds = slots.map((s: any) => s.id);
  const { data: reservs } = await supabase
    .from("slot_reservations")
    .select("slot_id, user_id")
    .in("slot_id", slotIds);
  const list = reservs ?? [];

  const isMine = list.some((r: any) => r.slot_id === currentSlotId && r.user_id === userId);
  if (!isMine) return null;

  const userIds = Array.from(new Set(list.map((r: any) => r.user_id).filter(Boolean)));
  const nameById = new Map<string, string>();
  if (userIds.length > 0) {
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, full_name")
      .in("id", userIds);
    (profiles ?? []).forEach((p: any) => nameById.set(p.id, p.full_name ?? "Intercessor(a)"));
  }

  const pickName = (slotIdx: number) => {
    const slotId = idByIdx.get(slotIdx);
    if (!slotId) return null;
    const others = list.filter((r: any) => r.slot_id === slotId && r.user_id !== userId);
    const r = others[0] ?? list.find((r: any) => r.slot_id === slotId);
    if (!r) return null;
    return { name: nameById.get(r.user_id) ?? "Intercessor(a)", slotIndex: slotIdx };
  };

  const now = new Date();
  const dur = getSlotDuration();
  const minutesLeftInCurrentSlot = dur - ((now.getHours() * 60 + now.getMinutes()) % dur);

  return {
    previous: pickName(prevIdx),
    next: pickName(nextIdx),
    minutesLeftInCurrentSlot,
  };
}

function timeAgo(iso: string) {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return "agora";
  if (diff < 3600) return `${Math.floor(diff / 60)}min`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h`;
  return `${Math.floor(diff / 86400)}d`;
}

// Slots orados hoje (visível para toda a comunidade) — usa view pública sem user_id.
export async function fetchPrayedSlotIdsToday(): Promise<Set<string>> {
  const start = new Date();
  start.setHours(0, 0, 0, 0);

  const { data, error } = await supabase
    .from("prayed_slots_public" as any)
    .select("slot_id, prayed_at")
    .gte("prayed_at", start.toISOString());

  if (error) {
    console.warn("fetchPrayedSlotIdsToday:", error.message);
    return new Set();
  }

  const now = new Date();
  // Antes do meio-dia: comportamento normal
  if (now.getHours() < 12) {
    return new Set((data ?? []).map((r: any) => r.slot_id).filter(Boolean));
  }

  // Após as 12:00 o slot 23:45 (índice 95) só conta se foi orado após o meio-dia.
  // Isso evita que uma oração da meia-noite deixe o slot verde o dia inteiro.
  const noon = new Date();
  noon.setHours(12, 0, 0, 0);

  const { data: slot95 } = await supabase
    .from("prayer_slots")
    .select("id")
    .eq("slot_index", 95)
    .maybeSingle();

  const result = new Set<string>();
  for (const row of (data ?? []) as any[]) {
    if (!row.slot_id) continue;
    if (slot95?.id && row.slot_id === slot95.id) {
      if (new Date(row.prayed_at) >= noon) result.add(row.slot_id);
    } else {
      result.add(row.slot_id);
    }
  }
  return result;
}

export interface PrayedSlotHistoryEntry {
  count: number;
  lastAt: string;
}

// Histórico do usuário: turnos onde já orou nos últimos N dias.
// Usa a tabela prayer_logs (filtra pelo user_id sob RLS).
export async function fetchPrayedSlotIdsHistory(
  userId: string,
  days = 90,
): Promise<Map<string, PrayedSlotHistoryEntry>> {
  const since = new Date();
  since.setDate(since.getDate() - days);
  since.setHours(0, 0, 0, 0);
  const { data, error } = await supabase
    .from("prayer_logs")
    .select("slot_id, prayed_at")
    .eq("user_id", userId)
    .gte("prayed_at", since.toISOString())
    .order("prayed_at", { ascending: false })
    .limit(2000);
  if (error) {
    console.warn("fetchPrayedSlotIdsHistory:", error.message);
    return new Map();
  }
  const map = new Map<string, PrayedSlotHistoryEntry>();
  (data ?? []).forEach((r: any) => {
    if (!r.slot_id) return;
    const entry = map.get(r.slot_id);
    if (entry) {
      entry.count += 1;
    } else {
      map.set(r.slot_id, { count: 1, lastAt: r.prayed_at });
    }
  });
  return map;
}


// Verifica se o usuário tem ao menos 1 slot reservado.
export async function userHasAnyReservation(userId: string): Promise<boolean> {
  const { count } = await supabase
    .from("slot_reservations")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId);
  return (count ?? 0) > 0;
}

// ---------- Engajamento (métricas do usuário) ----------
export interface MetricPeriods {
  today: number;
  d7: number;
  d30: number;
  total: number;
}

export interface EngagementSeriesPoint {
  date: string;
  label: string;
  likesReceived: number;
  likesSent: number;
  prayersReceived: number;
  prayersSent: number;
  commentsReceived: number;
  commentsSent: number;
  active: 0 | 1;
}

export interface EngagementMetrics {
  kpis: {
    likes: { received: MetricPeriods; sent: MetricPeriods };
    prayers: { received: MetricPeriods; sent: MetricPeriods };
    comments: { received: MetricPeriods; sent: MetricPeriods };
    requestsPublished: MetricPeriods;
    activeDays30d: number;
    streak: number;
  };
  series: EngagementSeriesPoint[];
}

const dayKey = (iso: string | Date) => {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const da = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${da}`;
};

const dayLabel = (key: string) => {
  const [, m, d] = key.split("-");
  return `${d}/${m}`;
};

function aggregate(timestamps: string[], days30Start: Date) {
  const today = dayKey(new Date());
  const now = Date.now();
  const ms7 = 7 * 24 * 60 * 60 * 1000;
  const ms30 = 30 * 24 * 60 * 60 * 1000;
  const periods: MetricPeriods = { today: 0, d7: 0, d30: 0, total: timestamps.length };
  const byDay = new Map<string, number>();
  timestamps.forEach((iso) => {
    const t = new Date(iso).getTime();
    const k = dayKey(iso);
    if (k === today) periods.today += 1;
    if (now - t <= ms7) periods.d7 += 1;
    if (now - t <= ms30) periods.d30 += 1;
    if (t >= days30Start.getTime()) byDay.set(k, (byDay.get(k) ?? 0) + 1);
  });
  return { periods, byDay };
}

export async function fetchEngagementMetrics(userId: string): Promise<EngagementMetrics> {
  const days30Start = new Date();
  days30Start.setDate(days30Start.getDate() - 29);
  days30Start.setHours(0, 0, 0, 0);
  const sinceIso = days30Start.toISOString();

  // Pedidos do usuário (para "recebidos")
  const { data: myReqs } = await supabase
    .from("prayer_requests")
    .select("id, created_at")
    .eq("author_id", userId);
  const myReqIds = (myReqs ?? []).map((r: any) => r.id as string);

  const empty = { data: [] as any[] };
  const queries: any[] = [
    supabase.from("prayer_request_likes" as any).select("created_at").eq("user_id", userId).gte("created_at", sinceIso),
    supabase.from("request_supporters").select("created_at").eq("user_id", userId).gte("created_at", sinceIso),
    supabase.from("prayer_request_comments" as any).select("created_at").eq("user_id", userId).gte("created_at", sinceIso),
    supabase.from("prayer_logs").select("prayed_at").eq("user_id", userId).gte("prayed_at", sinceIso),
    myReqIds.length
      ? supabase.from("prayer_request_likes" as any).select("created_at").in("request_id", myReqIds).neq("user_id", userId).gte("created_at", sinceIso)
      : Promise.resolve(empty),
    myReqIds.length
      ? supabase.from("request_supporters").select("created_at").in("request_id", myReqIds).neq("user_id", userId).gte("created_at", sinceIso)
      : Promise.resolve(empty),
    myReqIds.length
      ? supabase.from("prayer_request_comments" as any).select("created_at").in("request_id", myReqIds).neq("user_id", userId).gte("created_at", sinceIso)
      : Promise.resolve(empty),
    // totals (count head)
    supabase.from("prayer_request_likes" as any).select("id", { count: "exact", head: true }).eq("user_id", userId),
    supabase.from("request_supporters").select("id", { count: "exact", head: true }).eq("user_id", userId),
    supabase.from("prayer_request_comments" as any).select("id", { count: "exact", head: true }).eq("user_id", userId),
    myReqIds.length
      ? supabase.from("prayer_request_likes" as any).select("id", { count: "exact", head: true }).in("request_id", myReqIds).neq("user_id", userId)
      : Promise.resolve({ count: 0 }),
    myReqIds.length
      ? supabase.from("request_supporters").select("id", { count: "exact", head: true }).in("request_id", myReqIds).neq("user_id", userId)
      : Promise.resolve({ count: 0 }),
    myReqIds.length
      ? supabase.from("prayer_request_comments" as any).select("id", { count: "exact", head: true }).in("request_id", myReqIds).neq("user_id", userId)
      : Promise.resolve({ count: 0 }),
    fetchUserStreak(userId).catch(() => 0),
  ];
  const [
    likesSent30, supSent30, comSent30, logs30,
    likesRcv30, supRcv30, comRcv30,
    likesSentTotal, supSentTotal, comSentTotal,
    likesRcvTotal, supRcvTotal, comRcvTotal,
    streak,
  ] = await Promise.all(queries);

  const ts = (rows: any[], col: string) => (rows ?? []).map((r: any) => r[col] as string);

  const likesSent = aggregate(ts(likesSent30.data, "created_at"), days30Start);
  const supSent  = aggregate(ts(supSent30.data,  "created_at"), days30Start);
  const comSent  = aggregate(ts(comSent30.data,  "created_at"), days30Start);
  const likesRcv = aggregate(ts(likesRcv30.data, "created_at"), days30Start);
  const supRcv   = aggregate(ts(supRcv30.data,   "created_at"), days30Start);
  const comRcv   = aggregate(ts(comRcv30.data,   "created_at"), days30Start);
  const reqsAgg  = aggregate(ts(myReqs ?? [],    "created_at"), days30Start);
  const logsAgg  = aggregate(ts(logs30.data,     "prayed_at"),  days30Start);

  // Override totals com count exato
  likesSent.periods.total = likesSentTotal.count ?? likesSent.periods.total;
  supSent.periods.total   = supSentTotal.count   ?? supSent.periods.total;
  comSent.periods.total   = comSentTotal.count   ?? comSent.periods.total;
  likesRcv.periods.total  = likesRcvTotal.count  ?? likesRcv.periods.total;
  supRcv.periods.total    = supRcvTotal.count    ?? supRcv.periods.total;
  comRcv.periods.total    = comRcvTotal.count    ?? comRcv.periods.total;

  // Series: 30 dias
  const series: EngagementSeriesPoint[] = [];
  const cursor = new Date(days30Start);
  for (let i = 0; i < 30; i++) {
    const k = dayKey(cursor);
    series.push({
      date: k,
      label: dayLabel(k),
      likesReceived: likesRcv.byDay.get(k) ?? 0,
      likesSent: likesSent.byDay.get(k) ?? 0,
      prayersReceived: supRcv.byDay.get(k) ?? 0,
      prayersSent: supSent.byDay.get(k) ?? 0,
      commentsReceived: comRcv.byDay.get(k) ?? 0,
      commentsSent: comSent.byDay.get(k) ?? 0,
      active: (logsAgg.byDay.get(k) ?? 0) > 0 ? 1 : 0,
    });
    cursor.setDate(cursor.getDate() + 1);
  }

  const activeDays30d = series.reduce((acc, p) => acc + p.active, 0);

  return {
    kpis: {
      likes:    { received: likesRcv.periods, sent: likesSent.periods },
      prayers:  { received: supRcv.periods,   sent: supSent.periods },
      comments: { received: comRcv.periods,   sent: comSent.periods },
      requestsPublished: reqsAgg.periods,
      activeDays30d,
      streak: streak as number,
    },
    series,
  };
}
