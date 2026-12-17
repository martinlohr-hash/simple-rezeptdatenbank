import {readFile} from 'node:fs/promises';import {stripTypeScriptTypes} from 'node:module';import vm from 'node:vm';import test from 'node:test';import assert from 'node:assert/strict';
const html=await readFile(new URL('../index.html',import.meta.url),'utf8');
const helpers=html.slice(html.indexOf('const greeting ='),html.indexOf('function UserNameSettings'));
const api=vm.runInNewContext(helpers+';({userDisplayName,personalGreeting})');
test('greeting uses the current user name and never guesses a name from email',()=>{
 const noon=new Date(2026,11,17,14);assert.equal(api.personalGreeting('Martin Lohr',noon),'Guten Tag, Martin.');
 assert.equal(api.personalGreeting('  Élodie Dupont ',noon),'Guten Tag, Élodie.');assert.equal(api.personalGreeting('',noon),'Guten Tag.');
 assert.equal(api.userDisplayName({email:'martin@example.invalid'}),'');assert.equal(api.userDisplayName({user_metadata:{full_name:'Martin Lohr'}}),'Martin Lohr');
 assert.equal(api.userDisplayName({user_metadata:{display_name:'Mara',full_name:'Original Name'}}),'Mara');
});
const source=await readFile(new URL('../supabase/functions/bildad-einladen/index.ts',import.meta.url),'utf8');
function harness({owner=true,active=true,plan='pro',existing=null,failUpdate=false}={}){
 const calls={invites:[],updates:[],members:[]};let authenticated=true;
 const admin={auth:{getUser:async()=>({data:{user:authenticated?{id:'owner'}:null}}),admin:{
  inviteUserByEmail:async(email,opts)=>{calls.invites.push({email,opts});return existing?{error:{message:'already registered'}}:{data:{user:{id:'new-user'}}};},
  listUsers:async()=>({data:{users:existing?[existing]:[]}}),
  updateUserById:async(id,body)=>{calls.updates.push({id,body});return failUpdate?{error:{message:'test failure'}}:{data:{user:{id,...body}}};}
 }},from(table){const q={select(){return q;},eq(){return q;},order(){return q;},limit(){return q;},maybeSingle:async()=>({data:table==='mitglied'?{betrieb_id:'own-business',rolle:owner?'inhaber':'mitarbeiter',aktiv:active}:{plan}}),upsert:async(row)=>{calls.members.push(row);return {error:null};}};return q;}};
 const ctx=vm.createContext({Request,Response,console,__createClient:()=>admin,Deno:{env:{get(){}},serve:fn=>ctx.handler=fn}});
 vm.runInContext(stripTypeScriptTypes(source.replace(/^import \{ createClient \}.*$/m,'const createClient=__createClient;')),ctx);
 return {calls,setAuthenticated:v=>authenticated=v,request:body=>ctx.handler(new Request('https://example.invalid',{method:'POST',headers:{authorization:'Bearer test',origin:'https://app.getbildad.com','content-type':'application/json'},body:JSON.stringify(body)}))};
}
const valid={name:'Mara Muster',email:'mara@example.invalid',rolle:'mitarbeiter'};
test('invitations require a valid name, active owner and eligible plan before sending',async()=>{
 for(const body of [{email:valid.email},{...valid,name:'   '},{...valid,name:'x'.repeat(101)}]){const h=harness();assert.equal((await h.request(body)).status,400);assert.equal(h.calls.invites.length,0);}
 for(const opts of [{owner:false},{active:false},{plan:'basic'}]){const h=harness(opts);assert.equal((await h.request(valid)).status,403);assert.equal(h.calls.invites.length,0);}
 const h=harness();h.setAuthenticated(false);assert.equal((await h.request(valid)).status,401);assert.equal(h.calls.invites.length,0);
});
test('new-user invitation includes display name, while roles stay in membership',async()=>{
 const h=harness();assert.equal((await h.request(valid)).status,200);assert.equal(h.calls.invites[0].opts.data.display_name,'Mara Muster');assert.equal(h.calls.members[0].rolle,'mitarbeiter');assert.equal(h.calls.members[0].betrieb_id,'own-business');assert.ok(!('rolle' in h.calls.invites[0].opts.data));
});
test('existing personal names are preserved; unnamed accounts get the invitation name',async()=>{
 for(const metadata of [{display_name:'Chosen Name'},{full_name:'Existing Name'},{name:'Legacy Name'}]){const h=harness({existing:{id:'existing',email:valid.email,user_metadata:metadata}});assert.equal((await h.request(valid)).status,200);assert.equal(h.calls.updates.length,0);}
 const h=harness({existing:{id:'existing',email:valid.email,user_metadata:{language:'de'}}});assert.equal((await h.request(valid)).status,200);assert.equal(h.calls.updates[0].body.user_metadata.display_name,valid.name);assert.equal(h.calls.updates[0].body.user_metadata.language,'de');
});
test('failed name assignment does not falsely add an existing account to the team',async()=>{
 const h=harness({existing:{id:'existing',email:valid.email,user_metadata:{}},failUpdate:true});assert.equal((await h.request(valid)).status,500);assert.equal(h.calls.members.length,0);
});
