/** Questions of the Android app maker, and the texts written from the answers. */

import { briefLines, list, missingAnswers, oneLine, text, type Brief, type BriefStep } from "./brief";

/** Google Play accepts new apps only from this Android API level (rule since 31 Aug 2026). */
export const TARGET_API = 36;
export const STORE_LIMITS = { name: 30, short: 80, full: 4000 };

const start: BriefStep = {
  id: "start",
  title: "App kaise banani hai?",
  hint: "Teeno raaste Google Play tak jaate hain. Baad me badal bhi sakte hain.",
  fields: [
    {
      id: "path", kind: "one", required: true, prompt: "Build tool",
      options: [
        { id: "studio", label: "Browser me, bina kuch install kiye", detail: "Google AI Studio me Gemini app banata hai. Laptop kamzor ho to bhi chalega. Simple app ke liye sabse aasaan.", prompt: "Google AI Studio, native Android" },
        { id: "android", label: "Laptop par Android Studio se", detail: "Gemini, ChatGPT ya Claude jod kar app banti hai. Badi app, camera, map ya notification ke liye behtar. Laptop me kam se kam 8 GB RAM chahiye.", prompt: "Android Studio" },
        { id: "website", label: "Meri website hai, usi ki app chahiye", detail: "Website ko app me badla jaata hai. Website badlegi to app bhi apne aap badlegi.", prompt: "Package the existing website" },
      ],
    },
  ],
};

const ai: BriefStep = {
  id: "ai",
  title: "Kaunsa AI app banayega?",
  hint: "Ise Android Studio me jodna hota hai. Tareeka steps me milega.",
  fields: [
    {
      id: "ai", kind: "one", required: true, prompt: "AI",
      options: [
        { id: "gemini", label: "Gemini", detail: "Android Studio me pehle se hai aur free model milta hai. Shuru karne ke liye sahi." },
        { id: "openai", label: "ChatGPT", detail: "OpenAI ki API key chahiye, jiska paisa alag lagta hai. ChatGPT Plus ka plan isme nahi chalta." },
        { id: "claude", label: "Claude", detail: "Claude ki API key chahiye, jiska paisa alag lagta hai. Claude Pro ka plan isme nahi chalta." },
      ],
    },
  ],
};

const kind: BriefStep = {
  id: "kind",
  title: "Kis tarah ki app hai?",
  fields: [
    {
      id: "kind", kind: "one", required: true, prompt: "Type of app",
      options: [
        { id: "shop", label: "Online dukaan", detail: "Saaman dikhana aur order lena", prompt: "Shopping app with products and orders" },
        { id: "booking", label: "Booking ya appointment", detail: "Salon, clinic, repair, gym", prompt: "Appointment booking app" },
        { id: "food", label: "Restaurant ya food", detail: "Menu, order, table booking", prompt: "Restaurant app with menu and orders" },
        { id: "learn", label: "Coaching ya school", detail: "Course, notes, notice, attendance", prompt: "Education app for a coaching centre or school" },
        { id: "property", label: "Property", detail: "Ghar, plot, dukaan ki listing", prompt: "Property listing app" },
        { id: "service", label: "Service business", detail: "Kaam ki jaankari aur enquiry", prompt: "Service business app that brings enquiries" },
        { id: "content", label: "News, video ya jaankari", prompt: "Content app with articles or videos" },
        { id: "tool", label: "Calculator ya koi tool", prompt: "Utility app" },
        { id: "health", label: "Medical", detail: "Doctor, dawai, report", prompt: "Medical app" },
        { id: "finance", label: "Loan, bank ya investment", prompt: "Financial services app" },
        { id: "other", label: "Kuch aur", detail: "Agle step me likh dein", prompt: "Other, see the description" },
      ],
    },
  ],
};

const about: BriefStep = {
  id: "about",
  title: "App ka naam aur kaam",
  fields: [
    { id: "name", kind: "text", label: "App ka naam", hint: "Play Store par yahi dikhega.", placeholder: "Sharma Traders", max: STORE_LIMITS.name, prompt: "App name", required: true },
    { id: "about", kind: "area", label: "App kya karegi?", hint: "Jaise kisi customer ko samjha rahe hon.", placeholder: "Ludhiana ki kapdon ki dukaan. Customer naya stock dekhe, pasand kare aur WhatsApp par order bheje.", max: 700, prompt: "What the app does", required: true },
    { id: "email", kind: "text", input: "email", label: "Support email", hint: "Google Play par sabko dikhta hai.", placeholder: "help@aapkidukaan.com", max: 100, prompt: "Support email", required: true },
    { id: "phone", kind: "text", input: "tel", label: "Business phone ya WhatsApp (zaroori nahi)", placeholder: "98765 43210", max: 20, prompt: "Business phone and WhatsApp" },
  ],
};

const users: BriefStep = {
  id: "users",
  title: "App kaun chalayega?",
  fields: [
    {
      id: "users", kind: "one", label: "Kiske liye hai?", prompt: "Main users",
      options: [
        { id: "customers", label: "Mere customers", prompt: "Customers of the business" },
        { id: "staff", label: "Mera staff", prompt: "Staff of the business" },
        { id: "both", label: "Dono", prompt: "Customers and staff, with separate screens for staff" },
      ],
    },
    {
      id: "age", kind: "one", label: "Umar", hint: "Google Play ye poochta hai.", required: true, prompt: "Target age",
      options: [
        { id: "18", label: "18 saal ya usse bade", prompt: "18 and over" },
        { id: "13", label: "13 saal ya usse bade", prompt: "13 and over" },
        { id: "kids", label: "13 se chhote bachche bhi", prompt: "Children under 13 as well. Follow the Google Play Families policy" },
      ],
    },
  ],
};

const features: BriefStep = {
  id: "features",
  title: "App me kya-kya chahiye?",
  hint: "Jitne chahein chunein. Pehli baar me kam rakhein, baad me aur jod sakte hain.",
  fields: [
    {
      id: "features", kind: "many", required: true, prompt: "Features",
      options: [
        { id: "catalogue", label: "Product ya service list", prompt: "Product or service list with photo, price and details" },
        { id: "search", label: "Search aur filter", prompt: "Search and filters" },
        { id: "cart", label: "Cart aur order", prompt: "Cart and order form, with an order history screen" },
        { id: "booking", label: "Appointment booking", prompt: "Booking with date and time slots" },
        { id: "whatsapp", label: "WhatsApp aur call button", prompt: "WhatsApp chat button and call button that open those apps" },
        { id: "enquiry", label: "Enquiry form", prompt: "Enquiry form" },
        { id: "offers", label: "Offers aur banner", prompt: "Offer banners on the home screen" },
        { id: "gallery", label: "Photo gallery", prompt: "Photo gallery" },
        { id: "video", label: "Video", prompt: "Video player for YouTube links" },
        { id: "notify", label: "Notification", prompt: "Push notifications with Firebase Cloud Messaging. Ask for permission only when it is useful" },
        { id: "map", label: "Map aur rasta", prompt: "Address with a button that opens directions in Google Maps. No location permission" },
        { id: "camera", label: "Camera ya photo upload", prompt: "Photo upload with the Android photo picker and the camera" },
        { id: "reviews", label: "Rating aur review", prompt: "Customer ratings and reviews, with a report button" },
        { id: "offline", label: "Bina internet ke bhi chale", prompt: "Offline use: keep the last loaded data on the phone" },
      ],
    },
  ],
};

const account: BriefStep = {
  id: "login",
  title: "Login aur paisa",
  fields: [
    {
      id: "login", kind: "one", label: "Login chahiye?", required: true, prompt: "Sign-in",
      options: [
        { id: "none", label: "Nahi, seedha app khule", detail: "Sabse aasaan. Google ki jaanch bhi jaldi hoti hai.", prompt: "None. The app opens directly" },
        { id: "google", label: "Google account se", prompt: "Sign in with Google through Firebase Authentication" },
        { id: "email", label: "Email aur password se", prompt: "Email and password through Firebase Authentication" },
        { id: "phone", label: "Phone OTP se", detail: "Har OTP SMS ka paisa Firebase leta hai.", prompt: "Phone number with OTP through Firebase Authentication" },
      ],
    },
    {
      id: "pay", kind: "one", label: "App me paisa lena hai?", required: true, prompt: "Payments",
      options: [
        { id: "none", label: "Nahi", prompt: "None" },
        { id: "later", label: "Cash on delivery ya dukaan par", prompt: "Cash on delivery or pay at the shop. No online payment" },
        { id: "gateway", label: "Saaman ya service ka online payment", detail: "Razorpay jaisa gateway. Uska alag account chahiye.", prompt: "Online payment for physical goods or real-world services through a payment gateway. The order must be created and the payment verified on a server, never only in the app" },
        { id: "digital", label: "App ke andar ki cheez bechni hai", detail: "Jaise premium, online course ya coins.", prompt: "Digital items or subscriptions with Google Play Billing" },
      ],
    },
  ],
};

const data: BriefStep = {
  id: "data",
  title: "Product aur jaankari kaun badlega?",
  fields: [
    {
      id: "data", kind: "one", required: true, prompt: "Content",
      options: [
        { id: "fixed", label: "Kabhi kabhi hi badlegi", detail: "Jaankari app ke andar rahegi. Badalne par app ka naya version dalna hoga.", prompt: "Fixed content kept in one Kotlin file that is easy to edit" },
        { id: "admin", label: "Main khud phone se badlunga", detail: "App me sirf aapke liye ek admin screen banegi. Data Firebase me rahega.", prompt: "Cloud Firestore, with an admin screen in the app where only the owner, after signing in, can add, edit and delete items. Protect it with Firestore security rules, not only by hiding the button" },
      ],
    },
  ],
};

const look: BriefStep = {
  id: "look",
  title: "App kaisi dikhe?",
  fields: [
    {
      id: "colors", kind: "one", label: "Colour", prompt: "Colours",
      options: [
        { id: "green", label: "Green", colors: ["#15803D", "#DCFCE7", "#0F172A"] },
        { id: "blue", label: "Blue", colors: ["#1D4ED8", "#DBEAFE", "#0F172A"] },
        { id: "red", label: "Red", colors: ["#B91C1C", "#FEE2E2", "#1C1917"] },
        { id: "orange", label: "Orange", colors: ["#C2410C", "#FFEDD5", "#1C1917"] },
        { id: "purple", label: "Purple", colors: ["#6D28D9", "#EDE9FE", "#1E1B4B"] },
        { id: "gold", label: "Black aur gold", colors: ["#111111", "#C8A04A", "#FAF7F0"], prompt: "Black and gold" },
      ],
    },
    {
      id: "style", kind: "one", label: "Design", prompt: "Design style",
      options: [
        { id: "simple", label: "Saaf aur simple", prompt: "Clean and simple, with plenty of space" },
        { id: "photo", label: "Badi photos wala", prompt: "Large photos first" },
        { id: "premium", label: "Premium", prompt: "Premium and restrained" },
        { id: "bright", label: "Rangeen", prompt: "Bright and lively" },
      ],
    },
    {
      id: "languages", kind: "many", label: "App ki bhasha", prompt: "App languages",
      options: [{ id: "en", label: "English" }, { id: "hi", label: "Hindi" }, { id: "pa", label: "Punjabi" }, { id: "hinglish", label: "Hinglish", prompt: "Hinglish (Hindi in Latin letters)" }],
    },
  ],
};

const extra: BriefStep = {
  id: "extra",
  title: "Koi sample ya khaas baat?",
  hint: "Khaali bhi chhod sakte hain.",
  fields: [
    { id: "samples", kind: "area", label: "Kaunsi app jaisi chahiye?", placeholder: "App ka naam ya Play Store ka link, aur usme kya pasand hai", max: 600, prompt: "Apps the owner likes, for ideas only and not to be copied" },
    { id: "details", kind: "area", label: "Aur kuch batana hai?", placeholder: "Product ke naam aur rate, dukaan ka time, address, screens ki list…", max: 4000, prompt: "More details from the owner" },
  ],
};

const website: BriefStep = {
  id: "website",
  title: "Website ka link",
  hint: "Website aapki apni honi chahiye. Kisi aur ki website ki app Google Play hata deta hai.",
  fields: [{ id: "website", kind: "text", input: "url", label: "Website", placeholder: "https://aapkiwebsite.com", max: 200, prompt: "Website", required: true }],
};

const console_: BriefStep = {
  id: "console",
  title: "Google Play Console account",
  hint: "Isi account se app Play Store par jaati hai.",
  fields: [
    {
      id: "console", kind: "one", required: true, prompt: "Play Console account",
      options: [
        { id: "personal", label: "Naya, mere naam se", detail: "Jaldi khulta hai. Live hone se pehle 12 logon se 14 din testing karwani hoti hai." },
        { id: "company", label: "Naya, company ke naam se", detail: "12 logon wali testing zaroori nahi. D-U-N-S number chahiye, jo free hai par aane me 30 din tak lag sakte hain." },
        { id: "exempt", label: "Pehle se hai: company ka, ya 13 November 2023 se pehle bana", detail: "12 logon wali testing zaroori nahi." },
        { id: "recent", label: "Pehle se hai: mere naam se, 13 November 2023 ke baad bana", detail: "12 logon se 14 din testing karwani hoti hai." },
      ],
    },
  ],
};

const MADE_BY_AI = [kind, about, users, features, account, data, look, extra];
export const allAppSteps: BriefStep[] = [start, ai, website, ...MADE_BY_AI, console_];

/** Only the questions that matter for the chosen way of building. */
export function appSteps(brief: Brief): BriefStep[] {
  const path = text(brief, "path");
  if (path === "website") return [start, website, kind, about, { ...users, fields: users.fields.filter((f) => f.id === "age") }, account, console_];
  return [start, ...(path === "android" ? [ai] : []), ...MADE_BY_AI, console_];
}

export const isWebLink = (value: string) => /^https:\/\/[^\s/.]+(\.[^\s/.]+)+(\/\S*)?$/i.test(value.trim());
export const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

export function appMissing(brief: Brief) {
  const missing = missingAnswers(appSteps(brief), brief);
  if (text(brief, "email") && !isEmail(text(brief, "email"))) missing.push({ step: "about", label: "Support email sahi likhein" });
  if (text(brief, "path") === "website" && text(brief, "website") && !isWebLink(text(brief, "website"))) missing.push({ step: "website", label: "Website ka link https:// se shuru karein" });
  return missing;
}

export const needsTesters = (brief: Brief) => ["personal", "recent"].includes(text(brief, "console"));

/** Google Play rules that the answers run into. Shown before the customer spends time or money. */
export function appWarnings(brief: Brief): string[] {
  const chosen = list(brief, "features");
  const is = (id: string, value: string) => text(brief, id) === value;
  const out: string[] = [];
  if ((is("kind", "health") || is("kind", "finance")) && ["personal", "recent"].includes(text(brief, "console"))) out.push("Medical aur finance app ke liye Google company (Organization) wala account maangta hai. Personal account se app reject ho sakti hai.");
  if (is("age", "kids")) out.push("Bachchon ki app par Google ke Families rules lagte hain: ads, login aur data par sakhti hoti hai. Bachche aapke customer nahi hain to 13+ ya 18+ chunein.");
  if (is("pay", "digital")) out.push("App ke andar istemal hone wali cheez bechne par Google Play Billing ke rules aur Google ki fee lagti hai. Seedha UPI ya Razorpay lagane se app reject ho sakti hai.");
  if (is("path", "studio")) {
    if (chosen.includes("notify") || chosen.includes("camera")) out.push("Camera aur notification ki poori jaanch AI Studio ke browser me nahi hoti. Inke liye Android Studio wala raasta behtar hai.");
    if (is("pay", "gateway")) out.push("AI Studio ki Android app me payment gateway ki secret key surakshit nahi rakhi ja sakti. Online payment ke liye Android Studio aur ek developer ki madad lein.");
  }
  if (is("path", "android") && is("pay", "gateway")) out.push("Online payment ke liye alag server chahiye jo payment verify kare. Asli paisa lene se pehle ek developer se jaanch karwa lein.");
  if (is("path", "website")) out.push("Sirf website ka saada link dikhane wali app Google reject kar sakta hai. Website mobile par tez aur poori tarah kaam karne wali honi chahiye.");
  return out;
}

/** Permanent id of the app on Google Play. It can never be changed after the app is created. */
export function packageName(brief: Brief): string {
  const slug = text(brief, "name").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]/g, "").replace(/^\d+/, "").slice(0, 24);
  // Short words may be reserved in Java ("class", "new"), so they get a suffix.
  return `com.${slug.length < 7 ? `${slug || "meri"}app` : slug}.android`;
}

export function appPrompt(brief: Brief): string {
  const signIn = text(brief, "login") !== "none";
  const firebase = signIn || text(brief, "data") === "admin" || list(brief, "features").includes("notify");
  const rules = [
    "Kotlin and Jetpack Compose with Material 3. One activity and one module.",
    `Application ID: ${packageName(brief)}. versionCode 1, versionName 1.0.0.`,
    `compileSdk and targetSdk ${TARGET_API} or higher, minSdk 24.`,
    "Every button and screen must work. Leave nothing as a dummy.",
    "Show clear loading, empty, no-internet and error states.",
    "Text must stay readable on small phones and with large system fonts. Support edge-to-edge screens and the back gesture.",
    "Ask only for permissions that a listed feature really needs.",
    "Never put a secret key, password or payment secret in the app.",
    "Do not invent reviews, prices, awards or contact details. Where something is missing, use an obvious placeholder and list all placeholders at the end.",
    "Add a Settings screen with the privacy policy link, support email and app version.",
    ...(signIn ? ["In Settings add Delete my account, which deletes the account and its data. Google Play requires it."] : []),
    ...(firebase ? ["Use Firebase only for the parts that need it, write Firestore security rules, and tell me step by step what to switch on in the Firebase console."] : []),
    "The app must build as a signed Android App Bundle for Google Play.",
  ];
  return [
    "Build a complete native Android app from this brief. Make the app work first, then polish the design.",
    "",
    "THE APP",
    ...briefLines(appSteps(brief), brief, ["path", "ai", "console"]),
    "",
    "RULES",
    ...rules.map((r) => `- ${r}`),
    "",
    "First show me the list of screens. Then build the app, run it, and fix every error until it opens and each screen works.",
  ].join("\n");
}

const cut = (words: string, max: number) => {
  const line = oneLine(words);
  if (line.length <= max) return line;
  const sentence = line.slice(0, max).match(/^.{20,}[.!?।](?=\s)/)?.[0];
  if (sentence) return sentence;
  const short = line.slice(0, max + 1);
  return (short.includes(" ") ? short.slice(0, short.lastIndexOf(" ")) : short.slice(0, max)).replace(/[\s,;:.-]+$/, "");
};

/** Text for the Play Store page, inside Google's length limits. */
export function storeListing(brief: Brief) {
  const field = features.fields[0];
  const chosen = field.kind === "many" ? field.options.filter((o) => list(brief, "features").includes(o.id)).map((o) => `• ${o.label}`) : [];
  const contact = [text(brief, "email").trim(), text(brief, "phone").trim()].filter(Boolean).join("\n");
  const full = [text(brief, "about").trim(), text(brief, "path") !== "website" && chosen.length ? `App me kya milega:\n${chosen.join("\n")}` : "", contact ? `Sampark:\n${contact}` : ""].filter(Boolean).join("\n\n");
  return { name: oneLine(text(brief, "name")), short: cut(text(brief, "about"), STORE_LIMITS.short), full: full.slice(0, STORE_LIMITS.full) };
}

/** A first draft from the answers. The customer has to read and correct it before publishing. */
export function privacyPolicy(brief: Brief, date: string): string {
  const chosen = text(brief, "path") === "website" ? [] : list(brief, "features");
  const name = oneLine(text(brief, "name"));
  const email = text(brief, "email").trim();
  const login = text(brief, "login");
  const collected = [
    { google: "Your name, email address and profile photo from your Google account, when you sign in.", email: "Your email address, when you create an account.", phone: "Your phone number, when you sign in with OTP." }[login],
    chosen.some((f) => ["cart", "booking", "enquiry"].includes(f)) ? "The details you type in orders, bookings or enquiries, such as name, phone number and address." : "",
    chosen.includes("camera") ? "Photos that you choose to upload." : "",
    chosen.includes("reviews") ? "Ratings and reviews that you post." : "",
    chosen.includes("notify") ? "A device token used to send you notifications." : "",
    text(brief, "pay") === "gateway" ? "Payment status and transaction ID. Card and UPI details are handled by the payment gateway and are not stored by us." : "",
    text(brief, "pay") === "digital" ? "Purchase status from Google Play. Payment details are handled by Google." : "",
    text(brief, "path") === "website" ? `Information collected by our website ${text(brief, "website").trim()}, which this app opens.` : "",
  ].filter(Boolean) as string[];
  const usesFirebase = login !== "none" || text(brief, "data") === "admin" || chosen.includes("notify");
  return [
    `Privacy Policy for ${name}`,
    `Last updated: ${date}`,
    `This policy explains what the ${name} Android app does with your information.`,
    `Information we collect\n${collected.length ? collected.map((c) => `- ${c}`).join("\n") : "- The app does not ask you for personal information."}`,
    ...(collected.length ? ["How we use it\nWe use this information only to run the app, provide what you asked for and answer you. We do not sell it."] : []),
    ...(usesFirebase ? ["Service providers\nThe app uses Google Firebase to store data and provide sign-in or notifications. Google processes this data on our behalf."] : []),
    `Deleting your data\n${login !== "none" ? "You can delete your account inside the app, or email us" : "Email us"} at ${email} to have your data deleted. We may keep records that the law requires us to keep.`,
    `Children\n${text(brief, "age") === "kids" ? "Children may use this app. A parent can email us to see or delete a child's information." : `This app is not meant for children under ${text(brief, "age") === "18" ? 18 : 13}.`}`,
    `Contact\n${name}\n${email}`,
  ].join("\n\n");
}
