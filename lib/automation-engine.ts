import type { Firestore } from "firebase-admin/firestore";
import { createHash } from "node:crypto";
import type { AppUser } from "@/lib/db";
import type { Contact } from "@/lib/chat-db";
import { addMessage, updateContactForUser } from "@/lib/chat-db";
import { accessState } from "@/lib/entitlements";
import { whatsappApiToken } from "@/lib/whatsapp-auth";
import {
  listEnabledAutomationRules,
  markAutomationRun,
  type AutomationRule,
} from "@/lib/automation-db";
import { aiChatbotReply, reserveAiReply } from "@/lib/ai-chat";

function keywordMatches(rule: AutomationRule, text: string): boolean {
  if (rule.triggerType !== "keyword") return false;
  const input = text.trim().toLowerCase();
  return rule.keywords.some((keyword) => {
    const k = keyword.trim().toLowerCase();
    if (!k) return false;
    return rule.matchMode === "exact" ? input === k : input.includes(k);
  });
}

export function matchAutomationRule(
  rules: AutomationRule[],
  text: string
): AutomationRule | null {
  // Rules arrive priority-sorted from the database. Highest-priority keyword
  // match wins. A fallback rule only runs when no keyword rule matched.
  const keyword = rules.find((rule) => keywordMatches(rule, text));
  if (keyword) return keyword;
  return rules.find((rule) => rule.triggerType === "fallback") || null;
}

function personalize(text: string, contact: Contact): string {
  return String(text)
    .replace(/\{\{name\}\}/gi, contact.name || "there")
    .replace(/\{\{phone\}\}/gi, contact.phone);
}

async function sendRuleReply(args: {
  owner: AppUser;
  contact: Contact;
  rule: AutomationRule;
}) {
  const token = whatsappApiToken(args.owner);
  if (!token || !args.owner.phone_number_id || args.owner.wa_registered === false) {
    throw new Error("whatsapp_not_ready");
  }
  const version = process.env.WHATSAPP_API_VERSION || "v26.0";
  const to = args.contact.phone.replace(/\D/g, "");

  let payload: any;
  let storedText = "";
  if (args.rule.actionType === "reply_template") {
    if (!args.rule.templateName) throw new Error("template_missing");
    payload = {
      messaging_product: "whatsapp",
      to,
      type: "template",
      template: {
        name: args.rule.templateName,
        language: { code: args.rule.templateLanguage || "en_US" },
      },
    };
    storedText = `[Template: ${args.rule.templateName}]`;
  } else {
    const text = personalize(args.rule.replyText || "", args.contact).trim();
    if (!text) throw new Error("reply_text_missing");
    const buttons = (args.rule.buttons || []).map((b) => String(b).trim().slice(0, 20)).filter(Boolean).slice(0, 3);
    if (buttons.length) {
      // Interactive reply buttons are non-template messages: allowed only inside
      // the customer service window, which an inbound message always opens.
      payload = {
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to,
        type: "interactive",
        interactive: {
          type: "button",
          body: { text: text.slice(0, 1024) },
          action: {
            buttons: buttons.map((title, i) => ({
              type: "reply",
              reply: { id: `rule_${args.rule.id}_${i}`.slice(0, 256), title },
            })),
          },
        },
      };
      storedText = `${text.slice(0, 1024)}\n[Buttons: ${buttons.join(" | ")}]`;
    } else {
      payload = {
        messaging_product: "whatsapp",
        to,
        type: "text",
        text: { preview_url: false, body: text },
      };
      storedText = text;
    }
  }

  const res = await fetch(
    `https://graph.facebook.com/${version}/${encodeURIComponent(args.owner.phone_number_id)}/messages`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      cache: "no-store",
    }
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error?.message || "Meta rejected the automated reply.");
  }
  return { waMessageId: data?.messages?.[0]?.id || null, storedText };
}

/** No keyword rule matched: let the AI chatbot answer, when the customer turned it on. */
async function aiFallbackReply(args: { db: Firestore; owner: AppUser; contact: Contact; conversationId: string; inboundText: string }) {
  const token = whatsappApiToken(args.owner);
  if (!token || !args.owner.phone_number_id || args.owner.wa_registered === false) return { matched: 0, sent: 0, blocked: "whatsapp_not_ready" };
  const ai = await aiChatbotReply(args.db, args.owner.email, args.owner.company_name || args.owner.name || "", args.inboundText, fetch, () => reserveAiReply(args.db, args.owner.email, "wa:" + args.conversationId));
  if (!ai.text) return { matched: 0, sent: 0, blocked: ai.blocked };
  const version = process.env.WHATSAPP_API_VERSION || "v26.0";
  const res = await fetch(`https://graph.facebook.com/${version}/${encodeURIComponent(args.owner.phone_number_id)}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", to: args.contact.phone.replace(/\D/g, ""), type: "text", text: { preview_url: false, body: ai.text } }),
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error?.message || "Meta rejected the AI reply.");
  await addMessage(args.db, args.owner.email, args.conversationId, "user", ai.text, data?.messages?.[0]?.id || null);
  return { matched: 0, sent: 1, ai: true };
}

export async function runInboundAutomations(args: {
  db: Firestore;
  owner: AppUser;
  contact: Contact;
  conversationId: string;
  inboundText: string;
  /** True when the customer tapped one of our quick-reply buttons. */
  isButtonReply?: boolean;
}) {
  if (!accessState(args.owner).active) return { matched: 0, sent: 0, blocked: "access_expired" };
  if (args.contact.doNotMessage === true) return { matched: 0, sent: 0, blocked: "do_not_message" };

  const rules = await listEnabledAutomationRules(args.db, args.owner.email);
  const rule = matchAutomationRule(rules, args.inboundText);
  if (!rule) return aiFallbackReply(args);

  // One automatic reply at most every ten minutes for each owner/conversation.
  // The reservation is atomic across concurrent Vercel instances. When Meta's
  // result is uncertain, retain the window instead of risking duplicate sends.
  const now = Date.now(), coolDownMs = 10 * 60 * 1000;
  const throttleId = createHash("sha256")
    .update(args.owner.email + "\0" + args.conversationId)
    .digest("hex");
  const throttleRef = args.db.collection("automation_reply_windows").doc(throttleId);
  // A tapped button is an explicit next step in a flow the bot itself offered,
  // so it skips the free-text cooldown (webhook retries are already de-duplicated).
  const acquired = args.isButtonReply === true ? true : await args.db.runTransaction(async tx => {
    const previous = await tx.get(throttleRef);
    const last = Number(previous.data()?.lastReplyAttemptAt || 0);
    if (last > 0 && last <= now && now - last < coolDownMs) return false;
    tx.set(throttleRef, {
      userId: args.owner.email,
      conversationId: args.conversationId,
      lastReplyAttemptAt: now,
      ruleId: rule.id,
      updatedAt: new Date(now).toISOString(),
    });
    return true;
  });
  if (!acquired) return { matched: 1, sent: 0, blocked: "cooldown" };

  if (rule.addTags.length) {
    const tags = Array.from(new Set([...(args.contact.tags || []), ...rule.addTags])).slice(0, 25);
    await updateContactForUser(args.db, args.owner.email, args.contact.id, { tags });
  }

  const reply = await sendRuleReply({ owner: args.owner, contact: args.contact, rule });
  await addMessage(
    args.db,
    args.owner.email,
    args.conversationId,
    "user",
    reply.storedText,
    reply.waMessageId
  );
  await markAutomationRun(args.db, rule);

  return { matched: 1, sent: 1, ruleId: rule.id, triggerType: rule.triggerType };
}
