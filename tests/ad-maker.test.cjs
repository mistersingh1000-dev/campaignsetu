const test=require('node:test'),assert=require('node:assert/strict');
const {load,DB:BaseDB}=require('./test-helpers.cjs');
process.env.AUTH_SECRET='tests-only-encryption-key';
class DB extends BaseDB{ref(key){const r=super.ref(key);r.delete=async()=>{this.map.delete(key);};return r;}}
const credential=load('lib/credential-crypto.ts');
const maker=load('lib/ad-maker.ts');
// One shared instance of each module, so `instanceof` works across files.
const meta=load('lib/meta-ads.ts',{'./ad-maker':maker});
const store=load('lib/ad-store.ts',{'./ad-maker':maker,'./meta-ads':meta,'./credential-crypto':credential});
const alerts=load('lib/lead-alerts.ts',{'./whatsapp-auth':{whatsappApiToken:u=>u.wa_token}});
const OWNER='owner@x.com',TOKEN='SYSTEM_USER_TOKEN';
const input={goal:'whatsapp',platforms:['facebook','instagram'],pageId:'55555',whatsappConfirmed:true,text:'Sharma Traders, Ludhiana. Naya stock aa gaya hai.',headline:'WhatsApp karein',imageWidth:1080,imageHeight:1080,locations:[{key:'1021',name:'Ludhiana',type:'city',radiusKm:25}],ageMin:20,ageMax:45,gender:'female',special:'none',dailyBudget:300,days:7,privacyUrl:'https://shop.in/privacy',askCity:true,question:'Kaunsi service?'};
const IMAGE='data:image/jpeg;base64,/9j/4AAQSkZJRg==';

function metaServer(options={}){
 const calls=[];
 const request=async(url,init={})=>{
  const path=url.replace(/^https:\/\/graph\.facebook\.com\/v[\d.]+\//,'');
  const method=init.method||'GET',body=init.body?JSON.parse(init.body):null;
  calls.push({path,method,body,auth:init.headers.Authorization});
  const reply=(data,status=200)=>new Response(JSON.stringify(data),{status});
  const custom=options.on&&options.on({path,method,body});
  if(custom)return reply(custom.data,custom.status||200);
  if(method==='DELETE')return reply({success:true});
  if(path.startsWith('act_999?'))return reply({id:'act_999',name:'Shop ads',account_status:1,currency:'INR',min_daily_budget:9000,funding_source:'1'});
  if(path.startsWith('me/permissions'))return reply({data:maker.REQUIRED_AD_PERMISSIONS.map(permission=>({permission,status:'granted'}))});
  if(path.startsWith('me/accounts'))return reply({data:[{id:'55555',name:'Shop',instagram_business_account:{id:'777',username:'shop'}}]});
  if(path.includes('fields=has_whatsapp_number')||path.includes('leadgen_tos_accepted'))return reply({error:{message:'unknown field',code:100}},400);
  if(path==='55555?fields=access_token')return reply({access_token:'PAGE_TOKEN'});
  if(path.endsWith('/adimages'))return reply({images:{bytes:{hash:'abc'}}});
  const ids={leadgen_forms:'11',campaigns:'22',adsets:'33',adcreatives:'44',ads:'66'};
  const edge=path.split('/').pop();
  if(method==='POST')return reply(ids[edge]?{id:ids[edge]}:{success:true});
  return reply({});
 };
 return {calls,request,posts:edge=>calls.filter(c=>c.method==='POST'&&c.path.endsWith(edge))};
}
async function setup(server,change={}){
 const db=new DB();
 await store.saveAdConnection(db,OWNER,'999',TOKEN,server.request);
 const ad=await store.createAd(db,OWNER);
 await store.updateAd(db,OWNER,ad.id,{input:{...input,...change},image:IMAGE,name:'Diwali'});
 return {db,id:ad.id};
}

test('checks turn green one by one and a full draft is ready',()=>{
 const none={connected:false,pages:[]};
 const empty=maker.adReadiness(maker.adChecks(maker.emptyDraft,none));
 assert.equal(empty.ready,false);assert.equal(empty.done,0);
 const page={id:'55555',name:'Shop',instagramId:'777',instagramUsername:null,whatsappLinked:null,leadTermsAccepted:null,leadsInCrm:false};
 const c={connected:true,accountStatus:1,currency:'INR',minDailyBudget:90,hasPayment:true,missingPermissions:[],pages:[page]};
 const clean=maker.cleanAdDraft(input);
 const failed=(d,x=c)=>maker.adChecks(d,x).filter(k=>k.must&&!k.ok).map(k=>k.id);
 assert.deepEqual(failed(clean),[]);
 assert.deepEqual(failed({...clean,whatsappConfirmed:false}),['whatsapp']);
 assert.deepEqual(failed({...clean,platforms:[]}),['platforms']);
 assert.deepEqual(failed({...clean,platforms:undefined}),['platforms'],'drafts from before this question');
 const noInstagram={...c,pages:[{...page,instagramId:null}]};
 assert.deepEqual(failed(clean,noInstagram),['instagram']);
 assert.deepEqual(failed({...clean,platforms:['facebook']},noInstagram),[]);
 assert.deepEqual(failed(clean,{...c,pages:[{...page,whatsappLinked:false}]}),['whatsapp'],'Meta says no number: a tick cannot override it');
 assert.deepEqual(failed({...clean,goal:'leads'}),['leads_crm']);
 assert.deepEqual(failed({...clean,goal:'leads',privacyUrl:'http://x.in'},{...c,pages:[{...page,leadsInCrm:true}]}),['privacy']);
 assert.deepEqual(failed({...clean,text:'[Dukaan ka naam] me naya stock aaya hai'}),['placeholder']);
 assert.deepEqual(failed({...clean,dailyBudget:50}),['budget']);
 assert.deepEqual(failed({...clean,special:'political'}),['special']);
 assert.deepEqual(failed(clean,{...c,accountStatus:2}),['account_active']);
 assert.deepEqual(failed(clean,{...c,missingPermissions:['ads_management']}),['permissions']);
 assert.deepEqual(failed(clean,{...c,tokenValid:false}),['account']);
});

test('draft cleaning keeps values in range and lifts targeting limits for restricted ads',()=>{
 const d=maker.cleanAdDraft({...input,ageMin:50,ageMax:20,days:1,dailyBudget:-5,goal:'x',locations:[{key:'1;2',type:'city'},{key:'IN',type:'country',name:'India'},{key:'5',type:'city',radiusKm:500}]});
 assert.equal(d.ageMin,20);assert.equal(d.ageMax,50);assert.equal(d.days,7);assert.equal(d.dailyBudget,0);assert.equal(d.goal,'');
 assert.deepEqual(d.locations.map(l=>l.key),['IN','5']);assert.equal(d.locations[1].radiusKm,25);
 const loan=maker.cleanAdDraft({...input,special:'credit',locations:[{key:'5',type:'city',radiusKm:17}]});
 assert.deepEqual([loan.ageMin,loan.ageMax,loan.gender,loan.locations[0].radiusKm],[18,65,'all',25]);
 assert.deepEqual(meta.campaignPayload(loan,'x').special_ad_categories,['FINANCIAL_PRODUCTS_SERVICES']);
});

test('WhatsApp ad is built paused with the chosen audience and budget; token stays encrypted',async()=>{
 const server=metaServer(),{db,id}=await setup(server);
 assert.ok(!JSON.stringify([...db.map]).includes(TOKEN));
 const ad=await store.publishAd(db,OWNER,id,server.request);
 assert.equal(ad.status,'ready');assert.equal(ad.meta.campaignId,'22');
 const campaign=server.posts('/campaigns')[0].body,set=server.posts('/adsets')[0].body,creative=server.posts('/adcreatives')[0].body.object_story_spec;
 assert.equal(campaign.status,'PAUSED');assert.equal(campaign.objective,'OUTCOME_ENGAGEMENT');assert.equal(campaign.is_adset_budget_sharing_enabled,false);
 assert.equal(set.daily_budget,30000);assert.equal(set.destination_type,'WHATSAPP');assert.equal(set.optimization_goal,'CONVERSATIONS');
 assert.deepEqual(set.targeting,{geo_locations:{cities:[{key:'1021',radius:25,distance_unit:'kilometer'}]},publisher_platforms:['facebook','instagram'],age_min:20,age_max:45,genders:[2],targeting_automation:{advantage_audience:0}});
 assert.equal(creative.page_id,'55555');assert.equal(creative.instagram_user_id,'777');
 assert.equal(creative.link_data.call_to_action.type,'WHATSAPP_MESSAGE');assert.equal(creative.link_data.image_hash,'abc');
 assert.ok(!server.calls.some(c=>c.body&&c.body.status==='ACTIVE'&&/^22$/.test(c.path)),'nothing may start by itself');
 await assert.rejects(store.publishAd(db,OWNER,id,server.request),/pehle hi ban chuka/);
 await assert.rejects(store.updateAd(db,OWNER,id,{input}),/copy/);
 await assert.rejects(store.deleteAd(db,OWNER,id),/delete nahi/);
});

test('the ad runs only on the chosen platform',async()=>{
 for(const [platforms,instagram] of [[['facebook'],undefined],[['instagram'],'777']]){
  const server=metaServer(),{db,id}=await setup(server,{platforms});
  await store.publishAd(db,OWNER,id,server.request);
  assert.deepEqual(server.posts('/adsets')[0].body.targeting.publisher_platforms,platforms);
  assert.equal(server.posts('/adcreatives')[0].body.object_story_spec.instagram_user_id,instagram);
 }
 assert.deepEqual(maker.cleanAdDraft({platforms:['instagram','threads','facebook']}).platforms,['facebook','instagram']);
});

test('lead ad creates a form with the Page token and links it to the ad',async()=>{
 const server=metaServer(),{db,id}=await setup(server,{goal:'leads'});
 await assert.rejects(store.publishAd(db,OWNER,id,server.request),/Leads CRM/);
 assert.equal(server.posts('/campaigns').length,0);
 db.map.set('crm_facebook_pages/55555',{userId:OWNER,status:'subscribed'});
 await store.publishAd(db,OWNER,id,server.request);
 const form=server.posts('/leadgen_forms')[0];
 assert.equal(form.auth,'Bearer PAGE_TOKEN');
 assert.deepEqual(form.body.questions.map(q=>q.type),['FULL_NAME','PHONE','CITY','CUSTOM']);
 assert.equal(server.posts('/campaigns')[0].body.objective,'OUTCOME_LEADS');
 assert.deepEqual(server.posts('/adcreatives')[0].body.object_story_spec.link_data.call_to_action,{type:'SIGN_UP',value:{lead_gen_form_id:'11'}});
});

test('engagement ad boosts a photo post',async()=>{
 const server=metaServer(),{db,id}=await setup(server,{goal:'engagement',headline:''});
 await store.publishAd(db,OWNER,id,server.request);
 assert.equal(server.posts('/adsets')[0].body.optimization_goal,'POST_ENGAGEMENT');
 assert.equal(server.posts('/adcreatives')[0].body.object_story_spec.photo_data.image_hash,'abc');
});

test('a failed step removes the half-made campaign, explains the error and allows a retry',async()=>{
 let fail=true;
 const server=metaServer({on:({path,method})=>fail&&method==='POST'&&path.endsWith('/adcreatives')?{status:400,data:{error:{code:100,error_subcode:1885183,message:'dev mode'}}}:null});
 const {db,id}=await setup(server);
 await assert.rejects(store.publishAd(db,OWNER,id,server.request),/Publish \(Live\)/);
 assert.ok(server.calls.some(c=>c.method==='DELETE'&&c.path==='22'));
 const saved=await store.getAd(db,OWNER,id);
 assert.equal(saved.status,'draft');assert.match(saved.lastError,/Development mode/);
 fail=false;
 assert.equal((await store.publishAd(db,OWNER,id,server.request)).status,'ready');
});

test('two taps at once build only one ad',async()=>{
 const server=metaServer(),{db,id}=await setup(server);
 const done=await Promise.allSettled([store.publishAd(db,OWNER,id,server.request),store.publishAd(db,OWNER,id,server.request)]);
 assert.deepEqual(done.map(d=>d.status).sort(),['fulfilled','rejected']);
 assert.equal(server.posts('/campaigns').length,1);
});

test('start resets the end date once, pause stops the campaign, results are read back',async()=>{
 const server=metaServer({on:({path,method})=>method==='GET'&&path.startsWith('66?')?{data:{effective_status:'ACTIVE'}}:path.startsWith('22/insights')?{data:{data:[{spend:'150',reach:'900',actions:[{action_type:'onsite_conversion.messaging_conversation_started_7d',value:'5'}]}]}}:null});
 const {db,id}=await setup(server);
 await assert.rejects(store.setAdRunning(db,OWNER,id,true,server.request),/abhi Meta par nahi bana/);
 await store.publishAd(db,OWNER,id,server.request);
 assert.equal((await store.setAdRunning(db,OWNER,id,true,server.request)).status,'active');
 assert.equal((await store.setAdRunning(db,OWNER,id,false,server.request)).status,'paused');
 await store.setAdRunning(db,OWNER,id,true,server.request);
 assert.equal(server.calls.filter(c=>c.path==='33'&&c.body.end_time).length,1);
 assert.deepEqual(server.calls.filter(c=>c.path==='22'&&c.method==='POST').map(c=>c.body.status),['ACTIVE','PAUSED','ACTIVE']);
 const {graph,meta:ids}=await store.publishedAd(db,OWNER,id,server.request);
 const r=await meta.readAdResults(graph,'whatsapp',ids);
 assert.deepEqual([r.results,r.spend,r.costPerResult],[5,150,30]);
});

test('another workspace cannot read, change, copy or start an ad',async()=>{
 const server=metaServer(),{db,id}=await setup(server);
 for(const work of [()=>store.getAd(db,'b@x.com',id),()=>store.updateAd(db,'b@x.com',id,{input}),()=>store.createAd(db,'b@x.com',id),()=>store.publishAd(db,'b@x.com',id,server.request),()=>store.setAdRunning(db,'b@x.com',id,true,server.request),()=>store.deleteAd(db,'b@x.com',id)])await assert.rejects(work(),/nahi mila/);
 assert.equal(await store.getAdImage(db,'b@x.com',id),null);assert.equal((await store.listAds(db,'b@x.com')).length,0);
 assert.throws(()=>store.cleanImage('data:image/png;base64,iVBORw0KGgo='),/JPEG/);
});

test('an expired token shows as a failed check instead of an error page',async()=>{
 let expired=false;
 const server=metaServer({on:()=>expired?{status:401,data:{error:{code:190,message:'expired'}}}:null});
 const {db}=await setup(server);expired=true;
 const c=await store.getAdConnection(db,OWNER,true,server.request);
 assert.equal(c.connected,true);assert.equal(c.tokenValid,false);assert.equal(c.pages.length,1);
});

test('lead alert reaches the owner once, falls back to text and never throws',async()=>{
 const db=new DB();
 db.map.set('users/'+OWNER,{email:OWNER,wa_token:'T',phone_number_id:'1',waba_id:'2'});
 const sent=[];let templateOk=true;
 const request=async(url,init)=>{const body=JSON.parse(init.body);sent.push(body);const ok=body.type==='text'||templateOk;return new Response(JSON.stringify(ok?{messages:[{id:'m'}]}:{error:{message:'not approved'}}),{status:ok?200:400});};
 const lead={source:'WhatsApp message',name:'Asha\nDevi',phone:'919811111111',details:'rate?'};
 assert.equal(await alerts.sendLeadAlert(db,OWNER,'e1',lead,request),'off');
 db.map.set('lead_alerts/'+OWNER,{enabled:true,phone:'919800000000'});
 assert.equal(await alerts.sendLeadAlert(db,OWNER,'e1',lead,request),'sent');
 assert.equal(await alerts.sendLeadAlert(db,OWNER,'e1',lead,request),'duplicate');
 assert.equal(sent.length,1);assert.equal(sent[0].to,'919800000000');
 assert.equal(sent[0].template.components[0].parameters[0].text,'Asha Devi');
 templateOk=false;
 assert.equal(await alerts.sendLeadAlert(db,OWNER,'e2',lead,request),'sent');
 assert.equal(sent.at(-1).type,'text');assert.match(sent.at(-1).text.body,/919811111111/);
 assert.equal(await alerts.sendLeadAlert(db,OWNER,'e3',{...lead,phone:'+91 98000 00000'},request),'off');
 assert.equal(await alerts.sendLeadAlert(db,OWNER,'e4',lead,async()=>{throw Error('network');}),'failed');
 assert.equal(alerts.alertPhone('098765 43210'),'919876543210');
});
