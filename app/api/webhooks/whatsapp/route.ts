import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import {
  createConversation,
  addMessage,
  updateMessageStatus,
  convId,
  createContact,
  updateContactForUser,
} from "@/lib/chat-db";
import {
  updateCampaignRecipientByWaMessageId,
  refreshCampaignCounts,
} from "@/lib/marketing-db";
import { runInboundAutomations } from "@/lib/automation-engine";
import { whatsappMessageAlreadyProcessed } from "@/lib/webhook-idempotency";
import { saveWhatsAppLead } from "@/lib/crm-db";
import { sendLeadAlert } from "@/lib/lead-alerts";
import { recordMessageUsage } from "@/lib/message-usage";

import { digestCoexistenceChange } from "@/lib/coexistence-sync";
import { decryptCredential } from "@/lib/credential-crypto";
import { hashVerifyToken, signedByAny } from "@/lib/manual-connect";

export const runtime = "nodejs";
export const maxDuration = 60;

function isOptOut(text: string): boolean {
  const normalized = text.trim().toUpperCase().replace(/[.!]+$/g, "");
  return ["STOP", "UNSUBSCRIBE", "REMOVE ME", "OPT OUT", "OPTOUT"].includes(normalized);
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token") || "";
  const challenge = searchParams.get("hub.challenge");
  if (mode !== "subscribe" || !token) return NextResponse.json({ error: "invalid_verify_token" }, { status: 403 });

  const expected = process.env.WHATSAPP_WEBHOOK_TOKEN;
  if (expected && token === expected) return new NextResponse(challenge || "", { status: 200 });

  // Manually connected customers verify with their own per-workspace token.
  const db = getDb();
  if (db) {
    const match = await db.collection("users").where("wa_verify_hash", "==", hashVerifyToken(token)).limit(1).get();
    if (!match.empty) {
      await match.docs[0].ref.update({ wa_webhook_verified_at: new Date().toISOString() });
      return new NextResponse(challenge || "", { status: 200 });
    }
  }
  return NextResponse.json({ error: "invalid_verify_token" }, { status: 403 });
}

export async function POST(req: Request) {
  const rawBody = await req.text();
  const signature = req.headers.get("x-hub-signature-256");
  if (!signature || !/^sha256=[a-f0-9]{64}$/.test(signature)) return NextResponse.json({ error: "invalid_signature" }, { status: 401 });

  // Platform app webhooks are signed with META_APP_SECRET. Manually connected
  // customers' own apps sign with their App Secret, found via the phone number.
  const platformSigned = signedByAny(rawBody, signature, [process.env.META_APP_SECRET]);
  const db = getDb();
  if (!platformSigned) {
    if (!db) return NextResponse.json({ error: "invalid_signature" }, { status: 401 });
    let parsed: any = null;
    try { parsed = JSON.parse(rawBody || "{}"); } catch { return NextResponse.json({ error: "invalid_signature" }, { status: 401 }); }
    const phoneIds = new Set<string>();
    for (const entry of parsed?.entry || []) for (const change of entry?.changes || []) {
      const id = change?.value?.metadata?.phone_number_id;
      if (id) phoneIds.add(String(id));
    }
    const secrets: (string | null)[] = [];
    for (const id of Array.from(phoneIds).slice(0, 5)) {
      const owners = await db.collection("users").where("phone_number_id", "==", id).limit(2).get();
      for (const d of owners.docs) secrets.push(decryptCredential((d.data() as any).wa_app_secret || null));
    }
    if (!signedByAny(rawBody, signature, secrets)) {
      return NextResponse.json({ error: "invalid_signature" }, { status: 401 });
    }
  }

  if (!db) {
    console.error("Webhook received but database is not configured");
    return NextResponse.json({ error: "database_not_configured" }, { status: 503 });
  }

  try {
    const body = JSON.parse(rawBody || "{}");
    const campaignsToRefresh = new Set<string>();

    for (const entry of body?.entry || []) {
      for (const change of entry?.changes || []) {
        const value = change?.value;
        if (!value) continue;

        const phoneNumberId = value?.metadata?.phone_number_id;
        if (!phoneNumberId) continue;

        const owners = await db
          .collection("users")
          .where("phone_number_id", "==", phoneNumberId)
          .limit(2)
          .get();

        if (owners.docs.length !== 1) {
          console.warn("Webhook phone owner is not uniquely available");
          return NextResponse.json({ error: "phone_owner_pending" }, { status: 503 });
        }

        const owner = owners.docs[0].data() as any;
        const userId = owner.email as string;

        for (const status of value?.statuses || []) {
          if (!status?.id || !status?.status) continue;
          const normalizedStatus = String(status.status) as "sent" | "delivered" | "read" | "failed";
          if (["sent", "delivered", "read", "failed"].includes(normalizedStatus)) {
            await updateMessageStatus(db, status.id, normalizedStatus);
          }
          if (status?.pricing) {
            // Usage metering must never block message status processing.
            await recordMessageUsage(db, userId, status).catch((e) =>
              console.error("Message usage metering failed", e?.message || e)
            );
          }
          if (["delivered", "read", "failed"].includes(normalizedStatus)) {
            const campaignId = await updateCampaignRecipientByWaMessageId(
              db,
              status.id,
              normalizedStatus as "delivered" | "read" | "failed"
            );
            if (campaignId) campaignsToRefresh.add(campaignId);
          }
        }

        if (await digestCoexistenceChange(db, owner, phoneNumberId, String(change.field || ""), value)) continue;

        for (const msg of value?.messages || []) {
          const from = msg?.from;
          if (!from) continue;

          // Meta may retry webhook deliveries. Never create duplicate CRM
          // messages or fire the same automation twice for the same WA message.
          if (await whatsappMessageAlreadyProcessed(db, msg?.id)) continue;

          const text =
            msg?.text?.body ||
            msg?.button?.text ||
            msg?.interactive?.list_reply?.title ||
            msg?.interactive?.button_reply?.title ||
            `[${msg?.type || "unsupported"} message]`;
          const isButtonReply = Boolean(
            msg?.interactive?.button_reply || msg?.interactive?.list_reply || msg?.button?.text
          );
          const profileName = value?.contacts?.[0]?.profile?.name || null;

          const contact = await createContact(db, userId, from, profileName, {
            source: "inbound-whatsapp",
            lastMessageTime: new Date().toISOString(),
          });

          const optedOut = isOptOut(text);
          if (optedOut) {
            await updateContactForUser(db, userId, contact.id, {
              marketingOptIn: false,
              optInAt: null,
              optInSource: null,
              doNotMessage: true,
            });
            contact.marketingOptIn = false;
            contact.doNotMessage = true;
          }

          const id = convId(userId, from);
          const existing = await db.collection("conversations").doc(id).get();

          if (!existing.exists) {
            await createConversation(
              db,
              userId,
              phoneNumberId,
              owner.waba_id || null,
              from,
              profileName
            );
          }

          const savedMessage = await addMessage(db, userId, id, "contact", text, msg?.id || null);

          if (!optedOut && !savedMessage.duplicate && !contact.doNotMessage) {
            // Save WhatsApp inquiries in CRM; opt-out is not marketing consent.
            // A CRM quota/expiry error must not block the customer inbox.
            await saveWhatsAppLead(db,userId,{name:profileName,phone:from,firstMessage:text})
              .catch(e=>console.warn("WhatsApp CRM capture skipped:", e?.code||e?.message||"unavailable"));
            // Only the first message of a new customer alerts the owner; the rest is in the Inbox.
            if (!existing.exists) await sendLeadAlert(db, userId, `whatsapp:${from}`, { source: "WhatsApp message", name: profileName || "WhatsApp customer", phone: from, details: text });
            // Automation failures must not make Meta retry the whole webhook;
            // log them and keep the inbound message safely stored.
            await runInboundAutomations({
              db,
              owner,
              contact,
              conversationId: id,
              inboundText: text,
              isButtonReply,
            }).catch((e) => console.error("Automation error:", e?.message || e));
          }
        }
      }
    }

    for (const campaignId of campaignsToRefresh) {
      await refreshCampaignCounts(db, campaignId).catch(() => null);
    }

    return NextResponse.json({ ok: true });
  } catch (e: any) {
    console.error("Webhook error:", e?.message || e);
    return NextResponse.json({ error: "webhook_processing_failed" }, { status: 500 });
  }
}
