// Rechnungspreise je Artikeleinheit: Karton → Stück, Beutel → kg, nie die Zeilensumme als Einzelpreis.
// Grundlage: Mattfeld-Rechnung 71150222 vom 17.12.2026.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const start=source.indexOf('// ── Rechnungspreis je Artikeleinheit'), ende=source.indexOf('// ── Ende Rechnungspreis');
assert.ok(start>0&&ende>start,'Abschnitt Rechnungspreis nicht gefunden');
const api=vm.runInNewContext(source.slice(start,ende)+';({rechnungsPreisFuer,gebindeAusText,rechnungUnplausibel,neuerArtikelAusRechnung,rechnungMengeText})',{});
const {rechnungsPreisFuer:preis,gebindeAusText,rechnungUnplausibel,neuerArtikelAusRechnung,rechnungMengeText}=api;
const nah=(a,b)=>assert.ok(a!=null&&Math.abs(a-b)<0.005,`${a} ≠ ${b}`);
const KG={e:'KG'}, STK={e:'Stk'};

// So hat die KI die Rechnung bisher geliefert (ohne Originaleinheit)
const alt={
  mozzarella:{name:'Goldsteig Mozzarella gerieben 45% Fett, 1 kg Beutel',menge:2,einheit:'KG',preisNetto:10.38,preisProEinheit:5.19},
  schoko:{name:'Weinrich Zartbitter Tropfen 1,5 kg Beutel',menge:1.5,einheit:'KG',preisNetto:15.89,preisProEinheit:10.59},
  cheddar:{name:'Frischpack Cheddar rot, gerieben 500g 50% Fett i.Tr., ca. 3-4mm',menge:0.5,einheit:'KG',preisNetto:4.15,preisProEinheit:8.3},
  baguette:{name:'BackShop Baguette-Stange 20x440g, TK',menge:1,einheit:'Stk',preisNetto:21.79,preisProEinheit:21.79},
  beef:{name:"matti's SOLUTION Pulled Beef, vacu, TK Rinder Nacken, gegart, geräuchert",menge:2.926,einheit:'KG',preisNetto:39.65,preisProEinheit:13.55},
};
// So liefert die KI sie mit dem neuen Prompt (Originaleinheit + Einzelpreis + Packung)
const neu={
  mozzarella:{...alt.mozzarella,rechnungsEinheit:'Btl',einzelpreis:5.19,packung:'1 kg'},
  schoko:{...alt.schoko,menge:1,rechnungsEinheit:'Btl',einzelpreis:15.89,packung:'1,5 kg'},
  baguette:{...alt.baguette,rechnungsEinheit:'Ka',einzelpreis:21.79,packung:'20x440g',preisProEinheit:1.09},
  beef:{...alt.beef,rechnungsEinheit:'kg',einzelpreis:13.55,packung:null},
};

test('Packungsangaben aus dem Text',()=>{
  assert.deepEqual({...gebindeAusText('BackShop Baguette-Stange 20x440g, TK')},{stueck:20,inhalt:0.44,typ:'KG'});
  assert.deepEqual({...gebindeAusText('Zartbitter Tropfen 1,5 kg Beutel')},{stueck:1,inhalt:1.5,typ:'KG'});
  assert.deepEqual({...gebindeAusText('Cola 24 x 0,33l')},{stueck:24,inhalt:0.33,typ:'L'});
  assert.deepEqual({...gebindeAusText('Eier 10er')},{stueck:10,inhalt:null,typ:null});
  assert.equal(gebindeAusText('Pulled Beef, vacu, TK'),null);
  nah(gebindeAusText('Cheddar 500g 50% Fett i.Tr., ca. 3-4mm').inhalt,0.5);   // 3-4mm ist keine Menge
});

test('Baguette: Karton mit 20 Stangen wird zum Stückpreis',()=>{
  nah(preis(alt.baguette,STK),1.0895);
  nah(preis(neu.baguette,STK),1.0895);
  nah(preis(neu.baguette,KG),21.79/8.8);              // als kg-Artikel: 20 × 440 g = 8,8 kg
  nah(preis(neu.baguette,{e:'Kt'}),21.79);            // Artikel in Kartons
});

test('Mozzarella: 2 Beutel à 1 kg zu 5,19 € sind 5,19 €/kg, nicht 10,38 €',()=>{
  nah(preis(alt.mozzarella,KG),5.19);
  nah(preis(neu.mozzarella,KG),5.19);
  nah(preis({...alt.mozzarella,preisProEinheit:undefined},KG),5.19);   // ohne Einzelpreis: Zeile ÷ Menge, nie Zeilensumme
  nah(preis(neu.mozzarella,{e:'g'}),0.00519);
});

test('Beutel, Packung und Gewichtsware',()=>{
  nah(preis(alt.schoko,KG),10.59);
  nah(preis(neu.schoko,KG),15.89/1.5);
  nah(preis(neu.schoko,{e:'Stk'}),15.89);              // Artikel „1 Beutel“
  nah(preis(alt.cheddar,KG),8.3);
  nah(preis(alt.beef,KG),13.55);
  nah(preis(neu.beef,KG),13.55);
});

test('nicht umrechenbar ergibt null statt eines falschen Preises',()=>{
  assert.equal(preis(alt.beef,{e:'Stk'}),null);        // kg-Ware ohne Stückgewicht
  assert.equal(preis({name:'Servietten',menge:1,einheit:'Stk',preisNetto:9.9,preisProEinheit:9.9},KG),null);
});

test('unplausible Sprünge',()=>{
  assert.equal(rechnungUnplausibel(1467.6),true);
  assert.equal(rechnungUnplausibel(-60),true);
  assert.equal(rechnungUnplausibel(50),false);
  assert.equal(rechnungUnplausibel(-41),false);
  assert.equal(rechnungUnplausibel(null),false);
});

test('neuer Artikel übernimmt das ganze Gebinde',()=>{
  assert.deepEqual({...neuerArtikelAusRechnung(alt.schoko)},{g:1.5,e:'KG',ek:15.89});   // nicht 10,59 € für 1,5 kg
  assert.deepEqual({...neuerArtikelAusRechnung(alt.baguette)},{g:20,e:'Stk',ek:21.79});
  assert.deepEqual({...neuerArtikelAusRechnung(alt.beef)},{g:1,e:'KG',ek:13.55});
});

test('Mengenanzeige',()=>{
  assert.equal(rechnungMengeText(neu.baguette),'1 Ka à 20 × 440 g');
  assert.equal(rechnungMengeText(neu.mozzarella),'2 Btl à 1 kg');
  assert.equal(rechnungMengeText(alt.mozzarella),'2 KG (Packung 1 kg)');
  assert.equal(rechnungMengeText(alt.beef),'2,926 KG');
});
