const test=require('node:test'),assert=require('node:assert/strict');
const {load,DB:BaseDB}=require('./test-helpers.cjs');
process.env.AUTH_SECRET='tests-only-encryption-key';
class DB extends BaseDB{
 ref(key){const r=super.ref(key);r.delete=async()=>{this.map.delete(key);};return r;}
 collection(name){const base=super.collection(name),db=this;return {...base,where:(f,o,v)=>o!=='<='?base.where(f,o,v):{limit:n=>({get:async()=>{const docs=[...db.map.keys()].filter(k=>k.startsWith(name+'/')&&typeof db.map.get(k)[f]==='number'&&db.map.get(k)[f]<=v).slice(0,n).map(k=>db.snap(k));return {docs,size:docs.length};}})}};}
}
const credential=load('lib/credential-crypto.ts');
const rules=load('lib/social-post.ts');
const bulk=load('lib/social-bulk.ts');
const uploads=load('lib/social-uploads.ts',{'./social-post':rules});
const publisher=load('lib/social-publisher.ts',{'./social-post':rules});
class GoogleAuthError extends Error{}
const google={googleAccessToken:async()=>'YT_TOKEN',googleConnection:async()=>({connected:true}),GoogleAuthError};
const youtube=load('lib/youtube-upload.ts',{'./social-publisher':publisher});
const queue=load('lib/social-queue.ts',{'./credential-crypto':credential,'./google-oauth':google,'./social-accounts':{publishToTwitter:async()=>({})},'./social-post':rules,'./social-publisher':publisher,'./social-uploads':uploads,'./youtube-upload':youtube});
const connect=load('lib/social-connect.ts',{'./credential-crypto':credential,'./social-publisher':publisher,'./social-uploads':uploads});

const ME='owner@x.com',ORIGIN='https://site.in',HOUR=3600000;
let n=0;const id=()=>String(++n).padStart(24,'a');
const SRT='1\n00:00:01,000 --> 00:00:02,000\nनमस्ते\n';
const VIDEO={type:'video',size:1000,seconds:30,width:1080,height:1920};

function world(options={}){
 const db=new DB(),files=new Map(),calls=[];let time=1_800_000_000_000,made=100;
 for(const [platform,accountId] of [['facebook','55555'],['instagram','777']])db.map.set(`social_accounts/${platform}`,{userId:ME,platform,accountId,accountName:'Shop',encryptedToken:credential.encryptCredential('PAGE_TOKEN')});
 db.map.set('social_accounts/other',{userId:'else@x.com',platform:'facebook',accountId:'1',accountName:'Other',encryptedToken:'x'});
 const blob={head:async p=>{if(!files.has(p))throw Error('missing');return {pathname:p,url:`https://blob.test/${p}`,size:files.get(p)};},del:async p=>{files.delete(p);}};
 const request=async(url,init={})=>{
  const method=init.method||'GET';let body=null;
  if(typeof init.body==='string'&&init.body.startsWith('{'))body=JSON.parse(init.body);else body=init.body||null;
  const path=url.replace(/^https:\/\/graph\.facebook\.com\/v[\d.]+\//,'');
  calls.push({path,method,body,headers:init.headers||{}});
  const reply=(data,status=200,headers)=>new Response(JSON.stringify(data),{status,headers});
  const custom=options.on&&options.on({path,method,body,calls});
  if(custom instanceof Error)throw custom;
  if(custom)return reply(custom.data,custom.status||200);
  if(url.startsWith('https://blob.test/'))return new Response('JPEG');
  if(url.startsWith('https://rupload.facebook.com/'))return reply({success:true});
  if(url.includes('uploadType=resumable'))return reply({},200,{location:'https://www.googleapis.com/upload/youtube/v3/videos?upload_id=1'});
  if(url.startsWith('https://www.googleapis.com/'))return reply({});
  if(path.includes('fields=status_code'))return reply({status_code:'FINISHED'});
  if(path.includes('fields=permalink_url')||path.includes('fields=status,permalink_url'))return reply({status:{video_status:'ready'},permalink_url:'/reel/9'});
  if(path.includes('fields=permalink'))return reply({permalink:'https://www.instagram.com/p/x/'});
  if(path.includes('fields=status'))return reply({status:{uploading_phase:{status:'complete'}}});
  if(body?.upload_phase==='start')return reply({video_id:'9',upload_url:'https://rupload.facebook.com/video-upload/v26.0/9'});
  if(method==='POST')return reply({id:String(++made),success:true});
  return reply({});
 };
 const deps={blob,request,now:()=>time,sleep:async ms=>{time+=ms;}};
 return {db,files,calls,deps,pass:ms=>{time+=ms;},now:()=>time,
  posts:end=>calls.filter(c=>c.method==='POST'&&c.path.split('?')[0].endsWith(end)),
  upload:async(ext='mp4',size=1000)=>{const u=id(),p=`social/${u}.${ext}`;await uploads.reserveUpload(db,ME,p,size,2,time);files.set(p,size);return u;},
  run:()=>queue.runDuePosts(db,deps),
  get:async i=>queue.getPost(db,ME,i)};
}
async function reel(w,change={}){
 return queue.createPost(w.db,ME,{key:id(),kind:'reel',title:'Offer',caption:'Naya stock #sale',media:[{...VIDEO,uploadId:await w.upload()}],accountIds:['facebook','instagram'],...change},ORIGIN,w.deps);
}
const by=(post,platform)=>Object.values(post.targets).find(t=>t.platform===platform);

test('a scheduled reel waits, then goes once to Facebook and Instagram with cover and SRT',async()=>{
 const w=world(),at=w.now()+HOUR;
 const {post}=await reel(w,{publishAtMs:at,coverId:await w.upload('jpg'),srt:{text:SRT,locale:'hi_IN'}});
 assert.equal(post.status,'scheduled');
 await w.run();assert.equal(w.calls.length,0,'nothing may go before its time');
 w.pass(HOUR);
 await Promise.all([w.run(),w.run()]);
 const done=await w.get(post.id);
 assert.equal(done.status,'published');
 assert.equal(w.posts('/media_publish').length,1);
 const container=w.posts('777/media')[0].body;
 assert.equal(container.media_type,'REELS');assert.ok(container.cover_url);assert.equal(container.caption,'Naya stock #sale');
 const finish=w.posts('/video_reels').filter(c=>c.body.upload_phase==='finish');
 assert.equal(finish.length,1);assert.equal(finish[0].body.video_state,'PUBLISHED');
 const raw=w.calls.find(c=>c.path.startsWith('https://rupload.facebook.com/'));
 assert.equal(raw.headers.Authorization,'OAuth PAGE_TOKEN');assert.match(raw.headers.file_url,/^https:\/\/blob\.test\//);
 assert.equal(w.posts('9/captions')[0].body.get('captions_file').name,'captions.hi_IN.srt');
 assert.equal(w.posts('9/thumbnails')[0].body.get('is_preferred'),'true');
 assert.equal(by(done,'facebook').link,'https://www.facebook.com/reel/9');
 await uploads.cleanUploads(w.db,w.deps.blob,w.now());
 assert.equal(w.files.size,0,'files are deleted after posting');
 assert.equal(w.db.map.get('social_storage/usage').storedBytes,0);
});

test('photos, albums and stories use the right calls',async()=>{
 const w=world(),photo=async()=>({type:'image',size:1000,uploadId:await w.upload('jpg')});
 const album=await queue.createPost(w.db,ME,{key:id(),kind:'post',caption:'Album',media:[await photo(),await photo()],accountIds:['facebook','instagram']},ORIGIN,w.deps);
 await w.run();
 assert.equal((await w.get(album.post.id)).status,'published');
 assert.equal(w.posts('55555/feed')[0].body.attached_media.length,2);
 const made=w.posts('777/media').map(c=>c.body);
 assert.equal(made.length,3);assert.equal(made[2].media_type,'CAROUSEL');assert.equal(made[2].children.split(',').length,2);
 const story=await queue.createPost(w.db,ME,{key:id(),kind:'story',media:[await photo()],accountIds:['facebook','instagram']},ORIGIN,w.deps);
 await w.run();
 assert.equal((await w.get(story.post.id)).status,'published');
 assert.equal(w.posts('/photo_stories').length,1);assert.equal(w.posts('777/media').at(-1).body.media_type,'STORIES');
 const text=await queue.createPost(w.db,ME,{key:id(),kind:'post',caption:'Sirf text',media:[],accountIds:['facebook']},ORIGIN,w.deps);
 await w.run();assert.equal((await w.get(text.post.id)).status,'published');
});

test('a lost connection on the final call never posts twice by itself',async()=>{
 let broken=true;
 const w=world({on:({path,body})=>broken&&(path.endsWith('/feed')||path.endsWith('/media_publish'))?Error('socket closed'):null});
 const {post}=await queue.createPost(w.db,ME,{key:id(),kind:'post',caption:'Hi',media:[{type:'image',size:1000,uploadId:await w.upload('jpg')}],accountIds:['facebook','instagram']},ORIGIN,w.deps);
 await w.run();
 let now=await w.get(post.id);
 assert.equal(by(now,'facebook').state,'failed');assert.match(by(now,'facebook').error,/pakka nahi pata/);
 assert.equal(by(now,'instagram').state,'waiting','Instagram can be asked, so it is checked again');
 broken=false;w.pass(HOUR);await w.run();
 assert.equal(w.posts('/feed').length,1,'Facebook waits for the customer');
 await queue.retryPost(w.db,ME,post.id,w.now());await w.run();
 now=await w.get(post.id);assert.equal(now.status,'published');assert.equal(w.posts('/feed').length,2);
});

test('Instagram that already published is not published again',async()=>{
 let lost=true;
 const w=world({on:({path,calls})=>{if(path.endsWith('/media_publish')&&lost){lost=false;return Error('lost answer');}if(path.includes('fields=status_code')&&!lost)return {data:{status_code:'PUBLISHED'}};}});
 const {post}=await reel(w,{accountIds:['instagram']});
 await w.run();w.pass(HOUR);await w.run();
 assert.equal((await w.get(post.id)).status,'published');assert.equal(w.posts('/media_publish').length,1);
});

test('one account failing does not stop the other, and retry sends only the failed one',async()=>{
 let refuse=true;
 const w=world({on:({path,method})=>refuse&&method==='POST'&&path==='777/media'?{status:400,data:{error:{code:10,message:'no permission'}}}:null});
 const {post}=await reel(w);
 await w.run();
 let now=await w.get(post.id);
 assert.equal(now.status,'partial');assert.match(by(now,'instagram').error,/instagram_content_publish/);
 refuse=false;
 await queue.retryPost(w.db,ME,post.id,w.now());await w.run();
 now=await w.get(post.id);assert.equal(now.status,'published');
 assert.equal(w.posts('/video_reels').filter(c=>c.body.upload_phase==='finish').length,1);
});

test('slow videos and daily limits continue in a later run',async()=>{
 let ready=false,limited=true;
 const w=world({on:({path})=>path.includes('fields=status_code')&&!ready?{data:{status_code:'IN_PROGRESS'}}:path.endsWith('/media_publish')&&limited?{status:400,data:{error:{code:9,error_subcode:2207042,message:'limit'}}}:null});
 const {post}=await reel(w,{accountIds:['instagram']});
 await w.run();assert.equal((await w.get(post.id)).status,'publishing');
 ready=true;await w.run();
 let t=by(await w.get(post.id),'instagram');assert.equal(t.state,'waiting');assert.ok(t.dueAtMs>=w.now()+2*HOUR);
 limited=false;w.pass(4*HOUR);await w.run();
 assert.equal((await w.get(post.id)).status,'published');
 assert.equal(w.posts('777/media').length,1,'the same container is used');
});

test('YouTube upload is opened for the browser, scheduled at YouTube, and gets cover and SRT',async()=>{
 const w=world(),at=w.now()+24*HOUR;
 const {post,youtubeUpload}=await reel(w,{publishAtMs:at,accountIds:['youtube'],coverId:await w.upload('jpg'),srt:{text:SRT,locale:'hi_IN'},media:[VIDEO]});
 assert.match(youtubeUpload.url,/upload_id=1/);
 const open=w.calls[0];
 assert.equal(open.headers.Origin,ORIGIN);assert.equal(open.body.status.privacyStatus,'private');assert.equal(open.body.status.publishAt,new Date(at).toISOString());assert.equal(open.body.status.selfDeclaredMadeForKids,false);
 await assert.rejects(queue.reportYoutube(w.db,'else@x.com',post.id,'abcdefghijk',w.now()),/nahi mili/);
 await queue.reportYoutube(w.db,ME,post.id,'abcdefghijk',w.now());
 await w.run();
 const done=await w.get(post.id);
 assert.equal(by(done,'youtube').state,'done');assert.equal(by(done,'youtube').link,'https://youtu.be/abcdefghijk');assert.equal(done.status,'scheduled');
 assert.match(w.calls.find(c=>c.path.includes('/captions?')).body,/"language":"hi"[\s\S]*नमस्ते/);
 assert.ok(w.calls.some(c=>c.path.includes('thumbnails/set?videoId=abcdefghijk')));
});

test('YouTube quota for captions waits for the next day; a refused cover is only a note',async()=>{
 let full=true;
 const w=world({on:({path})=>path.includes('/captions?')&&full?{status:403,data:{error:{errors:[{reason:'quotaExceeded'}]}}}:path.includes('thumbnails/set')?{status:403,data:{error:{errors:[{reason:'forbidden'}],message:'verify phone'}}}:null});
 const {post}=await reel(w,{accountIds:['youtube'],coverId:await w.upload('jpg'),srt:{text:SRT},media:[VIDEO]});
 await queue.reportYoutube(w.db,ME,post.id,'abcdefghijk',w.now());
 for(let i=0;i<8;i++){await w.run();w.pass(6*HOUR);}
 assert.equal(by(await w.get(post.id),'youtube').state,'waiting','keeps waiting for quota');
 full=false;for(let i=0;i<6;i++){await w.run();w.pass(6*HOUR);}
 const t=by(await w.get(post.id),'youtube');assert.equal(t.state,'done');assert.equal(t.notes.length,1);assert.match(t.notes[0],/cover/);
});

test('other customers\' accounts, files and posts stay out of reach; the same key is saved once',async()=>{
 const w=world();
 await assert.rejects(reel(w,{accountIds:['other']}),/juda hua nahi/);
 const file=await w.upload();w.db.map.get(`social_uploads/${file}`).userId='else@x.com';
 await assert.rejects(reel(w,{media:[{...VIDEO,uploadId:file}]}),/nahi mili/);
 const key=id(),{post}=await reel(w,{key}),again=await reel(w,{key});
 assert.equal(again.post.id,post.id);
 await assert.rejects(queue.deletePost(w.db,'else@x.com',post.id),/nahi mili/);
 const used=post.media[0].uploadId;
 await assert.rejects(reel(w,{media:[{...VIDEO,uploadId:used}]}),/kisi aur post/);
 await queue.deletePost(w.db,ME,post.id,w.now());await w.run();assert.equal(w.calls.length,0,'a cancelled post never goes');
});

test('storage is refused before the free quota is crossed',async()=>{
 const w=world(),big=190*1024*1024;let stored=0;
 await assert.rejects(async()=>{for(let i=0;i<30;i++){await w.upload('mp4',big);stored++;}},e=>e.status===507);
 assert.equal(stored,4);
 await assert.rejects(uploads.reserveUpload(w.db,ME,'social/../x.mp4',10,1),/naam/);
 await uploads.cleanUploads(w.db,w.deps.blob,w.now()+25*HOUR);
 assert.equal(w.db.map.get('social_storage/usage').storedBytes,0,'unused uploads free their space after a day');
});

test('connecting saves every Page and Instagram encrypted, and names missing permissions',async()=>{
 const db=new DB(),user={email:ME,wa_connection_mode:'manual',wa_token:credential.encryptCredential('EAA'+'x'.repeat(60))};
 let granted=['pages_manage_posts','pages_read_engagement'];
 const request=async url=>new Response(JSON.stringify(url.includes('permissions')?{data:granted.map(permission=>({permission,status:'granted'}))}:{data:[{id:'55555',name:'Shop',access_token:'PAGE_SECRET',instagram_business_account:{id:'777',username:'shop'}}]}));
 await assert.rejects(connect.connectMetaAccounts(db,user,'',request),/instagram_content_publish/);
 assert.equal(db.map.size,0);
 granted=[...granted,'instagram_basic','instagram_content_publish'];
 assert.equal(await connect.connectMetaAccounts(db,user,'',request),1);
 assert.equal(db.map.size,2);assert.ok(!JSON.stringify([...db.map]).includes('PAGE_SECRET'));
});

test('platform rules are checked before upload',()=>{
 const base={kind:'reel',title:'T',caption:'',media:[VIDEO],hasCover:false,hasSrt:false};
 const stops=(change,to)=>rules.postProblems({...base,...change},to).filter(p=>p.must).map(p=>p.text).join('|');
 assert.equal(stops({},['facebook','instagram','youtube']),'');
 assert.match(stops({title:''},['youtube']),/title/);
 assert.match(stops({title:'a'.repeat(101)},['youtube']),/100/);
 assert.match(stops({caption:Array.from({length:31},(_,i)=>`#t${i}`).join(' ')},['instagram']),/30 hashtag/);
 assert.match(stops({kind:'story',media:[{...VIDEO,seconds:75}]},['instagram']),/60 second/);
 assert.match(stops({kind:'post',media:[],caption:'x'},['instagram']),/Instagram/);
 assert.equal(rules.facebookVideoMode({seconds:120,width:1080,height:1920}),'video');
 assert.equal(rules.buildCaption('Hi','ludhiana, #sale sale'),'Hi\n\n#ludhiana #sale');
});

test('bulk files pair by name or order, CSV handles quotes, and times fill day by day',()=>{
 const f=(...names)=>names.map(name=>({name}));
 assert.deepEqual(bulk.sortByName(f('10.mp4','2.mp4','1.mp4')).map(x=>x.name),['1.mp4','2.mp4','10.mp4']);
 assert.deepEqual(bulk.matchFiles(f('1.mp4','2.mp4'),f('2.jpg')).map(x=>x&&x.name),[null,'2.jpg']);
 assert.deepEqual(bulk.matchFiles(f('a.mp4','b.mp4'),f('2.srt','1.srt')).map(x=>x.name),['1.srt','2.srt']);
 assert.deepEqual(bulk.matchFiles(f('a.mp4','b.mp4'),f('x.srt')),[null,null],'never guess when counts differ');
 assert.equal(bulk.matchFiles(f('1.mp4'),f('1.hi_IN.srt'))[0].name,'1.hi_IN.srt');
 const rows=bulk.readBulkCsv('\uFEFFfile,title,description,hashtags\r\n2.mp4,"Do, ""naya""","line 1\nline 2",#a\r\n1.mp4,Ek,,\r\n');
 assert.deepEqual(bulk.matchTexts(f('1.mp4','2.mp4'),rows).map(r=>r.title),['Ek','Do, "naya"']);
 assert.equal(rows[0].description,'line 1\nline 2');
 assert.throws(()=>bulk.readBulkCsv('a,b\n1,2'),/pehli line/);
 const now=new Date(2027,0,1,12,0).getTime(),plan=bulk.planTimes(30,'2027-01-01',['18:00','11:00'],now);
 assert.equal(plan.length,30);assert.equal(plan[0],new Date(2027,0,1,18,0).getTime(),'a time already gone is skipped');assert.equal(plan[1],new Date(2027,0,2,11,0).getTime());
});
