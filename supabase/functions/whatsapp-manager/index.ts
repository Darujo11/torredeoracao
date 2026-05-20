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

  // Extract QR base64 from Evolution responses (handles multiple shapes/versions)
  function extractQr(data: any): string | null {
    const candidates = [
      data?.qrcode?.base64,
      data?.qrcode,
      data?.base64,
      data?.qr,
    ];
    for (const c of candidates) {
      if (typeof c === "string" && c.length > 50) return c;
    }
    return null;
  }

  function extractState(data: any): string | undefined {
    return data?.instance?.state ?? data?.state;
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

        const connectRes = await evFetch("GET", `/instance/connect/${INSTANCE}`);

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

        return json({ state: "connecting", qr: qrBase64 });
      }

      // ── qr: refresh QR code ───────────────────────────────────────────────
      case "qr": {
        const { ok, data } = await evFetch("GET", `/instance/connect/${INSTANCE}`);
        if (!ok) return json({ error: "Falha ao obter QR code", detail: data }, 502);
        if (extractState(data) === "open") {
          return json({ state: "open", qr: null });
        }
        return json({ state: "connecting", qr: extractQr(data) });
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
        const [{ data: rows, error: dbErr }, { data: authData }] = await Promise.all([
          supa
            .from("slot_reservations")
            .select("user_id, profiles!inner(full_name, phone)"),
          supa.auth.admin.listUsers({ perPage: 1000 }),
        ]);

        if (dbErr) return json({ error: dbErr.message }, 500);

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
            const phone = (r.profiles?.phone as string | null)?.replace(/\D/g, "") ||
              emailPhone.get(r.user_id) || "";
            if (!phone) return acc;
            acc.push({
              userId: r.user_id as string,
              name: (r.profiles?.full_name as string | null) ?? "Intercessor",
              phone,
            });
            return acc;
          }, []);

        return json({ intercessors });
      }

      // ── cron-reminders: send 30-min reminders for upcoming slots ──────────
      // Called by pg_cron every 5 min with X-Cron-Secret header.
      case "cron-reminders": {
        const now = new Date();

        // 1) Fetch all reservations with profile + slot
        const [{ data: reservs, error: e1 }, { data: authData }] = await Promise.all([
          supa
            .from("slot_reservations")
            .select(`
              user_id, weekday,
              profiles!inner(full_name, phone, timezone),
              prayer_slots!inner(id, start_minutes)
            `),
          supa.auth.admin.listUsers({ perPage: 1000 }),
        ]);

        if (e1) return json({ error: e1.message }, 500);

        // Phone fallback from login email (digits@torredeoracao.app)
        const emailPhone = new Map<string, string>();
        for (const u of authData?.users ?? []) {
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
          const tz = r.profiles?.timezone ?? "America/Sao_Paulo";
          const phone = (r.profiles?.phone as string | null)?.replace(/\D/g, "") ||
            emailPhone.get(r.user_id) || "";
          if (!phone) { skipped++; continue; }

          const local = localParts(tz);
          const slotMin = r.prayer_slots?.start_minutes as number;
          const slotId = r.prayer_slots?.id as string;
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

          // Build greeting based on slot hour (when the user will be praying)
          const slotHour = Math.floor(slotMin / 60);
          const slotMm = slotMin % 60;
          const hhmm = `${String(slotHour).padStart(2, "0")}:${String(slotMm).padStart(2, "0")}`;
          let greeting = "Boa noite";
          if (slotHour >= 5 && slotHour < 12) greeting = "Bom dia";
          else if (slotHour >= 12 && slotHour < 18) greeting = "Boa tarde";

          const firstName = ((r.profiles?.full_name as string | null) ?? "")
            .trim().split(/\s+/)[0] || "intercessor";

          const text =
            `${greeting}, ${firstName}.\n\n` +
            `Seu turno na Torre de Oração começa em 30 minutos — às ${hhmm}.\n\n` +
            `Deus conta com sua vigília. 🔥\n\n` +
            `"Vigiai e orai." — Mateus 26:41`;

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
