const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const code=source.slice(source.indexOf('const DEFAULT_RECIPE_CATEGORIES'),source.indexOf('function useRecipeCategories'));
const api=vm.runInNewContext(code+';({DEFAULT_RECIPE_CATEGORIES,recipeCategory,recipeCategoryLabel,recipeCategoryOptions,categoryNameError,recipeCategoryCatalog,recipeCategoryEdit,recipeCategoryDefault})');
const plain=x=>JSON.parse(JSON.stringify(x));
test('new recipes offer exactly the six requested standards',()=>{
 assert.deepEqual(plain(api.recipeCategoryOptions()).map(c=>c.name),['Vorspeisen','Hauptspeisen','Beilagen','Dessert','Heißgetränke','Kaltgetränke']);
});
test('editing legacy categories preserves exact stored values, including singular Sandwich',()=>{
 for(const category of ['Sandwich','Sandwiches','Getränke','Catering','Sides & Sweets','Eigener Altbestand']){
  const recipe=Object.freeze({id:'R099',kategorie:category});
  assert.equal(api.recipeCategoryOptions([],recipe.kategorie).at(-1).id,category);
  assert.equal(recipe.kategorie,category);
 }
 assert.equal(api.recipeCategory({kategorie:'Sandwich'}),'Sandwiches');
});
test('renaming a category changes its label while recipe assignments stay stable',()=>{
 const recipe=Object.freeze({kategorie:'cat_stable'});
 assert.equal(api.recipeCategoryLabel(recipe.kategorie,[{id:'cat_stable',name:'Brunch'}]),'Brunch');
 assert.equal(api.recipeCategoryOptions([{id:'cat_stable',name:'Brunch'}])[6].id,recipe.kategorie);
});
test('removed categories remain readable in existing recipes and history',()=>{
 const custom=[{id:'cat_old',name:'Frühstück',archived:true}];
 assert.equal(api.recipeCategoryOptions(custom).length,6);
 assert.equal(api.recipeCategoryLabel('cat_old',custom),'Frühstück');
 assert.equal(api.recipeCategoryOptions(custom,'cat_old').at(-1).name,'Frühstück');
});
test('category names reject empty, overlong and duplicate labels, case insensitive',()=>{
 for(const value of ['','  ','x'.repeat(61),' dessert ']){
  assert.ok(api.categoryNameError(value));
 }
 assert.ok(api.categoryNameError('frühstück',[{id:'one',name:'Frühstück'}]));
 assert.equal(api.categoryNameError('Frühstück',[{id:'one',name:'Frühstück'}],'one'),'');
 assert.equal(api.categoryNameError('Suppen'),'');
});

test('all used categories, including archived dishes, appear in management',()=>{
 const recipes=[{kategorie:'Sandwich'},{kategorie:'Sandwiches',archiv:true},{kategorie:'Getränke'},{kategorie:'Eigener Altbestand'}];
 const catalog=plain(api.recipeCategoryCatalog([],recipes));
 assert.equal(catalog.filter(c=>c.id==='Sandwiches').length,1);
 for(const id of ['Sandwiches','Getränke','Eigener Altbestand']) assert.ok(catalog.some(c=>c.id===id));
 assert.ok(api.categoryNameError('Sandwich',[],'',recipes));
});
test('standard categories can be hidden, renamed and restored without duplicate entries',()=>{
 const category={id:'Hauptspeisen',name:'Hauptspeisen'};
 const hidden=api.recipeCategoryEdit([],category,{archived:true});
 assert.ok(!api.recipeCategoryOptions(hidden).some(c=>c.id==='Hauptspeisen'));
 assert.equal(api.recipeCategoryDefault(hidden),'Vorspeisen');
 const restored=api.recipeCategoryEdit(hidden,category,{archived:false,name:'Mittagskarte'});
 assert.equal(api.recipeCategoryOptions(restored).filter(c=>c.id==='Hauptspeisen').length,1);
 assert.equal(api.recipeCategoryLabel('Hauptspeisen',restored),'Mittagskarte');
 assert.equal(api.categoryNameError('Vorspeisen',[],'Vorspeisen'),'');
});
test('removing a legacy category hides it for new dishes and preserves old assignments',()=>{
 const recipes=[Object.freeze({kategorie:'Sandwich'}),Object.freeze({kategorie:'Sandwiches',archiv:true})];
 const category=api.recipeCategoryCatalog([],recipes).find(c=>c.id==='Sandwiches');
 const hidden=api.recipeCategoryEdit([],category,{archived:true});
 assert.ok(!api.recipeCategoryOptions(hidden,'',recipes).some(c=>c.id==='Sandwiches'));
 assert.equal(api.recipeCategoryOptions(hidden,'Sandwich',recipes).at(-1).id,'Sandwich');
 assert.equal(recipes[0].kategorie,'Sandwich');
 assert.equal(recipes[1].kategorie,'Sandwiches');
});
test('only own categories can remain, and an empty category list has no implicit default',()=>{
 const hidden=api.DEFAULT_RECIPE_CATEGORIES.map(id=>({id,name:id,archived:true}));
 assert.equal(api.recipeCategoryOptions(hidden).length,0);
 assert.equal(api.recipeCategoryDefault(hidden),'');
 const own=[...hidden,{id:'cat_mine',name:'Meine Gerichte'}];
 assert.deepEqual(plain(api.recipeCategoryOptions(own)).map(c=>c.name),['Meine Gerichte']);
 assert.equal(api.recipeCategoryDefault(own),'cat_mine');
});
