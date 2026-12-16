import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import test from 'node:test';
const html=await readFile(new URL('../website/admin.html',import.meta.url),'utf8');
const script=html.match(/<script>([\s\S]*?)<\/script>/)[1].replace('session() ? load() : showLogin();','');
test('Admin campaign totals distinguish confirmation and invitation and escape labels',()=>{
 const elements=new Map();const get=id=>{if(!elements.has(id))elements.set(id,{textContent:'',innerHTML:'',hidden:false,addEventListener(){}});return elements.get(id);};
 const examples=[
  {id:'1',email:'a@example.invalid',utm_source:'instagram',utm_medium:'paid',utm_campaign:'start',confirmed_at:'2026-12-16'},
  {id:'2',email:'b@example.invalid',utm_source:'instagram',utm_medium:'paid',utm_campaign:'start',confirmed_at:'2026-12-16',invited_at:'2026-12-16'},
  {id:'3',email:'c@example.invalid',utm_source:'<img src=x onerror=alert(1)>',confirmed_at:null}
 ];
 const ctx=vm.createContext({document:{getElementById:get,querySelectorAll:()=>[]},localStorage:{getItem:()=>null},__rows:examples,console,URL,Date});
 vm.runInContext(script+'\nrows=__rows;render();',ctx);
 const result=get('campaigns').innerHTML;
 assert.match(result,/<td>instagram<\/td><td>paid<\/td><td>start<\/td><td>2<\/td><td>2<\/td><td>1<\/td>/);
 assert.ok(!result.includes('<img'));assert.ok(result.includes('&lt;img'));
 assert.equal(get('s-all').textContent,3);
});
