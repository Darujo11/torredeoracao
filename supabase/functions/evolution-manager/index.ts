import { createClient, SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";

type ChurchInfo = { slug: string | null; short_name: string | null; name: string | null };
type RoleRow    = { church_id: string | null; churches: ChurchInfo | null };
type ProfileRow = { church_id: string | null; churches: ChurchInfo | null };
type UserRoleRow = { role: string };

const ALLOWED_ORIGIN = Deno.env.get("APP_ORIGIN") ?? "https://torredeoracao.lovable.app";

const CORS = {
  "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, GET, DELETE, OPTIONS",
};

const EVOLUTION_URL = "https://evolution.autozapx.com";

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });
}

function evoHeaders(apiKey: string) {
  return { "apikey": apiKey, "Content-Type": "application/json" };
}

function slugify(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

async function getInstanceName(supa: SupabaseClient, userId: string): Promise<string | null> {
  // Try leader role first
  const { data: role, error: roleErr } = await supa
    .from("user_roles")
    .select("church_id, churches(slug, short_name, name)")
    .eq("user_id", userId)
    .eq("role", "leader")
    .maybeSingle() as { data: RoleRow | null; error: { message: string } | null };

  if (roleErr) throw new Error(`Erro ao buscar role do usuário: ${roleErr.message}`);

  const rc = role?.churches;
  if (rc) {
    const id = rc.slug ?? slugify(rc.short_name ?? rc.name ?? "");
    if (id) return id;
  }

  // Fallback: profile church
  const { data: profile, error: profileErr } = await supa
    .from("profiles")
    .select("church_id, churches(slug, short_name, name)")
    .eq("id", userId)
    .maybeSingle() as { data: ProfileRow | null; error: { message: string } | null };

  if (profileErr) throw new Error(`Erro ao buscar perfil do usuário: ${profileErr.message}`);

  const pc = profile?.churches;
  if (pc) {
    const id = pc.slug ?? slugify(pc.short_name ?? pc.name ?? "");
    if (id) return id;
  }

  return null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });

  const apiKey = Deno.env.get("API_KEY_GLOBAL");
  if (!apiKey) return json({ error: "API_KEY_GLOBAL não configurada" }, 500);

  const supa = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  const authHeader = req.headers.get("authorization") ?? "";
  const { data: { user }, error: authErr } = await supa.auth.getUser(
    authHeader.replace("Bearer ", ""),
  );
  if (authErr || !user) return json({ error: "Não autorizado" }, 401);

  const { data: roles } = await supa
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id);
  const roleNames = ((roles ?? []) as UserRoleRow[]).map((r) => r.role);
  if (!roleNames.includes("admin") && !roleNames.includes("leader")) {
    return json({ error: "Permissão insuficiente" }, 403);
  }

  let instanceName: string | null;
  try {
    instanceName = await getInstanceName(supa, user.id);
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : "Erro ao buscar configuração da igreja";
    return json({ error: msg }, 500);
  }
  if (!instanceName) return json({ error: "Nenhuma igreja vinculada a este admin" }, 400);

  const url = new URL(req.url);
  const action = url.searchParams.get("action") ?? "";

  // ── STATUS ─────────────────────────────────────────────────────────────
  if (action === "status") {
    try {
      const res = await fetch(
        `${EVOLUTION_URL}/instance/connectionState/${instanceName}`,
        { headers: evoHeaders(apiKey) },
      );
      // Resposta não-OK (ex: 404 = instância não existe) → estado not-found, sem erro
      if (!res.ok) {
        return json({ instanceName, instance: { state: "not-found" } });
      }
      const data = await res.json();
      return json({ instanceName, ...data });
    } catch {
      return json({ instanceName, instance: { state: "not-found" } });
    }
  }

  // ── CREATE ─────────────────────────────────────────────────────────────
  if (action === "create" && req.method === "POST") {
    const res = await fetch(`${EVOLUTION_URL}/instance/create`, {
      method: "POST",
      headers: evoHeaders(apiKey),
      body: JSON.stringify({
        instanceName,
        qrcode: true,
        integration: "WHATSAPP-BAILEYS",
      }),
    });
    const data = await res.json();
    if (!res.ok) return json({ error: data?.message ?? "Falha ao criar instância" });
    return json({ instanceName, ...data });
  }

  // ── QRCODE ─────────────────────────────────────────────────────────────
  if (action === "qrcode") {
    const res = await fetch(
      `${EVOLUTION_URL}/instance/connect/${instanceName}`,
      { headers: evoHeaders(apiKey) },
    );
    const data = await res.json();
    if (!res.ok) return json({ error: data?.message ?? "QR code indisponível" });
    return json({ instanceName, ...data });
  }

  // ── PAIRING CODE ───────────────────────────────────────────────────────
  if (action === "pairing-code" && req.method === "POST") {
    const body = await req.json().catch(() => ({}));
    const phone = `${body.phone ?? ""}`.replace(/\D/g, "");
    if (!phone || phone.length < 10) return json({ error: "Número inválido" }, 400);
    const res = await fetch(
      `${EVOLUTION_URL}/instance/pairingCode/${instanceName}`,
      {
        method: "POST",
        headers: evoHeaders(apiKey),
        body: JSON.stringify({ phoneNumber: phone }),
      },
    );
    const data = await res.json();
    if (!res.ok) return json({ error: data?.message ?? "Falha ao gerar código" });
    return json({ instanceName, ...data });
  }

  // ── DISCONNECT / DELETE ────────────────────────────────────────────────
  if (action === "disconnect" && req.method === "DELETE") {
    const res = await fetch(
      `${EVOLUTION_URL}/instance/delete/${instanceName}`,
      { method: "DELETE", headers: evoHeaders(apiKey) },
    );
    const data = await res.json().catch(() => ({}));
    return json({ instanceName, ...data });
  }

  return json({ error: "Ação desconhecida" }, 400);
});
