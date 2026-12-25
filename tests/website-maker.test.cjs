const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),ts=require('typescript');
const {execFileSync}=require('node:child_process');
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
const brief=load('lib/maker/brief.ts'),code=load('lib/maker/code.ts'),store=load('lib/maker/store.ts'),site=load('lib/website/website.ts'),{websiteSteps}=load('lib/website/questions.ts'),live=load('lib/website/go-live.ts'),{makeZip}=load('lib/maker/zip.ts'),ai=load('lib/maker/ai.ts');
const OWNER='owner@x.com',KEY='AIzaSyTESTTESTTESTTESTTEST1234';
const answers={type:'shop',name:'Sharma Furniture',about:'Lakdi ka furniture',goal:'whatsapp',whatsapp:'098765 43210',palette:'blue',sections:['about','contact','hack'],items:'Sofa - ₹18,000\nBed - ₹22,000',language:'hinglish'};
const page=(body,extra='')=>`<!doctype html><html><head><title>Sharma</title><meta name="description" content="x"><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="style.css"></head><body>${body}<script src="script.js" defer></script></body></html>${extra}`;
const SITE=`===FILE: index.html===\n${page('<h1>Sharma</h1><a href="https://wa.me/919876543210?text=hi">WhatsApp</a>')}\n===FILE: style.css===\nh1{color:red}\n===FILE: script.js===\nconsole.log(1)\n===END===`;
const JPEG='/9j/'+'A'.repeat(1000);
const enc=new TextEncoder();
const sse=(events,status=200)=>new Response(new ReadableStream({start(c){const all=enc.encode(events.map(e=>`data: ${JSON.stringify(e)}\r\n\r\n`).join(''));for(let i=0;i<all.length;i+=37)c.enqueue(all.slice(i,i+37));c.close();}}),{status,headers:{'content-type':'text/event-stream'}});
const chunks=(s,n=50)=>s.match(new RegExp(`[\\s\\S]{1,${n}}`,'g'));
const gemini=answer=>{const calls=[];const request=async(url,init={})=>{calls.push({url:String(url),body:init.body&&JSON.parse(init.body),headers:init.headers});if(!init.body)return new Response('{}');const text=typeof answer==='function'?answer(calls.length):answer;return text instanceof Response?text:sse([...chunks(text).map(t=>({candidates:[{content:{parts:[{text:t}]}}]})),{candidates:[{finishReason:'STOP'}]}]);};return {calls,request};};
async function setup(server){
 const db=new DB();
 await store.connectAi(db,OWNER,'gemini',KEY,server.request);
 const p=await store.createProject(db,OWNER,'website');
 await store.updateProject(db,OWNER,p.id,{brief:answers});
 return {db,id:p.id};
}
const run=async(db,id,body,server)=>(await store.startBuild(db,OWNER,id,{provider:'gemini',...body},server.request))(AbortSignal.timeout(5000),()=>{});

test('answers are cleaned and every question id is unique',()=>{
 const ids=websiteSteps.flatMap(s=>s.fields.map(f=>f.id));
 assert.equal(new Set(ids).size,ids.length);
 const b=brief.cleanBrief(websiteSteps,{...answers,type:'virus',extra:'x'.repeat(9000),unknown:1});
 assert.equal(b.type,'');assert.deepEqual(b.sections,['about','contact']);assert.equal(b.extra.length,4000);assert.equal('unknown' in b,false);
 assert.deepEqual(brief.missingAnswers(websiteSteps,b).map(m=>m.step),['type']);
});

test('the prompt holds the answers, the files, the WhatsApp number and the output format',()=>{
 const b=brief.cleanBrief(websiteSteps,answers);
 const p=site.websitePrompt(b,[{id:'1',kind:'photo',name:'IMG_1.jpg',path:'images/photo-1.jpg',note:'3 seater sofa'},{id:'2',kind:'sample',name:'s.png',path:'images/sample-1.jpg',note:''}]);
 for(const part of ['Sharma Furniture','Sofa - ₹18,000','#1d4ed8','https://wa.me/919876543210','images/photo-1.jpg','3 seater sofa','===END==='])assert.ok(p.includes(part),part);
 assert.ok(!p.includes('images/sample-1.jpg'),'a sample is never given as a picture to show');
 assert.ok(!p.includes('Tagline'),'unanswered questions stay out');
});

test('code is read from API answers and chat pastes, and a cut-off answer is refused',()=>{
 const allowed=site.websiteKind.allowed;
 assert.deepEqual(code.parseCode(SITE,allowed).map(f=>f.path),['index.html','style.css','script.js']);
 assert.deepEqual(code.parseCode('Yeh lijiye:\n```\n'+SITE.replace('===FILE: style.css===\n','===FILE: style.css===\n```css\n').replace('red}\n','red}\n```\n')+'\n```\nDhanyavaad',allowed)[1],{path:'style.css',content:'h1{color:red}\n'});
 assert.equal(code.parseCode('Here:\n```html\n'+page('hi')+'\n```',allowed)[0].path,'index.html');
 assert.throws(()=>code.parseCode(SITE.replace('===END===',''),allowed),/beech me/);
 assert.throws(()=>code.parseCode('sorry',allowed),/nahi mila/);
 assert.throws(()=>code.parseCode('===FILE: ../../etc/x.html===\nx\n===FILE: run.php===\nx\n===END===',allowed));
});

test('the finished website is checked',()=>{
 const b=brief.cleanBrief(websiteSteps,answers),files=code.parseCode(SITE,site.websiteKind.allowed);
 const failed=(f,assets=[])=>site.checkWebsite(f,assets,b).filter(c=>!c.ok).map(c=>c.id);
 assert.deepEqual(failed(files),[]);
 const bad=[{path:'index.html',content:page('<a href="https://wa.me/911111111111">x</a><a href="menu.html#a">m</a><img src="images/photo-9.jpg"><a href="#top">t</a><a href="tel:+91">c</a>')},...files.slice(1)];
 assert.deepEqual(failed(bad),['whatsapp','links']);
 assert.deepEqual(failed([...bad,{path:'menu.html',content:page('')}],[{path:'images/photo-9.jpg'}]),['whatsapp']);
});

test('the preview is one page with styles, scripts and pictures inside',()=>{
 const html=site.previewPage([{path:'index.html',content:page('<img src="./images/logo-1.png">')},{path:'style.css',content:'a{background:url(images/logo-1.png)}'},{path:'script.js',content:'var a="$&</script>"'}],{'images/logo-1.png':'data:image/png;base64,AA$1'});
 assert.equal(html.split('data:image/png;base64,AA$1').length,3);
 assert.ok(html.includes('var a="$&<\\/script>"')&&!html.includes('src="script.js"')&&!html.includes('href="style.css"'));
});

test('a website is built once, changed and undone, and the key stays encrypted',async()=>{
 const changed='===FILE: style.css===\nh1{color:blue}\n===END===';
 const server=gemini(n=>n===2?SITE:changed);
 const {db,id}=await setup(server);
 assert.ok(!JSON.stringify([...db.map]).includes(KEY));
 assert.deepEqual(await load('lib/ai-keys.ts').getAiKey(db,OWNER),{provider:'gemini',apiKey:KEY});
 let p=await store.addFile(db,OWNER,id,{kind:'photo',mime:'image/jpeg',name:'IMG.jpg',data:JPEG});
 assert.equal(p.files[0].path,'images/photo-1.jpg');
 const first=await store.startBuild(db,OWNER,id,{provider:'gemini'},server.request);
 await assert.rejects(store.startBuild(db,OWNER,id,{provider:'gemini'},server.request),/Pehle se ban raha/);
 p=await first(AbortSignal.timeout(5000),()=>{});
 assert.equal(p.status,'ready');assert.equal(p.canUndo,false);
 const sent=server.calls[1];
 assert.ok(sent.url.includes(':streamGenerateContent')&&!sent.url.includes(KEY));assert.equal(sent.headers['x-goog-api-key'],KEY);
 assert.ok(sent.body.contents[0].parts.some(x=>x.inline_data?.data===JPEG));
 p=await run(db,id,{change:'neela karo'},server);
 assert.equal(p.canUndo,true);
 const css=async()=>(await store.readCode(db,OWNER,id)).find(f=>f.path==='style.css').content;
 assert.match(await css(),/blue/);assert.equal((await store.readCode(db,OWNER,id)).length,3,'unchanged files stay');
 await store.undoCode(db,OWNER,id);assert.match(await css(),/red/);
 await store.undoCode(db,OWNER,id);assert.match(await css(),/blue/);
});

test('a failed build unlocks the project and explains why',async()=>{
 let reply=SITE.slice(0,300);
 const server=gemini(()=>reply);
 const {db,id}=await setup(server);
 await assert.rejects(run(db,id,{},server),/beech me/);
 let p=await store.getProject(db,OWNER,id);assert.equal(p.status,'draft');assert.match(p.lastError,/beech me/);
 reply=new Response('{"error":{"message":"quota"}}',{status:429});
 await assert.rejects(run(db,id,{},server),/limit/);
 reply=sse([{candidates:[{content:{parts:[{text:'x'}]},finishReason:'MAX_TOKENS'}]}]);
 await assert.rejects(run(db,id,{},server),/lamba/);
 await assert.rejects(store.startBuild(db,OWNER,id,{provider:'gemini',change:'neela'}),/Pehle website/);
 await assert.rejects(store.startBuild(db,OWNER,id,{provider:'claude'}),/AI account/);
 await store.updateProject(db,OWNER,id,{brief:{...answers,whatsapp:''}});
 await assert.rejects(store.startBuild(db,OWNER,id,{provider:'gemini'}),/WhatsApp number/);
});

test('ChatGPT and Claude answers are read, and their errors are explained',async()=>{
 const ask={system:'s',prompt:'p',files:[{name:'a.jpg',mime:'image/jpeg',data:JPEG},{name:'b.txt',mime:'text/plain',data:Buffer.from('rate list').toString('base64')},{name:'c.pdf',mime:'application/pdf',data:'JVBERi0='}]};
 const all=async(provider,request)=>{let out='';for await(const t of ai.askAi(provider,'k',ask,AbortSignal.timeout(5000),request))out+=t;return out;};
 let body;
 const openai=events=>async(url,init)=>{body=JSON.parse(init.body);return events instanceof Response?events:sse(events);};
 assert.equal(await all('openai',openai([{type:'response.output_text.delta',delta:'he'},{type:'response.output_text.delta',delta:'llo'},{type:'response.completed'}])),'hello');
 assert.deepEqual(body.input[0].content.map(c=>c.type),['input_text','input_image','input_text','input_file','input_text']);assert.match(body.input[0].content[4].text,/rate list/);assert.equal(body.store,false);
 await assert.rejects(all('openai',openai([{type:'response.incomplete',response:{incomplete_details:{reason:'max_output_tokens'}}}])),/lamba/);
 await assert.rejects(all('openai',openai(new Response('{"error":{"code":"insufficient_quota"}}',{status:429}))),/credit nahi/);
 await assert.rejects(all('openai',openai(new Response('{}',{status:401}))),/key sahi nahi/);
 const claude=(stop,status)=>async(url,init)=>{body=JSON.parse(init.body);return status?new Response(JSON.stringify({type:'error',error:{type:'x',message:'Your credit balance is too low'}}),{status,headers:{'content-type':'application/json'}}):new Response([['message_start',{message:{id:'m',type:'message',role:'assistant',content:[],model:'x',usage:{input_tokens:1,output_tokens:1}}}],['content_block_start',{index:0,content_block:{type:'text',text:''}}],['content_block_delta',{index:0,delta:{type:'text_delta',text:'hello'}}],['content_block_stop',{index:0}],['message_delta',{delta:{stop_reason:stop},usage:{output_tokens:2}}],['message_stop',{}]].map(([type,d])=>`event: ${type}\ndata: ${JSON.stringify({type,...d})}\n\n`).join(''),{headers:{'content-type':'text/event-stream'}});};
 assert.equal(await all('claude',claude('end_turn')),'hello');
 assert.deepEqual(body.messages[0].content.map(c=>c.type),['text','image','text','document','text']);
 await assert.rejects(all('claude',claude('max_tokens')),/lamba/);
 await assert.rejects(all('claude',claude('refusal')),/mana/);
 await assert.rejects(all('claude',claude('',400)),/credit nahi/);
});

test('uploads are checked, split, and private to their owner',async()=>{
 const {db,id}=await setup(gemini(SITE));
 const add=(kind,mime,data)=>store.addFile(db,OWNER,id,{kind,mime,name:'f',data});
 await assert.rejects(add('photo','image/svg+xml','PHN2Zz4='),/JPG/);
 await assert.rejects(add('photo','image/jpeg','PGh0bWw+'),/nahi khuli/);
 await assert.rejects(add('photo','image/jpeg','/9j/'+'A'.repeat(900_000)),/badi/);
 const pdf='JVBERi'+'A'.repeat(2_000_002);
 let p=await add('document','application/pdf',pdf);
 assert.equal(p.files[0].parts,3);
 assert.equal((await store.readFile(db,OWNER,id,p.files[0].id)).data,pdf);
 await assert.rejects(store.readFile(db,'other@x.com',id,p.files[0].id),/nahi mila/);
 await assert.rejects(store.getProject(db,'other@x.com',id),/nahi mila/);
 await add('logo','image/png','iVBORw0KGgoA');
 await assert.rejects(add('logo','image/png','iVBORw0KGgoA'),/pehle se/);
 await add('photo','image/jpeg',JPEG);p=await add('photo','image/jpeg',JPEG);
 p=await store.changeFile(db,OWNER,id,p.files.find(f=>f.path.endsWith('photo-1.jpg')).id,null);
 p=await add('photo','image/jpeg',JPEG);
 assert.deepEqual(p.files.filter(f=>f.kind==='photo').map(f=>f.path),['images/photo-2.jpg','images/photo-3.jpg']);
 await store.deleteProject(db,OWNER,id);
 assert.deepEqual([...db.map.keys()].filter(k=>/^maker_/.test(k)),[]);
});

test('the ZIP opens with standard tools',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'zip-')),file=path.join(dir,'w.zip');
 fs.writeFileSync(file,makeZip([{path:'index.html',data:enc.encode('नमस्ते')},{path:'images/photo-1.jpg',data:new Uint8Array(5000).fill(7)}]));
 const out=execFileSync('python3',['-Ic','import sys,zipfile;z=zipfile.ZipFile(sys.argv[1]);print(z.testzip(),z.namelist(),len(z.read("index.html")))',file]).toString();
 assert.equal(out.trim(),"None ['index.html', 'images/photo-1.jpg'] 18");
});

test('every domain and hosting pair has a complete guide',()=>{
 for(const hasDomain of ['yes','no'])for(const registrar of ['hostinger','godaddy','bigrock','namecheap','other'])for(const {id:host} of live.HOSTS){
  const steps=live.goLiveGuide({hasDomain,registrar,host,domain:'https://www.Shop.in/x',done:[]}),ids=steps.map(s=>s.id);
  assert.equal(new Set(ids).size,ids.length);
  for(const id of ['hosting','connect','zip','upload','live'])assert.ok(ids.includes(id),`${registrar}/${host} ${id}`);
  assert.equal(ids.at(-1),'live');assert.ok(ids.indexOf('zip')<ids.indexOf('upload'));
  assert.ok(steps.flatMap(s=>s.links||[]).every(l=>l.url.startsWith('https://')));
 }
 assert.equal(live.cleanDomain('https://www.Shop.in/about'),'shop.in');assert.equal(live.cleanDomain('shop'),'');assert.equal(live.cleanDomain('a b.in'),'');
 assert.deepEqual(live.domainIdeas('Sharma Furniture House','Ludhiana, Punjab').slice(0,2),['sharmafurniturehouse.in','sharmafurniturehouse.com']);
 const plan={hasDomain:'yes',domain:'shop.in',registrar:'godaddy',host:'netlify',done:['zip']};
 assert.deepEqual(live.readGoLive(live.saveGoLive(plan)),plan);
});
