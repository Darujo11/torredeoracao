import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, GET, DELETE, OPTIONS",
};

const EVOLUTION_URL = "https://evolution.autozapx.com";
const INSTANCE = "torre-de-oracao";

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });
}

const REMINDER_VARIANTS = [
  "{{saudacao}}, {{nome}}.\n\nSeu turno na Torre de Oração começa em 30 minutos, às {{horario}}.\nPrepare o coração e entre em vigília. Deus conta com você. 🔥🙏",
  "{{saudacao}}, {{nome}}! Falta meia hora para o seu turno de oração ({{horario}}).\nQue o Espírito Santo te fortaleça neste momento. 🙌",
  "{{saudacao}}, {{nome}}.\nLembrete fraterno: seu horário na Torre é às {{horario}} (em 30 minutos).\n\"Vigiai e orai.\" — Mateus 26:41",
];

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });

  const supa = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  const url = new URL(req.url);
  const action = url.searchParams.get("action") ?? "";

  // Cron jobs bypass user auth via shared secret (set in Supabase Secrets)
  const cronSecret = Deno.env.get("CRON_SECRET") ?? "";
  const incomingCron = req.headers.get("x-cron-secret") ?? "";
  const isCron = action === "cron-reminders" && cronSecret && incomingCron === cronSecret;

  if (!isCron) {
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
  }

  // Secret name exactly as set in Supabase dashboard
  const apiKey = Deno.env.get("API Key Global") ?? Deno.env.get("API_KEY_GLOBAL") ?? "";
  if (!apiKey) return json({ error: "API Key da Evolution não configurada no Supabase Secrets" }, 500);

  const evHeaders = { apikey: apiKey, "Content-Type": "application/json" };

  async function evFetch(method: string, path: string, body?: unknown) {
    const r = await fetch(`${EVOLUTION_URL}${path}`, {
      method,
      headers: evHeaders,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const data = await r.json().catch(() => ({}));
    return { ok: r.ok, status: r.status, data };
  }

  async function evConnect() {
    // Evolution instances can expose connect as GET or POST depending on version/provider.
    const getRes = await evFetch("GET", `/instance/connect/${INSTANCE}`);
    if (getRes.ok) return getRes;
    const postRes = await evFetch("POST", `/instance/connect/${INSTANCE}`);
    if (postRes.ok) return postRes;
    return getRes;
  }

  // Extract QR base64 from Evolution responses (handles multiple shapes/versions)
  function extractQr(data: any): string | null {
    const candidates = [
      data?.qrcode?.base64,
      data?.qrcode?.qrcode,
      data?.qrcode?.image,
      data?.qrcode,
      data?.base64,
      data?.qr,
      data?.data?.qrcode?.base64,
      data?.data?.base64,
      data?.data?.qr,
    ];
    for (const c of candidates) {
      if (typeof c === "string" && c.length > 50) {
        if (c.startsWith("data:image/")) return c;
        // If Evolution returns raw base64, normalize to data URL for frontend <img src>.
        return `data:image/png;base64,${c}`;
      }
    }
    return null;
  }

  function extractPairingCode(data: any): string | null {
    const candidates = [
      data?.pairingCode,
      data?.pairingcode,
      data?.code,
      data?.qrcode?.code,
      data?.data?.pairingCode,
      data?.data?.code,
    ];
    for (const c of candidates) {
      if (typeof c === "string" && c.trim().length >= 6) return c.trim();
    }
    return null;
  }

  function extractState(data: any): string | undefined {
    return data?.instance?.state ?? data?.state;
  }

  function pickVariant(seed: string) {
    let h = 0;
    for (let i = 0; i < seed.length; i++) h = ((h << 5) - h + seed.charCodeAt(i)) | 0;
    const idx = Math.abs(h) % REMINDER_VARIANTS.length;
    return REMINDER_VARIANTS[idx];
  }

  function greetingForHour(hour: number) {
    if (hour >= 5 && hour < 12) return "Bom dia";
    if (hour >= 12 && hour < 18) return "Boa tarde";
    return "Boa noite";
  }

  function renderTemplate(template: string, vars: Record<string, string>) {
    let out = template;
    for (const [key, value] of Object.entries(vars)) {
      out = out.replaceAll(`{{${key}}}`, value);
    }
    return out;
  }

  try {
    switch (action) {
      // ── status ────────────────────────────────────────────────────────────
      case "status": {
        const { ok, data } = await evFetch("GET", `/instance/connectionState/${INSTANCE}`);
        if (!ok) return json({ state: "not_created" });
        const state: string = data?.instance?.state ?? data?.state ?? "close";
        const phone: string | undefined = data?.instance?.profilePictureUrl
          ? undefined
          : data?.instance?.wuid?.replace("@s.whatsapp.net", "");
        return json({ state, phone: phone ?? null });
      }

      // ── start: create or reconnect ───────────────────────────────────────
      case "start": {
        // Create (idempotent: returns error if exists, we then fall through to connect)
        const createRes = await evFetch("POST", "/instance/create", {
          instanceName: INSTANCE,
          qrcode: true,
          integration: "WHATSAPP-BAILEYS",
        });

        let qrBase64 = createRes.ok ? extractQr(createRes.data) : null;

        // Always pull QR via /connect — most reliable across Evolution versions
        // Small delay lets a fresh instance finish booting
        if (createRes.ok) await new Promise((r) => setTimeout(r, 800));

        const connectRes = await evConnect();

        if (!connectRes.ok && !createRes.ok) {
          return json({
            error: "Falha ao conectar instância Evolution",
            detail: connectRes.data ?? createRes.data,
          }, 502);
        }

        if (connectRes.ok) {
          if (extractState(connectRes.data) === "open") {
            return json({ state: "open", qr: null });
          }
          qrBase64 = extractQr(connectRes.data) ?? qrBase64;
        }

        return json({
          state: "connecting",
          qr: qrBase64,
          pairingCode: extractPairingCode(connectRes.data) ?? extractPairingCode(createRes.data),
        });
      }

      // ── qr: refresh QR code ───────────────────────────────────────────────
      case "qr": {
        const { ok, data } = await evConnect();
        if (!ok) return json({ error: "Falha ao obter QR code", detail: data }, 502);
        if (extractState(data) === "open") {
          return json({ state: "open", qr: null });
        }
        return json({
          state: "connecting",
          qr: extractQr(data),
          pairingCode: extractPairingCode(data),
        });
      }

      // ── delete: disconnect and remove instance ────────────────────────────
      case "delete": {
        const { data } = await evFetch("DELETE", `/instance/delete/${INSTANCE}`);
        return json(data);
      }

      // ── send: single message ──────────────────────────────────────────────
      case "send": {
        let body: { number?: string; text?: string };
        try { body = await req.json(); } catch { return json({ error: "JSON inválido" }, 400); }
        const { number, text } = body;
        if (!number || !text) return json({ error: "number e text são obrigatórios" }, 400);
        const { ok, data } = await evFetch("POST", `/message/sendText/${INSTANCE}`, {
          number,
          textMessage: { text },
        });
        return json(data, ok ? 200 : 400);
      }

      // ── send-reminders: bulk send ─────────────────────────────────────────
      case "send-reminders": {
        let body: { text?: string; numbers?: string[] };
        try { body = await req.json(); } catch { return json({ error: "JSON inválido" }, 400); }
        const { text, numbers } = body;
        if (!text || !Array.isArray(numbers) || numbers.length === 0) {
          return json({ error: "text e numbers[] são obrigatórios" }, 400);
        }

        // Sequential to avoid rate-limiting on Evolution API
        let sent = 0;
        let failed = 0;
        for (const number of numbers) {
          const { ok } = await evFetch("POST", `/message/sendText/${INSTANCE}`, {
            number,
            textMessage: { text },
          });
          if (ok) sent++; else failed++;
          // Small delay to avoid flooding
          await new Promise((r) => setTimeout(r, 300));
        }
        return json({ sent, failed, total: numbers.length });
      }

      // ── intercessors: list users with phone who have reservations ─────────
      case "intercessors": {
        const [{ data: rows, error: dbErr }, { data: authData }, { data: profilesData, error: profilesErr }] = await Promise.all([
          supa
            .from("slot_reservations")
            .select("user_id"),
          supa.auth.admin.listUsers({ perPage: 1000 }),
          supa
            .from("profiles")
            .select("id, full_name, phone"),
        ]);

        if (dbErr) return json({ error: dbErr.message }, 500);
        if (profilesErr) return json({ error: profilesErr.message }, 500);

        const profilesById = new Map<string, { full_name: string | null; phone: string | null }>();
        for (const p of (profilesData ?? []) as any[]) {
          profilesById.set(p.id, { full_name: p.full_name ?? null, phone: p.phone ?? null });
        }

        // Build phone fallback from auth email: digits@torredeoracao.app
        const emailPhone = new Map<string, string>();
        for (const u of authData?.users ?? []) {
          if (u.email?.endsWith("@torredeoracao.app")) {
            emailPhone.set(u.id, u.email.replace("@torredeoracao.app", ""));
          }
        }

        const seen = new Set<string>();
        const intercessors = (rows ?? [])
          .reduce((acc: { userId: string; name: string; phone: string }[], r: any) => {
            if (seen.has(r.user_id)) return acc;
            seen.add(r.user_id);
            const profile = profilesById.get(r.user_id);
            const phone = (profile?.phone as string | null)?.replace(/\D/g, "") ||
              emailPhone.get(r.user_id) || "";
            if (!phone) return acc;
            acc.push({
              userId: r.user_id as string,
              name: (profile?.full_name as string | null) ?? "Intercessor",
              phone,
            });
            return acc;
          }, []);

        return json({ intercessors });
      }

      // ── reminder-settings: get/update automatic reminder message ───────────
      case "reminder-settings": {
        if (req.method === "GET") {
          const { data, error } = await supa
            .from("prayer_settings")
            .select("whatsapp_reminder_enabled, whatsapp_reminder_template")
            .eq("id", "global")
            .maybeSingle();
          if (error) return json({ error: error.message }, 500);
          return json({
            enabled: (data as any)?.whatsapp_reminder_enabled ?? true,
            template: (data as any)?.whatsapp_reminder_template ?? null,
          });
        }

        let body: { enabled?: boolean; template?: string | null };
        try { body = await req.json(); } catch { return json({ error: "JSON inválido" }, 400); }

        const enabled = body.enabled ?? true;
        const template = (body.template ?? null)?.trim() || null;
        if (template && template.length > 1200) {
          return json({ error: "Mensagem manual muito longa (máximo 1200 caracteres)." }, 400);
        }

        const { error } = await supa
          .from("prayer_settings")
          .update({
            whatsapp_reminder_enabled: enabled,
            whatsapp_reminder_template: template,
            updated_at: new Date().toISOString(),
          } as any)
          .eq("id", "global");
        if (error) return json({ error: error.message }, 500);
        return json({ ok: true, enabled, template });
      }

      // ── cron-reminders: send 30-min reminders for upcoming slots ──────────
      // Called by pg_cron every 5 min with X-Cron-Secret header.
      case "cron-reminders": {
        const now = new Date();

        const { data: settingsData } = await supa
          .from("prayer_settings")
          .select("whatsapp_reminder_enabled, whatsapp_reminder_template")
          .eq("id", "global")
          .maybeSingle();
        const reminderEnabled = (settingsData as any)?.whatsapp_reminder_enabled ?? true;
        const reminderTemplate = ((settingsData as any)?.whatsapp_reminder_template as string | null) ?? null;
        if (!reminderEnabled) {
          return json({ sent: 0, skipped: 0, failed: 0, total: 0, disabled: true });
        }

        // 1) Fetch reservations + slots + profiles (without relying on FK embeds)
        const [{ data: reservs, error: e1 }, { data: authData }, { data: profilesData, error: eProfiles }, { data: slotsData, error: eSlots }] = await Promise.all([
          supa
            .from("slot_reservations")
            .select("user_id, weekday, slot_id"),
          supa.auth.admin.listUsers({ perPage: 1000 }),
          supa
            .from("profiles")
            .select("id, full_name, phone, timezone"),
          supa
            .from("prayer_slots")
            .select("id, start_minutes"),
        ]);

        if (e1) return json({ error: e1.message }, 500);
        if (eProfiles) return json({ error: eProfiles.message }, 500);
        if (eSlots) return json({ error: eSlots.message }, 500);

        const profilesById = new Map<string, { full_name: string | null; phone: string | null; timezone: string | null }>();
        for (const p of (profilesData ?? []) as any[]) {
          profilesById.set(p.id, {
            full_name: p.full_name ?? null,
            phone: p.phone ?? null,
            timezone: p.timezone ?? null,
          });
        }
        const slotsById = new Map<string, { id: string; start_minutes: number }>();
        for (const s of (slotsData ?? []) as any[]) {
          slotsById.set(s.id, { id: s.id, start_minutes: s.start_minutes });
        }

        // Phone fallback from login email (digits@torredeoracao.app)
        const emailPhone = new Map<string, string>();
        const userEmail = new Map<string, string>();
        for (const u of authData?.users ?? []) {
          if (u.email) userEmail.set(u.id, u.email);
          if (u.email?.endsWith("@torredeoracao.app")) {
            emailPhone.set(u.id, u.email.replace("@torredeoracao.app", ""));
          }
        }

        // Resolve local-time parts in a given IANA timezone
        const weekdayMap: Record<string, number> = {
          Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6,
        };
        function localParts(tz: string) {
          const fmt = new Intl.DateTimeFormat("en-US", {
            timeZone: tz,
            year: "numeric", month: "2-digit", day: "2-digit",
            hour: "2-digit", minute: "2-digit", hour12: false,
            weekday: "short",
          });
          const parts = fmt.formatToParts(now);
          const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
          return {
            hour: parseInt(get("hour")) || 0,
            minute: parseInt(get("minute")) || 0,
            weekday: weekdayMap[get("weekday")] ?? 0,
            dateStr: `${get("year")}-${get("month")}-${get("day")}`, // YYYY-MM-DD
          };
        }

        let sent = 0;
        let skipped = 0;
        let failed = 0;

        for (const r of (reservs ?? []) as any[]) {
          const profile = profilesById.get(r.user_id);
          const slot = slotsById.get(r.slot_id);
          const tz = profile?.timezone ?? "America/Sao_Paulo";
          // Business rule: always use the number used at signup.
          // In this app, source of truth is auth email digits@torredeoracao.app.
          const phone = emailPhone.get(r.user_id) || "";
          if (!phone) { skipped++; continue; }

          const local = localParts(tz);
          const slotMin = slot?.start_minutes as number;
          const slotId = slot?.id as string;
          if (typeof slotMin !== "number" || !slotId) { skipped++; continue; }

          // Diff in minutes (slot - now), wrapping past midnight
          const nowMin = local.hour * 60 + local.minute;
          let diff = slotMin - nowMin;
          let forDate = local.dateStr;
          if (diff < -30) {
            // Slot already happened today; only consider tomorrow's wrap
            diff += 1440;
            const d = new Date(`${local.dateStr}T00:00:00Z`);
            d.setUTCDate(d.getUTCDate() + 1);
            forDate = d.toISOString().slice(0, 10);
          }

          // Send window: 25–35 min before slot
          if (diff < 25 || diff > 35) { skipped++; continue; }

          // Weekday match (null = every day). When slot wraps to tomorrow, weekday is tomorrow's.
          const targetWeekday = diff > (1440 - nowMin)
            ? (local.weekday + 1) % 7
            : local.weekday;
          if (r.weekday !== null && r.weekday !== targetWeekday) { skipped++; continue; }

          // Dedup: only once per user/slot/local-date
          const { data: already } = await supa
            .from("whatsapp_reminders_sent")
            .select("id")
            .eq("user_id", r.user_id)
            .eq("slot_id", slotId)
            .eq("for_date", forDate)
            .maybeSingle();
          if (already) { skipped++; continue; }

          const slotHour = Math.floor(slotMin / 60);
          const slotMm = slotMin % 60;
          const hhmm = `${String(slotHour).padStart(2, "0")}:${String(slotMm).padStart(2, "0")}`;
          const greeting = greetingForHour(slotHour);

          const firstName = ((profile?.full_name as string | null) ?? "")
            .trim().split(/\s+/)[0] || "intercessor";
          const userMail = userEmail.get(r.user_id) ?? "";

          const baseTemplate = reminderTemplate && reminderTemplate.length > 0
            ? reminderTemplate
            : pickVariant(`${r.user_id}|${slotId}|${forDate}`);

          const text = renderTemplate(baseTemplate, {
            nome: firstName,
            horario: hhmm,
            saudacao: greeting,
            telefone: phone,
            email: userMail,
          });

          const { ok } = await evFetch("POST", `/message/sendText/${INSTANCE}`, {
            number: phone,
            textMessage: { text },
          });

          if (ok) {
            sent++;
            await supa.from("whatsapp_reminders_sent").insert({
              user_id: r.user_id,
              slot_id: slotId,
              for_date: forDate,
            });
          } else {
            failed++;
          }

          await new Promise((res) => setTimeout(res, 250));
        }

        return json({ sent, skipped, failed, total: (reservs ?? []).length });
      }

      default:
        return json({ error: `Ação desconhecida: "${action}"` }, 400);
    }
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : "Erro interno";
    return json({ error: msg }, 500);
  }
});
