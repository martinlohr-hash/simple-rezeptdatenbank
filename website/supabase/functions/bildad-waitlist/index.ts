import postgres from "npm:postgres@3.4.5";
import nodemailer from "npm:nodemailer@6.9.16";

const SITE = "https://getbildad.com";
const ALLOWED = new Set(["https://getbildad.com", "https://www.getbildad.com"]);
const CONSENT_VERSION = "waitlist-2026-12-16-v3";
const CONSENT_TEXT =
  "Ich möchte per E-Mail über Bildad informiert und dazu kontaktiert werden. Ich kann meine Einwilligung jederzeit widerrufen.";
const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 1 });

const pick = (v: unknown, ok: string[]) => (typeof v === "string" && ok.includes(v) ? v : null);
const cors = (origin: string | null) => ({
  "Access-Control-Allow-Origin": origin && ALLOWED.has(origin) ? origin : SITE,
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "content-type",
  "Vary": "Origin",
});
const json = (body: unknown, status: number, origin: string | null) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(origin), "Content-Type": "application/json" } });

async function sendConfirm(email: string, token: string) {
  const user = Deno.env.get("GMAIL_USER") ?? "martin@asimple.world";
  const pass = Deno.env.get("GMAIL_APP_PASSWORD")!;
  const t = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user, pass } });
  const fn = Deno.env.get("SUPABASE_URL") + "/functions/v1/bildad-waitlist";
  const link = `${fn}?confirm=${token}`;
  await t.sendMail({
    from: '"Bildad" <hello@getbildad.com>',
    to: email,
    subject: "Bitte bestätige deine Anmeldung zur Bildad-Warteliste",
    text:
      `Hallo,\n\ndu hast dich auf getbildad.com für die Bildad-Warteliste eingetragen.\n` +
      `Bitte bestätige deine E-Mail-Adresse mit diesem Link:\n\n${link}\n\n` +
      `Wenn du dich nicht eingetragen hast, ignoriere diese Mail einfach. Dann speichern wir nichts dauerhaft.\n\n` +
      `Viele Grüße\nBildad\n\nBildad ist eine Marke der Simple Sandwich Hamburg GmbH · Weidenallee 24a · 20357 Hamburg\n${SITE}/impressum · ${SITE}/datenschutz`,
  });
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  const url = new URL(req.url);

  if (req.method === "GET") {
    const token = url.searchParams.get("confirm") ?? "";
    let ok = false;
    if (/^[0-9a-f-]{36}$/i.test(token)) {
      const r = await sql`update bildad.waitlist set confirmed_at = coalesce(confirmed_at, now())
        where confirm_token = ${token} and unsubscribed_at is null returning id`;
      ok = r.length > 0;
    }
    return Response.redirect(`${SITE}/${ok ? "bestaetigt" : "link-ungueltig"}`, 303);
  }
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "POST") return json({ error: "method" }, 405, origin);
  if (!origin || !ALLOWED.has(origin)) return json({ error: "origin" }, 403, origin);

  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return json({ error: "json" }, 400, origin); }
  if (b.website) return json({ ok: true }, 200, origin); // Honeypot
  const email = typeof b.email === "string" ? b.email.trim().toLowerCase() : "";
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return json({ error: "email" }, 400, origin);
  if (b.consent !== true) return json({ error: "consent" }, 400, origin);
  const businessType = pick(b.businessType, ["restaurant", "qsr", "other"]);
  const country = pick(b.country, ["DE", "AT", "CH"]);
  const role = pick(b.role, ["owner", "kitchen", "operations", "other"]);

  // Unbestätigte Einträge nach 30 Tagen löschen
  await sql`delete from bildad.waitlist where confirmed_at is null and created_at < now() - interval '30 days'`;

  const rows = await sql`
    insert into bildad.waitlist (email, business_type, country, role, consent_version, consent_text)
    values (${email}, ${businessType}, ${country}, ${role}, ${CONSENT_VERSION}, ${CONSENT_TEXT})
    on conflict (email) do update set
      business_type = coalesce(excluded.business_type, bildad.waitlist.business_type),
      country = coalesce(excluded.country, bildad.waitlist.country),
      role = coalesce(excluded.role, bildad.waitlist.role)
    returning confirm_token, confirmed_at, confirm_sent_at`;
  const row = rows[0];
  if (row.confirmed_at) return json({ ok: true }, 200, origin);
  // höchstens eine Bestätigungsmail pro 10 Minuten und Adresse
  if (row.confirm_sent_at && Date.now() - new Date(row.confirm_sent_at).getTime() < 10 * 60 * 1000)
    return json({ ok: true }, 200, origin);
  try {
    await sendConfirm(email, row.confirm_token);
  } catch (e) {
    console.error("mail", e);
    return json({ error: "mail" }, 502, origin);
  }
  await sql`update bildad.waitlist set confirm_sent_at = now() where email = ${email}`;
  return json({ ok: true }, 200, origin);
});
