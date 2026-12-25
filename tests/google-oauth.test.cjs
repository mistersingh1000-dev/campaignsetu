const test=require('node:test'),assert=require('node:assert/strict');
const {load,DB:BaseDB}=require('./test-helpers.cjs');
Object.assign(process.env,{AUTH_SECRET:'tests-only-encryption-key',GOOGLE_OAUTH_CLIENT_ID:'client',GOOGLE_OAUTH_CLIENT_SECRET:'secret',NEXT_PUBLIC_SITE_URL:'https://lasmediaagency.online'});
class DB extends BaseDB{ref(key){const r=super.ref(key);r.delete=async()=>{this.map.delete(key);};return r;}}
const g=load('lib/google-oauth.ts');
const ME='owner@x.com',ADS='https://www.googleapis.com/auth/adwords';
function google(reply){const calls=[];return {calls,request:async(url,init)=>{const body=Object.fromEntries(new URLSearchParams(init.body));calls.push({url,body});const r=reply?reply(url,body):null;return new Response(JSON.stringify(r?r.data:{access_token:'ACCESS'+calls.length,refresh_token:'REFRESH',expires_in:3600,scope:ADS}),{status:r?r.status:200});}};}
async function connect(db,server,product='ads'){const {state}=await g.beginGoogleAuth(db,ME,product,'/dashboard/google-ads');return g.completeGoogleAuth(db,ME,{code:'c',state,cookie:state},server.request);}

test('sign-in asks only for the product scope, uses PKCE and stores encrypted tokens',async()=>{
 const db=new DB(),server=google();
 const {state,url}=await g.beginGoogleAuth(db,ME,'ads','/dashboard/google-ads');
 const q=new URL(url).searchParams;
 assert.equal(q.get('scope'),ADS);assert.equal(q.get('access_type'),'offline');assert.equal(q.get('code_challenge_method'),'S256');
 assert.equal(q.get('redirect_uri'),'https://lasmediaagency.online/api/google/callback');
 assert.deepEqual(await g.completeGoogleAuth(db,ME,{code:'c',state,cookie:state},server.request),{next:'/dashboard/google-ads',result:'connected'});
 assert.ok(server.calls[0].body.code_verifier);
 assert.ok(!JSON.stringify([...db.map]).match(/REFRESH|ACCESS1/));
 assert.equal((await g.completeGoogleAuth(db,ME,{code:'c',state,cookie:state},server.request)).result,'error','a state works once');
});

test('wrong cookie, another user, cancel and an unticked permission never connect',async()=>{
 const db=new DB(),server=google();
 const start=()=>g.beginGoogleAuth(db,ME,'ads','/dashboard/google-ads');
 let s=(await start()).state;
 assert.equal((await g.completeGoogleAuth(db,ME,{code:'c',state:s,cookie:'0'.repeat(64)},server.request)).result,'error');
 assert.equal((await g.completeGoogleAuth(db,'other@x.com',{code:'c',state:s,cookie:s},server.request)).result,'error');
 assert.equal((await g.completeGoogleAuth(db,ME,{code:'',state:s,cookie:s},server.request)).result,'cancelled');
 assert.equal(server.calls.length,0);
 assert.equal((await connect(db,google(()=>({status:200,data:{access_token:'A',refresh_token:'R',scope:'openid'}})))).result,'missing_permission');
 assert.equal((await g.googleConnection(db,ME,'ads')).connected,false);
});

test('access token is reused, then refreshed; only a revoked grant asks for a new sign-in',async()=>{
 const db=new DB(),server=google();await connect(db,server);
 assert.equal(await g.googleAccessToken(db,ME,'ads',server.request),'ACCESS1');assert.equal(server.calls.length,1);
 const key=`google_connections/${ME}:ads`;db.map.set(key,{...db.map.get(key),accessExpiresAtMs:0});
 await assert.rejects(g.googleAccessToken(db,ME,'ads',google(()=>({status:500,data:{}})).request),e=>e.name==='Error');
 assert.equal((await g.googleConnection(db,ME,'ads')).connected,true);
 assert.equal(await g.googleAccessToken(db,ME,'ads',server.request),'ACCESS2');
 db.map.set(key,{...db.map.get(key),accessExpiresAtMs:0});
 await assert.rejects(g.googleAccessToken(db,ME,'ads',google(()=>({status:400,data:{error:'invalid_grant'}})).request),{name:'GoogleAuthError'});
 assert.equal((await g.googleConnection(db,ME,'ads')).needsReconnect,true);
});

test('removing one product keeps the others; the last one is revoked at Google',async()=>{
 const db=new DB(),server=google((url,body)=>({status:200,data:{access_token:'A',refresh_token:'REFRESH',expires_in:3600,scope:ADS+' https://www.googleapis.com/auth/business.manage'}}));
 await connect(db,server);await connect(db,server,'business');
 await g.removeGoogleConnection(db,ME,'ads',server.request);
 assert.ok(!server.calls.some(c=>c.url.endsWith('/revoke')));
 assert.equal((await g.googleConnection(db,ME,'business')).connected,true);
 await g.removeGoogleConnection(db,ME,'business',server.request);
 assert.equal(server.calls.at(-1).body.token,'REFRESH');
});

test('return page must be inside the dashboard',()=>{
 for(const bad of ['https://evil.com','//evil.com','/dashboard/../x','/dashboard?x=1','/login',null])assert.equal(g.safeNext(bad,'ads'),'/dashboard/google-ads');
 assert.equal(g.safeNext('/dashboard/youtube-ads/a1','ads'),'/dashboard/youtube-ads/a1');
 assert.equal(g.isGoogleProduct('constructor'),false);
});
