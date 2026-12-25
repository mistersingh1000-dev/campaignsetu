const test=require('node:test'),assert=require('node:assert/strict');
const {load,DB:BaseDB}=require('./test-helpers.cjs');
Object.assign(process.env,{AUTH_SECRET:'tests-only-encryption-key',GOOGLE_OAUTH_CLIENT_ID:'client',GOOGLE_OAUTH_CLIENT_SECRET:'secret',NEXT_PUBLIC_SITE_URL:'https://lasmediaagency.online'});
class DB extends BaseDB{ref(key){const r=super.ref(key);r.delete=async()=>{this.map.delete(key);};return r;}}
// One shared instance of each module, so `instanceof` works across files.
const credential=load('lib/credential-crypto.ts');
const maker=load('lib/google-ad-maker.ts');
const adStore=load('lib/ad-store.ts',{'./credential-crypto':credential});
const oauth=load('lib/google-oauth.ts',{'./credential-crypto':credential});
const ads=load('lib/google-ads.ts',{'./ad-store':adStore,'./google-ad-maker':maker});
const store=load('lib/google-ad-store.ts',{'./ad-store':adStore,'./google-ad-maker':maker,'./google-ads':ads,'./google-oauth':oauth});
const ME='owner@x.com',LOGO='data:image/jpeg;base64,/9j/4AAQSkZJRg==';
const common={businessType:'service',businessName:'Sharma Services',product:'AC repair',city:'Ludhiana',website:'sharma.in',sensitive:'none',locations:[{id:'1007751',name:'Ludhiana',detail:'Sheher'}],dailyBudget:300,days:7};
const input={
 search:{...common,goal:'calls',phone:'+91 98765 43210',keywords:['AC Repair!','ac repair in ludhiana'],avoid:['jobs'],headlines:['AC repair in Ludhiana','Book AC repair Today','Get Prices Online'],descriptions:['Book AC repair in Ludhiana.','Call or visit us today.']},
 youtube:{...common,placements:['shorts','in_feed'],cta:'BOOK_NOW',hasLogo:true,videoId:'https://youtube.com/shorts/dQw4w9WgXcQ?x=1',headlines:['AC repair'],longHeadline:'Book AC repair in Ludhiana today.',descriptions:['We tell the price first.'],ages:['25_34','35_44']},
};

function server(options={}){
 const calls=[];
 const request=async(url,init={})=>{
  const reply=(data,status=200)=>new Response(JSON.stringify(data),{status});
  if(url.includes('oauth2.googleapis.com'))return reply({access_token:'ACCESS',refresh_token:'REFRESH',expires_in:3600,scope:'https://www.googleapis.com/auth/adwords'});
  const path=url.replace('https://googleads.googleapis.com/v26/',''),body=init.body?JSON.parse(init.body):null,q=body?.query||'';
  calls.push({path,body,q,login:init.headers['login-customer-id'],auth:init.headers.Authorization});
  const custom=options.on&&options.on({path,body,q});
  if(custom)return reply(custom.data,custom.status||200);
  if(path==='customers:listAccessibleCustomers')return reply({resourceNames:['customers/111','customers/900']});
  if(q.includes('FROM customer LIMIT'))return reply({results:[{customer:path.includes('/900/')?{id:'900',manager:true}:{id:'111',descriptiveName:'Direct',currencyCode:'INR',timeZone:'Asia/Kolkata',status:'ENABLED'}}]});
  if(q.includes('FROM customer_client'))return reply({results:[{customerClient:{id:'222',descriptiveName:'Client',currencyCode:'INR',timeZone:'Asia/Kolkata'}},{customerClient:{id:'111',descriptiveName:'Direct',currencyCode:'INR',timeZone:'Asia/Kolkata'}}]});
  if(q.includes('FROM billing_setup'))return reply({results:[{billingSetup:{status:'APPROVED'}}]});
  if(q.includes('FROM currency_constant'))return reply({results:[{currencyConstant:{code:'INR',demandGenInfo:{minimumBudgetPerDayMicros:'250000000'}}}]});
  if(path.endsWith('googleAds:mutate'))return reply({mutateOperationResponses:[{campaignBudgetResult:{}},{campaignResult:{resourceName:`${path.split('/').slice(0,2).join('/')}/campaigns/77`}}]});
  return reply({});
 };
 return {calls,request,mutates:()=>calls.filter(c=>c.path.endsWith('googleAds:mutate'))};
}
async function setup(channel,s,change={},accountId='222'){
 const db=new DB();
 const {state}=await oauth.beginGoogleAuth(db,ME,'ads','/dashboard/google-ads');
 await oauth.completeGoogleAuth(db,ME,{code:'c',state,cookie:state},s.request);
 if(accountId)await store.chooseGoogleAccount(db,ME,accountId,s.request);
 const ad=await store.createGoogleAd(db,ME,channel);
 await store.updateGoogleAd(db,ME,ad.id,{input:{...input[channel],...change},logo:channel==='youtube'?LOGO:undefined,name:'Diwali'});
 return {db,id:ad.id};
}
const created=(ops,kind)=>ops.map(o=>o[kind+'Operation']?.create).filter(Boolean);

test('accounts are found directly and through a manager; direct access wins',async()=>{
 const s=server(),{accounts,problem}=await ads.readGoogleAccounts('T',s.request);
 assert.equal(problem,null);
 assert.deepEqual(accounts.map(a=>[a.id,a.loginId]),[['111',null],['222','900']]);
 const closed=server({on:({q})=>q?{status:403,data:{error:{details:[{errors:[{errorCode:{authorizationError:'CUSTOMER_NOT_ENABLED'},message:'x'}]}]}}}:null});
 const none=await ads.readGoogleAccounts('T',closed.request);
 assert.equal(none.accounts.length,0);assert.match(none.problem,/chalu nahi hai/);
});

test('checks turn green one by one for both kinds of ad',()=>{
 const account={id:'1',name:'A',currency:'INR',timeZone:'Asia/Kolkata',loginId:null,test:false};
 const c={configured:true,signedIn:true,needsReconnect:false,problem:null,accounts:[account],account,hasPayment:true,youtubeMinimum:250};
 const failed=(channel,change={},conn=c)=>maker.googleChecks(channel,maker.cleanGoogleAd(channel,{...input[channel],...change}),conn).filter(k=>k.must&&!k.ok).map(k=>k.id);
 assert.deepEqual(failed('search'),[]);assert.deepEqual(failed('youtube'),[]);
 assert.deepEqual(failed('search',{phone:''}),['phone']);
 assert.deepEqual(failed('search',{goal:'website',phone:''}),[]);
 assert.deepEqual(failed('search',{goal:'website',phone:'123'}),['phone'],'a wrong number is never dropped silently');
 assert.deepEqual(failed('search',{website:'http://nodot'}),['website']);
 assert.deepEqual(failed('search',{headlines:['Same','same','SAME']}),['headlines']);
 assert.deepEqual(failed('search',{headlines:['Call 98765 43210','B b','C c']}),['text_rules']);
 assert.deepEqual(failed('search',{headlines:['Sale!','B b','C c']}),['text_rules']);
 assert.deepEqual(failed('youtube',{sensitive:'political'}),['sensitive']);
 assert.deepEqual(failed('youtube',{dailyBudget:200}),['budget']);
 assert.deepEqual(failed('youtube',{placements:[]}),['placements']);
 assert.deepEqual(failed('search',{},{...c,signedIn:false,account:null}),['account']);
 const none={...c,signedIn:false,account:null,accounts:[]};
 for(const ch of ['search','youtube'])assert.equal(maker.googleReadiness(maker.googleChecks(ch,maker.emptyGoogleAd,none)).done,0);
});

test('links, numbers, keywords and ideas',()=>{
 for(const u of ['https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=4','youtu.be/dQw4w9WgXcQ?si=a','https://m.youtube.com/shorts/dQw4w9WgXcQ','dQw4w9WgXcQ'])assert.equal(maker.youtubeId(u),'dQw4w9WgXcQ');
 for(const u of ['https://evil.com/watch?v=dQw4w9WgXcQ','https://youtube.com/@las',''])assert.equal(maker.youtubeId(u),'');
 for(const p of ['+91 98765-43210','09876543210','9876543210','919876543210'])assert.equal(maker.cleanPhone(p),'9876543210');
 assert.equal(maker.cleanPhone('9198765432'),'9198765432');assert.equal(maker.cleanPhone('12345'),'');
 assert.equal(maker.cleanWebsite('javascript:alert(1)'),'');assert.equal(maker.cleanWebsite('shop.in'),'https://shop.in/');
 assert.equal(maker.cleanKeyword('AC Repair! @50% off, एसी'),'ac repair 50 off एसी');
 for(const ch of ['search','youtube'])for(const businessType of maker.BUSINESS_TYPES){
  const ideas=maker.googleIdeas(ch,{...maker.emptyGoogleAd,...common,businessType});
  assert.ok(ideas.headlines.length>=maker.LIMITS[ch].minHeadlines&&ideas.descriptions.length>=2&&ideas.keywords.length>=5,businessType);
  assert.ok(ideas.headlines.every(h=>h.length<=maker.LIMITS[ch].headline)&&ideas.descriptions.every(t=>t.length<=90));
  assert.equal(maker.textProblem({...maker.emptyGoogleAd,headlines:ideas.headlines,descriptions:ideas.descriptions}),null);
 }
 assert.ok(maker.googleIdeas('search',maker.emptyGoogleAd).headlines.every(h=>!h.includes('{')));
});

test('the ad ends after the chosen days in the time zone of the account',()=>{
 const late=Date.parse('2026-12-25T20:00:00Z'); // already 26 December in India
 assert.equal(ads.endDate(7,'Asia/Kolkata',late),'2027-01-01');
 assert.equal(ads.endDate(1,'UTC',late),'2026-12-25');
});

test('Search ad is built once, paused, in the chosen account through its manager',async()=>{
 const s=server(),{db,id}=await setup('search',s);
 const ad=await store.publishGoogleAd(db,ME,id,s.request);
 assert.equal(ad.status,'ready');assert.equal(ad.campaign,'customers/222/campaigns/77');
 const [call]=s.mutates(),ops=call.body.mutateOperations;
 assert.equal(call.login,'900');assert.equal(call.path,'customers/222/googleAds:mutate');assert.equal(call.auth,'Bearer ACCESS');
 const [campaign]=created(ops,'campaign');
 assert.equal(campaign.status,'PAUSED');assert.equal(campaign.advertisingChannelType,'SEARCH');assert.equal(campaign.networkSettings.targetContentNetwork,false);
 assert.equal(campaign.containsEuPoliticalAdvertising,'DOES_NOT_CONTAIN_EU_POLITICAL_ADVERTISING');
 assert.equal(created(ops,'campaignBudget')[0].amountMicros,'300000000');
 assert.deepEqual(created(ops,'adGroupCriterion').map(k=>k.keyword.text),['ac repair','ac repair in ludhiana']);
 const criteria=created(ops,'campaignCriterion');
 assert.deepEqual(criteria[0].location,{geoTargetConstant:'geoTargetConstants/1007751'});
 assert.ok(criteria.slice(1).length&&criteria.slice(1).every(k=>k.negative));
 assert.deepEqual(created(ops,'asset')[0].callAsset,{countryCode:'IN',phoneNumber:'9876543210'});
 assert.deepEqual(created(ops,'adGroupAd')[0].ad.finalUrls,['https://sharma.in/']);
 await assert.rejects(store.publishGoogleAd(db,ME,id,s.request),/pehle hi ban chuka/);
 await assert.rejects(store.updateGoogleAd(db,ME,id,{input:input.search}),/copy/);
 assert.equal(s.mutates().length,1);
});

test('YouTube ad runs only on the chosen YouTube places',async()=>{
 const s=server(),{db,id}=await setup('youtube',s);
 await store.publishGoogleAd(db,ME,id,s.request);
 const ops=s.mutates()[0].body.mutateOperations;
 assert.equal(created(ops,'campaign')[0].advertisingChannelType,'DEMAND_GEN');
 assert.deepEqual(created(ops,'adGroup')[0].demandGenAdGroupSettings.channelControls.selectedChannels,{youtubeInStream:false,youtubeInFeed:true,youtubeShorts:true,discover:false,gmail:false,display:false,maps:false});
 assert.deepEqual(created(ops,'adGroupCriterion').map(k=>k.ageRange?.type||k.location.geoTargetConstant),['geoTargetConstants/1007751','AGE_RANGE_25_34','AGE_RANGE_35_44']);
 const [video,logo,button]=created(ops,'asset');
 assert.equal(video.youtubeVideoAsset.youtubeVideoId,'dQw4w9WgXcQ');assert.equal(logo.imageAsset.data,'/9j/4AAQSkZJRg==');assert.equal(button.callToActionAsset.callToAction,'BOOK_NOW');
 const ad=created(ops,'adGroupAd')[0].ad.demandGenVideoResponsiveAd;
 assert.equal(ad.videos[0].asset,video.resourceName);assert.equal(ad.logoImages[0].asset,logo.resourceName);assert.equal(ad.longHeadlines.length,1);
});

test('nothing is sent while a check fails, and a Google error frees the draft for a retry',async()=>{
 let fail=true;
 const s=server({on:({path})=>fail&&path.endsWith('googleAds:mutate')?{status:403,data:{error:{details:[{errors:[{errorCode:{authorizationError:'CLOUD_PROJECT_NOT_APPROVED_FOR_PRODUCTION'},message:'x'}]}]}}}:null});
 const {db,id}=await setup('youtube',s,{dailyBudget:200});
 await assert.rejects(store.publishGoogleAd(db,ME,id,s.request),/Roz ka budget/);
 assert.equal(s.mutates().length,0);
 await store.updateGoogleAd(db,ME,id,{input:input.youtube});
 await assert.rejects(store.publishGoogleAd(db,ME,id,s.request),/Explorer access/);
 const saved=await store.getGoogleAd(db,ME,id);
 assert.equal(saved.status,'draft');assert.match(saved.lastError,/Explorer access/);
 fail=false;
 assert.equal((await store.publishGoogleAd(db,ME,id,s.request)).status,'ready');
});

test('start sets the end date once; restart after the last day is refused',async()=>{
 const s=server(),{db,id}=await setup('search',s);
 await store.publishGoogleAd(db,ME,id,s.request);
 const t=Date.parse('2026-12-28T06:00:00Z'),op=()=>s.mutates().at(-1).body.mutateOperations[0].campaignOperation;
 const started=await store.setGoogleAdRunning(db,ME,id,true,s.request,t);
 assert.equal(started.endsOn,'2027-01-03');
 assert.deepEqual(op(),{update:{resourceName:'customers/222/campaigns/77',status:'ENABLED',endDateTime:'2027-01-03 23:59:59'},updateMask:'status,endDateTime'});
 await store.setGoogleAdRunning(db,ME,id,false,s.request,t);
 assert.deepEqual(op(),{update:{resourceName:'customers/222/campaigns/77',status:'PAUSED'},updateMask:'status'});
 await store.setGoogleAdRunning(db,ME,id,true,s.request,t+86400000);
 assert.equal(op().update.endDateTime,undefined);
 const n=s.mutates().length;
 await assert.rejects(store.setGoogleAdRunning(db,ME,id,true,s.request,t+9*86400000),/din poore/);
 assert.equal(s.mutates().length,n);
});

test('another workspace cannot read, change, copy or start an ad',async()=>{
 const s=server(),{db,id}=await setup('youtube',s),other='thief@x.com';
 for(const work of [()=>store.getGoogleAd(db,other,id),()=>store.updateGoogleAd(db,other,id,{}),()=>store.deleteGoogleAd(db,other,id),()=>store.publishGoogleAd(db,other,id,s.request),()=>store.createGoogleAd(db,other,'youtube',id),()=>store.setGoogleAdRunning(db,other,id,true,s.request)])await assert.rejects(work(),/nahi mila/);
 assert.equal(await store.getGoogleLogo(db,other,id),null);
 await assert.rejects(store.chooseGoogleAccount(db,ME,'333',s.request),/list me nahi/);
 assert.equal(s.mutates().length,0);
});

test('results explain a rejected ad; policy errors name the word',async()=>{
 const api=async(_p,{query})=>query.includes('FROM campaign ')?{results:[{campaign:{status:'ENABLED',primaryStatus:'NOT_ELIGIBLE',primaryStatusReasons:['HAS_ADS_DISAPPROVED']},metrics:{impressions:'10',clicks:'4',costMicros:'20000000'}}]}:{results:[{adGroupAd:{policySummary:{approvalStatus:'DISAPPROVED',policyTopicEntries:[{topic:'DESTINATION_NOT_WORKING'}]}}}]};
 const r=await ads.readGoogleResults(api,'1','customers/1/campaigns/7');
 assert.equal(r.clicks,4);assert.equal(r.spend,20);assert.equal(r.costPerClick,5);assert.match(r.reason,/reject kiya.*DESTINATION_NOT_WORKING/);
 const e=ads.explainGoogleError(400,{error:{status:'INVALID_ARGUMENT',details:[{errors:[{errorCode:{policyFindingError:'POLICY_FINDING'},message:'Policy.',trigger:{stringValue:'bad word'}}]}]}});
 assert.match(e.message,/Policy\. \(bad word\)/);
});
