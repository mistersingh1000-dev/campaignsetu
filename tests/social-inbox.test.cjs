const test=require("node:test"),assert=require("node:assert/strict");
const {load,DB}=require("./test-helpers.cjs");
const crm=load("lib/crm-db.ts");
const rule={id:"r1",name:"Price",enabled:true,triggerType:"keyword",keywords:["price"],matchMode:"contains",priority:1,actionType:"reply_text",replyText:"Hi {{name}}, plans start at 999",buttons:["Book call"],addTags:[]};
function setup(rules=[rule]){
 const db=new DB(),runs=[];
 db.map.set("crm_facebook_pages/111",{userId:"owner@x.com",name:"Shop",token:"enc"});
 db.map.set("crm_instagram_accounts/999",{userId:"owner@x.com",pageId:"111"});
 db.map.set("users/owner@x.com",{email:"owner@x.com",plan:"pro",trial_ends_at:"2099-01-01T00:00:00Z",crm_status:"active",crm_tier:"pro",crm_ends_at:"2099-01-01T00:00:00Z"});
 const inbox=load("lib/social-inbox.ts",{
  "@/lib/crm-db":crm,
  "@/lib/lead-alerts":{sendLeadAlert:async()=>"off"},
  "@/lib/ai-chat":{aiChatbotReply:async()=>({text:null,blocked:"ai_disabled"}),reserveAiReply:async()=>true},
  "@/lib/credential-crypto":{decryptCredential:()=>"page-token"},
  "@/lib/automation-db":{listEnabledAutomationRules:async()=>rules,markAutomationRun:async(_,r)=>{runs.push(r.id);}},
  "@/lib/automation-engine":{matchAutomationRule:(rs,t)=>rs.find(r=>r.keywords.some(k=>t.toLowerCase().includes(k)))||null},
  "@/lib/entitlements":{accessState:u=>({active:u.plan==="pro"})},
  "@/lib/lead-qualification":load("lib/lead-qualification.ts"),
 });
 const calls=[];
 const fetcher=async(url,init)=>{calls.push({url,init});if(!init||!init.method)return {ok:true,json:async()=>({name:"Asha"})};return {ok:true,json:async()=>({message_id:"m"})};};
 return {db,inbox,calls,fetcher,runs};
}
const now=Date.parse("2026-12-16T12:00:00Z");
const messenger=(mid,text,extra={})=>({object:"page",entry:[{id:"111",messaging:[{sender:{id:"555"},recipient:{id:"111"},timestamp:now,message:{mid,text,...extra}}]}]});

test("parses Messenger and Instagram messages and skips echoes",()=>{
 const x=setup();
 assert.equal(x.inbox.parseSocialMessages(messenger("a","hello")).length,1);
 assert.equal(x.inbox.parseSocialMessages(messenger("a","hello",{is_echo:true})).length,0);
 const ig={object:"instagram",entry:[{id:"999",messaging:[{sender:{id:"777"},recipient:{id:"999"},timestamp:now,message:{mid:"i1",text:"price?"}}]}]};
 const [m]=x.inbox.parseSocialMessages(ig);
 assert.equal(m.channel,"instagram");assert.equal(m.accountId,"999");
 assert.equal(x.inbox.parseSocialMessages({object:"whatsapp_business_account",entry:[]}).length,0);
});

test("a Messenger DM creates one CRM lead and keyword rule replies once",async()=>{
 const x=setup();
 const [m]=x.inbox.parseSocialMessages(messenger("mid.1","What is the price?"));
 const r=await x.inbox.handleSocialMessage(x.db,m,x.fetcher,now);
 assert.deepEqual(r,{stored:true,replied:true});
 const leads=[...x.db.map.entries()].filter(([k])=>k.startsWith("crm_leads/"));
 assert.equal(leads.length,1);
 const lead=leads[0][1];
 assert.equal(lead.source,"Facebook Messenger");assert.equal(lead.name,"Asha");assert.equal(lead.userId,"owner@x.com");
 assert.ok(lead.activity.some(a=>a.text.includes("auto-reply sent")));
 const send=x.calls.find(c=>c.init&&c.init.method==="POST");
 assert.match(send.url,/\/111\/messages$/);
 const body=JSON.parse(send.init.body);
 assert.equal(body.recipient.id,"555");assert.equal(body.message.text,"Hi Asha, plans start at 999");
 assert.equal(body.message.quick_replies[0].title,"Book call");
 assert.deepEqual(x.runs,["r1"]);
 // Meta retry of the same message is ignored
 assert.equal((await x.inbox.handleSocialMessage(x.db,m,x.fetcher,now)).blocked,"duplicate");
 // A second message soon after is stored on the same lead but not auto-replied (cooldown)
 const [m2]=x.inbox.parseSocialMessages(messenger("mid.2","price again"));
 const r2=await x.inbox.handleSocialMessage(x.db,m2,x.fetcher,now+60000);
 assert.equal(r2.blocked,"cooldown");
 assert.equal([...x.db.map.keys()].filter(k=>k.startsWith("crm_leads/")).length,1);
});

test("Instagram DM routes to the linked Page's workspace; STOP opts out; unknown accounts ignored",async()=>{
 const x=setup();
 const ig=(mid,text)=>x.inbox.parseSocialMessages({object:"instagram",entry:[{id:"999",messaging:[{sender:{id:"777"},timestamp:now,message:{mid,text}}]}]})[0];
 const r=await x.inbox.handleSocialMessage(x.db,ig("i1","STOP"),x.fetcher,now);
 assert.equal(r.blocked,"opt_out");
 const lead=[...x.db.map.entries()].find(([k])=>k.startsWith("crm_leads/"))[1];
 assert.equal(lead.source,"Instagram DM");assert.equal(lead.doNotMessage,true);
 assert.equal((await x.inbox.handleSocialMessage(x.db,ig("i2","price"),x.fetcher,now+3600000)).blocked,"do_not_message");
 const unknown=x.inbox.parseSocialMessages({object:"instagram",entry:[{id:"1234",messaging:[{sender:{id:"1"},timestamp:now,message:{mid:"z",text:"hi"}}]}]})[0];
 assert.equal((await x.inbox.handleSocialMessage(x.db,unknown,x.fetcher,now)).blocked,"account_not_connected");
});

test("expired plans and unmatched messages are stored without replying",async()=>{
 const x=setup([]);
 const [m]=x.inbox.parseSocialMessages(messenger("mid.9","hello"));
 assert.equal((await x.inbox.handleSocialMessage(x.db,m,x.fetcher,now)).blocked,"no_rule");
 const y=setup();y.db.map.set("users/owner@x.com",{plan:"expired",crm_status:"active",crm_tier:"pro",crm_ends_at:"2099-01-01T00:00:00Z"});
 const [n]=y.inbox.parseSocialMessages(messenger("mid.10","price"));
 assert.equal((await y.inbox.handleSocialMessage(y.db,n,y.fetcher,now)).blocked,"access_expired");
 const z=setup();z.db.map.set("users/owner@x.com",{plan:"expired"});
 const [o]=z.inbox.parseSocialMessages(messenger("mid.11","price"));
 assert.equal((await z.inbox.handleSocialMessage(z.db,o,z.fetcher,now)).blocked,"crm_access_expired");
 assert.equal(y.calls.filter(c=>c.init&&c.init.method==="POST").length,0);
});
