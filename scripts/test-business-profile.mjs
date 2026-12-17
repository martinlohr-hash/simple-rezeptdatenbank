import {readFile} from 'node:fs/promises';import {stripTypeScriptTypes} from 'node:module';import vm from 'node:vm';import test from 'node:test';import assert from 'node:assert/strict';
const source=await readFile(new URL('../supabase/functions/bildad-betrieb/index.ts',import.meta.url),'utf8');
function harness({user=true,role='inhaber',active=true,member=true,fail=false,profileData=null}={}){
 const queries=[];const profile={id:'own-business',name:'Original'};const stored={data:profileData};
 const sql=async(parts,...values)=>{const query=parts.join('?');queries.push({query,values});
  if(query.includes('from public.mitglied'))return member?[{betrieb_id:profile.id,rolle:role,aktiv:active}]:[];
  if(query.includes('update public.betrieb')){profile.name=values[0];return [];}
  if(query.includes('insert into public.settings')){
   if(fail)throw Error('offline');
   // Model the database type, not just parsed application data: a pre-encoded
   // JSON string must remain a JSON string so the original bug is detectable.
   const incoming=query.includes('jsonb_build_object')?{address:values[1],email:values[2]}:values[1];
   const old=stored.data&&typeof stored.data==='object'&&!Array.isArray(stored.data)?stored.data:{};
   stored.data=incoming&&typeof incoming==='object'?{...old,...incoming}:incoming;
   return [];
  }
  if(query.includes('select b.id'))return [{...profile,profile_data:stored.data}];return [];
 };sql.begin=async fn=>{const before={...profile},oldData=structuredClone(stored.data);try{return await fn(sql);}catch(e){Object.assign(profile,before);stored.data=oldData;throw e;}};
 const context=vm.createContext({Request,Response,console:{error(){}},__postgres:()=>sql,__createClient:()=>({auth:{getUser:async()=>({data:{user:user?{id:'owner'}:null}})}}),Deno:{env:{get(){}},serve:fn=>context.handler=fn}});
 vm.runInContext(stripTypeScriptTypes(source.replace(/^import postgres.*$/m,'const postgres=__postgres;').replace(/^import \{ createClient \}.*$/m,'const createClient=__createClient;')),context);
 return {queries,profile,stored,request:body=>context.handler(new Request('https://example.invalid',{method:'POST',headers:{authorization:'Bearer test','content-type':'application/json'},body:JSON.stringify(body)}))};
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

test('contact details persist as an object across save, independent reads and resave',async()=>{
 const h=harness({profileData:{extra:'keep'}});
 const first=await h.request(save);assert.equal(first.status,200);
 assert.equal(typeof h.stored.data,'object');assert.ok(!Array.isArray(h.stored.data));assert.equal(h.stored.data.extra,'keep');
 for(let i=0;i<2;i++){
  const response=await h.request({action:'read',betrieb_id:'own-business'});const j=await response.json();
  assert.equal(j.profile.address,save.profile.address);assert.equal(j.profile.email,save.profile.email);
 }
 const second={...save,profile:{...save.profile,address:"Rue de l'Église 2\n12345 Testort",email:'team+test@example.invalid'}};
 assert.equal((await h.request(second)).status,200);
 const loaded=await (await h.request({action:'read'})).json();assert.equal(loaded.profile.address,second.profile.address);assert.equal(loaded.profile.email,second.profile.email);
 assert.equal(typeof h.stored.data,'object');assert.equal(h.stored.data.extra,'keep');
 assert.ok(h.queries.filter(q=>q.query.includes('insert into public.settings')).every(q=>q.query.includes('jsonb_build_object')));
});
test('existing encoded profiles and repeated-save arrays remain readable without writes',async()=>{
 const latest={address:'Recovered street\nRecovered city',email:'recovered@example.invalid'};
 for(const legacy of [JSON.stringify(latest),[JSON.stringify({address:'old'}),JSON.stringify(latest)]]){
  const h=harness({profileData:legacy});const j=await (await h.request({action:'read'})).json();
  assert.equal(j.profile.address,latest.address);assert.equal(j.profile.email,latest.email);
  assert.ok(!h.queries.some(q=>/update|insert/.test(q.query)));
 }
});
