import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const EVOLUTION_URL = "https://evolution.autozapx.com";
const INSTANCE = "escala";

function corsHeaders(req: Request) {
  const origin = req.headers.get("Origin") ?? "*";
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };
}

function json(req: Request, data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders(req), "Content-Type": "application/json" },
  });
}

function generatePassword(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let pwd = "";
  const array = new Uint8Array(8);
  crypto.getRandomValues(array);
  for (const byte of array) {
    pwd += chars[byte % chars.length];
  }
  return pwd;
}

// Limites contra abuso (qualquer pessoa pode chamar esta função sem login).
// Pedidos acima do limite por número recebem a mesma resposta genérica de
// sucesso, sem trocar a senha, para não revelar se o número existe.
const PHONE_COOLDOWN_MIN = 15; // no máximo 1 troca a cada 15 min por número
const PHONE_MAX_PER_DAY = 3; // e no máximo 3 por dia
const IP_MAX_PER_HOUR = 10; // por IP, contando qualquer número

function minutesAgo(min: number): string {
  return new Date(Date.now() - min * 60_000).toISOString();
}

function clientIp(req: Request): string | null {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return req.headers.get("cf-connecting-ip") ?? req.headers.get("x-real-ip");
}

// Contas antigas têm o telefone salvo com o 55 na frente; aceita as duas formas.
function phoneVariants(digits: string): string[] {
  const list = [digits];
  if (digits.startsWith("55") && (digits.length === 12 || digits.length === 13)) list.push(digits.slice(2));
  if (digits.length === 10 || digits.length === 11) list.push(`55${digits}`);
  return list;
}

function whatsappNumber(digits: string): string {
  return digits.startsWith("55") && digits.length >= 12 ? digits : `55${digits}`;
}

function firstName(fullName: string | null): string {
  if (!fullName) return "Intercessor";
  return fullName.trim().split(/\s+/)[0];
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders(req) });
  if (req.method !== "POST") return json(req, { error: "Method not allowed" }, 405);

  const apiKey = Deno.env.get("tokeninstancia");
  if (!apiKey) return json(req, { error: "Configuração interna ausente" }, 500);

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );

  let body: { phone?: string };
  try {
    body = await req.json();
  } catch {
    return json(req, { error: "Corpo inválido" }, 400);
  }

  const digits = (body.phone ?? "").replace(/\D/g, "");
  if (digits.length < 10) {
    return json(req, { error: "Número de WhatsApp inválido" }, 400);
  }

  const variants = phoneVariants(digits);
  const ip = clientIp(req);

  // Limite por IP: responde 429 (o app mostra "tente novamente").
  if (ip) {
    const { count: ipCount, error: ipErr } = await supabase
      .from("password_recovery_requests")
      .select("id", { count: "exact", head: true })
      .eq("ip", ip)
      .gte("created_at", minutesAgo(60));
    if (ipErr) {
      console.error("Erro ao checar limite por IP:", ipErr.message);
      return json(req, { error: "Tente novamente mais tarde" }, 503);
    }
    if ((ipCount ?? 0) >= IP_MAX_PER_HOUR) {
      return json(req, { error: "Muitas tentativas. Tente novamente mais tarde." }, 429);
    }
  }

  // Limite por número (conta as variantes com/sem 55 juntas).
  const { data: recent, error: recentErr } = await supabase
    .from("password_recovery_requests")
    .select("created_at")
    .in("phone", variants)
    .gte("created_at", minutesAgo(24 * 60));
  if (recentErr) {
    console.error("Erro ao checar limite por número:", recentErr.message);
    return json(req, { error: "Tente novamente mais tarde" }, 503);
  }

  const { error: logErr } = await supabase
    .from("password_recovery_requests")
    .insert({ phone: digits, ip });
  if (logErr) {
    console.error("Erro ao registrar pedido:", logErr.message);
    return json(req, { error: "Tente novamente mais tarde" }, 503);
  }

  const cooldownStart = Date.now() - PHONE_COOLDOWN_MIN * 60_000;
  const recentRows = recent ?? [];
  if (
    recentRows.length >= PHONE_MAX_PER_DAY ||
    recentRows.some((r) => Date.parse(r.created_at) >= cooldownStart)
  ) {
    return json(req, { success: true });
  }

  // Usa limit(1) para evitar erro quando há múltiplos perfis com o mesmo telefone
  const { data: rows } = await supabase
    .from("profiles")
    .select("id, full_name, phone")
    .in("phone", variants)
    .limit(1);

  const profile = rows?.[0] ?? null;

  // Resposta genérica — não vaza se o número existe ou não
  if (!profile) {
    return json(req, { success: true });
  }

  const newPassword = generatePassword();

  // Atualiza senha no Supabase Auth
  const { error: updateErr } = await supabase.auth.admin.updateUserById(profile.id, {
    password: newPassword,
  });
  if (updateErr) {
    console.error("Erro ao atualizar senha:", updateErr.message);
    return json(req, { error: "Não foi possível redefinir a senha" }, 500);
  }

  // Envia mensagem 1: instrução
  const nome = firstName(profile.full_name);
  const waNumber = whatsappNumber(profile.phone ?? digits);
  const msg1 =
    `Olá, ${nome}! 🙏\n\n` +
    `Recebemos um pedido de recuperação de senha para sua conta na *Torre de Oração 24h*.\n\n` +
    `Sua nova senha chegará na próxima mensagem. Copie e use para acessar:\n` +
    `https://sentinela.vidanovaguarus.com.br/login\n\n` +
    `Após entrar, recomendamos que troque sua senha em *Perfil → Alterar Senha*.\n\n` +
    `Que Deus abençoe sua vigília! 🔥`;

  const evoRes1 = await fetch(`${EVOLUTION_URL}/message/sendText/${INSTANCE}`, {
    method: "POST",
    headers: { "apikey": apiKey, "Content-Type": "application/json" },
    body: JSON.stringify({ number: waNumber, text: msg1 }),
  });

  if (!evoRes1.ok) {
    const evoBody = await evoRes1.text();
    console.error("Evolution API error (msg1):", evoRes1.status, evoBody);
    return json(req, { success: true });
  }

  // Aguarda 10s para o WhatsApp carregar o preview do link antes de enviar a senha
  await new Promise((resolve) => setTimeout(resolve, 10000));

  const evoRes2 = await fetch(`${EVOLUTION_URL}/message/sendText/${INSTANCE}`, {
    method: "POST",
    headers: { "apikey": apiKey, "Content-Type": "application/json" },
    body: JSON.stringify({ number: waNumber, text: newPassword }),
  });

  if (!evoRes2.ok) {
    const evoBody = await evoRes2.text();
    console.error("Evolution API error (msg2):", evoRes2.status, evoBody);
    return json(req, { success: true });
  }

  return json(req, { success: true });
});
