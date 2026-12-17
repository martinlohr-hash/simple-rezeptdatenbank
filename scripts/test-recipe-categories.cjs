const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const code=source.slice(source.indexOf('const DEFAULT_RECIPE_CATEGORIES'),source.indexOf('function useRecipeCategories'));
const api=vm.runInNewContext(code+';({DEFAULT_RECIPE_CATEGORIES,recipeCategory,recipeCategoryLabel,recipeCategoryOptions,categoryNameError})');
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
 for(const value of ['','  ','x'.repeat(61),' dessert ','Sandwich','sandwiches']){
  assert.ok(api.categoryNameError(value));
 }
 assert.ok(api.categoryNameError('frühstück',[{id:'one',name:'Frühstück'}]));
 assert.equal(api.categoryNameError('Frühstück',[{id:'one',name:'Frühstück'}],'one'),'');
 assert.equal(api.categoryNameError('Suppen'),'');
});
