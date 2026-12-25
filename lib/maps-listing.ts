import { hasPlaceholder } from "./ad-maker";

/**
 * Google Maps listing rules shared by the browser wizard and the server.
 *
 * The customer prepares the listing here, then adds it on Google's own page:
 * the Business Profile API needs Google's approval for this site first.
 * Rules follow https://support.google.com/business/answer/3038177
 */

export type ListingKind = "shop" | "visit" | "both";
export type ListingStep = "kind" | "name" | "address" | "contact" | "about" | "review";
export type ListingStatus = "draft" | "submitted" | "live";

export type ListingInput = {
  kind: ListingKind | "";
  name: string;
  category: string;
  address: string;
  area: string;
  city: string;
  state: string;
  pincode: string;
  lat: number | null;
  lng: number | null;
  serviceAreas: string;
  phone: string;
  website: string;
  days: number[];
  allDay: boolean;
  opens: string;
  closes: string;
  description: string;
};

export type ListingCheck = { id: string; step: ListingStep; label: string; ok: boolean; must: boolean; help: string };

export const listingSteps: { id: ListingStep; label: string }[] = [
  { id: "kind", label: "Business ka type" },
  { id: "name", label: "Naam aur category" },
  { id: "address", label: "Address" },
  { id: "contact", label: "Phone aur time" },
  { id: "about", label: "Business ke baare me" },
  { id: "review", label: "Google par daalein" },
];

export const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export const NAME_MAX = 100;
export const DESCRIPTION_MAX = 750; // Google's limit

/** Common categories in English, because the customer searches for them in Google's own list. */
export const categoryIdeas = [
  "Grocery store", "Clothing store", "Mobile phone shop", "Electronics store", "Hardware store", "Furniture store", "Jewelry store", "Medical store",
  "Restaurant", "Bakery", "Beauty salon", "Gym", "Doctor", "Dentist", "Coaching center", "Real estate agency", "Travel agency", "Marketing agency",
  "Car repair and maintenance service", "Electrician", "Plumber", "Tailor",
];

export const emptyListing: ListingInput = {
  kind: "", name: "", category: "", address: "", area: "", city: "", state: "", pincode: "", lat: null, lng: null, serviceAreas: "",
  phone: "", website: "", days: [0, 1, 2, 3, 4, 5], allDay: false, opens: "10:00", closes: "20:00", description: "",
};

const line = (value: unknown, max: number) => String(value ?? "").replace(/\s+/g, " ").slice(0, max);
const time = (value: unknown, fallback: string) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(String(value)) ? String(value) : fallback);
const degrees = (value: unknown, limit: number) => (typeof value === "number" && Number.isFinite(value) && Math.abs(value) <= limit ? Math.round(value * 1e6) / 1e6 : null);

export function cleanListing(input: any): ListingInput {
  const d = input && typeof input === "object" ? input : {};
  const lat = degrees(d.lat, 90);
  const lng = degrees(d.lng, 180);
  const pinned = lat !== null && lng !== null;
  return {
    kind: ["shop", "visit", "both"].includes(d.kind) ? d.kind : "",
    name: line(d.name, NAME_MAX),
    category: line(d.category, 80),
    address: line(d.address, 160),
    area: line(d.area, 80),
    city: line(d.city, 60),
    state: line(d.state, 60),
    pincode: String(d.pincode ?? "").replace(/\D/g, "").slice(0, 6),
    lat: pinned ? lat : null,
    lng: pinned ? lng : null,
    serviceAreas: line(d.serviceAreas, 300),
    phone: line(d.phone, 20),
    website: line(d.website, 200).trim(),
    days: Array.isArray(d.days) ? DAYS.map((_, i) => i).filter((i) => d.days.includes(i)) : emptyListing.days,
    allDay: d.allDay === true,
    opens: time(d.opens, emptyListing.opens),
    closes: time(d.closes, emptyListing.closes),
    description: String(d.description ?? "").slice(0, DESCRIPTION_MAX),
  };
}

const LINK = /https?:\/\/|www\.|\.(com|in|co|org|net|online|shop)\b/i;
const PO_BOX = /\bp\.?\s*o\.?\s*box\b|\bpost box\b/i;

export function validPhone(value: string) {
  const digits = value.replace(/[\s()-]/g, "").replace(/^(\+91|0)/, "");
  return /^\d{10}$/.test(digits);
}

function validWebsite(value: string) {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) && url.hostname.includes(".");
  } catch {
    return false;
  }
}

/** Every check for this kind of business, in the order the customer meets them. */
export function listingChecks(d: ListingInput): ListingCheck[] {
  const name = d.name.trim();
  const checks: ListingCheck[] = [
    { id: "kind", step: "kind", must: true, ok: Boolean(d.kind), label: "Business ka type chuna", help: "Batayein ki customer aapke paas aate hain ya aap unke paas jaate hain." },
    { id: "name", step: "name", must: true, ok: name.length >= 2, label: "Business ka naam", help: "Wahi naam likhein jo dukaan ke board par hai." },
  ];
  if (name.length >= 2) {
    checks.push({ id: "name_clean", step: "name", must: true, ok: !LINK.test(name) && !/\d{7,}/.test(name.replace(/[\s-]/g, "")), label: "Naam me phone ya website nahi", help: "Google naam me phone number ya website mana karta hai. Unki jagah agle steps me hai." });
    if (/[a-z]/i.test(name)) checks.push({ id: "name_caps", step: "name", must: false, ok: name.length <= 4 || name !== name.toUpperCase(), label: "Naam poora CAPITAL me nahi", help: "Google poore capital naam pasand nahi karta. \"SHARMA TRADERS\" ki jagah \"Sharma Traders\" likhein." });
  }
  checks.push(
    { id: "category", step: "name", must: true, ok: d.category.trim().length >= 3, label: "Category chuni", help: "\"Ye business ek ___ hai\" me jo shabd aaye wahi category hai." },
    { id: "address", step: "address", must: true, ok: d.address.trim().length >= 3 && d.city.trim().length >= 2 && d.state.trim().length >= 2, label: "Poora address", help: d.kind === "visit" ? "Google verify karne ke liye address maangta hai. Logon ko ye dikhega nahi." : "Dukaan number, gali, sheher aur state likhein." },
    { id: "pincode", step: "address", must: true, ok: /^[1-9]\d{5}$/.test(d.pincode), label: "6 ank ka PIN code", help: "PIN code 6 ank ka hota hai, jaise 141001." },
  );
  if (PO_BOX.test(`${d.address} ${d.area}`)) checks.push({ id: "po_box", step: "address", must: true, ok: false, label: "Asli jagah ka address", help: "Google PO Box nahi maanta. Jahan business hai wahan ka address likhein." });
  if (d.kind && d.kind !== "shop") checks.push({ id: "areas", step: "address", must: true, ok: d.serviceAreas.trim().length >= 3, label: "Kin ilaakon me jaate hain", help: "Sheher ya ilaake likhein, jaise Ludhiana, Khanna, Jagraon." });
  if (d.kind !== "visit") checks.push({ id: "pin", step: "address", must: false, ok: d.lat !== null, label: "Dukaan ki location li", help: "Dukaan par khade hokar location button dabayein. Isse map par sahi jagah lagana aasaan hota hai." });
  checks.push(
    { id: "phone", step: "contact", must: true, ok: validPhone(d.phone), label: "Phone number", help: "Business ka 10 ank ka number likhein jo aapke paas ho. Google is par code bhej sakta hai." },
  );
  if (d.website) checks.push({ id: "website", step: "contact", must: true, ok: validWebsite(d.website), label: "Website ka link sahi hai", help: "https:// ke saath poora link likhein, ya khali chhod dein." });
  checks.push(
    { id: "days", step: "contact", must: true, ok: d.days.length > 0, label: "Khulne ke din", help: "Jis din business khula rehta hai wo din chunein." },
    { id: "hours", step: "contact", must: true, ok: d.allDay || d.opens !== d.closes, label: "Khulne aur band hone ka time", help: "Dono time alag hone chahiye." },
    { id: "description", step: "about", must: false, ok: d.description.trim().length >= 50, label: "Business ke baare me likha", help: "2-3 line me batayein kya milta hai aur kya khaas hai." },
  );
  if (d.description) {
    checks.push({ id: "description_links", step: "about", must: true, ok: !LINK.test(d.description), label: "Description me link nahi", help: "Google description me website link mana karta hai." });
    if (hasPlaceholder(d.description)) checks.push({ id: "placeholder", step: "about", must: true, ok: false, label: "[ ] wali jagah bhari", help: "Jahan [ ] hai wahan apni jaankari likhein." });
  }
  return checks;
}

export function listingProgress(d: ListingInput) {
  const must = listingChecks(d).filter((c) => c.must);
  const done = must.filter((c) => c.ok).length;
  return { ready: done === must.length, done, total: must.length };
}

const clock = (value: string) => {
  const [h, m] = value.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
};

export const hoursText = (d: ListingInput) => `${d.days.map((i) => DAYS[i]).join(", ")}: ${d.allDay ? "24 hours" : `${clock(d.opens)} - ${clock(d.closes)}`}`;
export const addressText = (d: ListingInput) => [d.address, d.area, d.city, `${d.state} ${d.pincode}`].map((s) => s.trim()).filter(Boolean).join(", ");

/** What to paste on Google, in the order its form usually asks. */
export function listingCopyRows(d: ListingInput): { label: string; value: string }[] {
  return [
    { label: "Business name", value: d.name.trim() },
    { label: "Category", value: d.category.trim() },
    { label: "Address", value: addressText(d) },
    ...(d.kind === "shop" ? [] : [{ label: "Service areas", value: d.serviceAreas.trim() }]),
    { label: "Phone", value: d.phone.trim() },
    ...(d.website ? [{ label: "Website", value: d.website }] : []),
    { label: "Hours", value: hoursText(d) },
    ...(d.description.trim() ? [{ label: "Description", value: d.description.trim() }] : []),
  ];
}

const maps = (query: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
export const mapsSearchUrl = (d: ListingInput) => maps([d.name, d.area, d.city].map((s) => s.trim()).filter(Boolean).join(" "));
export const mapsPinUrl = (d: ListingInput) => (d.lat === null || d.lng === null ? "" : maps(`${d.lat},${d.lng}`));

/** Accepts only links that Google Maps or a Business Profile gives when shared. */
export function isMapsLink(value: string): boolean {
  try {
    const { protocol, hostname, pathname } = new URL(value);
    if (protocol !== "https:") return false;
    if (["maps.app.goo.gl", "g.page", "share.google"].includes(hostname)) return pathname.length > 1;
    if (hostname === "g.co") return pathname.startsWith("/kgs/");
    if (/^maps\.google\.(com|co\.in)$/.test(hostname)) return true;
    return /^(www\.)?google\.(com|co\.in)$/.test(hostname) && pathname.startsWith("/maps");
  } catch {
    return false;
  }
}

export function descriptionIdeas(d: ListingInput): { label: string; text: string }[] {
  const name = d.name.trim() || "[Business ka naam]";
  const city = d.city.trim() || "[sheher]";
  const what = d.category.trim() || "[category]";
  return [
    { label: "Dukaan", text: `${name} is a ${what} in ${city}. We offer [products]. Customers choose us for [what is special]. Visit us or call for price and availability.` },
    { label: "Service", text: `${name} provides [service] in ${city} and nearby areas. We have [number] years of experience. Call us to book a visit and get a clear price before work starts.` },
  ];
}
