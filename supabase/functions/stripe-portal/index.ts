// Bildad · Abo & Rechnungen: öffnet das Stripe-Kundenportal (Tarif/Standorte ändern, Zahlungsart, Rechnungen, Kündigen).
// Zwei Portal-Konfigurationen (metadata.preisliste), damit Wartelisten- und reguläre Preise getrennt bleiben.
import { appUrl, cors, fehler, inhaberBetrieb, json, stripe } from '../_shared/stripe.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const { betrieb } = await inhaberBetrieb(req);
    if (!betrieb.stripe_customer_id) return json({ error: 'Für deinen Betrieb gibt es noch kein Abo.' }, 404);
    const { data: configs } = await stripe.billingPortal.configurations.list({ active: true, limit: 20 });
    const config = configs.find((c) => c.metadata?.preisliste === betrieb.preisliste);
    if (!config) return json({ error: `Portal-Konfiguration „${betrieb.preisliste}“ fehlt in Stripe.` }, 500);
    const session = await stripe.billingPortal.sessions.create({
      customer: betrieb.stripe_customer_id,
      configuration: config.id,
      locale: 'de',
      return_url: appUrl(req),
    });
    return json({ url: session.url });
  } catch (e) {
    return fehler(e);
  }
});
