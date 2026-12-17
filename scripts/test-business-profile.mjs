import {readFile} from 'node:fs/promises';import {stripTypeScriptTypes} from 'node:module';import vm from 'node:vm';import test from 'node:test';import assert from 'node:assert/strict';
const source=await readFile(new URL('../supabase/functions/bildad-betrieb/index.ts',import.meta.url),'utf8');
function harness({user=true,role='inhaber',active=true,member=true,fail=false}={}){
 const queries=[];const profile={id:'own-business',name:'Original',address:'',email:''};
 const sql=async(parts,...values)=>{const query=parts.join('?');queries.push({query,values});
  if(query.includes('from public.mitglied'))return member?[{betrieb_id:profile.id,rolle:role,aktiv:active}]:[];
  if(query.includes('update public.betrieb')){profile.name=values[0];return [];}
  if(query.includes('insert into public.settings')){if(fail)throw Error('offline');Object.assign(profile,JSON.parse(values[1]));return [];}
  if(query.includes('select b.id'))return [{...profile}];return [];
 };sql.begin=async fn=>{const before={...profile};try{return await fn(sql);}catch(e){Object.assign(profile,before);throw e;}};
 const context=vm.createContext({Request,Response,console:{error(){}},__postgres:()=>sql,__createClient:()=>({auth:{getUser:async()=>({data:{user:user?{id:'owner'}:null}})}}),Deno:{env:{get(){}},serve:fn=>context.handler=fn}});
 vm.runInContext(stripTypeScriptTypes(source.replace(/^import postgres.*$/m,'const postgres=__postgres;').replace(/^import \{ createClient \}.*$/m,'const createClient=__createClient;')),context);
 return {queries,profile,request:body=>context.handler(new Request('https://example.invalid',{method:'POST',headers:{authorization:'Bearer test','content-type':'application/json'},body:JSON.stringify(body)}))};
}
const save={action:'save',betrieb_id:'own-business',profile:{name:'Neue Küche',address:'Teststraße 1\n12345 Testort',email:'betrieb@example.invalid'}};
test('authenticated active members may read; only active owners may save',async()=>{
 for(const opts of [{user:false},{member:false},{active:false},{role:'mitarbeiter'}]){
  const h=harness(opts);const r=await h.request(save);assert.equal(r.status,opts.user===false?401:403);assert.equal(h.profile.name,'Original');assert.ok(!h.queries.some(q=>/update|insert/.test(q.query)));
 }
 assert.equal((await harness({role:'mitarbeiter'}).request({action:'read'})).status,200);
});
test('cross-business targets and invalid fields are rejected without writes',async()=>{
 for(const body of [{...save,betrieb_id:'other-business'},{...save,profile:{...save.profile,email:'invalid'}},{...save,profile:{...save.profile,name:''}},{action:'other'}]){
  const h=harness();assert.ok((await h.request(body)).status>=400);assert.ok(!h.queries.some(q=>/update|insert/.test(q.query)));
 }
});
test('save updates only name and contact details atomically, never plan or Stripe fields',async()=>{
 const h=harness();const r=await h.request({...save,plan:'multistore',stripe_customer_id:'forged'});assert.equal(r.status,200);const j=await r.json();assert.equal(j.profile.name,'Neue Küche');assert.equal(j.profile.email,'betrieb@example.invalid');assert.equal(j.betrieb_id,'own-business');
 const writes=h.queries.filter(q=>/update|insert/.test(q.query));assert.equal(writes.length,2);assert.ok(writes.every(q=>!q.query.includes('stripe_')&&!q.query.includes('set plan')));assert.ok(writes.every(q=>q.values.includes('own-business')));
});
test('partial save failure rolls the name change back',async()=>{
 const h=harness({fail:true});assert.equal((await h.request(save)).status,500);assert.equal(h.profile.name,'Original');
});
