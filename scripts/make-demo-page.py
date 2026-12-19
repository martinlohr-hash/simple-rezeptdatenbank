#!/usr/bin/env python3 -I
"""Angebotsseite für einen Demo-Betrieb: python3 -I scripts/make-demo-page.py demo-seeds/<datei>.json <demo_slug>
Schreibt website/for/<demo_slug>/index.html. Enthält keine Zugangsdaten, der Knopf holt beim Klick einen Anmelde-Link."""
import html, json, pathlib, sys
seed = json.load(open(sys.argv[1])); slug = sys.argv[2]
art = {a['id']: a for a in seed['artikel']}
e = html.escape
karten = ''
for g in seed['gerichte']:
    we = sum(m / 1000 * art[i]['ek'] for i, m in g['zutaten']); netto = g['vkBrutto'] / (1 + g['mwst'] / 100)
    f = lambda x: f'{x:,.2f}'.replace(',', 'X').replace('.', ',').replace('X', '.')
    karten += f'''<li><h2>{e(g['name'])}</h2><dl><div><dt>Verkaufspreis</dt><dd>{f(g['vkBrutto'])} €</dd></div><div><dt>Wareneinsatz</dt><dd>{f(we)} € · {f(we / netto * 100)} %</dd></div><div><dt>Deckungsbeitrag</dt><dd>{f(netto - we)} €</dd></div></dl></li>'''
name = e(seed['name']); tage = seed.get('tage', 14)
page = f'''<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><link rel="preload" href="/fonts/dm-sans-latin.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="/fonts/dm-sans.css"><title>{name} in Bildad</title><link rel="icon" href="/Bildad-Logo/Bildad-App-Icon.svg" type="image/svg+xml"><style>:root{{--ink:#172B24;--muted:#46594F;--brand:#173D32;--paper:#F8FAF7;--lime:#C9E66F;--line:#D9DED8;--soft:#EEF2EC}}*{{box-sizing:border-box}}body{{margin:0;background:var(--paper);color:var(--ink);font:16px/1.5 'DM Sans',Arial,Helvetica,sans-serif}}h1,h2,p{{margin:0}}.wrap{{width:min(880px,calc(100% - 32px));margin-inline:auto}}.top{{height:72px;display:flex;align-items:center;border-bottom:1px solid var(--line)}}h1{{font-size:clamp(30px,5vw,46px);line-height:1.1;text-wrap:balance;max-width:20ch;margin-top:56px}}.lead{{font-size:18px;color:var(--muted);max-width:56ch;margin-top:20px}}ul{{list-style:none;padding:0;margin:40px 0;display:grid;gap:16px;grid-template-columns:repeat(auto-fit,minmax(240px,1fr))}}li{{background:#fff;border:1px solid var(--line);border-radius:12px;padding:20px}}li h2{{font-size:19px;margin-bottom:14px}}dl{{margin:0;display:grid;gap:8px}}dl div{{display:flex;justify-content:space-between;gap:12px;font-size:15px}}dt{{color:var(--muted)}}dd{{margin:0;font-weight:700;font-variant-numeric:tabular-nums}}.button{{display:inline-flex;align-items:center;justify-content:center;min-height:52px;padding:12px 28px;border:0;border-radius:10px;background:var(--brand);color:#fff;font:700 17px 'DM Sans',Arial,sans-serif;cursor:pointer}}.button:disabled{{opacity:.6}}.button:focus-visible{{outline:3px solid var(--brand);outline-offset:3px}}#fehler{{color:#9a3412;margin-top:14px;min-height:1.5em}}.hint{{font-size:14px;color:var(--muted);margin:28px 0 64px;max-width:62ch}}.hint a{{color:inherit}}</style></head><body>
<header class="top wrap"><a href="/" aria-label="Bildad Startseite"><img src="/Bildad-Logo/Bildad-Logo.svg" alt="Bildad" style="display:block;height:36px;width:auto"></a></header>
<main class="wrap">
<h1>So würde {name} in Bildad aussehen</h1>
<p class="lead">Wir haben drei Gerichte von eurer Karte als Beispiel angelegt, mit erfundenen Lieferanten und Beispielpreisen. Öffne die Demo, ändere Zutaten und Preise und sieh, was jedes Gericht kostet und verdient. {tage} Tage ohne Kosten, danach entscheidest du.</p>
<ul>{karten}</ul>
<button class="button" id="los" type="button">Demo öffnen</button><p id="fehler" role="alert"></p>
<p class="hint">Die Preise sind Beispielwerte und keine echten Einkaufspreise. Nach {tage} Tagen legst du ein eigenes Konto an und wählst einen Tarif, oder du hörst einfach auf. Bildad ist eine Marke der Simple Sandwich Hamburg GmbH. <a href="/impressum">Impressum</a> · <a href="/datenschutz">Datenschutz</a></p></main>
<script>
const b=document.getElementById('los'),f=document.getElementById('fehler');
b.onclick=async()=>{{b.disabled=true;f.textContent='';try{{const r=await fetch('https://edtstcwavqaekjsyhtbv.supabase.co/functions/v1/bildad-demo-zugang',{{method:'POST',headers:{{'Content-Type':'application/json'}},body:JSON.stringify({{slug:'{slug}'}})}});const d=await r.json();if(d.url)location.href=d.url;else{{f.textContent=d.error||'Das hat nicht geklappt.';b.disabled=false;if(d.login)b.textContent='Zur App';b.onclick=()=>location.href='https://app.getbildad.com/'}}}}catch(e){{f.textContent='Keine Verbindung. Bitte später noch einmal versuchen.';b.disabled=false}}}};
</script></body></html>'''
out = pathlib.Path('website/for') / slug / 'index.html'; out.parent.mkdir(parents=True, exist_ok=True); out.write_text(page)
print(out)
