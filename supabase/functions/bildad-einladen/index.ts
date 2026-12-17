// Bildad · Einladung in einen Betrieb
// Inhaber lädt per E-Mail ein → Supabase schickt die Einladungsmail, die Person setzt ihr Passwort selbst.
// Hat die Person schon ein Konto, wird sie nur dem Betrieb hinzugefügt.
// Erster Inhaber eines Betriebs: Konto im Supabase-Dashboard einladen, Mitgliedschaft per SQL anlegen.
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';

// Link in der Mail führt dorthin zurück, wo eingeladen wurde – aber nur auf bekannte Adressen
const APP_ORIGINS = ['https://app.getbildad.com', 'http://localhost:8765'];
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if(req.method!=='POST')return json({error:'Methode nicht erlaubt.'},405);
  try {
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const body = await req.json().catch(() => ({}));
    const email = String(body.email || '').trim().toLowerCase();
    const name=typeof body.name==='string'?body.name.trim().normalize('NFC'):'';
    if(!name||name.length>100)return json({error:'Bitte den Namen der eingeladenen Person eingeben (höchstens 100 Zeichen).'},400);
    const rolle = body.rolle === 'inhaber' ? 'inhaber' : 'mitarbeiter';
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: 'Bitte eine gültige E-Mail-Adresse eingeben.' }, 400);

    const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    const { data: { user } } = await admin.auth.getUser(jwt);
    if (!user) return json({ error: 'Bitte melde dich erneut an.' }, 401);
    // gleicher Betrieb wie aktueller_betrieb() in der DB
    const { data: m } = await admin.from('mitglied').select('betrieb_id, rolle, aktiv').eq('user_id', user.id)
      .order('aktiv', { ascending: false }).order('created_at').limit(1).maybeSingle();
    if (!m || !m.aktiv || m.rolle !== 'inhaber') return json({ error: 'Nur Inhaber können Personen einladen.' }, 403);
    const betriebId: string = m.betrieb_id;
    // Teammitglieder ab Pro-Plan (Anzeige in der App ist nur Komfort, hier wird es durchgesetzt)
    const { data: b } = await admin.from('betrieb').select('plan').eq('id', betriebId).maybeSingle();
    if (!b || !['pro', 'multistore'].includes(b.plan)) return json({ error: 'Teammitglieder einladen ist für Pro-Pläne und darüber verfügbar.' }, 403);

    let userId: string | undefined;
    let message = `Einladung an ${email} verschickt.`;
    const origin = req.headers.get('Origin') || '';
    const redirectTo = (APP_ORIGINS.includes(origin) ? origin : APP_ORIGINS[0]) + '/';
    const inv = await admin.auth.admin.inviteUserByEmail(email, { redirectTo, data:{display_name:name} });
    if (!inv.error) userId = inv.data.user.id;
    else if (/already|registered|exists/i.test(inv.error.message)) {
      // shortcut: sucht in den ersten 1000 Konten; reicht bis zu einigen hundert Betrieben, dann per SQL-Funktion suchen
      const { data: list } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
      const existing=list?.users.find((u)=>(u.email||'').toLowerCase()===email);
      userId=existing?.id;
      const metadata=existing?.user_metadata||{};
      // A person who already chose a name keeps it, including in another business.
      if(existing&&![metadata.display_name,metadata.full_name,metadata.name].some(v=>typeof v==='string'&&v.trim())){
        const {error:nameError}=await admin.auth.admin.updateUserById(existing.id,{user_metadata:{...metadata,display_name:name}});
        if(nameError)return json({error:'Name konnte nicht gespeichert werden: '+nameError.message},500);
      }
      message = `${email} hat schon ein Konto und gehört jetzt zum Team.`;
    } else return json({ error: `Einladung nicht verschickt: ${inv.error.message}` }, 400);
    if (!userId) return json({ error: 'Konto zu dieser Adresse nicht gefunden.' }, 400);

    const { error } = await admin.from('mitglied')
      .upsert({ betrieb_id: betriebId, user_id: userId, rolle, email }, { onConflict: 'betrieb_id,user_id' });
    if (error) return json({ error: `Zuordnung fehlgeschlagen: ${error.message}` }, 500);
    return json({ ok: true, message });
  } catch (e) {
    return json({ error: (e as Error).message || String(e) }, 500);
  }
});
