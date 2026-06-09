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

  // Usa limit(1) para evitar erro quando há múltiplos perfis com o mesmo telefone
  const { data: rows } = await supabase
    .from("profiles")
    .select("id, full_name")
    .eq("phone", digits)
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
    body: JSON.stringify({ number: `55${digits}`, text: msg1 }),
  });

  if (!evoRes1.ok) {
    const evoBody = await evoRes1.text();
    console.error("Evolution API error (msg1):", evoRes1.status, evoBody);
    return json(req, { success: true, whatsapp_error: `${evoRes1.status}: ${evoBody}` });
  }

  // Aguarda 10s para o WhatsApp carregar o preview do link antes de enviar a senha
  await new Promise((resolve) => setTimeout(resolve, 10000));

  const evoRes2 = await fetch(`${EVOLUTION_URL}/message/sendText/${INSTANCE}`, {
    method: "POST",
    headers: { "apikey": apiKey, "Content-Type": "application/json" },
    body: JSON.stringify({ number: `55${digits}`, text: newPassword }),
  });

  if (!evoRes2.ok) {
    const evoBody = await evoRes2.text();
    console.error("Evolution API error (msg2):", evoRes2.status, evoBody);
    return json(req, { success: true, whatsapp_error: `${evoRes2.status}: ${evoBody}` });
  }

  return json(req, { success: true });
});
