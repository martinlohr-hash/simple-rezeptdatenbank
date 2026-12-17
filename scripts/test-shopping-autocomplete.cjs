const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const search=source.slice(source.indexOf('const searchNorm ='),source.indexOf('// Gemeinsame Suche'));
const helpers=source.slice(source.indexOf('function shoppingArticleSuggestions'),source.indexOf('function ShoppingArticleInput'));
const api=vm.runInNewContext(search+helpers+';({shoppingArticleSuggestions,shoppingManualEntry})',{allSuppliers:a=>[{lief:a.lief},...(a.varianten||[])]});
const articles=[{id:'one',name:'Petersilie glatt',lief:'Frischemarkt'},{id:'two',name:'Petersilie kraus',lief:'Metro'},
 {id:'old',name:'Petersilie alt',archiv:true},{id:'cheese',name:'Käse',lief:'Milchhof',varianten:[{lief:'Alternative'}]},
 {id:'dupe1',name:'Milch',lief:'A'},{id:'dupe2',name:'Milch',lief:'B'}];
test('matches names, suppliers and umlauts; excludes archived articles',()=>{
 assert.deepEqual(Array.from(api.shoppingArticleSuggestions(articles,'peters'),a=>a.id),['one','two']);
 for(const q of ['kase','kaese','Alternative'])assert.equal(api.shoppingArticleSuggestions(articles,q)[0].id,'cheese');
 assert.equal(api.shoppingArticleSuggestions(articles,'Metro')[0].id,'two');
 assert.equal(api.shoppingArticleSuggestions(articles,'').length,0);
 assert.equal(api.shoppingArticleSuggestions(articles,'peters',1).length,1);
});
test('explicit selection links the exact article, including duplicate names',()=>{
 assert.equal(api.shoppingManualEntry(articles,'Milch','dupe2').artId,'dupe2');
 assert.equal(api.shoppingManualEntry(articles,'Petersilie kraus','two').artId,'two');
});
test('free text is preserved and partial names never silently pick the first match',()=>{
 assert.equal(api.shoppingManualEntry(articles,'Petersilie').artId,null);
 assert.equal(api.shoppingManualEntry(articles,'Neue Zutat').raw,'Neue Zutat');
 assert.equal(api.shoppingManualEntry(articles,'Neue Zutat').artId,null);
 assert.equal(api.shoppingManualEntry(articles,'Milch').artId,null);
 assert.equal(api.shoppingManualEntry(articles,'Käse',null,true).artId,null);
 assert.equal(api.shoppingManualEntry(articles,'Käse').artId,'cheese');
 assert.equal(api.shoppingManualEntry(articles,'  '),null);
});
