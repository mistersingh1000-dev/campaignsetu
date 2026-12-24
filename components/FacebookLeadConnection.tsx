"use client";
import { useEffect, useState } from "react";
type Page={id:string;name:string;status?:string;available?:boolean;lastLeadReceivedAt?:string|null;messaging?:string|null;instagramUsername?:string|null};
const messages:Record<string,string>={choose_page:"Facebook authorization received. Choose the Page you want to connect below.",cancelled:"Facebook connection was cancelled. No new Page was connected.",invalid_state:"The login session expired or could not be verified. Start Connect Facebook again.",permissions_missing:"Facebook did not grant all required lead permissions. Check Page lead access or contact support.",no_pages_available:"No eligible Pages were returned. Sign in with the Facebook account that manages your Page.",page_discovery_limit:"Your Page list is too large to complete safely. Contact support.",authorization_failed:"Facebook authorization did not complete. Start again or contact support."};
export default function FacebookLeadConnection() {
 const [pages,setPages]=useState<Page[]>([]),[candidates,setCandidates]=useState<Page[]>([]);
 const [loginConfigured,setLoginConfigured]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState(""),[notice,setNotice]=useState(""),[busy,setBusy]=useState<string|null>(null);
 const [manual,setManual]=useState({pageId:"",pageToken:"",appSecret:""});
 async function load(){
  try{const r=await fetch("/api/crm/facebook",{cache:"no-store"});const d=await r.json();if(!r.ok)throw Error(d.error);setPages(d.pages||[]);setCandidates(d.selectablePages||[]);setLoginConfigured(d.loginConfigured===true);}
  catch(e:any){setError(e.message||"Unable to load Page connections.");}finally{setLoading(false);}
 }
 useEffect(()=>{const status=new URLSearchParams(window.location.search).get("facebook_status");if(status&&messages[status])setNotice(messages[status]);void load();},[]);
 async function connect(pageId:string){
  setBusy(pageId);setError("");
  try{const r=await fetch("/api/crm/facebook",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({pageId})});const d=await r.json();if(!r.ok)throw Error(d.error);setNotice("Page subscription saved. Verify capture with a real test lead before treating it as live.");await load();}
  catch(e:any){setError(e.message||"Page connection failed.");}finally{setBusy(null);}
 }
 async function connectManual(e:React.FormEvent){
  e.preventDefault();setBusy("manual");setError("");
  try{const r=await fetch("/api/crm/facebook/manual",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(manual)});const d=await r.json();if(!r.ok)throw Error(d.error);setNotice("Page connected: "+(d.page?.name||"")+". Ab Meta Lead Ads Testing Tool se ek test lead bhej kar check karein.");setManual({pageId:"",pageToken:"",appSecret:""});await load();}
  catch(e:any){setError(e.message||"Page connect nahi ho paya.");}finally{setBusy(null);}
 }
 const inp="mt-1 w-full rounded-xl border border-slate-300 bg-transparent px-3 py-2 text-sm dark:border-white/20";
 return <section className="mt-6 space-y-4 rounded-2xl border p-5 dark:border-white/10"><div><h2 className="text-xl font-bold">Connect your Facebook Page</h2><p className="mt-2 text-sm text-slate-500">Each customer connects their own Page to their own workspace. Apne Meta app ka Page ID, permanent token aur App Secret daal kar Page jodein. Tokens server par encrypted rehte hain.</p></div>
 <form onSubmit={connectManual} className="grid gap-3 rounded-xl border p-4 sm:grid-cols-3 dark:border-white/10"><p className="sm:col-span-3 font-semibold">Manual Page connect (apne Meta app se)</p>
 <label className="text-sm">Page ID<input className={inp} value={manual.pageId} onChange={e=>setManual({...manual,pageId:e.target.value})} placeholder="1234567890" required autoComplete="off"/></label>
 <label className="text-sm">Permanent token (System User)<input type="password" className={inp} value={manual.pageToken} onChange={e=>setManual({...manual,pageToken:e.target.value})} placeholder="EAA…" required autoComplete="off"/></label>
 <label className="text-sm">App Secret<input type="password" className={inp} value={manual.appSecret} onChange={e=>setManual({...manual,appSecret:e.target.value})} required autoComplete="off"/></label>
 <p className="sm:col-span-2 text-xs text-slate-500">Token me leads_retrieval, pages_manage_metadata, pages_messaging permissions honi chahiye aur System User ko Page assign hona chahiye. <a href="/api-setup#webhook" className="text-emerald underline">Step-by-step guide</a></p>
 <button disabled={busy!==null} className="rounded-xl bg-emerald px-5 py-2 font-semibold text-white">{busy==="manual"?"Connecting…":"Connect Page"}</button></form>
 {!loading&&loginConfigured&&<a className="inline-block rounded-xl border px-5 py-3 font-semibold" href="/api/crm/facebook/authorize">Ya Facebook login se connect karein</a>}
 {notice&&<p role="status" className="rounded-xl border p-3 text-sm">{notice}</p>}
 {candidates.length>0&&<div><h3 className="mb-2 font-semibold">Choose your authorized Page</h3><ul className="space-y-2">{candidates.map(p=><li key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3"><span>{p.name}<span className="block text-xs text-slate-500">Page ID {p.id}</span></span><button disabled={busy!==null||p.available===false} onClick={()=>void connect(p.id)} className="rounded-xl border px-4 py-2">{p.available===false?"Assigned to another workspace":busy===p.id?"Connecting…":"Connect this Page"}</button></li>)}</ul></div>}
 {pages.length>0&&<div><h3 className="mb-2 font-semibold">Your workspace Pages</h3><ul className="space-y-2">{pages.map(p=><li key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3"><span>{p.name}<span className="block text-xs text-slate-500">{p.status==="subscribed"?(p.lastLeadReceivedAt?"Receiving leads · latest "+new Date(p.lastLeadReceivedAt).toLocaleString():"Subscribed · test lead not yet verified"):p.status==="subscription_failed"?"Subscription failed · retry available":"Connection pending"}</span>{p.status==="subscribed"&&<span className="block text-xs text-slate-500">{p.messaging==="subscribed"?"Messenger DMs + auto-reply on"+(p.instagramUsername?" · Instagram @"+p.instagramUsername+" DMs on":" · no Instagram account linked to this Page"):"Messenger/Instagram DMs off · reconnect Facebook and allow messaging permissions"}</span>}</span>{p.status!=="subscribed"?<button disabled={busy!==null} className="rounded-xl border px-4 py-2" onClick={()=>void connect(p.id)}>{busy===p.id?"Retrying…":"Retry connection"}</button>:p.messaging!=="subscribed"&&<button disabled={busy!==null} className="rounded-xl border px-4 py-2" onClick={()=>void connect(p.id)}>{busy===p.id?"Enabling…":"Enable Messenger & Instagram DMs"}</button>}</li>)}</ul></div>}
 {error&&<p role="alert" className="text-sm text-red-600">{error}</p>}
 <p className="text-xs text-slate-500">New Instant Form leads Page connect aur webhook (Page → leadgen) ke baad CRM me aate hain. New Messenger and Instagram DMs to a connected Page come into Lead CRM, and your Automation keyword rules reply automatically within Meta's 24-hour window. Historical messages and leads are not imported, and form submitters are not messaged on WhatsApp automatically.</p></section>;
}
