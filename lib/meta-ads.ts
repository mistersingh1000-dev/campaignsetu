import type { AdConnection, AdDraftInput, AdPage } from "./ad-maker";
import { REQUIRED_AD_PERMISSIONS } from "./ad-maker";

/** Marketing API calls made with the customer's own token and ad account. */

export class MetaAdError extends Error {
  constructor(message: string, public code = 0, public subcode = 0) {
    super(message);
    this.name = "MetaAdError";
  }
}

const HELP: Record<number, string> = {
  190: "Meta token expire ya galat hai. Connections me naya token daalein.",
  1885183: "Aapka Meta app abhi Development mode me hai. App ko Publish (Live) karein, phir dobara try karein.",
  1885272: "Budget Meta ke minimum se kam hai. Budget badhayein.",
  2446880: "Page se juda WhatsApp number disconnect ho gaya hai. Page settings me WhatsApp dobara jodein.",
  1713092: "Is ad account par ad banane ki permission nahi hai. System user ko ad account par Full control dein.",
  1815694: "Is ad account par ad banane ki permission nahi hai. System user ko ad account par Full control dein.",
  294: "Token me ads_management permission nahi hai. Naya token banate waqt ise tick karein.",
  10: "Meta ne permission nahi di. Token ki permissions aur system user ke assets check karein.",
  200: "Meta ne permission nahi di. System user ko Page aur ad account dono par Full control dein.",
  17: "Meta ki limit abhi poori ho gayi hai. 15-20 minute baad try karein.",
};

export function explainMetaError(error: any): MetaAdError {
  const code = Number(error?.code) || 0;
  const subcode = Number(error?.error_subcode) || 0;
  const detail = String(error?.error_user_msg || error?.message || "").slice(0, 400);
  const help = HELP[subcode] || HELP[code];
  const text = help ? (detail ? `${help} (Meta: ${detail})` : help) : detail || "Meta ne request reject kar di. Thodi der baad try karein.";
  return new MetaAdError(text, code, subcode);
}

const base = () => `https://graph.facebook.com/${process.env.WHATSAPP_API_VERSION || "v26.0"}`;

export type Graph = (path: string, options?: { method?: "GET" | "POST" | "DELETE"; body?: Record<string, unknown>; token?: string }) => Promise<any>;

export function graphClient(token: string, request: typeof fetch = fetch): Graph {
  return async (path, options = {}) => {
    const response = await request(`${base()}/${path}`, {
      method: options.method || "GET",
      headers: { Authorization: `Bearer ${options.token || token}`, ...(options.body ? { "Content-Type": "application/json" } : {}) },
      ...(options.body ? { body: JSON.stringify(options.body) } : {}),
      cache: "no-store",
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data?.error) throw explainMetaError(data?.error);
    return data;
  };
}

// Currencies that Meta counts in whole units instead of hundredths.
const WHOLE_UNIT = new Set(["CLP", "COP", "CRC", "HUF", "ISK", "IDR", "JPY", "KRW", "PYG", "TWD", "VND"]);
export const minorUnits = (currency: string) => (WHOLE_UNIT.has(currency) ? 1 : 100);

export const cleanAccountId = (value: unknown) => String(value || "").trim().replace(/^act[_=]/i, "");

async function optional<T>(work: Promise<T>): Promise<T | null> {
  try {
    return await work;
  } catch {
    return null;
  }
}

async function permissions(graph: Graph): Promise<Set<string>> {
  const data = await graph("me/permissions?limit=200");
  return new Set((data.data || []).filter((p: any) => p.status === "granted").map((p: any) => String(p.permission)));
}

/** Reads the live state of the ad account and its Pages. Throws when the token or account is rejected. */
export async function readAdAccount(graph: Graph, accountId: string): Promise<Omit<AdConnection, "pages"> & { pages: Omit<AdPage, "leadsInCrm">[] }> {
  const account = await graph(`act_${accountId}?fields=id,name,account_status,currency,min_daily_budget,funding_source`);
  const [granted, listed] = await Promise.all([
    optional(permissions(graph)),
    graph("me/accounts?fields=id,name,instagram_business_account{id,username}&limit=100"),
  ]);
  const currency = String(account.currency || "INR");
  const pages = await Promise.all(
    (listed.data || []).filter((p: any) => /^\d+$/.test(String(p?.id || ""))).slice(0, 25).map(async (p: any) => {
      // These fields are not returned for every Page or token; unknown stays null.
      const [wa, terms] = await Promise.all([
        optional(graph(`${p.id}?fields=has_whatsapp_number`)),
        optional(graph(`${p.id}?fields=leadgen_tos_accepted`)),
      ]);
      return {
        id: String(p.id),
        name: String(p.name || "Facebook Page").slice(0, 200),
        instagramId: p.instagram_business_account?.id ? String(p.instagram_business_account.id) : null,
        instagramUsername: p.instagram_business_account?.username ? String(p.instagram_business_account.username) : null,
        whatsappLinked: typeof wa?.has_whatsapp_number === "boolean" ? wa.has_whatsapp_number : null,
        leadTermsAccepted: typeof terms?.leadgen_tos_accepted === "boolean" ? terms.leadgen_tos_accepted : null,
      };
    })
  );
  return {
    connected: true,
    tokenValid: true,
    accountId,
    accountName: String(account.name || `Ad account ${accountId}`).slice(0, 200),
    accountStatus: Number(account.account_status) || 0,
    currency,
    minDailyBudget: Number(account.min_daily_budget) > 0 ? Math.ceil(Number(account.min_daily_budget) / minorUnits(currency)) : null,
    hasPayment: Boolean(account.funding_source),
    missingPermissions: granted ? REQUIRED_AD_PERMISSIONS.filter((p) => !granted.has(p)) : [],
    pages,
  };
}

export async function searchLocations(graph: Graph, query: string) {
  const params = new URLSearchParams({ type: "adgeolocation", q: query, location_types: JSON.stringify(["city", "region"]), country_code: "IN", limit: "12" });
  const data = await graph(`search?${params}`);
  return (data.data || [])
    .filter((l: any) => ["city", "region"].includes(l?.type) && l?.key)
    .map((l: any) => ({ key: String(l.key), name: String(l.name || ""), type: l.type as "city" | "region", region: l.region ? String(l.region) : undefined }));
}

const SPECIAL: Record<string, string> = { credit: "FINANCIAL_PRODUCTS_SERVICES", employment: "EMPLOYMENT", housing: "HOUSING" };

export function campaignPayload(d: AdDraftInput, name: string) {
  const special = SPECIAL[d.special];
  return {
    name,
    objective: d.goal === "leads" ? "OUTCOME_LEADS" : "OUTCOME_ENGAGEMENT",
    buying_type: "AUCTION",
    special_ad_categories: special ? [special] : [],
    ...(special ? { special_ad_category_country: ["IN"] } : {}),
    // Budget lives on the ad set, so Meta needs this flag from v24.0.
    is_adset_budget_sharing_enabled: false,
    status: "PAUSED",
  };
}

export function targeting(d: AdDraftInput) {
  const cities = d.locations.filter((l) => l.type === "city").map((l) => ({ key: l.key, radius: l.radiusKm || 25, distance_unit: "kilometer" }));
  const regions = d.locations.filter((l) => l.type === "region").map((l) => ({ key: l.key }));
  const countries = d.locations.filter((l) => l.type === "country").map((l) => l.key);
  return {
    geo_locations: { ...(cities.length ? { cities } : {}), ...(regions.length ? { regions } : {}), ...(countries.length ? { countries } : {}) },
    // Only the places the customer picked, never Messenger, Threads or partner apps.
    publisher_platforms: d.platforms,
    age_min: d.ageMin,
    age_max: d.ageMax,
    ...(d.gender === "all" ? {} : { genders: [d.gender === "male" ? 1 : 2] }),
    // Keep the customer's chosen age and area as real limits, not suggestions.
    targeting_automation: { advantage_audience: 0 },
  };
}

export const endTime = (days: number, now: number) => new Date(now + days * 86400000).toISOString();

export function adSetPayload(d: AdDraftInput, name: string, campaignId: string, currency: string, now: number) {
  const goal = {
    whatsapp: { destination_type: "WHATSAPP", optimization_goal: "CONVERSATIONS", promoted_object: { page_id: d.pageId } },
    leads: { destination_type: "ON_AD", optimization_goal: "LEAD_GENERATION", promoted_object: { page_id: d.pageId } },
    engagement: { destination_type: "ON_POST", optimization_goal: "POST_ENGAGEMENT" },
  }[d.goal || "engagement"];
  return {
    name,
    campaign_id: campaignId,
    ...goal,
    billing_event: "IMPRESSIONS",
    bid_strategy: "LOWEST_COST_WITHOUT_CAP",
    daily_budget: Math.round(d.dailyBudget * minorUnits(currency)),
    end_time: endTime(d.days, now),
    targeting: targeting(d),
    status: "ACTIVE", // The campaign stays paused, so nothing runs or spends yet.
  };
}

export function leadFormPayload(d: AdDraftInput, name: string) {
  return {
    name,
    questions: [
      { type: "FULL_NAME", key: "full_name" },
      { type: "PHONE", key: "phone_number" },
      ...(d.askEmail ? [{ type: "EMAIL", key: "email" }] : []),
      ...(d.askCity ? [{ type: "CITY", key: "city" }] : []),
      ...(d.question ? [{ type: "CUSTOM", key: "question_1", label: d.question }] : []),
    ],
    privacy_policy: { url: d.privacyUrl, link_text: "Privacy policy" },
    follow_up_action_url: `https://www.facebook.com/${d.pageId}`,
    block_display_for_non_targeted_viewer: true,
  };
}

export function creativePayload(d: AdDraftInput, name: string, imageHash: string, instagramId: string | null, formId: string | null) {
  const identity = { page_id: d.pageId, ...(instagramId && d.platforms.includes("instagram") ? { instagram_user_id: instagramId } : {}) };
  if (d.goal === "engagement") {
    return { name, object_story_spec: { ...identity, photo_data: { image_hash: imageHash, caption: d.text } } };
  }
  const whatsapp = d.goal === "whatsapp";
  return {
    name,
    object_story_spec: {
      ...identity,
      link_data: {
        image_hash: imageHash,
        message: d.text,
        name: d.headline,
        link: whatsapp ? "https://api.whatsapp.com/send" : "https://fb.me/",
        call_to_action: whatsapp
          ? { type: "WHATSAPP_MESSAGE", value: { app_destination: "WHATSAPP" } }
          : { type: "SIGN_UP", value: { lead_gen_form_id: formId } },
      },
    },
  };
}

export type PublishedAd = { campaignId: string; adSetId: string; creativeId: string; adId: string; formId: string | null };

/**
 * Creates campaign, ad set, form, creative and ad. The campaign is PAUSED, so
 * no money is spent until the customer presses start. If a step fails, the
 * half-made campaign is deleted so a retry never leaves duplicates.
 */
export async function createAdOnMeta(
  graph: Graph,
  accountId: string,
  currency: string,
  d: AdDraftInput,
  image: string,
  instagramId: string | null,
  label: string,
  now = Date.now()
): Promise<PublishedAd> {
  const account = `act_${accountId}`;
  const idOf = (data: any) => {
    const id = String(data?.id || "");
    if (!/^\d+$/.test(id)) throw new MetaAdError("Meta ne adhura jawab diya. Dobara try karein.");
    return id;
  };
  const uploaded = await graph(`${account}/adimages`, { method: "POST", body: { bytes: image } });
  const hash = (Object.values(uploaded?.images || {})[0] as any)?.hash;
  if (!hash) throw new MetaAdError("Photo Meta par upload nahi hui. Dusri photo try karein.");

  let formId: string | null = null;
  if (d.goal === "leads") {
    const page = await graph(`${d.pageId}?fields=access_token`);
    if (!page?.access_token) throw new MetaAdError("Is Page ka access nahi mila. System user ko Page par Full control dein.");
    formId = idOf(await graph(`${d.pageId}/leadgen_forms`, { method: "POST", token: page.access_token, body: leadFormPayload(d, `${label} form ${now}`) }));
  }

  const campaignId = idOf(await graph(`${account}/campaigns`, { method: "POST", body: campaignPayload(d, label) }));
  try {
    const adSetId = idOf(await graph(`${account}/adsets`, { method: "POST", body: adSetPayload(d, `${label} audience`, campaignId, currency, now) }));
    const creativeId = idOf(await graph(`${account}/adcreatives`, { method: "POST", body: creativePayload(d, `${label} creative`, hash, instagramId, formId) }));
    const adId = idOf(await graph(`${account}/ads`, { method: "POST", body: { name: label, adset_id: adSetId, creative: { creative_id: creativeId }, status: "ACTIVE" } }));
    return { campaignId, adSetId, creativeId, adId, formId };
  } catch (error) {
    await optional(graph(campaignId, { method: "DELETE" }));
    throw error;
  }
}

/** First start counts the chosen days from now, not from when the ad was built. */
export async function startAd(graph: Graph, ids: PublishedAd, days: number, firstStart: boolean, now = Date.now()) {
  if (firstStart) await graph(ids.adSetId, { method: "POST", body: { end_time: endTime(days, now) } });
  await graph(ids.campaignId, { method: "POST", body: { status: "ACTIVE" } });
}

export const pauseAd = (graph: Graph, ids: PublishedAd) => graph(ids.campaignId, { method: "POST", body: { status: "PAUSED" } });

const RESULT_ACTIONS: Record<string, string[]> = {
  whatsapp: ["onsite_conversion.messaging_conversation_started_7d"],
  leads: ["lead", "onsite_conversion.lead_grouped"],
  engagement: ["post_engagement"],
};

const REVIEW: Record<string, string> = {
  PENDING_REVIEW: "Meta review kar raha hai",
  IN_PROCESS: "Meta taiyar kar raha hai",
  DISAPPROVED: "Meta ne reject kiya",
  WITH_ISSUES: "Problem hai",
  PENDING_BILLING_INFO: "Payment method chahiye",
  ACTIVE: "Chal raha hai",
  CAMPAIGN_PAUSED: "Ruka hua",
  ADSET_PAUSED: "Ruka hua",
  PAUSED: "Ruka hua",
  DELETED: "Meta par delete ho gaya",
  ARCHIVED: "Meta par band ho gaya",
};

export async function readAdResults(graph: Graph, goal: string, ids: PublishedAd) {
  const [ad, insights] = await Promise.all([
    graph(`${ids.adId}?fields=effective_status,ad_review_feedback,issues_info`),
    graph(`${ids.campaignId}/insights?fields=spend,impressions,reach,actions&date_preset=maximum`),
  ]);
  const row = insights?.data?.[0] || {};
  const wanted = RESULT_ACTIONS[goal] || [];
  // The first matching type wins: Meta reports the same lead under several names.
  const action = wanted.map((t) => (row.actions || []).find((a: any) => a.action_type === t)).find(Boolean);
  const results = Number(action?.value) || 0;
  const spend = Number(row.spend) || 0;
  const status = String(ad.effective_status || "");
  const feedback = Object.values(ad.ad_review_feedback?.global || {}).map(String).join(" ");
  const issue = String(ad.issues_info?.[0]?.error_summary || "");
  return {
    status,
    statusLabel: REVIEW[status] || status,
    reason: (feedback || issue).slice(0, 500) || null,
    spend,
    reach: Number(row.reach) || 0,
    results,
    costPerResult: results ? spend / results : null,
  };
}
