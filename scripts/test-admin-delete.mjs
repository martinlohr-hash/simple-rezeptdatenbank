import {readFile} from 'node:fs/promises';
import {stripTypeScriptTypes} from 'node:module';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import test from 'node:test';
const adminSource=await readFile(new URL('../website/supabase/functions/bildad-admin/index.ts',import.meta.url),'utf8');
const waitlistSource=await readFile(new URL('../website/supabase/functions/bildad-waitlist/index.ts',import.meta.url),'utf8');
const id='11111111-1111-4111-8111-111111111111';
function harness({email='martin@asimple.world',row={id,email:'subscriber@example.invalid',confirmed_at:'2026-12-16'},fail=false}={}) {
 const records=new Map(row?[[row.id,{...row}]]:[]),queries=[],mails=[],invites=[];
 const sql=async(parts,...values)=>{
  const query=parts.join('?');queries.push({query,values});
  if(query.includes('delete from bildad.waitlist where id =')){
   if(fail)throw Error('database unavailable');
   const entry=records.get(values[0]);records.delete(values[0]);return entry?[{id:entry.id}]:[];
  }
  if(query.includes('insert into bildad.waitlist')){
   const previous=[...records.values()].find(r=>r.email===values[0]);
   if(previous)return [previous];
   const entry={id,email:values[0],confirm_token:'22222222-2222-4222-8222-222222222222',confirmed_at:null,confirm_sent_at:null};records.set(id,entry);return [entry];
  }
  if(query.includes('set confirm_sent_at')){const entry=[...records.values()].find(r=>r.email===values[0]);if(entry)entry.confirm_sent_at=new Date().toISOString();}
  return [];
 };
 const context=vm.createContext({Request,Response,URL,Date,console:{error(){}},__postgres:()=>sql,
  __createClient:()=>({auth:{getUser:async()=>({data:{user:email?{email}:null}}),admin:{inviteUserByEmail:async()=>{invites.push('invite');throw Error('Unexpected invitation');}}}}),
  __mailer:{createTransport:()=>({sendMail:async mail=>mails.push(mail)})},
  Deno:{env:{get:key=>key==='SUPABASE_URL'?'https://example.invalid':undefined},serve:fn=>{context.handler=fn;}}
 });
 const compile=source=>stripTypeScriptTypes(source.replace(/^import postgres.*$/m,'const postgres=__postgres;').replace(/^import \{ createClient \}.*$/m,'const createClient=__createClient;').replace(/^import nodemailer.*$/m,'const nodemailer=__mailer;'));
 vm.runInContext(compile(adminSource),context);
 const handler=context.handler;
 const request=(body,method='POST')=>handler(new Request('https://example.invalid/functions/v1/bildad-admin',{method,headers:{authorization:'Bearer test-token','content-type':'application/json'},body:JSON.stringify(body)}));
 return {records,queries,mails,invites,request,signup:async email=>{
  const ctx=vm.createContext({...context,Deno:{env:context.Deno.env,serve:fn=>{ctx.handler=fn;}}});
  vm.runInContext(compile(waitlistSource),ctx);
  return ctx.handler(new Request('https://example.invalid/functions/v1/bildad-waitlist',{method:'POST',headers:{origin:'https://getbildad.com','content-type':'application/json'},body:JSON.stringify({email,consent:true})}));
 }};
}
const deletion={action:'delete',id,confirm_delete:true};
test('only the authorized admin may delete',async()=>{
 for(const email of [null,'someone@example.invalid']){
  const h=harness({email});assert.equal((await h.request(deletion)).status,email?403:401);
  assert.equal(h.queries.length,0);assert.equal(h.records.size,1);assert.equal(h.invites.length,0);assert.equal(h.mails.length,0);
 }
});
test('confirmation, valid id and recognized action are required before deletion',async()=>{
 const h=harness();
 for(const body of [{action:'delete',id},{...deletion,id:"' or true --"},{...deletion,action:'other'},{...deletion,id:null}])assert.equal((await h.request(body)).status,400);
 assert.equal(h.queries.length,0);assert.equal(h.records.size,1);
});
test('all entry states can be deleted without notification or account writes',async()=>{
 for(const state of [{confirmed_at:null},{confirmed_at:'2026-12-16'},{confirmed_at:'2026-12-16',invited_at:'2026-12-16',invited_user_id:'existing-user'},{unsubscribed_at:'2026-12-16'}]){
  const h=harness({row:{id,email:'subscriber@example.invalid',...state}});const response=await h.request(deletion);
  assert.equal(response.status,200);assert.equal((await response.json()).ok,true);assert.equal(h.records.size,0);
  assert.equal(h.invites.length,0);assert.equal(h.mails.length,0);assert.equal(h.queries.length,1);
  assert.match(h.queries[0].query,/^delete from bildad\.waitlist where id = \? returning id$/);
  assert.equal(h.queries[0].values[0],id);
 }
});
test('missing records and database failures are reported accurately',async()=>{
 assert.equal((await harness({row:null}).request(deletion)).status,404);
 const h=harness({fail:true});assert.equal((await h.request(deletion)).status,500);assert.equal(h.records.size,1);assert.equal(h.mails.length,0);
});
test('deleted email can sign up again with a fresh confirmation and no old invitation state',async()=>{
 const h=harness({row:{id,email:'subscriber@example.invalid',confirmed_at:'2026-12-16',invited_at:'2026-12-16',confirm_sent_at:new Date().toISOString(),confirm_token:'old-token'}});
 assert.equal((await h.request(deletion)).status,200);assert.equal(h.mails.length,0);assert.equal(h.invites.length,0);
 const response=await h.signup('subscriber@example.invalid');assert.equal(response.status,200);
 const fresh=[...h.records.values()][0];assert.equal(fresh.confirmed_at,null);assert.equal(fresh.invited_at,undefined);assert.notEqual(fresh.confirm_token,'old-token');
 assert.equal(h.mails.length,1);assert.equal(h.mails[0].subject,'Bitte bestätige deine Anmeldung zur Bildad-Warteliste');
});
