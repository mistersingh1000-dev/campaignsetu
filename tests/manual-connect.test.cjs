const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {load,DB}=require('./test-helpers.cjs');
process.env.AUTH_SECRET='tests-only-encryption-key';process.env.NEXT_PUBLIC_SITE_URL='https://example.com';
const credential=load('lib/credential-crypto.ts');
const manual=load('lib/manual-connect.ts');
const sign=(raw,secret)=>'sha256='+crypto.createHmac('sha256',secret).update(raw).digest('hex');
const json=(body,init)=>new Response(JSON.stringify(body),{status:init?.status||200});
class NR extends Response{static json(b,i){return json(b,i);}}
const nextServer={NextResponse:NR};
function wideDb(){const db=new DB();const base=db.collection.bind(db);db.collection=name=>{const c=base(name),where=c.where;c.where=(...a)=>{const q=where(...a);const lim=q.limit;q.limit=()=>q;return q;};return c;};return db;}

test('signatures: any candidate secret, timing-safe, rejects missing/bad',()=>{
 const raw='{"a":1}';
 assert.equal(manual.validSignature(raw,sign(raw,'s1'),'s1'),true);
 assert.equal(manual.validSignature(raw,sign(raw,'s1'),'s2'),false);
 assert.equal(manual.validSignature(raw,null,'s1'),false);
 assert.equal(manual.validSignature(raw,sign(raw,'s1'),null),false);
 assert.equal(manual.signedByAny(raw,sign(raw,'s2'),[null,'s1','s2']),true);
 assert.equal(manual.isAppSecret('a'.repeat(32)),true);assert.equal(manual.isAppSecret('xyz'),false);
 assert.equal(manual.isNumericId('123456789'),true);assert.equal(manual.isNumericId('12ab'),false);
 const t=manual.newVerifyToken();assert.match(t,/^cs_[a-f0-9]{36}$/);assert.notEqual(manual.hashVerifyToken(t),t);
});

function whatsappRoute(db,calls){
 return load('app/api/webhooks/whatsapp/route.ts',{
  'next/server':nextServer,'@/lib/db':{getDb:()=>db},'@/lib/chat-db':{upsertConversation:async()=>{},addMessage:async()=>{},updateMessageStatus:async()=>{}},'@/lib/marketing-db':{},
  '@/lib/message-usage':{recordMessageUsage:async()=>false},'@/lib/automation-engine':{runInboundAutomations:async()=>{calls.push('auto');}},
  '@/lib/crm-db':{saveWhatsAppLead:async()=>{}},'@/lib/lead-alerts':{sendLeadAlert:async()=>'off'},'@/lib/webhook-idempotency':{},'@/lib/coexistence-sync':{digestCoexistenceChange:()=>({kind:'none'})},
  '@/lib/credential-crypto':credential,'@/lib/manual-connect':manual});
}

test('WhatsApp webhook accepts the owning customer app secret, rejects other secrets',async()=>{
 process.env.META_APP_SECRET='platform-secret';
 const db=wideDb();
 db.map.set('users/a@x.com',{email:'a@x.com',phone_number_id:'111',wa_app_secret:credential.encryptCredential('a'.repeat(32))});
 db.map.set('users/b@x.com',{email:'b@x.com',phone_number_id:'222',wa_app_secret:credential.encryptCredential('b'.repeat(32))});
 const route=whatsappRoute(db,[]);
 const body=JSON.stringify({object:'whatsapp_business_account',entry:[{id:'9',changes:[{field:'messages',value:{metadata:{phone_number_id:'111'},statuses:[]}}]}]});
 const req=sig=>new Request('https://example.com/api/webhooks/whatsapp',{method:'POST',body,headers:{'x-hub-signature-256':sig}});
 assert.equal((await route.POST(req(sign(body,'a'.repeat(32))))).status,200);
 assert.equal((await route.POST(req(sign(body,'b'.repeat(32))))).status,401,'another customer secret must not sign for this number');
 assert.equal((await route.POST(req(sign(body,'platform-secret')))).status,200);
 assert.equal((await route.POST(req('sha256=bad'))).status,401);
 assert.equal((await route.POST(req(sign(body,'f'.repeat(32))))).status,401);
});

test('WhatsApp webhook GET verifies the platform token or a customer token',async()=>{
 process.env.WHATSAPP_WEBHOOK_TOKEN='platform-verify';
 const db=wideDb();const token=manual.newVerifyToken();
 db.map.set('users/a@x.com',{email:'a@x.com',wa_verify_hash:manual.hashVerifyToken(token)});
 const route=whatsappRoute(db,[]);
 const get=t=>route.GET(new Request('https://example.com/api/webhooks/whatsapp?hub.mode=subscribe&hub.challenge=42&hub.verify_token='+encodeURIComponent(t)));
 let r=await get(token);assert.equal(r.status,200);assert.equal(await r.text(),'42');
 assert.ok(db.map.get('users/a@x.com').wa_webhook_verified_at);
 assert.equal((await get('platform-verify')).status,200);
 assert.equal((await get('cs_wrong')).status,403);
});

test('manual Page connect exchanges a System User token for the Page token and stores the app secret encrypted',async()=>{
 const db=new DB();
 db.map.set('users/owner@x.com',{email:'owner@x.com',crm_status:'active',crm_tier:'pro',crm_ends_at:new Date(Date.now()+864e5).toISOString()});
 const api=load('lib/facebook-lead-onboarding.ts',{'./credential-crypto':credential,'./crm-plans':load('lib/crm-plans.ts')});
 const calls=[];
 const mock=async(url,opts)=>{calls.push({url,opts});
  if(url.includes('fields=id,name,access_token'))return {ok:true,json:async()=>({id:'555',name:'Shop',access_token:'PAGE_TOKEN'})};
  if(url.endsWith('/subscribed_apps'))return {ok:true,json:async()=>({success:true})};
  return {ok:true,json:async()=>({})};};
 const page=await api.connectFacebookPageManually(db,'owner@x.com',{pageId:'555',pageToken:'SYSTEM_USER_TOKEN',appSecret:'c'.repeat(32)},mock);
 assert.equal(page.status,'subscribed');
 const doc=db.map.get('crm_facebook_pages/555');
 assert.equal(credential.decryptCredential(doc.token),'PAGE_TOKEN');
 assert.equal(credential.decryptCredential(doc.appSecret),'c'.repeat(32));
 assert.ok(!JSON.stringify(doc).includes('SYSTEM_USER_TOKEN'));
 assert.equal(calls.find(c=>c.url.endsWith('/subscribed_apps')).opts.headers.Authorization,'Bearer PAGE_TOKEN');
 await assert.rejects(api.connectFacebookPageManually(db,'owner@x.com',{pageId:'777',pageToken:'T',appSecret:'c'.repeat(32)},async()=>({ok:false,json:async()=>({error:{message:'bad'}})})),/page_token_invalid/);
});

test('facebook-leads webhook accepts the Page owner app secret',async()=>{
 process.env.META_APP_SECRET='platform-secret';
 const db=new DB();
 db.map.set('crm_facebook_pages/555',{userId:'owner@x.com',appSecret:credential.encryptCredential('d'.repeat(32))});
 const route=load('app/api/webhooks/facebook-leads/route.ts',{'next/server':nextServer,'@/lib/db':{getDb:()=>db},'@/lib/credential-crypto':credential,'@/lib/crm-db':{saveLead:async()=>{}},'@/lib/lead-alerts':{sendLeadAlert:async()=>'off'},'@/lib/social-inbox':{parseSocialMessages:()=>[],handleSocialMessage:async()=>{}},'@/lib/manual-connect':manual});
 const body=JSON.stringify({object:'page',entry:[{id:'555',changes:[]}]});
 const req=sig=>new Request('https://example.com/x',{method:'POST',body,headers:{'x-hub-signature-256':sig}});
 assert.equal((await route.POST(req(sign(body,'d'.repeat(32))))).status,200);
 assert.equal((await route.POST(req(sign(body,'e'.repeat(32))))).status,401);
});

test('customer-facing pages no longer offer Embedded Signup',()=>{
 const fs=require('node:fs');
 for(const f of ['components/ConnectNumber.tsx','app/dashboard/channels/page.tsx','lib/site.ts','app/page.tsx','app/api-setup/page.tsx'])assert.doesNotMatch(fs.readFileSync(f,'utf8'),/EmbeddedSignupButton|href="\/embedded-signup"/,f);
 const guide=fs.readFileSync('lib/manual-guide.ts','utf8');
 for(const s of ['developers.facebook.com/apps','System users','Generate token','whatsapp_business_messaging','Verify and save','Publish'])assert.ok(guide.includes(s),s);
});
