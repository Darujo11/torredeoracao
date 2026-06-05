import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const ALLOWED_ORIGIN = Deno.env.get("APP_ORIGIN") ?? "https://torredeoracao.lovable.app";

const CORS = {
  "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, DELETE, OPTIONS",
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });
}

// Usa o refresh token OAuth para obter um access token válido.
// Arquivos ficam no Google Drive do próprio usuário — sem quota de service account.
async function getAccessToken(): Promise<string> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: Deno.env.get("GOOGLE_CLIENT_ID") ?? "",
      client_secret: Deno.env.get("GOOGLE_CLIENT_SECRET") ?? "",
      refresh_token: Deno.env.get("GOOGLE_REFRESH_TOKEN") ?? "",
      grant_type: "refresh_token",
    }),
  });

  const data = await res.json();
  if (!data.access_token) {
    throw new Error(`Erro ao obter token Google: ${JSON.stringify(data)}`);
  }
  return data.access_token as string;
}

async function driveUpload(
  token: string,
  fileName: string,
  mimeType: string,
  fileBytes: Uint8Array,
  folderId?: string,
): Promise<string> {
  const meta: Record<string, unknown> = { name: fileName };
  if (folderId) meta.parents = [folderId];

  const boundary = `tb${Date.now()}`;
  const enc = new TextEncoder();
  const metaPart = enc.encode(
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n`,
  );
  const fileHead = enc.encode(`--${boundary}\r\nContent-Type: ${mimeType}\r\n\r\n`);
  const close = enc.encode(`\r\n--${boundary}--`);

  const body = new Uint8Array(metaPart.length + fileHead.length + fileBytes.length + close.length);
  let offset = 0;
  body.set(metaPart, offset); offset += metaPart.length;
  body.set(fileHead, offset); offset += fileHead.length;
  body.set(fileBytes, offset); offset += fileBytes.length;
  body.set(close, offset);

  const res = await fetch(
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": `multipart/related; boundary="${boundary}"`,
      },
      body,
    },
  );

  if (!res.ok) throw new Error(`Drive upload falhou (${res.status}): ${await res.text()}`);
  const data = await res.json();
  return data.id as string;
}

async function driveShare(token: string, fileId: string): Promise<void> {
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${fileId}/permissions`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ role: "reader", type: "anyone" }),
    },
  );
  if (!res.ok) {
    throw new Error(`Falha ao tornar arquivo público (${res.status}): ${await res.text()}`);
  }
}

async function driveDelete(token: string, fileId: string): Promise<void> {
  await fetch(
    `https://www.googleapis.com/drive/v3/files/${fileId}`,
    {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    },
  );
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });

  const supa = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  // Auth — somente admins
  const authHeader = req.headers.get("Authorization");
  if (!authHeader) return json({ error: "Não autenticado" }, 401);

  const { data: { user }, error: authErr } = await supa.auth.getUser(
    authHeader.replace("Bearer ", ""),
  );
  if (authErr || !user) return json({ error: "Token inválido" }, 401);

  const { data: roleRow } = await supa
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id)
    .eq("role", "admin")
    .maybeSingle();
  if (!roleRow) return json({ error: "Acesso negado — somente admins" }, 403);

  // Verificar secrets obrigatórios
  if (!Deno.env.get("GOOGLE_CLIENT_ID")) return json({ error: "GOOGLE_CLIENT_ID não configurado" }, 500);
  if (!Deno.env.get("GOOGLE_CLIENT_SECRET")) return json({ error: "GOOGLE_CLIENT_SECRET não configurado" }, 500);
  if (!Deno.env.get("GOOGLE_REFRESH_TOKEN")) return json({ error: "GOOGLE_REFRESH_TOKEN não configurado" }, 500);

  const folderId = Deno.env.get("GOOGLE_DRIVE_FOLDER_ID") || undefined;

  // ── DELETE — remove do Drive + banco ──────────────────────────────────
  if (req.method === "DELETE") {
    const url = new URL(req.url);
    const docId = url.searchParams.get("id");
    if (!docId) return json({ error: "Parâmetro 'id' é obrigatório" }, 400);

    const { data: doc } = await supa
      .from("documents")
      .select("drive_file_id, uploaded_by")
      .eq("id", docId)
      .maybeSingle();

    if (!doc) return json({ error: "Documento não encontrado" }, 404);
    if (doc.uploaded_by !== user.id) return json({ error: "Você só pode remover seus próprios documentos" }, 403);

    if (doc?.drive_file_id) {
      try {
        const token = await getAccessToken();
        await driveDelete(token, doc.drive_file_id);
      } catch (_) {
        // Remove do banco mesmo que o Drive falhe
      }
    }

    await supa.from("documents").delete().eq("id", docId);
    return json({ ok: true });
  }

  // ── POST — upload ──────────────────────────────────────────────────────
  if (req.method !== "POST") return json({ error: "Método não permitido" }, 405);

  const ct = req.headers.get("Content-Type") ?? "";
  if (!ct.includes("multipart/form-data")) {
    return json({ error: "Esperado Content-Type: multipart/form-data" }, 400);
  }

  const formData = await req.formData();
  const file = formData.get("file") as File | null;
  const title = (formData.get("title") as string | null)?.trim();
  const description = (formData.get("description") as string | null)?.trim() || null;

  if (!file) return json({ error: "Campo 'file' é obrigatório" }, 400);
  if (!title) return json({ error: "Campo 'title' é obrigatório" }, 400);

  const ALLOWED = [
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ];
  if (!ALLOWED.includes(file.type)) {
    return json({ error: "Tipo de arquivo não suportado. Use PDF, DOC ou DOCX." }, 400);
  }

  const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
  if (file.size > MAX_FILE_BYTES) {
    return json({ error: "Arquivo muito grande. O limite é 10 MB." }, 400);
  }

  const fileBytes = new Uint8Array(await file.arrayBuffer());

  // Detecta church_id: líderes têm o seu automaticamente; admin global usa o do form
  let churchId: string | null = null;
  const { data: leaderRole } = await supa
    .from("user_roles")
    .select("church_id")
    .eq("user_id", user.id)
    .eq("role", "leader")
    .maybeSingle();
  if (leaderRole?.church_id) {
    churchId = leaderRole.church_id;
  } else {
    churchId = (formData.get("church_id") as string | null) || null;
  }

  try {
    const token = await getAccessToken();
    const fileId = await driveUpload(token, file.name, file.type, fileBytes, folderId);
    await driveShare(token, fileId);

    const driveLink = `https://drive.google.com/file/d/${fileId}/view?usp=sharing`;

    const { data: doc, error: dbErr } = await supa
      .from("documents")
      .insert({
        title,
        description,
        drive_file_id: fileId,
        drive_link: driveLink,
        file_name: file.name,
        mime_type: file.type,
        size_bytes: fileBytes.length,
        uploaded_by: user.id,
        church_id: churchId,
      })
      .select()
      .single();

    if (dbErr) {
      try { await driveDelete(token, fileId); } catch (_) {}
      throw new Error(dbErr.message);
    }

    // Mantém sempre o link mais recente por igreja em documentos_links
    if (churchId) {
      const { data: church } = await supa
        .from("churches")
        .select("short_name, name")
        .eq("id", churchId)
        .maybeSingle();
      await supa.from("documentos_links").upsert(
        {
          church_id: churchId,
          church_name: church?.short_name ?? church?.name ?? null,
          drive_link: driveLink,
          title,
          document_id: doc.id,
        },
        { onConflict: "church_id" }
      );
    }

    return json(doc);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Erro desconhecido";
    return json({ error: msg }, 500);
  }
});
