const test=require("node:test"),assert=require("node:assert/strict");
const {load,DB}=require("./test-helpers.cjs");
function setup(rules){
 const db=new DB(),sent=[];
 const owner={email:"owner@example.com",phone_number_id:"123",plan:"free",wa_registered:true};
 const contact={id:"c1",phone:"919000000000",name:"Aman",doNotMessage:false,tags:[]};
 const api=load("lib/automation-engine.ts",{"@/lib/ai-chat":{aiChatbotReply:async()=>({text:null,blocked:"ai_disabled"}),reserveAiReply:async()=>true},
  "@/lib/chat-db":{addMessage:async(...a)=>{sent.push(a);},updateContactForUser:async()=>{}},
  "@/lib/entitlements":{accessState:()=>({active:true})},
  "@/lib/whatsapp-auth":{whatsappApiToken:()=>"test-placeholder"},
  "@/lib/automation-db":{listEnabledAutomationRules:async()=>rules,markAutomationRun:async()=>{}}
 });
 return {api,db,owner,contact,sent};
}
const welcome={id:"w",name:"Welcome",triggerType:"keyword",keywords:["information"],matchMode:"contains",priority:300,replyText:"Hi {{name}}, choose:",buttons:["View Pricing","Talk to Expert"],actionType:"reply_text",addTags:[]};
const pricing={id:"p",name:"Pricing",triggerType:"keyword",keywords:["View Pricing"],matchMode:"exact",priority:500,replyText:"Basic ₹2,000",buttons:[],actionType:"reply_text",addTags:[]};
test("rule with buttons sends an interactive reply-button message",async()=>{
 const x=setup([pricing,welcome]),orig=global.fetch,bodies=[];
 global.fetch=async(_u,o)=>{bodies.push(JSON.parse(o.body));return {ok:true,json:async()=>({messages:[{id:"wamid.1"}]})};};
 try{
  const r=await x.api.runInboundAutomations({db:x.db,owner:x.owner,contact:x.contact,conversationId:"conv",inboundText:"Can I get more information on this?"});
  assert.equal(r.sent,1);
  const b=bodies[0];
  assert.equal(b.type,"interactive");assert.equal(b.interactive.type,"button");
  assert.equal(b.interactive.body.text,"Hi Aman, choose:");
  assert.deepEqual(b.interactive.action.buttons.map(x=>x.reply.title),["View Pricing","Talk to Expert"]);
  assert.match(x.sent[0][4],/\[Buttons: View Pricing \| Talk to Expert\]/);
 }finally{global.fetch=orig;}
});
test("a tapped button continues the flow without waiting for the text cooldown",async()=>{
 const x=setup([pricing,welcome]),orig=global.fetch,bodies=[];
 global.fetch=async(_u,o)=>{bodies.push(JSON.parse(o.body));return {ok:true,json:async()=>({messages:[{id:"wamid."+bodies.length}]})};};
 try{
  const base={db:x.db,owner:x.owner,contact:x.contact,conversationId:"conv"};
  assert.equal((await x.api.runInboundAutomations({...base,inboundText:"information please"})).sent,1);
  // Typed text right after is still throttled.
  assert.equal((await x.api.runInboundAutomations({...base,inboundText:"information again"})).blocked,"cooldown");
  // Button tap goes through and matches the exact-title rule.
  const tap=await x.api.runInboundAutomations({...base,inboundText:"View Pricing",isButtonReply:true});
  assert.equal(tap.sent,1);assert.equal(tap.ruleId,"p");
  assert.equal(bodies[1].type,"text");assert.equal(bodies[1].text.body,"Basic ₹2,000");
 }finally{global.fetch=orig;}
});
test("rules without buttons still send plain text",async()=>{
 const x=setup([{...welcome,buttons:undefined}]),orig=global.fetch,bodies=[];
 global.fetch=async(_u,o)=>{bodies.push(JSON.parse(o.body));return {ok:true,json:async()=>({messages:[{id:"w1"}]})};};
 try{
  await x.api.runInboundAutomations({db:x.db,owner:x.owner,contact:x.contact,conversationId:"c2",inboundText:"information"});
  assert.equal(bodies[0].type,"text");
 }finally{global.fetch=orig;}
});
