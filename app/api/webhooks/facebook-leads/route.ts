import { NextResponse } from "next/server";
import { hashVerifyToken, signedByAny } from "@/lib/manual-connect";
import { getDb } from "@/lib/db";
import { decryptCredential } from "@/lib/credential-crypto";
import { saveLead } from "@/lib/crm-db";
import { sendLeadAlert } from "@/lib/lead-alerts";
import { handleSocialMessage, parseSocialMessages } from "@/lib/social-inbox";
export const runtime="nodejs";
export async function GET(req:Request) {
 const p=new URL(req.url).searchParams;
 const token=p.get("hub.verify_token")||"";
 const ok=()=>new NextResponse(p.get("hub.challenge")||"");
 const deny=()=>NextResponse.json({error:"Invalid verification token."},{status:403});
 if(p.get("hub.mode")!=="subscribe"||!token)return deny();
 const expected=process.env.FACEBOOK_LEAD_WEBHOOK_TOKEN;
 if(expected&&token===expected)return ok();
 // Manually connected customers use their own workspace verify token.
 const db=getDb();
 if(db){const match=await db.collection("users").where("wa_verify_hash","==",hashVerifyToken(token)).limit(1).get();if(!match.empty)return ok();}
 return deny();
}
/** App Secrets of the workspaces that own the Pages / Instagram accounts in this payload. */
async function ownerSecrets(db:any,raw:string):Promise<(string|null)[]>{
 let body:any;try{body=JSON.parse(raw);}catch{return [];}
 const secrets:(string|null)[]=[];
 for(const entry of (body?.entry||[]).slice(0,5)){
  const id=String(entry?.id||"");if(!/^\d+$/.test(id))continue;
  let pageId=id;
  if(body.object==="instagram"){const ig=await db.collection("crm_instagram_accounts").doc(id).get();if(!ig.exists)continue;pageId=String(ig.data()?.pageId||"");if(!pageId)continue;}
  const page=await db.collection("crm_facebook_pages").doc(pageId).get();
  if(page.exists)secrets.push(decryptCredential(page.data()?.appSecret||null));
 }
 return secrets;
}
export async function POST(req:Request) {
 const raw=await req.text(),signature=req.headers.get("x-hub-signature-256");
 if(!signature||!/^sha256=[a-f0-9]{64}$/.test(signature))return NextResponse.json({error:"Invalid signature."},{status:401});
 const platformSigned=signedByAny(raw,signature,[process.env.META_APP_SECRET]);
 const db=getDb();
 if(!platformSigned){
  if(!db||!signedByAny(raw,signature,await ownerSecrets(db,raw)))return NextResponse.json({error:"Invalid signature."},{status:401});
 }
 if(!db)return NextResponse.json({error:"Database unavailable."},{status:503});
 let body:any;try{body=JSON.parse(raw);}catch{return NextResponse.json({error:"Invalid payload."},{status:400});}
 // Messenger (object "page") and Instagram Direct (object "instagram") messages.
 // A failure on one message is logged and never blocks lead form capture.
 for(const message of parseSocialMessages(body)){
  try{await handleSocialMessage(db,message);}catch(e:any){console.error("Social message import failed",e?.message||e);}
 }
 if(body.object!=="page")return NextResponse.json({ok:true});
 try {
  for(const entry of body.entry||[]) {
   const pageId=String(entry.id||"");
   if(!/^\d+$/.test(pageId))continue;
   const mapping=await db.collection("crm_facebook_pages").doc(pageId).get();
   if(!mapping.exists)continue;
   const owner=mapping.data()!;
   for(const change of entry.changes||[]) {
    if(change.field!=="leadgen")continue;
    const id=String(change.value?.leadgen_id||"");
    if(!/^\d+$/.test(id)||String(change.value?.page_id||pageId)!==pageId)continue;
    const token=decryptCredential(owner.token);
    if(!token)throw Error("missing_token");
    const version=process.env.WHATSAPP_API_VERSION||"v26.0";
    const response=await fetch("https://graph.facebook.com/"+version+"/"+id+"?fields=id,field_data,form_id,created_time",{headers:{Authorization:"Bearer "+token},cache:"no-store"});
    const lead=await response.json();
    if(!response.ok||lead.id!==id||!Array.isArray(lead.field_data))throw Error("lead_fetch_failed");
    const fields:Record<string,string>={};
    for(const field of lead.field_data)if(typeof field.name==="string"&&Array.isArray(field.values))fields[field.name]=String(field.values[0]||"");
    await saveLead(db,owner.userId,{name:fields.full_name||[fields.first_name,fields.last_name].filter(Boolean).join(" ")||"Facebook lead",phone:fields.phone_number||"",email:fields.email||"",notes:"Form: "+String(lead.form_id||"")+"\n"+lead.field_data.map((f:any)=>String(f.name)+": "+(Array.isArray(f.values)?f.values.join(", "):"")).join("\n") ,formAnswers:fields},id);
    await sendLeadAlert(db,owner.userId,"leadgen:"+id,{source:"Facebook/Instagram lead form",name:fields.full_name||[fields.first_name,fields.last_name].filter(Boolean).join(" ")||"Facebook lead",phone:fields.phone_number,details:Object.entries(fields).filter(([k])=>!["full_name","first_name","last_name","phone_number"].includes(k)).map(([,v])=>v).join(", ")});
    await mapping.ref.update({lastLeadReceivedAt:new Date().toISOString()});
   }
  }
  return NextResponse.json({ok:true});
 }catch{return NextResponse.json({error:"Lead import failed; retry required."},{status:503});}
}
