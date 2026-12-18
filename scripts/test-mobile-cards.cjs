const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const source=html.slice(html.indexOf('function mobileTaskPresentation'),html.indexOf('function MobileTodayCarousel'));const present=vm.runInNewContext(source+';mobileTaskPresentation');
test('mobile cards preserve inventory and spotcheck navigation while presenting the correct task',()=>{
 const inventory=present({go:'spotcheck:abc',title:'Inventur „Küche“ 3 Artikel zählen',action:'Öffnen'});assert.equal(inventory.category,'Inventur');assert.equal(inventory.title,'Küche');assert.equal(inventory.description,'3 Artikel zählen');assert.equal(inventory.action,'Zählung öffnen');
 const spot=present({go:'spotcheck:def',title:'Spotcheck Petersilie: niedriger Bestand',action:'Prüfen'});assert.equal(spot.category,'Spotcheck');assert.equal(spot.title,'Petersilie');assert.equal(spot.description,'Niedriger Bestand');
 assert.equal(present({go:'haccp',title:'Temperaturen prüfen',action:'Erfassen'}).action,'Erfassen');
});
