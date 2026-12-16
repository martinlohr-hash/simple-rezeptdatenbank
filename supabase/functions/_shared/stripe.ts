// Bildad · gemeinsame Helfer für stripe-checkout, stripe-portal, stripe-webhook
import Stripe from 'npm:stripe@18.5.0';
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';

export const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY')!, { httpClient: Stripe.createFetchHttpClient() });
export const admin = () => createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

// Rücksprung nach Checkout/Portal nur auf bekannte Adressen
const APP_ORIGINS = ['https://app.getbildad.com', 'http://localhost:8765'];
export const appUrl = (req: Request) => {
  const origin = req.headers.get('Origin') || '';
  return (APP_ORIGINS.includes(origin) ? origin : APP_ORIGINS[0]) + '/';
};

export const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
export const fehler = (e: unknown) =>
  e instanceof Response ? e : json({ error: (e as Error).message || String(e) }, 500);
export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

// Angemeldete Person muss Inhaber ihres Betriebs sein (gleicher Betrieb wie aktueller_betrieb() in der DB).
// Wirft bei Fehlern eine fertige Response – Aufrufer geben sie im catch zurück.
export async function inhaberBetrieb(req: Request) {
  const db = admin();
  const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  const { data: { user } } = await db.auth.getUser(jwt);
  if (!user) throw json({ error: 'Bitte melde dich erneut an.' }, 401);
  const { data: m } = await db.from('mitglied').select('betrieb_id, rolle').eq('user_id', user.id)
    .order('aktiv', { ascending: false }).order('created_at').limit(1).maybeSingle();
  if (!m || m.rolle !== 'inhaber') throw json({ error: 'Nur Inhaber können den Tarif verwalten.' }, 403);
  const { data: betrieb } = await db.from('betrieb')
    .select('id, name, preisliste, abo_status, stripe_customer_id, stripe_subscription_id').eq('id', m.betrieb_id).maybeSingle();
  if (!betrieb) throw json({ error: 'Betrieb nicht gefunden.' }, 404);
  return { db, user, betrieb };
}

// Tarif aus dem Abo: Pro mit mehr als einem Standort = multistore
export function planAusAbo(sub: Stripe.Subscription) {
  const item = sub.items.data[0];
  const product = typeof item.price.product === 'string' ? item.price.product : item.price.product.id;
  const standorte = Math.max(1, item.quantity || 1);
  const plan = product === 'bildad_pro' ? (standorte > 1 ? 'multistore' : 'pro') : 'basic';
  return { plan, standorte: product === 'bildad_pro' ? standorte : 1 };
}
