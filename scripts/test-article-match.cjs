const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const code=source.slice(source.indexOf('const NAME_STOP ='),source.indexOf('// ── Ende Artikelzuordnung'));
const {matchArticleByName}=vm.runInNewContext(code+';({matchArticleByName})',{});
const A=(id,name,extra={})=>({id,name,...extra});
const articles=[A('mg','Mozzarella gerieben'),A('m','Mozzarella'),A('mb','Mozzarella Büffel'),A('tom','Tomaten'),A('ct','Cherrytomaten'),
 A('ke','Käse'),A('ol','Olivenöl nativ extra'),A('old','Butter',{archiv:true}),A('bu','Butter')];
const id=n=>matchArticleByName(n,articles)?.id??null;
test('Marke, Wortreihenfolge, Endung und Tippfehler',()=>{
 assert.equal(id('Goldsteig Mozzarella gereiben'),'mg');            // Marke + Tippfehler
 assert.equal(id('geriebener Mozzarella'),'mg');                    // andere Reihenfolge und Endung
 assert.equal(id('Mozzarella gerieben 2,5 kg Beutel'),'mg');        // Packungsangaben fallen weg
 assert.equal(id('MOZZARELLA GERIEBEN'),'mg');
});
test('nimmt den genaueren Artikel und rät nicht',()=>{
 assert.equal(id('Mozzarella'),'m');
 assert.equal(id('Goldsteig Mozzarella'),'m');
 assert.equal(id('Mozzarella Pizzakäse Würfel'),null);               // nur ein Wort passt, Rest unbekannt
 assert.equal(id('Mascarpone'),null);
 assert.equal(id('Salz'),null);
});
test('Umlaute, Zusammensetzungen, archivierte Artikel',()=>{
 assert.equal(id('Kaese'),'ke');
 assert.equal(id('Olivenoel nativ extra 5L'),'ol');
 assert.equal(id('Cherry Tomaten 500g'),'ct');
 assert.equal(id('Butter'),'bu');                                    // nicht der archivierte
});
test('zwei gleich gute Artikel ergeben keinen Treffer',()=>{
 const dup=[A('a','Basilikum frisch'),A('b','Basilikum frisch')];
 assert.equal(matchArticleByName('Basilikum frisch',dup),null);
});
