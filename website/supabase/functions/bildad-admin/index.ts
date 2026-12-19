// Bildad · Admin-Dashboard für die Warteliste (getbildad.com/admin)
// Nur martin@asimple.world: Wartelisten-Einträge ansehen, einladen und ohne Benachrichtigung löschen; App-Feedback lesen.
// = neuen Betrieb anlegen, Person als Inhaber zuordnen, Supabase-Einladungsmail schicken.
import postgres from "npm:postgres@3.4.5";
import { createClient } from "npm:@supabase/supabase-js@2.49.4";

const ADMINS = ["martin@asimple.world"];
const APP_URL = "https://app.getbildad.com/";
const ALLOWED = new Set(["https://getbildad.com", "https://www.getbildad.com", "http://localhost:8765"]);
const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 1 });
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

const cors = (origin: string | null) => ({
  "Access-Control-Allow-Origin": origin && ALLOWED.has(origin) ? origin : "https://getbildad.com",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Vary": "Origin",
});

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...cors(origin), "Content-Type": "application/json" } });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });

  try {
    // Serverseitige Prüfung: gültige Sitzung UND Admin-Adresse
    const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: { user } } = await admin.auth.getUser(jwt);
    if (!user) return json({ error: "Bitte melde dich an." }, 401);
    if (!ADMINS.includes((user.email || "").toLowerCase())) return json({ error: "Kein Zugriff." }, 403);

    if (req.method === "GET") {
      const rows = await sql`
        select w.id, w.email, w.business_type, w.country, w.role, w.created_at, w.confirmed_at,
               w.unsubscribed_at, w.invited_at, w.invite_error, w.utm_source, w.utm_medium, w.utm_campaign, b.name as betrieb_name
        from bildad.waitlist w left join public.betrieb b on b.id = w.invited_betrieb_id
        order by w.created_at desc`;
      // App-Feedback der Betriebe (statt Mail): neueste zuerst
      const feedback = await sql`
        select f.id, f.created_at, f.art, f.bewertung, f.text, b.name as betrieb_name
        from public.app_feedback f left join public.betrieb b on b.id = f.betrieb_id
        order by f.created_at desc limit 200`;
      return json({ rows, feedback, me: user.email });
    }
    if (req.method !== "POST") return json({ error: "method" }, 405);

    const body = await req.json().catch(() => ({}));
    if (!["invite", "delete"].includes(body.action) || typeof body.id !== "string") return json({ error: "Unbekannte Aktion." }, 400);
    if (body.action === "delete") {
      if (body.confirm_delete !== true) return json({ error: "Bitte das Löschen bestätigen." }, 400);
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.id))
        return json({ error: "Ungültige Eintrags-ID." }, 400);
      // Nur den Wartelisteneintrag entfernen: kein Mail-/Auth-Aufruf, keine Sperrliste.
      // Die Adresse kann danach den normalen Anmeldeprozess erneut durchlaufen.
      const [deleted] = await sql`delete from bildad.waitlist where id = ${body.id} returning id`;
      if (!deleted) return json({ error: "Eintrag nicht gefunden." }, 404);
      return json({ ok: true, message: "Wartelisteneintrag gelöscht. Keine Benachrichtigung verschickt. Eine erneute Anmeldung ist möglich." });
    }
    const [w] = await sql`select * from bildad.waitlist where id = ${body.id}`;
    if (!w) return json({ error: "Eintrag nicht gefunden." }, 404);
    if (w.invited_at) return json({ error: "Schon eingeladen." }, 409);
    if (!w.confirmed_at) return json({ error: "Anmeldung ist noch nicht bestätigt." }, 400);
    if (w.unsubscribed_at) return json({ error: "Person hat sich abgemeldet." }, 400);
    const email: string = w.email;
    const name = String(body.betrieb_name || "").trim().slice(0, 120) || email.split("@")[0];

    // 1) Konto anlegen + Einladungsmail (bestehendes Konto: nur zuordnen)
    let userId: string | undefined;
    let mailSent = true;
    const inv = await admin.auth.admin.inviteUserByEmail(email, { redirectTo: APP_URL });
    if (!inv.error) userId = inv.data.user.id;
    else if (/already|registered|exists/i.test(inv.error.message)) {
      mailSent = false;
      const [u] = await sql`select id from auth.users where lower(email) = ${email.toLowerCase()} limit 1`;
      userId = u?.id;
    } else {
      await sql`update bildad.waitlist set invite_error = ${inv.error.message} where id = ${w.id}`;
      return json({ error: `Einladung nicht verschickt: ${inv.error.message}` }, 400);
    }
    if (!userId) return json({ error: "Konto zu dieser Adresse nicht gefunden." }, 400);

    // 2) Betrieb + Inhaber + Status in einem Schritt
    const result = await sql.begin(async (tx) => {
      const [b] = await tx`insert into public.betrieb (name) values (${name}) returning id, name`;
      await tx`insert into public.mitglied (betrieb_id, user_id, rolle, email, aktiv)
               values (${b.id}, ${userId}, 'inhaber', ${email}, true)
               on conflict (betrieb_id, user_id) do nothing`;
      await tx`update bildad.waitlist set invited_at = now(), invited_betrieb_id = ${b.id},
               invited_user_id = ${userId}, invite_error = null where id = ${w.id}`;
      return b;
    });
    return json({
      ok: true,
      message: mailSent
        ? `Einladung an ${email} verschickt, Betrieb „${result.name}“ angelegt.`
        : `${email} hatte schon ein Konto: Betrieb „${result.name}“ angelegt und zugeordnet (keine neue Mail).`,
    });
  } catch (e) {
    console.error(e);
    return json({ error: (e as Error).message || String(e) }, 500);
  }
});
