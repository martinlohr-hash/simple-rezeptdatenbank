// Bildad · Stripe-Webhook: hält betrieb.plan/standorte/abo_status mit dem Abo in Stripe synchron.
// Jedes Ereignis holt das Abo frisch von Stripe und schreibt den vollständigen Stand → doppelte oder
// verspätete Ereignisse richten keinen Schaden an, eine eigene Ereignis-Tabelle ist nicht nötig.
// Ohne JWT-Prüfung deployen (--no-verify-jwt); geschützt durch die Stripe-Signatur.
import Stripe from 'npm:stripe@18.5.0';
import { admin, planAusAbo, stripe } from '../_shared/stripe.ts';

const cryptoProvider = Stripe.createSubtleCryptoProvider();

// Abo-ID aus dem jeweiligen Ereignis-Objekt
function aboId(event: Stripe.Event): string | null {
  const o = event.data.object as any;
  if (event.type.startsWith('customer.subscription.')) return o.id;
  if (event.type === 'checkout.session.completed') return o.mode === 'subscription' ? o.subscription : null;
  if (event.type.startsWith('invoice.')) return o.parent?.subscription_details?.subscription ?? o.subscription ?? null;
  return null;
}

Deno.serve(async (req) => {
  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(
      await req.text(), req.headers.get('Stripe-Signature') || '', Deno.env.get('STRIPE_WEBHOOK_SECRET')!, undefined, cryptoProvider,
    );
  } catch (e) {
    return new Response(`Signatur ungültig: ${(e as Error).message}`, { status: 400 });
  }

  const subId = aboId(event);
  if (!subId) return new Response('ignoriert', { status: 200 });

  const sub = await stripe.subscriptions.retrieve(subId);
  const customer = typeof sub.customer === 'string' ? sub.customer : sub.customer.id;
  const betriebId = sub.metadata?.betrieb_id;
  if (!betriebId) return new Response('Abo ohne betrieb_id', { status: 200 });

  const db = admin();
  const { data: b, error } = await db.from('betrieb').select('id, stripe_customer_id, stripe_subscription_id').eq('id', betriebId).maybeSingle();
  if (error) return new Response(error.message, { status: 500 });
  if (!b) return new Response('Betrieb nicht gefunden', { status: 404 });
  // Kunde muss zum Betrieb passen (wird beim Checkout gespeichert)
  if (b.stripe_customer_id && b.stripe_customer_id !== customer) return new Response('Kunde passt nicht zum Betrieb', { status: 400 });
  // Ein beendetes altes Abo darf ein neueres nicht überschreiben
  if (b.stripe_subscription_id && b.stripe_subscription_id !== sub.id && ['canceled', 'incomplete_expired'].includes(sub.status))
    return new Response('altes Abo ignoriert', { status: 200 });

  const { plan, standorte } = planAusAbo(sub);
  const { error: e } = await db.from('betrieb').update({
    plan, standorte, abo_status: sub.status, stripe_customer_id: customer, stripe_subscription_id: sub.id,
  }).eq('id', b.id);
  if (e) return new Response(e.message, { status: 500 });
  return new Response('ok', { status: 200 });
});
