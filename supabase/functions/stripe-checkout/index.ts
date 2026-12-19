// Bildad · Tarif buchen: Inhaber wählt Basic/Pro (+ Standorte) → Stripe-Checkout (von Stripe gehostet).
// Freigeschaltet wird erst durch den Webhook (stripe-webhook), nicht durch die Rückkehr auf die Erfolgsseite.
import { appUrl, cors, fehler, inhaberBetrieb, json, stripe } from '../_shared/stripe.ts';

const AKTIV = ['active', 'trialing', 'past_due'];

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const body = await req.json().catch(() => ({}));
    const plan = body.plan === 'pro' ? 'pro' : body.plan === 'basic' ? 'basic' : null;
    const standorte = plan === 'pro' ? Math.min(50, Math.max(1, Math.floor(Number(body.standorte) || 1))) : 1;
    const jaehrlich = body.intervall === 'year';
    if (!plan) return json({ error: 'Bitte einen Tarif wählen.' }, 400);

    const { db, user, betrieb } = await inhaberBetrieb(req);
    if (betrieb.abo_status === null || AKTIV.includes(betrieb.abo_status))
      return json({ error: 'Dein Betrieb hat schon einen aktiven Tarif. Änderungen gehen über „Abo & Rechnungen“.' }, 409);

    // Wartelisten-Betriebe zahlen monatlich zum Jahrespreis; Jahresabrechnung gibt es nur regulär
    const key = betrieb.preisliste === 'warteliste' ? `bildad_${plan}_wl_month` : `bildad_${plan}_${jaehrlich ? 'year' : 'month'}`;
    const { data: [price] } = await stripe.prices.list({ lookup_keys: [key], active: true, limit: 1 });
    if (!price) return json({ error: `Preis ${key} fehlt in Stripe.` }, 500);

    // Ein Stripe-Kunde je Betrieb; Idempotenz-Schlüssel verhindert Doppelte bei gleichzeitigen Klicks
    let customer = betrieb.stripe_customer_id;
    if (!customer) {
      const c = await stripe.customers.create(
        { name: betrieb.name, email: user.email, preferred_locales: ['de'], metadata: { betrieb_id: betrieb.id } },
        { idempotencyKey: `bildad-customer-${betrieb.id}` },
      );
      customer = c.id;
      const { error: e } = await db.from('betrieb').update({ stripe_customer_id: customer }).eq('id', betrieb.id).is('stripe_customer_id', null);
      if (e) return json({ error: `Kunde nicht gespeichert: ${e.message}` }, 500);
    }

    const url = appUrl(req);
    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      customer,
      client_reference_id: betrieb.id,
      line_items: [{ price: price.id, quantity: standorte }],
      subscription_data: { metadata: { betrieb_id: betrieb.id } },
      automatic_tax: { enabled: true },
      // Die GmbH verkauft selbst (Rechnung mit eigener USt-IdNr.), nicht Stripe/Link als Händler – unabhängig von der Konto-Voreinstellung.
      // Parameter fehlt in den SDK-Typen von stripe@18.5, die API (basil) kennt ihn
      ...({ managed_payments: { enabled: false } } as {}),
      tax_id_collection: { enabled: true },
      allow_promotion_codes: true,   // z. B. Gutschein für Feedback-Tester
      billing_address_collection: 'required',
      customer_update: { address: 'auto', name: 'auto' },
      locale: 'de',
      success_url: `${url}?abo=ok`,
      cancel_url: `${url}?abo=abbruch`,
    });
    return json({ url: session.url });
  } catch (e) {
    return fehler(e);
  }
});
