import type { Firestore } from "firebase-admin/firestore";
import { assessLeadForm, type FormAssessment } from "./lead-qualification";
import { cleanCustomValues, defaultSettings, getPipeline, type CrmSettings } from "./crm-settings";
import { assertCrmCount } from "./crm-plans";
import { createHash } from "node:crypto";
export const stages = ["New", "Contacted", "Qualified", "Proposal", "Won", "Lost"] as const;
export type Stage = string;
export type Lead = { id: string; userId: string; name: string; phone: string; email: string; source: string; stage: Stage; notes: string; followUpAt: string | null; value: number; createdAt: string; updatedAt: string; facebookLeadId?: string; tags?: string[]; customValues?: Record<string,string|number|boolean>; rowColor?: string; followUpDone?: boolean; activity?: {at:string;text:string}[]; intelligence?: FormAssessment; socialChannel?: "messenger" | "instagram"; socialSenderId?: string; lastInboundAt?: string; };
export function cleanLead(input: any, requireContact = true, settings: CrmSettings = defaultSettings) {
  const name = String(input.name || "").trim().slice(0,120);
  const phone = String(input.phone || "").replace(/[^+0-9]/g,"").slice(0,20);
  const email = String(input.email || "").trim().toLowerCase().slice(0,254);
  if (!name || (requireContact && !phone && !email)) throw new Error("Name and a phone number or email are required.");
  if (phone && !/^\+?[0-9]{7,15}$/.test(phone)) throw new Error("Invalid phone number.");
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Invalid email address.");
  const allowedStages=getPipeline(settings).map(p=>p.id);
  if (input.stage && !allowedStages.includes(input.stage)) throw new Error("Invalid stage.");
  const stage: Stage = allowedStages.includes(input.stage) ? input.stage : "New";
  const due = input.followUpAt ? new Date(input.followUpAt) : null;
  if (due && !Number.isFinite(due.getTime())) throw new Error("Invalid follow-up date.");
  const value = Number(input.value || 0);
  if (!Number.isFinite(value) || value < 0 || value > 1e12) throw new Error("Invalid deal value.");
  const tags=Array.from(new Set<string>((Array.isArray(input.tags)?input.tags:[]).map((x:any)=>String(x).trim().slice(0,60)).filter(Boolean))).slice(0,25);
  const rowColor = /^#[0-9a-fA-F]{6}$/.test(input.rowColor||"") ? input.rowColor : "";
  const source=settings.sources.includes(input.source)?input.source:"Manual";
  const customValues=cleanCustomValues(input.customValues,settings.fields);
  return { tags, rowColor, source, customValues, followUpDone: input.followUpDone===true, name, phone, email, stage, notes: String(input.notes || "").slice(0,10000), followUpAt: due?.toISOString() || null, value };
}
export type SocialSender = { channel: "messenger" | "instagram"; senderId: string };
export async function saveLead(db: Firestore, userId: string, input: any, facebookLeadId?: string, whatsAppPhone?: string, social?: SocialSender) {
  const config = await db.collection("crm_settings").doc(userId).get();
  const fields = cleanLead(input, !facebookLeadId && !social, (config.data() as CrmSettings) || defaultSettings);
  const intelligence = facebookLeadId || whatsAppPhone || social ? assessLeadForm(input.formAnswers || {}, fields.name) : null;
  // Schedule an internal callback task for new Facebook leads using the deterministic triage score.
  // Never auto-send a message; opt-outs receive no follow-up task.
  if (facebookLeadId && intelligence && !fields.followUpAt && intelligence.intent !== "opt_out") {
    const delayHours = intelligence.priority === "Hot" ? 1 : intelligence.priority === "Warm" ? 6 : 24;
    fields.followUpAt = new Date(Date.now() + delayHours * 60 * 60 * 1000).toISOString();
  }
  const ref = facebookLeadId ? db.collection("crm_leads").doc(createHash("sha256").update(userId + ":" + facebookLeadId).digest("hex"))
    : whatsAppPhone ? db.collection("crm_leads").doc(createHash("sha256").update(userId + ":whatsapp:" + whatsAppPhone).digest("hex"))
    : social ? db.collection("crm_leads").doc(createHash("sha256").update(userId + ":" + social.channel + ":" + social.senderId).digest("hex"))
    : db.collection("crm_leads").doc();
  const usageRef=db.collection("crm_usage").doc(userId);
  const usage=await usageRef.get();
  const initialCount=usage.exists?Number(usage.data()?.leads)||0:(await db.collection("crm_leads").where("userId","==",userId).count().get()).data().count;
  return db.runTransaction(async tx => {
    const [previous,counter,account] = await Promise.all([tx.get(ref),tx.get(usageRef),tx.get(db.collection("users").doc(userId))]);
    if (previous.exists) return previous.data() as Lead;
    const count=counter.exists?Number(counter.data()?.leads)||0:initialCount;
    assertCrmCount(account.data() || {}, "leads", count);
    const now = new Date().toISOString();
    const lead: Lead = { ...fields, id: ref.id, userId, source: facebookLeadId ? "Facebook Lead Ads" : whatsAppPhone ? "WhatsApp" : social ? (social.channel === "instagram" ? "Instagram DM" : "Facebook Messenger") : fields.source, createdAt: now, updatedAt: now, activity:[{at:now,text:"Lead created"}], ...(facebookLeadId ? {facebookLeadId} : {}), ...(social ? {socialChannel: social.channel, socialSenderId: social.senderId} : {}), ...(intelligence ? {intelligence} : {}) };
    tx.create(ref, lead);
    tx.set(usageRef,{leads:count+1,updatedAt:now},{merge:true});
    return lead;
  });
}


/** One CRM lead per WhatsApp sender and workspace, without promotional consent. */
export async function saveWhatsAppLead(db: Firestore, userId: string,
  input: { name?: string | null; phone: string; firstMessage: string }): Promise<Lead> {
  const phone=String(input.phone||"").replace(/\D/g,"");
  if(!/^\d{7,15}$/.test(phone))throw Error("Invalid WhatsApp sender phone.");
  const name=String(input.name||"").trim().slice(0,120)||"WhatsApp "+phone.slice(-4);
  const firstMessage=String(input.firstMessage||"").slice(0,1000);
  const q=assessLeadForm({customer_message:firstMessage},name);
  const hours=q.priority==="Hot"?1:q.priority==="Warm"?6:24;
  return saveLead(db,userId,{
    name,phone:"+"+phone,source:"WhatsApp",
    notes:"First WhatsApp enquiry: "+firstMessage,
    followUpAt:new Date(Date.now()+hours*3600000).toISOString(),
    formAnswers:{customer_message:firstMessage}
  },undefined,phone);
}
