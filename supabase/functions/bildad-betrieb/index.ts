// Bildad · Betriebsprofil. Nur Name/Adresse/E-Mail, niemals Plan oder Abrechnung ändern.
import postgres from "npm:postgres@3.4.5";
import { createClient } from "npm:@supabase/supabase-js@2.49.4";
const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 1 });
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const origins = new Set(["https://app.getbildad.com", "http://localhost:8765"]);
// Read the legacy double-encoded format too, so no previously entered data is lost.
function decodeBusinessProfile(value: unknown, depth = 0): Record<string, unknown> {
  if(depth>8)return {};
  if(typeof value==='string'){try{return decodeBusinessProfile(JSON.parse(value),depth+1);}catch{return {};}}
  if(Array.isArray(value))return value.reduce((out,item)=>({...out,...decodeBusinessProfile(item,depth+1)}),{});
  return value&&typeof value==='object'?value as Record<string,unknown>:{};
}
Deno.serve(async req => {
  const origin=req.headers.get("origin")||"";
  const headers={"Access-Control-Allow-Origin":origins.has(origin)?origin:"https://app.getbildad.com","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin","Content-Type":"application/json"};
  const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers});
  if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
  if(req.method!=="POST")return json({error:"Methode nicht erlaubt."},405);
  try {
    const jwt=(req.headers.get("authorization")||"").replace(/^Bearer\s+/i,"");
    const {data:{user}}=await admin.auth.getUser(jwt);
    if(!user)return json({error:"Bitte melde dich erneut an."},401);
    const body=await req.json().catch(()=>null);
    if(!body||!["read","save"].includes(body.action))return json({error:"Unbekannte Aktion."},400);
    return await sql.begin(async tx=>{
      const [m]=await tx`select betrieb_id,rolle,aktiv from public.mitglied where user_id=${user.id} order by aktiv desc,created_at limit 1 for share`;
      if(!m||!m.aktiv)return json({error:"Kein aktiver Betrieb zugeordnet."},403);
      if(body.betrieb_id&&body.betrieb_id!==m.betrieb_id)return json({error:"Kein Zugriff auf diesen Betrieb."},403);
      if(body.action==="save"){
        if(m.rolle!=="inhaber")return json({error:"Nur Inhaber können Betriebsdaten ändern."},403);
        const p=body.profile;
        if(!p||typeof p.name!=="string"||typeof p.address!=="string"||typeof p.email!=="string")return json({error:"Bitte Name, Adresse und E-Mail prüfen."},400);
        const name=p.name.trim(),address=p.address.trim(),email=p.email.trim();
        if(!name||name.length>120||address.length>1000||email.length>254||(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)))return json({error:"Bitte gültige Betriebsdaten eingeben."},400);
        await tx`update public.betrieb set name=${name} where id=${m.betrieb_id}`;
        await tx`insert into public.settings (betrieb_id,id,data) values (${m.betrieb_id},'business_profile',jsonb_build_object('address',${address}::text,'email',${email}::text))
          on conflict (betrieb_id,id) do update set data=(case when jsonb_typeof(public.settings.data)='object' then public.settings.data else '{}'::jsonb end) || excluded.data`;
      }
      const [b]=await tx`select b.id,b.name,s.data as profile_data from public.betrieb b
        left join public.settings s on s.betrieb_id=b.id and s.id='business_profile' where b.id=${m.betrieb_id}`;
      if(!b)throw Error("Betrieb nicht gefunden");
      const details=decodeBusinessProfile(b.profile_data);
      return json({betrieb_id:b.id,profile:{name:b.name,address:typeof details.address==='string'?details.address:'',email:typeof details.email==='string'?details.email:''}});
    });
  }catch(e){console.error(e);return json({error:"Betriebsdaten konnten nicht geladen oder gespeichert werden. Bitte erneut versuchen."},500);}
});
