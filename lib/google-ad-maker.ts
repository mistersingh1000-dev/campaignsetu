/**
 * Rules for Google Search and YouTube ads, shared by the browser wizard and the
 * server. The publish API runs the same checks again before anything is built.
 */

export type GoogleChannel = "search" | "youtube";
export type GoogleStep = "goal" | "business" | "media" | "text" | "audience" | "budget" | "review";
export type GoogleAdStatus = "draft" | "publishing" | "ready" | "active" | "paused";
export type Placement = "in_stream" | "in_feed" | "shorts";
export type BusinessType = "shop" | "service" | "coaching" | "clinic" | "food" | "property" | "other";
export type Avoid = "jobs" | "free" | "learn";
export type Sensitive = "none" | "finance" | "health" | "political";

export type GoogleLocation = { id: string; name: string; detail: string };

export type GoogleAdInput = {
  /** Search only: visits to the website, or phone calls. */
  goal: "" | "website" | "calls";
  placements: Placement[];
  cta: string;
  businessType: BusinessType | "";
  businessName: string;
  product: string;
  city: string;
  website: string;
  phone: string;
  hasLogo: boolean;
  keywords: string[];
  avoid: Avoid[];
  videoId: string;
  videoTitle: string;
  headlines: string[];
  longHeadline: string;
  descriptions: string[];
  sensitive: Sensitive | "";
  locations: GoogleLocation[];
  /** YouTube only. Empty means every age. */
  ages: string[];
  dailyBudget: number;
  days: number;
};

export type GoogleAccount = { id: string; name: string; currency: string; timeZone: string; loginId: string | null; test: boolean };

export type GoogleAdsConnection = {
  /** The site owner has set up Google sign-in on the server. */
  configured: boolean;
  signedIn: boolean;
  needsReconnect: boolean;
  problem: string | null;
  accounts: GoogleAccount[];
  account: GoogleAccount | null;
  /** null = Google did not tell us. */
  hasPayment: boolean | null;
  youtubeMinimum: number | null;
};

export type GoogleCheck = { id: string; step: GoogleStep; label: string; ok: boolean; must: boolean; help: string };

export const googleSteps = (channel: GoogleChannel): { id: GoogleStep; label: string }[] => [
  { id: "goal", label: channel === "search" ? "Maksad" : "Kahan dikhe" },
  { id: "business", label: "Business" },
  { id: "media", label: channel === "search" ? "Search ke shabd" : "Video" },
  { id: "text", label: "Ad ka text" },
  { id: "audience", label: "Kisko dikhe" },
  { id: "budget", label: "Budget" },
  { id: "review", label: "Check + start" },
];

export const LIMITS = {
  search: { headline: 30, minHeadlines: 3, maxHeadlines: 15, minDescriptions: 2, maxDescriptions: 4 },
  youtube: { headline: 40, minHeadlines: 1, maxHeadlines: 5, minDescriptions: 1, maxDescriptions: 5 },
} as const;
export const DESCRIPTION_MAX = 90;
export const LONG_HEADLINE_MAX = 90;
export const BUSINESS_NAME_MAX = 25;
export const MAX_KEYWORDS = 20;
export const MAX_LOCATIONS = 10;
export const MIN_DAYS = 1;
export const MAX_DAYS = 90;
export const MAX_DAILY = 100000;

export const AGE_GROUPS = ["18_24", "25_34", "35_44", "45_54", "55_64", "65_UP"];
export const PLACEMENTS: Placement[] = ["in_stream", "in_feed", "shorts"];
export const CTAS = ["LEARN_MORE", "CONTACT_US", "GET_QUOTE", "BOOK_NOW", "SHOP_NOW", "ORDER_NOW", "SIGN_UP", "VISIT_SITE"];
export const BUSINESS_TYPES: BusinessType[] = ["shop", "service", "coaching", "clinic", "food", "property", "other"];
export const INDIA: GoogleLocation = { id: "2356", name: "Poora India", detail: "Desh" };

export const emptyGoogleAd: GoogleAdInput = {
  goal: "", placements: [], cta: "", businessType: "", businessName: "", product: "", city: "", website: "", phone: "", hasLogo: false,
  keywords: [], avoid: [], videoId: "", videoTitle: "", headlines: [], longHeadline: "", descriptions: [],
  sensitive: "", locations: [], ages: [], dailyBudget: 0, days: 7,
};

const line = (value: unknown, max: number) => String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max).trim();
const pick = <T extends string>(value: unknown, allowed: readonly T[]): T | "" => (allowed.includes(value as T) ? (value as T) : "");
const pickMany = <T extends string>(value: unknown, allowed: readonly T[]): T[] => (Array.isArray(value) ? allowed.filter((a) => value.includes(a)) : []);
const whole = (value: unknown, min: number, max: number, fallback: number) => {
  const n = Math.round(Number(value));
  return Number.isFinite(n) && n >= min && n <= max ? n : fallback;
};

/** Google refuses the same line twice in one ad, whatever its capitals. */
function lines(value: unknown, maxLength: number, maxCount: number, clean: (v: unknown) => string = (v) => line(v, maxLength)): string[] {
  const seen = new Set<string>();
  const kept: string[] = [];
  for (const raw of Array.isArray(value) ? value.slice(0, 100) : []) {
    const text = clean(raw);
    if (!text || seen.has(text.toLowerCase()) || kept.length >= maxCount) continue;
    seen.add(text.toLowerCase());
    kept.push(text);
  }
  return kept;
}

/** Google allows 80 characters, 10 words and no symbols such as ! @ % , * in a keyword. */
export const cleanKeyword = (value: unknown) =>
  line(String(value ?? "").replace(/[^\p{L}\p{M}\p{N}\s&'+.\-#/]/gu, " "), 80).split(" ").slice(0, 10).join(" ").toLowerCase();

/** A 10 digit Indian number, or "". */
export function cleanPhone(value: unknown): string {
  const digits = String(value ?? "").replace(/\D/g, "").replace(/^(0091|91(?=\d{10}$)|0(?=\d{10}$))/, "");
  return /^[1-9]\d{9}$/.test(digits) ? digits : "";
}

export function cleanWebsite(value: unknown): string {
  const raw = String(value ?? "").trim().slice(0, 500);
  if (!raw) return "";
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`);
    return ["http:", "https:"].includes(url.protocol) && url.hostname.includes(".") && !url.username ? url.toString() : "";
  } catch {
    return "";
  }
}

/** The 11 character id from any kind of YouTube link. */
export function youtubeId(value: unknown): string {
  const raw = String(value ?? "").trim();
  if (/^[\w-]{11}$/.test(raw)) return raw;
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    const host = url.hostname.replace(/^(www|m|music)\./, "");
    const id = host === "youtu.be" ? url.pathname.split("/")[1] : host === "youtube.com" ? url.searchParams.get("v") || url.pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)/)?.[1] : "";
    return id && /^[\w-]{11}$/.test(id) ? id : "";
  } catch {
    return "";
  }
}

export function cleanGoogleAd(channel: GoogleChannel, value: any): GoogleAdInput {
  const d = value && typeof value === "object" ? value : {};
  const limit = LIMITS[channel];
  const locations: GoogleLocation[] = [];
  for (const raw of Array.isArray(d.locations) ? d.locations.slice(0, MAX_LOCATIONS) : []) {
    const id = String(raw?.id ?? "");
    if (/^\d{1,12}$/.test(id) && !locations.some((l) => l.id === id)) locations.push({ id, name: line(raw.name, 100) || id, detail: line(raw.detail, 150) });
  }
  return {
    goal: channel === "search" ? pick(d.goal, ["website", "calls"] as const) : "",
    placements: channel === "youtube" ? pickMany(d.placements, PLACEMENTS) : [],
    cta: channel === "youtube" ? pick(d.cta, CTAS) : "",
    businessType: pick(d.businessType, BUSINESS_TYPES),
    // Typed text keeps its spaces here, so the field does not fight the keyboard; it is trimmed when used.
    businessName: String(d.businessName ?? "").slice(0, BUSINESS_NAME_MAX),
    product: String(d.product ?? "").slice(0, 40),
    city: String(d.city ?? "").slice(0, 40),
    website: String(d.website ?? "").trim().slice(0, 500),
    phone: String(d.phone ?? "").slice(0, 20),
    hasLogo: d.hasLogo === true,
    keywords: channel === "search" ? lines(d.keywords, 80, MAX_KEYWORDS, cleanKeyword) : [],
    avoid: channel === "search" ? pickMany(d.avoid, ["jobs", "free", "learn"] as const) : [],
    videoId: channel === "youtube" ? youtubeId(d.videoId) : "",
    videoTitle: channel === "youtube" ? line(d.videoTitle, 200) : "",
    headlines: lines(d.headlines, limit.headline, limit.maxHeadlines),
    longHeadline: channel === "youtube" ? String(d.longHeadline ?? "").slice(0, LONG_HEADLINE_MAX) : "",
    descriptions: lines(d.descriptions, DESCRIPTION_MAX, limit.maxDescriptions),
    sensitive: pick(d.sensitive, ["none", "finance", "health", "political"] as const),
    locations,
    ages: channel === "youtube" ? pickMany(d.ages, AGE_GROUPS) : [],
    dailyBudget: whole(d.dailyBudget, 0, MAX_DAILY, 0),
    days: whole(d.days, MIN_DAYS, MAX_DAYS, 7),
  };
}

export function formatMoney(amount: number, currency = "INR") {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);
}

const PHONE_IN_TEXT = /\d(?:[\s-]?\d){7,}/;

/** Text Google rejects straight away: phone numbers anywhere, "!" in a headline. */
export function textProblem(d: GoogleAdInput): string | null {
  const all = [...d.headlines, d.longHeadline, ...d.descriptions];
  if (all.some((t) => PHONE_IN_TEXT.test(t))) return "Ad ke text me phone number likhna Google mana karta hai. Number Business wale step me daalein.";
  if ([...d.headlines, d.longHeadline].some((t) => t.includes("!"))) return "Headline me ! nahi likh sakte.";
  if (all.some((t) => /[!?.,]{2,}/.test(t))) return "!! ya ?? jaise nishaan ek saath nahi likh sakte.";
  return null;
}

export function googleChecks(channel: GoogleChannel, d: GoogleAdInput, c: GoogleAdsConnection): GoogleCheck[] {
  const limit = LIMITS[channel];
  const search = channel === "search";
  const currency = c.account?.currency || "INR";
  const minimum = (!search && c.youtubeMinimum) || 0;
  const checks: GoogleCheck[] = [];
  const add = (step: GoogleStep, id: string, ok: boolean, label: string, help: string, must = true) => checks.push({ id, step, ok, label, help, must });

  if (search) add("goal", "goal", Boolean(d.goal), "Ad ka maksad chuna", "Website par log chahiye ya phone call, ek chunein.");
  else {
    add("goal", "placements", d.placements.length > 0, "YouTube par jagah chuni", "Kam se kam ek jagah chunein.");
    add("goal", "cta", Boolean(d.cta), "Button chuna", "Ad ke neeche kaunsa button dikhe, chunein.");
  }
  add("business", "account", Boolean(c.account) && c.signedIn, "Google Ads account juda", c.problem || (c.needsReconnect ? "Google se dobara sign in karein." : c.signedIn ? "Connections me apna Google Ads account chunein." : "Google se sign in karke apna Google Ads account jodein."));
  add("business", "type", Boolean(d.businessType), "Kaam chuna", "Apne kaam ka type chunein.");
  add("business", "product", d.product.trim().length >= 2, "Kya bechte hain, likha", "Jaise: Mobile repair, Cotton suits.");
  add("business", "website", Boolean(cleanWebsite(d.website)), "Website ka link", "Google ke har ad me website ka link zaroori hai. Apni website ka poora link daalein.");
  if (!search) {
    add("business", "name", d.businessName.trim().length >= 2, "Business ka naam", "Ad me yahi naam dikhega.");
    add("business", "logo", d.hasLogo, "Logo lagaya", "YouTube ad me logo zaroori hai. Gallery se logo ya dukaan ki photo chunein.");
  }
  if (search && (d.goal === "calls" || d.phone.trim())) add("business", "phone", Boolean(cleanPhone(d.phone)), "Phone number", "10 digit ka number daalein. Ad me call button isi number par lagega.");
  if (search) {
    add("media", "keywords", d.keywords.length > 0, "Search ke shabd chune", "Log Google par kya likhein to aapka ad dikhe? Kam se kam ek chunein.");
    add("media", "keywords_more", d.keywords.length >= 5, "5 ya zyada shabd", "Zyada shabd se ad zyada logon tak jaata hai.", false);
  } else add("media", "video", Boolean(d.videoId), "YouTube video juda", "Apni YouTube video ka link daalein. Video Public ya Unlisted honi chahiye.");
  add("text", "headlines", d.headlines.length >= limit.minHeadlines, `Kam se kam ${limit.minHeadlines} headline`, "Tayyar headline par tap karein ya apni likhein.");
  if (!search) add("text", "long_headline", d.longHeadline.trim().length >= 5, "Lambi headline", "Ek poori line me batayein ki kya milega.");
  add("text", "descriptions", d.descriptions.length >= limit.minDescriptions, `Kam se kam ${limit.minDescriptions} description`, "Tayyar line par tap karein ya apni likhein.");
  const problem = textProblem(d);
  if (problem) add("text", "text_rules", false, "Google ke text rules", problem);
  add("audience", "sensitive", Boolean(d.sensitive) && d.sensitive !== "political", "Ad ki category batayi", d.sensitive === "political" ? "Politics ke ads ke liye Google alag verification maangta hai. Ye ad seedha Google Ads se banayein." : "Batayein ki ad loan, dawai ya politics ka hai ya nahi.");
  if (d.sensitive === "finance" || d.sensitive === "health") add("audience", "verification", false, "Google verification", d.sensitive === "finance" ? "Loan aur finance ke ads ke liye Google advertiser se verification maang sakta hai. Bina verification ke ad reject ho sakta hai." : "Dawai aur ilaaj ke ads par Google ke khaas rules hain. Kuch ads bina certificate ke reject hote hain.", false);
  add("audience", "location", d.locations.length > 0, "Jagah chuni", "Jis sheher ya state me customer hain use chunein.");
  add("budget", "budget", d.dailyBudget > 0 && d.dailyBudget >= minimum, "Roz ka budget", minimum ? `YouTube ad me kam se kam ${formatMoney(minimum, currency)} roz rakhna hoga.` : "Roz ka budget chunein.");
  add("budget", "days", d.days >= 7, "Kam se kam 7 din", "Google ko sahi log dhundhne me kuch din lagte hain.", false);
  if (c.account) add("budget", "payment", c.hasPayment === true, "Google Ads me payment method", "Google Ads → Billing me payment method check karein. Payment na ho to ad nahi chalega.", false);
  return checks;
}

export function googleReadiness(checks: GoogleCheck[]) {
  const must = checks.filter((c) => c.must);
  const done = must.filter((c) => c.ok).length;
  return { ready: done === must.length, done, total: must.length, percent: must.length ? Math.round((done / must.length) * 100) : 0 };
}

type Ideas = { headlines: string[]; descriptions: string[]; keywords: string[] };

// {p} product, {c} city, {b} business name. Lines missing one of their words are not offered.
const COMMON: Ideas = {
  headlines: ["{p} in {c}", "{b}", "{p}", "{b}, {c}", "Call Us Today", "Get Prices Online", "Trusted Local Business"],
  descriptions: ["{p} in {c}. See prices and details on our website.", "Talk to {b} about {p}. Call or visit us today.", "Looking for {p}? Contact us and get clear details before you decide."],
  keywords: ["{p}", "{p} in {c}", "{p} {c}", "{p} near me", "{p} price", "{p} price in {c}"],
};
const IDEAS: Record<BusinessType, Ideas> = {
  shop: { headlines: ["Buy {p} in {c}", "{p} Shop in {c}", "New {p} Collection", "Visit Our Shop in {c}"], descriptions: ["New stock of {p} at our shop in {c}. Visit us or order today."], keywords: ["{p} shop in {c}", "{p} shop near me", "buy {p}", "{p} online"] },
  service: { headlines: ["{p} Service in {c}", "Book {p} Today", "Home Visit Available", "Get a Free Quote"], descriptions: ["Book {p} in {c}. We tell you the price before we start work."], keywords: ["{p} service", "{p} service in {c}", "{p} service near me", "best {p} in {c}"] },
  coaching: { headlines: ["{p} Classes in {c}", "Join {p} Classes", "New Batch Starting Soon", "Book a Demo Class"], descriptions: ["Learn {p} in {c}. New batches open. Book your demo class today."], keywords: ["{p} classes", "{p} classes in {c}", "{p} coaching near me", "{p} institute in {c}"] },
  clinic: { headlines: ["{p} Clinic in {c}", "Book an Appointment", "{p} in {c}, Call Now", "Clinic Timings and Fees"], descriptions: ["Book your appointment for {p} in {c}. See timings and fees on our website."], keywords: ["{p} clinic", "{p} clinic in {c}", "{p} doctor near me", "{p} clinic near me"] },
  food: { headlines: ["Order {p} in {c}", "Fresh {p} in {c}", "Order {p} Online", "See Our Menu"], descriptions: ["Fresh {p} in {c}. See the menu and order today."], keywords: ["{p} restaurant", "{p} delivery in {c}", "{p} home delivery", "order {p}"] },
  property: { headlines: ["{p} for Sale in {c}", "Book a Site Visit", "See Photos and Prices", "Property in {c}"], descriptions: ["See photos, prices and location of {p} in {c}. Book your site visit."], keywords: ["{p} for sale", "{p} for sale in {c}", "buy {p} in {c}", "property in {c}"] },
  other: { headlines: ["Know More About {p}", "Contact {b}"], descriptions: ["Find out how {b} can help you with {p}."], keywords: ["best {p}", "best {p} in {c}"] },
};

/** Ready-made lines from the customer's own answers. They tap the ones that are true. */
export function googleIdeas(channel: GoogleChannel, d: GoogleAdInput): Ideas & { longHeadlines: string[] } {
  const words: Record<string, string> = { p: line(d.product, 40), c: line(d.city, 40), b: line(d.businessName, BUSINESS_NAME_MAX) };
  const extra = d.businessType ? IDEAS[d.businessType] : null;
  const fill = (key: keyof Ideas, max: number) => {
    const templates = [...(extra?.[key] || []), ...COMMON[key]].filter((t) => [...t.matchAll(/\{(\w)\}/g)].every((m) => words[m[1]]));
    return [...new Set(templates.map((t) => t.replace(/\{(\w)\}/g, (_, k) => words[k])))].filter((t) => t.length <= max);
  };
  return {
    headlines: fill("headlines", LIMITS[channel].headline),
    descriptions: fill("descriptions", DESCRIPTION_MAX),
    longHeadlines: fill("descriptions", LONG_HEADLINE_MAX),
    keywords: [...new Set(fill("keywords", 80).map(cleanKeyword))],
  };
}
