const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const {DB:BaseDB}=require('./test-helpers.cjs');
process.env.AUTH_SECRET='tests-only-encryption-key';
class DB extends BaseDB{ref(key){const r=super.ref(key);r.delete=async()=>{this.map.delete(key);};return r;}}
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
const pb=load('lib/maker/prompt-brief.ts'),prompts=load('lib/maker/prompt-store.ts'),store=load('lib/maker/store.ts');
const ME='me@x.com',KEY='AIzaSyTESTTESTTESTTESTTEST1234',signal=()=>AbortSignal.timeout(5000);
const clean=raw=>pb.cleanPromptBrief(raw);
const gemini=(answer,status=200)=>{const bodies=[];return {bodies,request:async(url,init={})=>{if(!init.body)return new Response('{}');bodies.push(JSON.parse(init.body));return status===200?new Response(`data: ${JSON.stringify({candidates:[{content:{parts:[{text:answer}]},finishReason:'STOP'}]})}\n\n`):new Response('{}',{status});}};};

test('every purpose makes a complete prompt from the request alone, and with every answer',()=>{
 for(const use of pb.PROMPT_USES){
  const bare=clean({use:use.id,idea:use.example});
  assert.deepEqual(pb.promptMissing(bare).map(m=>m.step),use.id==='video'?['video_kind','budget']:[],use.id);
  const full={use:use.id,idea:use.example};
  for(const f of pb.promptSteps(bare).filter(s=>s.id!=="use"&&s.id!=="idea").flatMap(s=>s.fields))full[f.id]=f.kind==='one'?f.options[0].id:f.kind==='many'?f.options.map(o=>o.id):`words for ${f.id}`;
  const cleaned=clean(full);
  for(const b of [bare,cleaned])for(const words of [pb.makePrompt(b),pb.polishRequest(b)]){
   assert.ok(words.includes(use.example),use.id);assert.doesNotMatch(words,/undefined|null|\[object/,use.id);
  }
  for(const f of pb.promptSteps(cleaned).find(s=>s.id==='details').fields)if(f.kind==='text'||f.kind==='area')assert.ok(pb.makePrompt(cleaned).includes(`words for ${f.id}`),`${use.id} ${f.id}`);
  for(const t of pb.promptTools(bare))assert.match(t.url,/^https:\/\//);
 }
});

test('the purpose and the request are required, and unknown answers are dropped',()=>{
 assert.deepEqual(pb.promptMissing(clean({})).map(m=>m.step),['use','idea']);
 assert.deepEqual(pb.promptMissing(clean({use:'image',idea:'  '})).map(m=>m.step),['idea']);
 const b=clean({use:'hack',idea:'x',shape:'round',extra:'y'.repeat(5000)});
 assert.equal(b.use,'');assert.equal(b.shape,'');assert.equal(b.extra.length,2000);
});

test('answers of another purpose never leak into the prompt',()=>{
 const p=pb.makePrompt(clean({use:'study',idea:'electricity',budget:'50000',shape:'wide',language:'hindi'}));
 assert.match(p,/Hindi in Devanagari/);assert.doesNotMatch(p,/50000|16:9/);
});

test('the chosen AI comes first, and Midjourney gets one line with its size parameter',()=>{
 const b=clean({use:'image',idea:'Diwali\nposter',image_kind:'poster',shape:'portrait',words:'20% OFF',image_tool:'midjourney'});
 assert.equal(pb.promptTools(b)[0].id,'midjourney');
 assert.equal(pb.makePrompt(b),'Diwali poster, advertising poster, with the text "20% OFF" --ar 4:5');
 assert.match(pb.polishRequest(b),/to be used in Midjourney[\s\S]*single paragraph/);
});

test('code fences are removed and only real placeholders are reported',()=>{
 assert.equal(pb.cleanAnswer('```text\nWrite a poem\n```\n'),'Write a poem');
 assert.equal(pb.cleanAnswer(' Use ```js\nx\n``` here '),'Use ```js\nx\n``` here');
 assert.deepEqual(pb.blanks('Shop [shop name], [shop name], [0:00-0:08], [link](https://x.in), [phone number]'),['[shop name]','[phone number]']);
 for(const u of pb.PROMPT_USES)assert.deepEqual(pb.blanks(pb.makePrompt(clean({use:u.id,idea:'x'}))),[]);
});

test('a prompt is saved without AI, then the connected AI rewrites it and undo brings it back',async()=>{
 const db=new DB(),server=gemini('```\nYou are an art director. Make a poster.\n```');
 await assert.rejects(prompts.createPrompt(db,ME,{use:'image'}),/baaki hai/);
 const made=await prompts.createPrompt(db,ME,{use:'image',idea:'Diwali poster'});
 assert.equal(made.ai,null);assert.match(made.result,/Diwali poster/);
 await assert.rejects(prompts.polishPrompt(db,ME,made.id,{provider:'gemini'},signal(),server.request),/AI account jodein/);
 await store.connectAi(db,ME,'gemini',KEY,server.request);
 const better=await prompts.polishPrompt(db,ME,made.id,{provider:'gemini'},signal(),server.request);
 assert.equal(better.result,'You are an art director. Make a poster.');assert.equal(better.ai,'gemini');
 assert.match(JSON.stringify(server.bodies[0].system_instruction),/Never carry out the request/);
 await prompts.updatePrompt(db,ME,made.id,{result:'My own words'});
 await prompts.polishPrompt(db,ME,made.id,{provider:'gemini',change:'Hindi me'},signal(),server.request);
 const sent=server.bodies[1].contents[0].parts[0].text;
 assert.match(sent,/<draft>\nMy own words\n<\/draft>/);assert.match(sent,/Hindi me/);
 const back=await prompts.updatePrompt(db,ME,made.id,{undo:true});
 assert.equal(back.result,'My own words');assert.equal((await prompts.getPrompt(db,ME,made.id)).result,'My own words');
 const again=await prompts.updatePrompt(db,ME,made.id,{brief:{use:'post',idea:'Bakery'}});
 assert.equal(again.name,'Bakery');assert.equal(again.ai,null);assert.match(again.result,/copywriter/);
});

test('a failed AI call keeps the prompt as it was',async()=>{
 const db=new DB();
 await store.connectAi(db,ME,'gemini',KEY,gemini('x').request);
 const made=await prompts.createPrompt(db,ME,{use:'other',idea:'resume'});
 await assert.rejects(prompts.polishPrompt(db,ME,made.id,{provider:'gemini'},signal(),gemini('',429).request),/limit/);
 await assert.rejects(prompts.polishPrompt(db,ME,made.id,{provider:'gemini'},signal(),gemini(' ').request),/khaali/);
 assert.deepEqual(await prompts.getPrompt(db,ME,made.id),made);
 await assert.rejects(prompts.updatePrompt(db,ME,made.id,{result:'  '}),/khaali/);
});

test('prompts are private to their account',async()=>{
 const db=new DB(),made=await prompts.createPrompt(db,ME,{use:'other',idea:'resume'}),other='b@x.com';
 for(const act of [()=>prompts.getPrompt(db,other,made.id),()=>prompts.updatePrompt(db,other,made.id,{result:'x'}),()=>prompts.deletePrompt(db,other,made.id),()=>prompts.polishPrompt(db,other,made.id,{provider:'gemini'},signal())])await assert.rejects(act(),/nahi mila/);
 assert.deepEqual(await prompts.listPrompts(db,other),[]);
 await assert.rejects(prompts.getPrompt(db,ME,'../users'),/nahi mila/);
 await prompts.deletePrompt(db,ME,made.id);assert.deepEqual(await prompts.listPrompts(db,ME),[]);
});
