const test=require('node:test'),assert=require('node:assert/strict');
const {load,DB:BaseDB}=require('./test-helpers.cjs');
class DB extends BaseDB{ref(key){const r=super.ref(key);r.delete=async()=>{this.map.delete(key);};return r;}}
const brief=load('lib/maker/brief.ts');
const app=load('lib/maker/app-brief.ts',{'./brief':brief});
const guide=load('lib/maker/app-guide.ts',{'./brief':brief,'./app-brief':app});
class AdStoreError extends Error{constructor(message,status=400){super(message);this.status=status;}}
const store=load('lib/maker/app-store.ts',{'./brief':brief,'./app-brief':app,'./app-guide':guide,'../ad-store':{AdStoreError}});
const full=(change={})=>brief.cleanBrief(app.allAppSteps,{path:'studio',ai:'gemini',kind:'shop',name:'Sharma Traders',about:'Ludhiana ki kapdon ki dukaan. Customer naya stock dekhe, pasand kare aur WhatsApp par order bheje.',email:'help@sharma.in',phone:'98765 43210',users:'customers',age:'18',features:['catalogue','cart','whatsapp'],login:'google',pay:'later',data:'admin',colors:'green',style:'simple',languages:['hi','en'],website:'https://sharma.in',console:'personal',...change});
const ids=b=>guide.appGuide(b).map(s=>s.id);

test('only the questions of the chosen way are required, and bad answers are named',()=>{
 assert.deepEqual(app.appMissing(brief.cleanBrief(app.allAppSteps,{})).map(m=>m.step)[0],'start');
 for(const path of ['studio','android','website'])assert.deepEqual(app.appMissing(full({path})),[],path);
 assert.deepEqual(app.appMissing(full({path:'android',ai:''})).map(m=>m.step),['ai']);
 assert.deepEqual(app.appMissing(full({ai:''})),[],'AI Studio always uses Gemini');
 assert.deepEqual(app.appMissing(full({email:'help'})).map(m=>m.step),['about']);
 assert.deepEqual(app.appMissing(full({path:'website',website:'sharma.in'})).map(m=>m.step),['website']);
});

test('the prompt carries the answers and the Google Play rules',()=>{
 const p=app.appPrompt(full({details:'Suit 1200 se shuru'}));
 for(const part of ['Sharma Traders','Suit 1200 se shuru','com.sharmatraders.android','targetSdk 36','Delete my account','#15803D','Cloud Firestore'])assert.ok(p.includes(part),part);
 assert.doesNotMatch(p,/Play Console account|undefined/);
 const simple=app.appPrompt(full({login:'none',data:'fixed'}));
 assert.doesNotMatch(simple,/Delete my account|Use Firebase/);
});

test('package names are valid Android ids for any app name',()=>{
 for(const name of ['Sharma Traders','class','9 Star Gym','शर्मा','Café Déjà','A'.repeat(30),''])assert.match(app.packageName(full({name})),/^com\.[a-z][a-z0-9]*\.android$/,name);
 assert.equal(app.packageName(full({name:'class'})),'com.classapp.android');
});

test('store texts stay inside the limits of Google Play',()=>{
 const l=app.storeListing(full({about:'Bahut lamba '.repeat(80)}));
 assert.ok(l.name.length<=30&&l.short.length<=80&&l.short.length>60&&l.full.length<=4000);
 assert.ok(!l.short.endsWith(' '));
 assert.equal(app.storeListing(full()).short,'Ludhiana ki kapdon ki dukaan.','whole sentences are kept together');
 assert.ok(app.storeListing(full({about:'x'.repeat(200)})).short.length===80);
});

test('the privacy policy lists what the chosen features collect',()=>{
 const p=app.privacyPolicy(full(),'25 December 2026');
 assert.match(p,/Google account/);assert.match(p,/orders, bookings/);assert.match(p,/Firebase/);assert.match(p,/delete your account inside the app/);assert.match(p,/under 18/);
 const none=app.privacyPolicy(full({login:'none',features:['gallery'],data:'fixed'}),'25 December 2026');
 assert.match(none,/does not ask you for personal information/);assert.doesNotMatch(none,/Firebase/);
});

test('every combination gives a guide with unique steps in phase order',()=>{
 const order=guide.APP_PHASES.map(p=>p.id);
 for(const path of ['studio','android','website'])for(const ai of ['gemini','openai','claude'])for(const c of ['personal','company','exempt','recent'])for(const login of ['none','google','phone']){
  const steps=guide.appGuide(full({path,ai,console:c,login}));
  assert.equal(new Set(steps.map(s=>s.id)).size,steps.length);
  assert.deepEqual(guide.cleanDone(steps.map(s=>s.id)),steps.map(s=>s.id),'every id can be saved');
  const at=steps.map(s=>order.indexOf(s.phase));
  assert.deepEqual(at,[...at].sort((a,b)=>a-b));
  assert.equal(new Set(at).size,order.length);
  for(const s of steps){assert.equal(new Set(s.points).size,s.points.length);assert.ok(!JSON.stringify(s).includes('undefined'));}
 }
});

test('the 12 tester rule follows the account, and paths differ where Google differs',()=>{
 for(const c of ['personal','recent'])assert.ok(ids(full({console:c})).includes('testers'),c);
 for(const c of ['company','exempt'])assert.ok(!ids(full({console:c})).includes('testers'),c);
 assert.ok(!ids(full()).includes('create-app'),'AI Studio creates the app itself');
 assert.ok(ids(full({path:'android',ai:'claude'})).includes('connect-claude'));
 assert.ok(ids(full({path:'website'})).includes('assetlinks'));
 assert.ok(!ids(full({console:'exempt'})).includes('console-buy'));
});

test('warnings appear for the answers Google restricts',()=>{
 assert.equal(app.appWarnings(full()).length,0);
 assert.match(app.appWarnings(full({kind:'finance'})).join(),/Organization/);
 assert.equal(app.appWarnings(full({kind:'finance',console:'company'})).length,0);
 assert.match(app.appWarnings(full({pay:'digital'})).join(),/Play Billing/);
 assert.match(app.appWarnings(full({pay:'gateway'})).join(),/secret key/);
});

test('fourteen full days are counted across a month end',()=>{
 assert.deepEqual(guide.testingClock('2026-12-25','2027-01-07'),{applyOn:'2027-01-08',passed:13,ready:false});
 assert.equal(guide.testingClock('2026-12-25','2027-01-08').ready,true);
 assert.equal(guide.testingClock('2026-12-25','2026-12-24').passed,0);
 assert.equal(guide.cleanDay('2026-02-31'),'');assert.equal(guide.cleanDay('2026-02-28'),'2026-02-28');
});

test('apps are private to their account and a plan needs all answers',async()=>{
 const db=new DB(),me='a@x.com';
 const {id}=await store.createApp(db,me);
 await assert.rejects(store.getApp(db,'b@x.com',id),/nahi mili/);
 await assert.rejects(store.updateApp(db,'b@x.com',id,{done:['share']}),/nahi mili/);
 await assert.rejects(store.deleteApp(db,'b@x.com',id),/nahi mili/);
 await assert.rejects(store.updateApp(db,me,id,{planned:true}),/baaki/);
 let saved=await store.updateApp(db,me,id,{brief:{...full(),userId:'b@x.com',extra1:'x'},planned:true});
 assert.equal(saved.planned,true);assert.equal(saved.userId,me);assert.ok(!('extra1' in saved.brief));
 saved=await store.updateApp(db,me,id,{done:['studio-build','<b>',7,'studio-build'],testStart:'kal'});
 assert.deepEqual(saved.done,['studio-build']);assert.equal(saved.testStart,'');assert.equal(saved.brief.name,'Sharma Traders');
 saved=await store.updateApp(db,me,id,{brief:full({name:''})});
 assert.equal((await store.getApp(db,me,id)).planned,false,'an emptied answer reopens the questions');
 assert.deepEqual(saved.done,['studio-build']);
 await store.deleteApp(db,me,id);
 assert.equal((await store.listApps(db,me)).length,0);
});
