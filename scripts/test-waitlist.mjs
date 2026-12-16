import {readFile} from 'node:fs/promises';
import {stripTypeScriptTypes} from 'node:module';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import test from 'node:test';
const source = await readFile(new URL('../website/supabase/functions/bildad-waitlist/index.ts',import.meta.url),'utf8');
async function harness(row = {}, failMail = false) {
  const queries = [], mails = [];
  const sql = async (parts,...values) => {
    const query = parts.join('?'); queries.push({query,values});
    if (query.includes('insert into')) return [{confirm_token:'11111111-1111-4111-8111-111111111111',confirmed_at:null,confirm_sent_at:null,...row}];
    if (query.includes('returning id')) return [{id:'test'}];
    return [];
  };
  const context = vm.createContext({Request,Response,URL,console:{error(){}},__postgres:()=>sql,__mailer:{createTransport:()=>({sendMail:async mail=>{if(failMail) throw Error('mail unavailable');mails.push(mail);}})},Deno:{env:{get:key=>key==='SUPABASE_URL'?'https://example.invalid':undefined},serve:fn=>{context.handler=fn;}}});
  const js=stripTypeScriptTypes(source.replace(/^import postgres.*$/m,'const postgres=__postgres;').replace(/^import nodemailer.*$/m,'const nodemailer=__mailer;'));
  vm.runInContext(js,context);
  return {queries,mails,request:body=>context.handler(new Request('https://example.invalid/functions/v1/bildad-waitlist',{method:'POST',headers:{origin:'https://getbildad.com','content-type':'application/json'},body:JSON.stringify(body)})),handler:context.handler};
}
const valid={email:'qa@example.invalid',consent:true};
test('Email and consent alone are sufficient; campaign codes are SQL parameters; real newlines in mail',async()=>{
 const h=await harness();const r=await h.request({...valid,utm_source:'instagram',utm_medium:'paid_social',utm_campaign:'start_2026'});
 assert.equal(r.status,200);assert.equal(h.mails.length,1);
 assert.ok(h.mails[0].text.includes('\n\n'));assert.ok(!h.mails[0].text.includes('\\n'));
 const insert=h.queries.find(x=>x.query.includes('insert into'));
 assert.ok(insert.query.includes('utm_source'));assert.ok(insert.values.includes('instagram'));assert.ok(!insert.query.includes('instagram'));
});
test('Confirmed subscribers receive an accurate state without another email',async()=>{const h=await harness({confirmed_at:'2026-12-16'});const r=await h.request(valid);assert.equal((await r.json()).already_confirmed,true);assert.equal(h.mails.length,0);});
test('Missing consent is rejected before database access',async()=>{const h=await harness();assert.equal((await h.request({...valid,consent:false})).status,400);assert.equal(h.queries.length,0);});
test('Invalid email and foreign origins do not write to the database',async()=>{const h=await harness();assert.equal((await h.request({...valid,email:'invalid'})).status,400);assert.equal((await h.handler(new Request('https://example.invalid',{method:'POST',headers:{origin:'https://other.invalid'},body:JSON.stringify(valid)}))).status,403);assert.equal(h.queries.length,0);});
test('Honeypot avoids mail and database writes',async()=>{const h=await harness();assert.equal((await h.request({...valid,website:'bot'})).status,200);assert.equal(h.queries.length,0);assert.equal(h.mails.length,0);});
test('Rate limit prevents another mail within ten minutes',async()=>{const h=await harness({confirm_sent_at:new Date().toISOString()});assert.equal((await h.request(valid)).status,200);assert.equal(h.mails.length,0);});
test('Mail failure is surfaced, not falsely reported as successful',async()=>{const h=await harness({},true);assert.equal((await h.request(valid)).status,502);assert.ok(!h.queries.some(q=>q.query.includes('set confirm_sent_at')));});
test('Campaign free text and addresses are not retained',async()=>{const h=await harness();await h.request({...valid,utm_source:'person@example.invalid',utm_medium:'a'.repeat(81)});const q=h.queries.find(x=>x.query.includes('insert into'));assert.ok(!q.values.includes('person@example.invalid'));assert.ok(!q.values.includes('a'.repeat(81)));});
