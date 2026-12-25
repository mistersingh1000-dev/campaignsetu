const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {load,DB}=require('./test-helpers.cjs');
process.env.AUTH_SECRET='tests-only-encryption-key';
const credential=load('lib/credential-crypto.ts');
const keys=load('lib/ai-keys.ts',{'./credential-crypto':credential});
const ai=load('lib/ai-chat.ts',{'./ai-keys':keys});
const U='owner@x.com';
const reply=(provider,text)=>async(url,opts)=>{const body=JSON.parse(opts.body);
 if(provider==='openai'){assert.match(url,/api\.openai\.com/);assert.equal(body.messages[0].role,'system');return {ok:true,status:200,json:async()=>({choices:[{message:{content:text}}]})};}
 if(provider==='claude'){assert.match(url,/api\.anthropic\.com/);assert.ok(body.system);return {ok:true,status:200,json:async()=>({content:[{type:'text',text}]})};}
 assert.match(url,/generativelanguage/);assert.ok(body.systemInstruction);return {ok:true,status:200,json:async()=>({candidates:[{content:{parts:[{text}]}}]})};};

test('chatbot stays off until enabled, even when a key is connected',async()=>{
 const db=new DB();await keys.storeAiKey(db,U,'gemini','AIza-test-key-1234567890');
 let calls=0;const r=await ai.aiChatbotReply(db,U,'Shop','price?',async()=>{calls++;});
 assert.deepEqual(r,{text:null,blocked:'ai_disabled'});assert.equal(calls,0);
});

test('own key: uses the shared ai_connections key for each provider',async()=>{
 for(const p of ['gemini','openai','claude']){
  const db=new DB();await keys.storeAiKey(db,U,p,'key-for-'+p+'-1234567890abcd');
  assert.ok(db.map.get(`ai_connections/${U}_${p}`).key.startsWith('enc:'));
  await ai.saveAiChatSettings(db,U,{enabled:true,source:'own_key',businessInfo:'We sell shoes. Price 999.'});
  const r=await ai.aiChatbotReply(db,U,'Shop','price?',reply(p,' Rs 999 hai. '));
  assert.equal(r.text,'Rs 999 hai.');assert.equal(r.source,'own_key');
 }
 const db=new DB();await ai.saveAiChatSettings(db,U,{enabled:true,source:'own_key'});
 assert.equal((await ai.aiChatbotReply(db,U,'Shop','hi',async()=>{throw Error('no call');})).blocked,'no_ai_key');
});

test('credits: one credit per reply, refunded when the AI call fails, blocked at zero',async()=>{
 process.env.AI_PLATFORM_PROVIDER='openai';process.env.AI_PLATFORM_API_KEY='sk-platform';
 const db=new DB();await ai.saveAiChatSettings(db,U,{enabled:true,source:'credits'});
 assert.equal((await ai.aiChatbotReply(db,U,'Shop','hi',async()=>{throw Error('no call');})).blocked,'no_credits');
 await ai.addCredits(db,U,2,'test');
 assert.equal((await ai.aiChatbotReply(db,U,'Shop','hi',reply('openai','Hello'))).text,'Hello');
 assert.equal(await ai.creditBalance(db,U),1);
 const failed=await ai.aiChatbotReply(db,U,'Shop','hi',async()=>({ok:false,status:429,json:async()=>({error:{message:'quota'}})}));
 assert.equal(failed.blocked,'no_quota');assert.equal(await ai.creditBalance(db,U),1,'failed reply refunded');
 const dup1=await ai.addCredits(db,U,500,'pack','order_1'),dup2=await ai.addCredits(db,U,500,'pack','order_1');
 assert.equal(dup1.balance,501);assert.equal(dup2.duplicate,true);assert.equal(await ai.creditBalance(db,U),501);
 delete process.env.AI_PLATFORM_PROVIDER;delete process.env.AI_PLATFORM_API_KEY;
});

test('AI reply rate limit: 20 s gap and 40 per day per conversation',async()=>{
 const db=new DB();const t=Date.parse('2026-12-25T10:00:00Z');
 assert.equal(await ai.reserveAiReply(db,U,'wa:1',t),true);
 assert.equal(await ai.reserveAiReply(db,U,'wa:1',t+5000),false);
 assert.equal(await ai.reserveAiReply(db,U,'wa:2',t+5000),true,'other conversation is separate');
 let ok=1;for(let i=1;i<60;i++)if(await ai.reserveAiReply(db,U,'wa:1',t+i*21000))ok++;
 assert.equal(ok,40);
});

test('system prompt forbids invented prices and secrets',()=>{
 const p=ai.systemPrompt({businessInfo:'Open 10-7',language:'Hinglish'},'Sharma Shoes');
 assert.match(p,/Sharma Shoes/);assert.match(p,/Never invent prices/);assert.match(p,/OTP/);assert.match(p,/Open 10-7/);
});

test('lead webhook add-on: safe URLs only, signed body, retries de-duplicated',async()=>{
 const hooks=load('lib/lead-webhooks.ts');
 for(const bad of ['http://x.com/h','https://127.0.0.1/h','https://localhost/h','https://user:p@x.com/h','https://x.com:8443/h','https://intranet/h','https://[::1]/h'])assert.equal(hooks.safeWebhookUrl(bad),null,bad);
 assert.ok(hooks.safeWebhookUrl('https://hooks.zapier.com/hooks/catch/1/abc'));
 const db=new DB();await assert.rejects(hooks.saveLeadWebhook(db,U,{enabled:true,url:'http://bad'}),/invalid_url/);
 const s=await hooks.saveLeadWebhook(db,U,{enabled:true,url:'https://hooks.zapier.com/hooks/catch/1/abc'});
 const sent=[];const req=async(url,o)=>{sent.push({url,o});return {ok:true,status:200};};
 assert.equal(await hooks.forwardLeadToWebhook(db,U,'leadgen:1',{source:'Facebook lead form',name:'Ravi',phone:'91999'},req),'sent');
 assert.equal(await hooks.forwardLeadToWebhook(db,U,'leadgen:1',{source:'x',name:'Ravi'},req),'duplicate');
 assert.equal(sent.length,1);const body=sent[0].o.body;
 assert.equal(sent[0].o.headers['X-Signature-256'],'sha256='+crypto.createHmac('sha256',s.secret).update(body).digest('hex'));
 assert.equal(JSON.parse(body).name,'Ravi');assert.equal(sent[0].o.redirect,'error');
 await hooks.saveLeadWebhook(db,U,{enabled:false,url:'https://hooks.zapier.com/hooks/catch/1/abc'});
 assert.equal(await hooks.forwardLeadToWebhook(db,U,'leadgen:2',{source:'x',name:'y'},req),'off');
});

test('Razorpay payment for an AI credit pack adds credits once and leaves the plan alone',async()=>{
 const packs=load('lib/ai-credit-packs.ts');
 const pay=load('lib/razorpay-payments.ts',{'./crm-plans':load('lib/crm-plans.ts'),'./ai-credit-packs':packs});
 const db=new DB();
 db.map.set('users/'+U,{email:U,plan:'trial',trial_ends_at:'2027-01-01T00:00:00.000Z'});
 db.map.set('razorpay_orders/order_9',{id:'order_9',userId:U,planId:'ai_credits_500',planName:'AI Credits · 500',months:0,status:'created'});
 const r=await pay.activateRazorpayOrder(db,'order_9','pay_1','webhook');
 assert.equal(r.alreadyPaid,false);assert.equal(db.map.get('ai_credit_wallets/'+U).balance,500);
 assert.equal(db.map.get('users/'+U).trial_ends_at,'2027-01-01T00:00:00.000Z');
 assert.equal((await pay.activateRazorpayOrder(db,'order_9','pay_1','browser')).alreadyPaid,true);
 assert.equal(db.map.get('ai_credit_wallets/'+U).balance,500);
});

test('credit packs are on sale only after prices are confirmed and the platform AI key is set',()=>{
 const packs=load('lib/ai-credit-packs.ts');
 for(const k of ['AI_CREDITS_SALE_ENABLED','AI_PLATFORM_PROVIDER','AI_PLATFORM_API_KEY'])delete process.env[k];
 assert.equal(packs.creditSalesOpen(),false);
 process.env.AI_PLATFORM_PROVIDER='gemini';process.env.AI_PLATFORM_API_KEY='k';
 assert.equal(packs.creditSalesOpen(),false,'key alone does not open sales');
 process.env.AI_CREDITS_SALE_ENABLED='true';assert.equal(packs.creditSalesOpen(),true);
 for(const k of ['AI_CREDITS_SALE_ENABLED','AI_PLATFORM_PROVIDER','AI_PLATFORM_API_KEY'])delete process.env[k];
});
