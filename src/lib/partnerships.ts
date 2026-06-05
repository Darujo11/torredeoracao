import { supabase } from "@/integrations/supabase/client";

export interface PartnerProfile {
  id: string;
  name: string;
  avatar_url: string | null;
}

export interface Partnership {
  id: string;
  status: "pending" | "active" | "ended";
  iAmRequester: boolean;
  partner: PartnerProfile;
  createdAt: string;
  acceptedAt: string | null;
}

const cleanName = (full_name: string | null | undefined, phone: string | null | undefined) => {
  const digits = (phone ?? "").replace(/\D/g, "");
  const looksLikePhone = full_name && digits && full_name.replace(/\D/g, "") === digits;
  return !full_name || looksLikePhone ? "Intercessor(a)" : full_name;
};

export async function fetchMyPartnerships(userId: string): Promise<Partnership[]> {
  const { data, error } = await supabase
    .from("prayer_partnerships")
    .select("id, requester_id, partner_id, status, created_at, accepted_at")
    .or(`requester_id.eq.${userId},partner_id.eq.${userId}`)
    .neq("status", "ended")
    .order("created_at", { ascending: false });
  if (error) throw error;
  const rows = (data ?? []) as any[];
  if (rows.length === 0) return [];
  const otherIds = Array.from(new Set(rows.map((r) => (r.requester_id === userId ? r.partner_id : r.requester_id))));
  const { data: profs } = await supabase
    .from("profiles")
    .select("id, full_name, avatar_url, phone")
    .in("id", otherIds);
  const byId = new Map<string, PartnerProfile>();
  (profs ?? []).forEach((p: any) => {
    byId.set(p.id, { id: p.id, name: cleanName(p.full_name, p.phone), avatar_url: p.avatar_url ?? null });
  });
  return rows.map((r) => {
    const otherId = r.requester_id === userId ? r.partner_id : r.requester_id;
    return {
      id: r.id,
      status: r.status,
      iAmRequester: r.requester_id === userId,
      partner: byId.get(otherId) ?? { id: otherId, name: "Intercessor(a)", avatar_url: null },
      createdAt: r.created_at,
      acceptedAt: r.accepted_at,
    };
  });
}

export async function searchProfiles(query: string, excludeId: string): Promise<PartnerProfile[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const { data } = await supabase
    .from("profiles")
    .select("id, full_name, avatar_url, phone")
    .ilike("full_name", `%${q}%`)
    .neq("id", excludeId)
    .limit(8);
  return (data ?? []).map((p: any) => ({
    id: p.id,
    name: cleanName(p.full_name, p.phone),
    avatar_url: p.avatar_url ?? null,
  }));
}

export async function invitePartner(requesterId: string, partnerId: string) {
  const { error } = await supabase
    .from("prayer_partnerships")
    .insert({ requester_id: requesterId, partner_id: partnerId, status: "pending" } as any);
  if (error) throw error;
}

export async function acceptPartnership(id: string) {
  const { error } = await supabase
    .from("prayer_partnerships")
    .update({ status: "active", accepted_at: new Date().toISOString() } as any)
    .eq("id", id);
  if (error) throw error;
}

export async function endPartnership(id: string) {
  const { error } = await supabase
    .from("prayer_partnerships")
    .update({ status: "ended", ended_at: new Date().toISOString() } as any)
    .eq("id", id);
  if (error) throw error;
}

// Logs de oração (set de dias) para um usuário
export async function fetchPrayerDaysSet(userId: string, sinceDays = 60): Promise<Set<string>> {
  const since = new Date();
  since.setDate(since.getDate() - sinceDays);
  const { data } = await supabase
    .from("prayer_logs")
    .select("prayed_at")
    .eq("user_id", userId)
    .gte("prayed_at", since.toISOString())
    .order("prayed_at", { ascending: false });
  const days = new Set<string>();
  (data ?? []).forEach((r: any) => days.add(new Date(r.prayed_at).toDateString()));
  return days;
}

export function jointStreak(myDays: Set<string>, theirDays: Set<string>): number {
  let streak = 0;
  const cursor = new Date();
  // Se algum dos dois ainda não orou hoje, recua para ontem para não zerar streak ativo
  if (!myDays.has(cursor.toDateString()) || !theirDays.has(cursor.toDateString())) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (myDays.has(cursor.toDateString()) && theirDays.has(cursor.toDateString())) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export const todayKey = (d = new Date()) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};
