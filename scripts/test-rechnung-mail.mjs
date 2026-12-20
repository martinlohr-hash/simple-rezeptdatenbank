// Tests für Rechnungen per Mail: node --experimental-strip-types --test scripts/test-rechnung-mail.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import {
  anhangPruefen, bestaetigungErkennen, dateiName, kopfWert, lokalAusEmpfaenger, signaturOk,
} from '../supabase/functions/_shared/rechnung-mail.ts';
import { monatsLimit } from '../supabase/functions/_shared/ki.ts';

test('Mailgun-Signatur', async () => {
  const key = 'key-test', ts = '1797760000', token = 'abc123';
  const sig = createHmac('sha256', key).update(ts + token).digest('hex');
  assert.equal(await signaturOk(key, ts, token, sig, 1797760100), true);
  assert.equal(await signaturOk(key, ts, token, sig.toUpperCase(), 1797760100), true);
  assert.equal(await signaturOk('anderer', ts, token, sig, 1797760100), false);
  assert.equal(await signaturOk(key, ts, token + 'x', sig, 1797760100), false);
  assert.equal(await signaturOk(key, ts, token, sig, 1797760000 + 13 * 3600), false);   // zu alt
  assert.equal(await signaturOk('', ts, token, sig, 1797760100), false);                // Secret fehlt
});

test('Adresse aus dem Empfänger', () => {
  assert.equal(lokalAusEmpfaenger('simple-sandwich-k7m3q9@rechnungen.getbildad.com'), 'simple-sandwich-k7m3q9');
  assert.equal(lokalAusEmpfaenger('Simple-Sandwich-K7M3Q9+metro@Rechnungen.GetBildad.com'), 'simple-sandwich-k7m3q9');
  assert.equal(lokalAusEmpfaenger('a@example.com, x-abc234@rechnungen.getbildad.com'), 'x-abc234');
  assert.equal(lokalAusEmpfaenger('hello@getbildad.com'), null);
  assert.equal(lokalAusEmpfaenger(''), null);
});

test('Mail-Kopf lesen', () => {
  const k = JSON.stringify([['Subject', 'Rechnung'], ['Message-Id', '<1@x>'], ['X-Mailgun-Sflag', 'Yes']]);
  assert.equal(kopfWert(k, 'message-id'), '<1@x>');
  assert.equal(kopfWert(k, 'X-Mailgun-Sflag'), 'Yes');
  assert.equal(kopfWert(k, 'Fehlt'), '');
  assert.equal(kopfWert('kaputt', 'Subject'), '');
});

test('Anhänge prüfen', () => {
  assert.deepEqual(anhangPruefen('Rechnung 123.pdf', 'application/pdf', 200_000), { mediaType: 'application/pdf' });
  assert.deepEqual(anhangPruefen('RE-123.PDF', 'application/octet-stream', 200_000), { mediaType: 'application/pdf' });
  assert.deepEqual(anhangPruefen('foto.jpg', 'image/jpg', 900_000), { mediaType: 'image/jpeg' });
  assert.equal('fehler' in anhangPruefen('gross.pdf', 'application/pdf', 11 * 1024 * 1024), true);
  assert.equal('fehler' in anhangPruefen('gross.png', 'image/png', 6 * 1024 * 1024), true);
  const logo = anhangPruefen('logo.png', 'image/png', 4_000);
  assert.equal(logo.still, true);                                   // Signaturlogo: still weglassen
  assert.equal(anhangPruefen('invite.ics', 'text/calendar', 2_000).still, true);
  const heic = anhangPruefen('IMG_1.HEIC', 'image/heic', 2_000_000);
  assert.equal('fehler' in heic && !heic.still, true);              // sichtbarer Hinweis
});

test('Dateinamen', () => {
  assert.equal(dateiName('Rechnung März 2026.pdf', 1), 'Rechnung_Marz_2026.pdf');
  assert.equal(dateiName('../../etc/passwd', 2), 'etc_passwd');
  assert.equal(dateiName('', 3), 'anhang-3');
});

test('Gmail-Bestätigung erkennen', () => {
  const b = bestaetigungErkennen('Gmail Team <forwarding-noreply@google.com>',
    '(#123456789) Gmail-Weiterleitungsbestätigung – E-Mails von koch@gmail.com empfangen',
    'Klicke auf den Link, um die Anfrage zu bestätigen:\nhttps://mail-settings.google.com/mail/vf-%5BABC%5D-xyz\n\nBestätigungscode: 123456789');
  assert.deepEqual(b, { anbieter: 'gmail', code: '123456789', link: 'https://mail-settings.google.com/mail/vf-%5BABC%5D-xyz' });
  // fremder Absender mit Google-Link: keine Bestätigung, kein Link
  assert.equal(bestaetigungErkennen('evil@example.com', '(#123456789) Gmail', 'https://mail-settings.google.com/x'), null);
  // Link auf fremde Domain wird nicht übernommen
  assert.equal(bestaetigungErkennen('forwarding-noreply@google.com', '(#987654321) Gmail', 'https://example.com/x').link, null);
});

test('Scan-Kontingent je Tarif', () => {
  assert.equal(monatsLimit('basic', 1), 50);
  assert.equal(monatsLimit('pro', 1), 300);
  assert.equal(monatsLimit('multistore', 3), 900);
  assert.equal(monatsLimit(null, null), 50);
});
