/**
 * Ad Maker rules shared by the browser wizard and the server.
 *
 * The wizard shows these checks turning green while the customer fills the ad,
 * and the publish API runs the same function again, so an ad that is not ready
 * can never reach Meta.
 */

export type AdGoal = "whatsapp" | "leads" | "engagement";
export type AdPlatform = "facebook" | "instagram";
export type AdGender = "all" | "male" | "female";
export type AdSpecial = "none" | "credit" | "employment" | "housing" | "political";
export type AdStep = "goal" | "page" | "creative" | "audience" | "budget" | "review";
export type AdStatus = "draft" | "publishing" | "ready" | "active" | "paused";

export type AdLocation = { key: string; name: string; type: "city" | "region" | "country"; region?: string; radiusKm?: number };

export type AdDraftInput = {
  goal: AdGoal | "";
  /** Where the ad runs. Drafts saved before this question existed have no value. */
  platforms: AdPlatform[];
  pageId: string;
  whatsappConfirmed: boolean;
  text: string;
  headline: string;
  imageWidth: number;
  imageHeight: number;
  locations: AdLocation[];
  ageMin: number;
  ageMax: number;
  gender: AdGender;
  special: AdSpecial | "";
  dailyBudget: number;
  days: number;
  privacyUrl: string;
  askEmail: boolean;
  askCity: boolean;
  question: string;
};

export type AdPage = {
  id: string;
  name: string;
  instagramId: string | null;
  instagramUsername: string | null;
  /** null = Meta did not tell us; the customer confirms it. */
  whatsappLinked: boolean | null;
  leadTermsAccepted: boolean | null;
  leadsInCrm: boolean;
};

export type AdConnection = {
  connected: boolean;
  accountId?: string;
  accountName?: string;
  accountStatus?: number;
  currency?: string;
  minDailyBudget?: number | null;
  hasPayment?: boolean;
  missingPermissions?: string[];
  tokenValid?: boolean;
  pages: AdPage[];
};

export type AdCheck = { id: string; step: AdStep; label: string; ok: boolean; must: boolean; help: string };

export const adSteps: { id: AdStep; label: string }[] = [
  { id: "goal", label: "Maksad" },
  { id: "page", label: "Page" },
  { id: "creative", label: "Photo + text" },
  { id: "audience", label: "Kisko dikhe" },
  { id: "budget", label: "Budget" },
  { id: "review", label: "Check + start" },
];

export const TEXT_MAX = 1000;
export const HEADLINE_MAX = 40;
export const QUESTION_MAX = 80;
export const MAX_LOCATIONS = 10;
// Meta needs more than 24 hours between start and end for a daily budget.
export const MIN_DAYS = 2;
export const MAX_DAYS = 90;
export const MAX_DAILY = 100000;

export const emptyDraft: AdDraftInput = {
  goal: "", platforms: [], pageId: "", whatsappConfirmed: false, text: "", headline: "", imageWidth: 0, imageHeight: 0,
  locations: [], ageMin: 18, ageMax: 65, gender: "all", special: "", dailyBudget: 0, days: 7,
  privacyUrl: "", askEmail: false, askCity: true, question: "",
};

const pick = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T =>
  allowed.includes(value as T) ? (value as T) : fallback;
const whole = (value: unknown, min: number, max: number, fallback: number) => {
  const n = Math.round(Number(value));
  return Number.isFinite(n) && n >= min && n <= max ? n : fallback;
};

/** Ads about credit, jobs or housing must not be narrowed by age or gender. */
export const isRestricted = (special: string) => ["credit", "employment", "housing"].includes(special);

export function cleanAdDraft(input: any): AdDraftInput {
  const d = input && typeof input === "object" ? input : {};
  const special = pick<AdSpecial | "">(d.special, ["", "none", "credit", "employment", "housing", "political"], "");
  const restricted = isRestricted(special);
  let ageMin = whole(d.ageMin, 18, 65, 18);
  let ageMax = whole(d.ageMax, 18, 65, 65);
  if (ageMin > ageMax) [ageMin, ageMax] = [ageMax, ageMin];
  const locations: AdLocation[] = [];
  for (const raw of Array.isArray(d.locations) ? d.locations.slice(0, MAX_LOCATIONS) : []) {
    const type = pick<AdLocation["type"] | "">(raw?.type, ["city", "region", "country"], "");
    const key = String(raw?.key || "").trim();
    const valid = type === "country" ? /^[A-Z]{2}$/.test(key) : /^\d{1,20}$/.test(key);
    if (!type || !valid || locations.some((l) => l.key === key && l.type === type)) continue;
    locations.push({
      key, type, name: String(raw.name || key).slice(0, 100),
      ...(raw.region ? { region: String(raw.region).slice(0, 100) } : {}),
      // Meta accepts a 17-80 km radius around a city.
      ...(type === "city" ? { radiusKm: Math.max(restricted ? 25 : 17, whole(raw.radiusKm, 17, 80, 25)) } : {}),
    });
  }
  return {
    goal: pick<AdGoal | "">(d.goal, ["", "whatsapp", "leads", "engagement"], ""),
    platforms: (["facebook", "instagram"] as const).filter((p) => Array.isArray(d.platforms) && d.platforms.includes(p)),
    pageId: /^\d{5,30}$/.test(String(d.pageId || "")) ? String(d.pageId) : "",
    whatsappConfirmed: d.whatsappConfirmed === true,
    text: String(d.text || "").slice(0, TEXT_MAX),
    headline: String(d.headline || "").replace(/\s+/g, " ").slice(0, HEADLINE_MAX),
    imageWidth: whole(d.imageWidth, 0, 10000, 0),
    imageHeight: whole(d.imageHeight, 0, 10000, 0),
    locations,
    ageMin: restricted ? 18 : ageMin,
    ageMax: restricted ? 65 : ageMax,
    gender: restricted ? "all" : pick<AdGender>(d.gender, ["all", "male", "female"], "all"),
    special,
    dailyBudget: whole(d.dailyBudget, 0, MAX_DAILY, 0),
    days: whole(d.days, MIN_DAYS, MAX_DAYS, 7),
    privacyUrl: String(d.privacyUrl || "").trim().slice(0, 500),
    askEmail: d.askEmail === true,
    askCity: d.askCity === true,
    question: String(d.question || "").replace(/\s+/g, " ").trim().slice(0, QUESTION_MAX),
  };
}

export function isHttpsUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname.includes(".");
  } catch {
    return false;
  }
}

export const REQUIRED_AD_PERMISSIONS = ["ads_management", "pages_show_list", "pages_read_engagement", "pages_manage_ads"];

export function formatMoney(amount: number, currency = "INR") {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);
}

/** Every check for this goal, in the order the customer meets them. */
export function adChecks(d: AdDraftInput, c: AdConnection): AdCheck[] {
  const page = c.pages.find((p) => p.id === d.pageId);
  const currency = c.currency || "INR";
  const minimum = c.minDailyBudget || 0;
  const missing = c.missingPermissions || [];
  const checks: AdCheck[] = [
    { id: "goal", step: "goal", must: true, ok: Boolean(d.goal), label: "Ad ka maksad chuna", help: "WhatsApp message, lead form ya engagement me se ek chunein." },
    { id: "platforms", step: "goal", must: true, ok: Boolean(d.platforms?.length), label: "Facebook ya Instagram chuna", help: "Ad kahan chalana hai: Facebook, Instagram ya dono." },
    { id: "account", step: "page", must: true, ok: c.connected && c.tokenValid !== false, label: "Meta ad account connected", help: c.connected ? "Meta token ab kaam nahi kar raha. Naya token daal kar dobara connect karein." : "Upar \"Connections\" me ad account connect karein." },
    { id: "page", step: "page", must: true, ok: Boolean(page), label: "Facebook Page chuna", help: "Jis Page ke naam se ad chalega use chunein." },
  ];
  if (c.connected) {
    checks.push(
      { id: "account_active", step: "page", must: true, ok: c.accountStatus === 1, label: "Ad account active hai", help: "Meta ne ad account rok rakha hai (disabled ya payment baaki). Ads Manager me account status dekhein." },
      { id: "permissions", step: "page", must: true, ok: missing.length === 0, label: "Token me ads ki permission hai", help: `Token me ye permission nahi hai: ${missing.join(", ")}. Naya token banate waqt inhe tick karein.` },
    );
  }
  if (page && d.platforms?.includes("instagram")) {
    checks.push({
      id: "instagram", step: "page", must: true, ok: Boolean(page.instagramId), label: "Instagram account Page se juda hai",
      help: "Facebook Page → Settings → Linked accounts → Instagram me account jodein, ya pehle step me sirf Facebook chunein.",
    });
  }
  if (d.goal === "whatsapp" && page) {
    checks.push({
      id: "whatsapp", step: "page", must: true,
      ok: page.whatsappLinked === true || (page.whatsappLinked === null && d.whatsappConfirmed),
      label: "Page se WhatsApp number juda hai",
      help: "Facebook Page → Settings → Linked accounts → WhatsApp me apna number jodein.",
    });
  }
  if (d.goal === "leads") {
    if (page) {
      checks.push(
        { id: "lead_terms", step: "page", must: page.leadTermsAccepted === false, ok: page.leadTermsAccepted === true, label: "Meta ke lead form terms accept kiye", help: "facebook.com/ads/leadgen/tos kholein, apna Page chunein aur Accept dabayein." },
        { id: "leads_crm", step: "page", must: true, ok: page.leadsInCrm, label: "Leads CRM me aayengi", help: "\"Leads CRM me jodein\" button dabayein." },
      );
    }
    checks.push({ id: "privacy", step: "page", must: true, ok: isHttpsUrl(d.privacyUrl), label: "Privacy policy link", help: "Meta lead form me privacy policy ka https:// link maangta hai." });
  }
  checks.push(
    { id: "image", step: "creative", must: true, ok: d.imageWidth > 0 && d.imageHeight > 0, label: "Photo lagayi", help: "Phone ki gallery se product ya dukaan ki photo chunein." },
    { id: "image_size", step: "creative", must: false, ok: Math.min(d.imageWidth, d.imageHeight) >= 600, label: "Photo saaf hai (600px se badi)", help: "Chhoti photo ad me dhundhli dikhti hai. Original photo lagayein, screenshot nahi." },
    { id: "text", step: "creative", must: true, ok: d.text.trim().length >= 20, label: "Ad ka text likha", help: "Kam se kam 20 akshar: kya bech rahe hain, kahan, aur kyun lein." },
  );
  if (hasPlaceholder(d.text) || hasPlaceholder(d.headline)) {
    checks.push({ id: "placeholder", step: "creative", must: true, ok: false, label: "[ ] wali jagah bhari", help: "Text me jahan [ ] hai wahan apni jaankari likhein." });
  }
  if (d.goal !== "engagement") {
    checks.push({ id: "headline", step: "creative", must: true, ok: d.headline.trim().length >= 3, label: "Headline likhi", help: "Photo ke neeche moti line, jaise \"Aaj hi order karein\"." });
  }
  checks.push(
    { id: "special", step: "audience", must: true, ok: Boolean(d.special) && d.special !== "political", label: "Ad ki category batayi", help: d.special === "political" ? "Politics wale ads ke liye Meta ID verification maangta hai. Ye ad seedha Ads Manager se banayein." : "Batayein ki ad loan, naukri ya property ka hai ya nahi." },
    { id: "location", step: "audience", must: true, ok: d.locations.length > 0, label: "Jagah chuni", help: "Jis sheher ya state me customer hain use search karke chunein." },
    { id: "budget", step: "budget", must: true, ok: d.dailyBudget > 0 && d.dailyBudget >= minimum, label: "Roz ka budget", help: minimum ? `Is account me kam se kam ${formatMoney(minimum, currency)} roz rakhna hoga.` : "Roz ka budget chunein." },
    { id: "days", step: "budget", must: false, ok: d.days >= 4, label: "Kam se kam 4 din", help: "Meta ko sahi log dhundhne me 3-4 din lagte hain." },
  );
  if (c.connected) {
    checks.push({ id: "payment", step: "budget", must: false, ok: c.hasPayment === true, label: "Ad account me payment method", help: "Meta Ads Manager → Billing me card, UPI ya balance check karein. Payment na ho to ad nahi chalega." });
  }
  return checks;
}

export function adReadiness(checks: AdCheck[]) {
  const must = checks.filter((c) => c.must);
  const done = must.filter((c) => c.ok).length;
  return { ready: done === must.length, done, total: must.length, percent: must.length ? Math.round((done / must.length) * 100) : 0 };
}

/** Starter lines. The customer replaces the parts in [brackets]. */
export const adTextIdeas: Record<AdGoal, { label: string; text: string; headline: string }[]> = {
  whatsapp: [
    { label: "Dukaan / shop", text: "[Dukaan ka naam], [sheher]\n\nNaya stock aa gaya hai: [product].\nRate aur photo WhatsApp par turant paayein.\n\nNeeche button dabayein aur message karein.", headline: "WhatsApp par rate poochein" },
    { label: "Service", text: "[Service] chahiye [sheher] me?\n\nHum ghar aakar kaam karte hain. Rate pehle bata dete hain.\n\nWhatsApp par apni zaroorat likhein, hum jawab denge.", headline: "Abhi WhatsApp karein" },
  ],
  leads: [
    { label: "Coaching / class", text: "[Course] ka naya batch [date] se shuru hai.\n\nPehli demo class free hai.\nForm me naam aur number bharein, hum call karenge.", headline: "Free demo class book karein" },
    { label: "Service / quote", text: "[Service] ka rate jaanna hai?\n\nChhota form bharein. Hamari team aapko call karke poori jaankari degi.", headline: "Free quote paayein" },
  ],
  engagement: [
    { label: "Naya product", text: "Naya aaya hai: [product].\n\nAapko kaisa laga? Comment me batayein aur dost ko tag karein.", headline: "" },
    { label: "Local pehchaan", text: "[Business ka naam] ab [sheher] me.\n\nHamara kaam dekhein, Page ko follow karein aur share karein.", headline: "" },
  ],
};

export const hasPlaceholder = (text: string) => /\[[^\]\n]{2,40}\]/.test(text);
