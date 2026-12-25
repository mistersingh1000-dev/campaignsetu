import { AdStoreError } from "./ad-store";
import { BUSINESS_NAME_MAX, cleanPhone, cleanWebsite, type Avoid, type GoogleAccount, type GoogleAdInput, type GoogleChannel } from "./google-ad-maker";

/** Google Ads API calls made with the customer's own Google sign-in. */

const base = () => `https://googleads.googleapis.com/${process.env.GOOGLE_ADS_API_VERSION || "v26"}`;

export class GoogleAdsError extends AdStoreError {
  constructor(message: string, public code = "") {
    super(message, 502);
    this.name = "GoogleAdsError";
  }
}

const HELP: Record<string, string> = {
  CLOUD_PROJECT_NOT_APPROVED_FOR_PRODUCTION: "Google ne abhi hamari site ko asli ad accounts chalane ki manzoori (Explorer access) nahi di hai. Manzoori milte hi ye chalu ho jayega.",
  MISSING_TOS: "Site owner ko Google Ads API ke terms accept karne hain.",
  PROJECT_DISABLED: "Google Ads API hamari site ke Google project me band hai. Site owner se baat karein.",
  NOT_ADS_USER: "Is Google email par koi Google Ads account nahi hai. Pehle ads.google.com par account banayein, ya sahi email se sign in karein.",
  USER_PERMISSION_DENIED: "Is Google email ko is ad account ki permission nahi hai.",
  ACTION_NOT_PERMITTED: "Is Google email ko ad banane ki permission nahi hai. Google Ads me Standard ya Admin access chahiye.",
  CUSTOMER_NOT_ENABLED: "Ye Google Ads account chalu nahi hai. ads.google.com par setup poora karein.",
  ACTION_NOT_PERMITTED_FOR_SUSPENDED_ACCOUNT: "Google ne ye ad account suspend kiya hua hai. ads.google.com par wajah dekhein.",
  BUDGET_BELOW_PER_DAY_MINIMUM: "Budget Google ke minimum se kam hai. Budget badhayein.",
  RESOURCE_EXHAUSTED: "Google ki aaj ki limit poori ho gayi hai. Thodi der baad ya kal try karein.",
};

export function explainGoogleError(status: number, body: any): GoogleAdsError {
  const error = (Array.isArray(body) ? body[0] : body)?.error;
  const failures: any[] = (error?.details || []).flatMap((d: any) => d?.errors || []);
  const first = failures[0];
  const code = String(Object.values(first?.errorCode || {})[0] || error?.status || "");
  if (status === 429) return new GoogleAdsError(HELP.RESOURCE_EXHAUSTED, "RESOURCE_EXHAUSTED");
  if (HELP[code]) return new GoogleAdsError(HELP[code], code);
  const detail = [...new Set(failures.slice(0, 3).map((f) => {
    const topics = (f?.details?.policyFindingDetails?.policyTopicEntries || []).map((t: any) => t.topic).join(", ");
    const cause = topics || f?.trigger?.stringValue;
    return `${f?.message || ""}${cause ? ` (${cause})` : ""}`;
  }))].filter(Boolean).join(" ") || String(error?.message || "");
  return new GoogleAdsError(detail ? `Google ne mana kiya: ${detail.slice(0, 500)}` : "Google ne request reject kar di. Thodi der baad try karein.", code);
}

export type GoogleApi = (path: string, body?: unknown) => Promise<any>;

/** loginId is the manager account, needed only when access comes through a manager. */
export function googleAdsClient(token: string, loginId: string | null = null, request: typeof fetch = fetch): GoogleApi {
  return async (path, body) => {
    const response = await request(`${base()}/${path}`, {
      method: body === undefined ? "GET" : "POST",
      headers: { Authorization: `Bearer ${token}`, ...(loginId ? { "login-customer-id": loginId } : {}), ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      cache: "no-store",
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw explainGoogleError(response.status, data);
    return data;
  };
}

export const search = async (api: GoogleApi, customerId: string, query: string): Promise<any[]> => (await api(`customers/${customerId}/googleAds:search`, { query })).results || [];

const account = (c: any, loginId: string | null): GoogleAccount => ({
  id: String(c.id), name: String(c.descriptiveName || `Google Ads ${c.id}`).slice(0, 200), currency: String(c.currencyCode || "INR"),
  timeZone: String(c.timeZone || "Asia/Kolkata"), loginId, test: c.testAccount === true,
});

/** Every active ad account this Google sign-in can use, directly or through a manager account. */
export async function readGoogleAccounts(token: string, request: typeof fetch = fetch): Promise<{ accounts: GoogleAccount[]; problem: string | null }> {
  const listed = await googleAdsClient(token, null, request)("customers:listAccessibleCustomers");
  const ids: string[] = (listed.resourceNames || []).map((n: string) => String(n).split("/")[1]).filter((id: string) => /^\d+$/.test(id)).slice(0, 20);
  if (!ids.length) return { accounts: [], problem: HELP.NOT_ADS_USER };
  const errors: GoogleAdsError[] = [];
  const groups = await Promise.all(ids.map(async (id) => {
    try {
      const [row] = await search(googleAdsClient(token, null, request), id, "SELECT customer.id, customer.descriptive_name, customer.currency_code, customer.time_zone, customer.manager, customer.test_account, customer.status FROM customer LIMIT 1");
      if (!row) return [];
      if (!row.customer.manager) return row.customer.status && row.customer.status !== "ENABLED" ? [] : [account(row.customer, null)];
      const clients = await search(googleAdsClient(token, id, request), id, "SELECT customer_client.id, customer_client.descriptive_name, customer_client.currency_code, customer_client.time_zone, customer_client.test_account FROM customer_client WHERE customer_client.manager = FALSE AND customer_client.status = 'ENABLED' LIMIT 100");
      return clients.map((r) => account(r.customerClient, id));
    } catch (error) {
      // One closed account must not hide the others.
      if (!(error instanceof GoogleAdsError)) throw error;
      errors.push(error);
      return [];
    }
  }));
  const accounts: GoogleAccount[] = [];
  // Direct access first, so a manager login is used only where it is the only way in.
  for (const a of groups.flat().sort((x, y) => Number(Boolean(x.loginId)) - Number(Boolean(y.loginId)))) if (!accounts.some((b) => b.id === a.id)) accounts.push(a);
  return { accounts, problem: accounts.length ? null : errors[0]?.message || "Koi chalu Google Ads account nahi mila. ads.google.com par account ka setup poora karein." };
}

async function optional<T>(work: Promise<T>): Promise<T | null> {
  return work.catch(() => null);
}

export async function readAccountDetails(api: GoogleApi, a: GoogleAccount): Promise<{ hasPayment: boolean | null; youtubeMinimum: number | null }> {
  const [billing, currency] = await Promise.all([
    optional(search(api, a.id, "SELECT billing_setup.status FROM billing_setup WHERE billing_setup.status = 'APPROVED' LIMIT 1")),
    /^[A-Z]{3}$/.test(a.currency) ? optional(search(api, a.id, `SELECT currency_constant.code, currency_constant.demand_gen_info.minimum_budget_per_day_micros FROM currency_constant WHERE currency_constant.code = '${a.currency}'`)) : null,
  ]);
  const micros = Number(currency?.[0]?.currencyConstant?.demandGenInfo?.minimumBudgetPerDayMicros);
  return { hasPayment: billing ? billing.length > 0 : null, youtubeMinimum: micros > 0 ? Math.ceil(micros / 1e6) : null };
}

const PLACE: Record<string, string> = { City: "Sheher", State: "State", Province: "State", District: "Zila", "Postal Code": "Pin code", Neighborhood: "Ilaka", "Union Territory": "State", Country: "Desh" };

export async function searchGoogleLocations(api: GoogleApi, query: string) {
  const data = await api("geoTargetConstants:suggest", { locale: "en", countryCode: "IN", locationNames: { names: [query] } });
  return (data.geoTargetConstantSuggestions || []).map((s: any) => s.geoTargetConstant).filter((g: any) => g?.status === "ENABLED" && g.id).slice(0, 12).map((g: any) => ({
    id: String(g.id), name: String(g.name || ""),
    detail: [PLACE[g.targetType] || g.targetType, String(g.canonicalName || "").split(",").slice(1, -1).join(", ")].filter(Boolean).join(" · "),
  }));
}

const AVOID: Record<Avoid, string[]> = {
  jobs: ["job", "jobs", "vacancy", "salary", "naukri", "hiring"],
  free: ["free", "muft"],
  learn: ["course", "training", "tutorial", "how to"],
};

/** The last day in the ad account's own time zone. Today counts as day one, so the total is never more than budget x days. */
export function endDate(days: number, timeZone: string, now: number): string {
  const [y, m, d] = localDate(timeZone, now).split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days - 1)).toISOString().slice(0, 10);
}
export const localDate = (timeZone: string, now: number) => new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
const endOfDay = (date: string) => `${date} 23:59:59`;

/** All parts of the ad as one request: Google creates everything or nothing. The campaign is PAUSED. */
export function mutateOperations(channel: GoogleChannel, d: GoogleAdInput, a: GoogleAccount, label: string, logo: string | null, now: number) {
  const name = (type: string, id: number) => `customers/${a.id}/${type}/-${id}`;
  const budget = name("campaignBudgets", 1), campaign = name("campaigns", 2), adGroup = name("adGroups", 3);
  // Campaign names must be unique in an account.
  const unique = `${label} ${new Date(now).toISOString().slice(0, 19).replace("T", " ")}`;
  const youtube = channel === "youtube";
  const ops: any[] = [
    { campaignBudgetOperation: { create: { resourceName: budget, name: unique, amountMicros: String(d.dailyBudget * 1e6), deliveryMethod: "STANDARD", explicitlyShared: false } } },
    {
      campaignOperation: {
        create: {
          resourceName: campaign, name: unique, status: "PAUSED", campaignBudget: budget, targetSpend: {},
          containsEuPoliticalAdvertising: "DOES_NOT_CONTAIN_EU_POLITICAL_ADVERTISING",
          endDateTime: endOfDay(endDate(d.days, a.timeZone, now)),
          ...(youtube
            ? { advertisingChannelType: "DEMAND_GEN", demandGenCampaignSettings: { upgradedTargeting: true } }
            : {
                advertisingChannelType: "SEARCH",
                networkSettings: { targetGoogleSearch: true, targetSearchNetwork: false, targetContentNetwork: false, targetPartnerSearchNetwork: false },
                // People who are in the area, not people who only searched about it.
                geoTargetTypeSetting: { positiveGeoTargetType: "PRESENCE" },
              }),
        },
      },
    },
  ];
  const places = d.locations.map((l) => ({ geoTargetConstant: `geoTargetConstants/${l.id}` }));
  const finalUrls = [cleanWebsite(d.website)];
  const text = (t: string) => ({ text: t });
  if (!youtube) {
    for (const location of places) ops.push({ campaignCriterionOperation: { create: { campaign, location } } });
    for (const word of d.avoid.flatMap((k) => AVOID[k])) ops.push({ campaignCriterionOperation: { create: { campaign, negative: true, keyword: { text: word, matchType: word.includes(" ") ? "PHRASE" : "BROAD" } } } });
    ops.push({ adGroupOperation: { create: { resourceName: adGroup, name: label, campaign, status: "ENABLED", type: "SEARCH_STANDARD" } } });
    for (const keyword of d.keywords) ops.push({ adGroupCriterionOperation: { create: { adGroup, status: "ENABLED", keyword: { text: keyword, matchType: "PHRASE" } } } });
    ops.push({ adGroupAdOperation: { create: { adGroup, status: "ENABLED", ad: { finalUrls, responsiveSearchAd: { headlines: d.headlines.map(text), descriptions: d.descriptions.map(text) } } } } });
    const phone = cleanPhone(d.phone);
    if (phone) {
      const asset = name("assets", 4);
      ops.push({ assetOperation: { create: { resourceName: asset, callAsset: { countryCode: "IN", phoneNumber: phone } } } });
      ops.push({ campaignAssetOperation: { create: { campaign, asset, fieldType: "CALL" } } });
    }
    return ops;
  }
  const on = (p: GoogleAdInput["placements"][number]) => d.placements.includes(p);
  ops.push({
    adGroupOperation: {
      create: {
        resourceName: adGroup, name: label, campaign, status: "ENABLED",
        demandGenAdGroupSettings: { channelControls: { selectedChannels: { youtubeInStream: on("in_stream"), youtubeInFeed: on("in_feed"), youtubeShorts: on("shorts"), discover: false, gmail: false, display: false, maps: false } } },
      },
    },
  });
  for (const location of places) ops.push({ adGroupCriterionOperation: { create: { adGroup, location } } });
  for (const age of d.ages) ops.push({ adGroupCriterionOperation: { create: { adGroup, ageRange: { type: `AGE_RANGE_${age}` } } } });
  const video = name("assets", 4), logoAsset = name("assets", 5), button = name("assets", 6);
  ops.push(
    { assetOperation: { create: { resourceName: video, name: `${unique} video`, youtubeVideoAsset: { youtubeVideoId: d.videoId } } } },
    { assetOperation: { create: { resourceName: logoAsset, name: `${unique} logo`, imageAsset: { data: logo } } } },
    { assetOperation: { create: { resourceName: button, name: `${unique} button`, callToActionAsset: { callToAction: d.cta } } } },
    {
      adGroupAdOperation: {
        create: {
          adGroup, status: "ENABLED",
          // Google would otherwise write its own text over the customer's video.
          adGroupAdAssetAutomationSettings: [{ assetAutomationType: "OVERLAY_TEXT_ON_VIDEOS", assetAutomationStatus: "OPTED_OUT" }],
          ad: {
            name: label, finalUrls,
            demandGenVideoResponsiveAd: {
              businessName: text(d.businessName.trim().slice(0, BUSINESS_NAME_MAX)), videos: [{ asset: video }], logoImages: [{ asset: logoAsset }], callToActions: [{ asset: button }],
              headlines: d.headlines.map(text), longHeadlines: [text(d.longHeadline.trim())], descriptions: d.descriptions.map(text),
            },
          },
        },
      },
    }
  );
  return ops;
}

/** Returns the new campaign's resource name. */
export async function createOnGoogle(api: GoogleApi, channel: GoogleChannel, d: GoogleAdInput, a: GoogleAccount, label: string, logo: string | null, now: number): Promise<string> {
  const data = await api(`customers/${a.id}/googleAds:mutate`, { mutateOperations: mutateOperations(channel, d, a, label, logo, now) });
  const campaign = (data.mutateOperationResponses || []).map((r: any) => r?.campaignResult?.resourceName).find(Boolean);
  if (!/^customers\/\d+\/campaigns\/\d+$/.test(String(campaign))) throw new GoogleAdsError("Google ne adhura jawab diya. Google Ads me dekhein ki ad bana hai ya nahi.");
  return campaign;
}

export async function setCampaign(api: GoogleApi, customerId: string, campaign: string, status: "ENABLED" | "PAUSED", newEndDate?: string) {
  await api(`customers/${customerId}/googleAds:mutate`, {
    mutateOperations: [{ campaignOperation: { update: { resourceName: campaign, status, ...(newEndDate ? { endDateTime: endOfDay(newEndDate) } : {}) }, updateMask: newEndDate ? "status,endDateTime" : "status" } }],
  });
}

const STATUS_LABEL: Record<string, string> = {
  ELIGIBLE: "Chal raha hai", LEARNING: "Chal raha hai, Google seekh raha hai", LIMITED: "Kam chal raha hai", PAUSED: "Ruka hua", PENDING: "Shuru hone wala hai",
  ENDED: "Poora ho gaya", REMOVED: "Google Ads me delete ho gaya", NOT_ELIGIBLE: "Abhi nahi chal raha", MISCONFIGURED: "Setting me problem hai",
};
const REASON: Record<string, string> = {
  HAS_ADS_DISAPPROVED: "Google ne ad reject kiya.", HAS_ADS_LIMITED_BY_POLICY: "Google ki policy ki wajah se ad kam dikh raha hai.", MOST_ADS_UNDER_REVIEW: "Google ad ka review kar raha hai.",
  BUDGET_CONSTRAINED: "Budget kam hai, isliye ad kam dikh raha hai.", SEARCH_VOLUME_LIMITED: "Ye shabd bahut kam log search karte hain. Naye ad me zyada shabd chunein.", KEYWORDS_PAUSED: "Saare keywords ruke hue hain.",
};

export async function readGoogleResults(api: GoogleApi, customerId: string, campaign: string) {
  const id = campaign.split("/").pop();
  const [[row], ads] = await Promise.all([
    search(api, customerId, `SELECT campaign.status, campaign.primary_status, campaign.primary_status_reasons, metrics.impressions, metrics.clicks, metrics.cost_micros FROM campaign WHERE campaign.id = ${id}`),
    optional(search(api, customerId, `SELECT ad_group_ad.policy_summary.approval_status, ad_group_ad.policy_summary.policy_topic_entries FROM ad_group_ad WHERE campaign.id = ${id}`)),
  ]);
  if (!row) throw new GoogleAdsError("Ye campaign Google Ads me nahi mila.");
  const policy = ads?.map((r) => r.adGroupAd?.policySummary).find((p) => p?.approvalStatus === "DISAPPROVED");
  const topics = (policy?.policyTopicEntries || []).map((t: any) => t.topic).filter(Boolean).join(", ");
  const reasons = (row.campaign.primaryStatusReasons || []).map((r: string) => REASON[r]).filter(Boolean).join(" ");
  const clicks = Number(row.metrics?.clicks) || 0, spend = (Number(row.metrics?.costMicros) || 0) / 1e6;
  const status = row.campaign.status === "REMOVED" ? "REMOVED" : String(row.campaign.primaryStatus || "");
  return {
    statusLabel: STATUS_LABEL[status] || status, reason: [reasons, topics && `Wajah: ${topics}`].filter(Boolean).join(" ").slice(0, 500) || null,
    impressions: Number(row.metrics?.impressions) || 0, clicks, spend, costPerClick: clicks ? spend / clicks : null,
  };
}
