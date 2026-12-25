const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const {DB}=require('./test-helpers.cjs');
process.env.AUTH_SECRET='tests-only-encryption-key';
// One shared instance per file, with the "@/" alias, so `instanceof` works across files.
const root=path.resolve(__dirname,'..'),cache=new Map();
function load(file){
 const full=path.resolve(root,file);
 if(cache.has(full))return cache.get(full).exports;
 const m={exports:{}};cache.set(full,m);
 const code=ts.transpileModule(fs.readFileSync(full,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
 new Function('exports','require','module',code)(m.exports,n=>n.startsWith('@/')?load(n.slice(2)+'.ts'):n.startsWith('.')?load(path.resolve(path.dirname(full),n+'.ts')):require(n),m);
 return m.exports;
}
const pb=load('lib/maker/prompt-brief.ts'),vb=load('lib/maker/video-brief.ts'),vt=load('lib/maker/video-tools.ts'),ref=load('lib/maker/video-reference.ts'),store=load('lib/maker/store.ts');
const ME='me@x.com',KEY='AIzaSyTESTTESTTESTTESTTEST1234',JPG='/9j/'+'A'.repeat(40),signal=()=>AbortSignal.timeout(5000);
const gemini=answer=>{const bodies=[];return {bodies,request:async(url,init={})=>{if(!init.body)return new Response('{}');bodies.push(JSON.parse(init.body));return new Response(`data: ${JSON.stringify({candidates:[{content:{parts:[{text:answer}]},finishReason:'STOP'}]})}\n\n`);}};};
const ANSWER='```json\n'+JSON.stringify({video_kind:'ad',video_style:'cinema',video_shape:'wide',video_length:'weird',reference:'Fast cuts, warm light.',about:'Ye ek product ad hai.',budget:'any',idea:'hack'})+'\n```';

test('every kind asks its own questions and gives a complete prompt',()=>{
 for(const k of vb.VIDEO_KINDS){
  const brief=pb.cleanPromptBrief({use:'video',video_kind:k.id,idea:k.example,budget:'low',reference:'Fast cuts',video_shape:'tall',minutes:'one'});
  assert.deepEqual(pb.promptMissing(brief),[],k.id);
  assert.deepEqual(pb.promptSteps(brief).map(s=>s.id),['use','video_kind','idea','details','budget']);
  assert.ok(pb.promptSteps(brief)[2].fields[0].placeholder.includes(k.example));
  const p=pb.makePrompt(brief);
  for(const words of [k.example,k.prompt,k.role,k.rules[0],'Fast cuts'])assert.ok(p.includes(words),`${k.id}: ${words}`);
  assert.doesNotMatch(p,/undefined|1,000|Budget/);
  assert.equal(p.includes('9:16'),k.fields.includes('video_shape'),k.id);assert.equal(p.includes('1 minute'),k.fields.includes('minutes'),k.id);
  assert.ok(pb.polishRequest(brief).includes(k.shape));
  for(const f of k.fields)assert.ok(vb.VIDEO_FIELDS.some(x=>x.id===f),f);
 }
});

test('a video prompt saved before this section still opens',()=>{
 const old={use:'video',idea:'gym reel',video_style:'cartoon',video_tool:'flow'};
 assert.match(pb.makePrompt(old),/gym reel/);assert.equal(pb.promptTools(old)[0].id,'flow');
});

test('a tool is suggested for every kind and budget, and it fits the budget',()=>{
 for(const k of vb.VIDEO_KINDS)for(const [budget,limit] of [['free',0],['low',1000],['mid',3000],['any',Infinity]]){
  const tools=vt.suggestVideoTools(k.id,budget);
  assert.ok(tools.length,`${k.id} ${budget}`);
  for(const t of tools)assert.ok(t.free||vt.rupees(t.plans[0])<=limit,`${k.id} ${budget} ${t.id}`);
  assert.ok(!tools.some(t=>t.id==='dreamina'));
 }
 assert.equal(vt.suggestVideoTools('scene','free')[0].id,'flow');assert.equal(vt.suggestVideoTools('presenter','any')[0].id,'heygen');
});

test('the list has 10 to 15 tools, Flow first, with links and rising prices',()=>{
 assert.ok(vt.VIDEO_TOOLS.length>=10&&vt.VIDEO_TOOLS.length<=15);assert.equal(vt.VIDEO_TOOLS[0].id,'flow');
 assert.equal(new Set(vt.VIDEO_TOOLS.map(t=>t.id)).size,vt.VIDEO_TOOLS.length);
 for(const t of vt.VIDEO_TOOLS){
  assert.match(t.url,/^https:\/\//);assert.match(t.pricing,/^https:\/\//);
  const p=t.plans.map(vt.rupees);assert.ok(p.length&&p.every(n=>n>0));assert.deepEqual(p,[...p].sort((a,b)=>a-b),t.id);
 }
 assert.equal(vt.priceText({plan:'x',inr:1950}),'₹1,950');assert.equal(vt.priceText({plan:'x',usd:15}),'$15 (lagbhag ₹1,400)');
});

test('only real YouTube links are accepted',()=>{
 const want='https://www.youtube.com/watch?v=9hE5-98ZeCg';
 for(const u of ['https://youtu.be/9hE5-98ZeCg?si=x','https://m.youtube.com/watch?v=9hE5-98ZeCg&t=3','https://youtube.com/shorts/9hE5-98ZeCg'])assert.equal(ref.youtubeUrl(u),want);
 for(const u of ['','x','https://instagram.com/reel/abc','https://youtube.com.evil.in/watch?v=9hE5-98ZeCg','https://youtube.com/@shop'])assert.equal(ref.youtubeUrl(u),null,u);
});

test('the reference video fills in the answers, and only the allowed ones',async()=>{
 const db=new DB(),server=gemini(ANSWER);
 await assert.rejects(ref.studyReference(db,ME,{provider:'gemini',frames:[JPG]},signal(),server.request),/AI account jodein/);
 await store.connectAi(db,ME,'gemini',KEY,server.request);
 const got=await ref.studyReference(db,ME,{provider:'gemini',frames:[JPG,JPG],seconds:12.4,tall:true},signal(),server.request);
 assert.deepEqual(got,{brief:{video_kind:'ad',video_style:'cinema',video_shape:'tall',reference:'Fast cuts, warm light.'},about:'Ye ek product ad hai.'});
 const parts=server.bodies[0].contents[0].parts;
 assert.equal(parts.filter(p=>p.inline_data).length,2);assert.match(parts.at(-1).text,/12 seconds/);
 const linked=await ref.studyReference(db,ME,{provider:'gemini',url:'https://youtu.be/9hE5-98ZeCg'},signal(),server.request);
 assert.equal(linked.brief.video_shape,'wide');
 assert.ok(server.bodies[1].contents[0].parts.some(p=>p.file_data?.file_uri==='https://www.youtube.com/watch?v=9hE5-98ZeCg'));
});

test('bad input and useless answers give a clear message',async()=>{
 const db=new DB(),server=gemini('sorry');
 await store.connectAi(db,ME,'gemini',KEY,server.request);await store.connectAi(db,ME,'openai','sk-'+KEY,server.request);
 const ask=(input)=>ref.studyReference(db,ME,{provider:'gemini',...input},signal(),server.request);
 await assert.rejects(ask({frames:[]}),/nahi khuli/);await assert.rejects(ask({frames:['notajpeg']}),/nahi khuli/);
 await assert.rejects(ask({url:'https://instagram.com/reel/abc'}),/YouTube/);
 await assert.rejects(ask({url:'https://youtu.be/9hE5-98ZeCg',provider:'openai'}),/Gemini/);
 assert.equal(server.bodies.length,0);
 await assert.rejects(ask({frames:[JPG]}),/samajh nahi paaya/);
});
