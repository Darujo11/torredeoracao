import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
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

async function getInstanceName(supa: any, userId: string): Promise<string | null> {
  // Try leader role first
  const { data: role } = await supa
    .from("user_roles")
    .select("church_id, churches(slug)")
    .eq("user_id", userId)
    .eq("role", "leader")
    .maybeSingle();

  if ((role as any)?.churches?.slug) return (role as any).churches.slug;

  // Fallback: profile church
  const { data: profile } = await supa
    .from("profiles")
    .select("church_id, churches(slug)")
    .eq("id", userId)
    .maybeSingle();

  return (profile as any)?.churches?.slug ?? null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });

  const apiKey = Deno.env.get("API_KEY_GLOBAL");
  if (!apiKey) return json({ error: "API_KEY_GLOBAL não configurada" }, 500);

  const supa = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  // Autenticar usuário
  const authHeader = req.headers.get("authorization") ?? "";
  const { data: { user }, error: authErr } = await supa.auth.getUser(
    authHeader.replace("Bearer ", ""),
  );
  if (authErr || !user) return json({ error: "Não autorizado" }, 401);

  // Verificar papel admin ou leader
  const { data: roles } = await supa
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id);
  const roleNames = ((roles ?? []) as any[]).map((r) => r.role);
  if (!roleNames.includes("admin") && !roleNames.includes("leader")) {
    return json({ error: "Permissão insuficiente" }, 403);
  }

  // Obter nome da instância (slug da igreja)
  const instanceName = await getInstanceName(supa, user.id);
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
    return json({ instanceName, ...data }, res.ok ? 200 : res.status);
  }

  // ── QRCODE ─────────────────────────────────────────────────────────────
  if (action === "qrcode") {
    const res = await fetch(
      `${EVOLUTION_URL}/instance/connect/${instanceName}`,
      { headers: evoHeaders(apiKey) },
    );
    const data = await res.json();
    return json({ instanceName, ...data }, res.ok ? 200 : res.status);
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
    return json({ instanceName, ...data }, res.ok ? 200 : res.status);
  }

  // ── DISCONNECT / DELETE ────────────────────────────────────────────────
  if (action === "disconnect" && req.method === "DELETE") {
    const res = await fetch(
      `${EVOLUTION_URL}/instance/delete/${instanceName}`,
      { method: "DELETE", headers: evoHeaders(apiKey) },
    );
    const data = await res.json().catch(() => ({}));
    return json({ instanceName, ...data }, res.ok ? 200 : res.status);
  }

  return json({ error: "Ação desconhecida" }, 400);
});
