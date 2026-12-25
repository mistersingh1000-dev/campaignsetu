/**
 * The road from finished answers to a live app on Google Play, one step at a time.
 * Checked against Google's help pages in December 2026. Button names stay in English, as Google shows them.
 */

import { list, text, type Brief } from "./brief";
import { needsTesters, packageName, TARGET_API } from "./app-brief";

export const TESTERS = 12;
export const TEST_DAYS = 14;

export type AppPhase = "build" | "phone" | "account" | "store" | "upload" | "testing" | "live";
export type AppTool = "prompt" | "listing" | "images" | "privacy" | "package" | "testers";
export type AppGuideStep = { id: string; phase: AppPhase; title: string; points: string[]; note?: string; links?: { label: string; href: string }[]; tool?: AppTool };

export const APP_PHASES: { id: AppPhase; title: string }[] = [
  { id: "build", title: "App banayein" },
  { id: "phone", title: "Phone par chala kar dekhein" },
  { id: "account", title: "Google Play Console kharidein" },
  { id: "store", title: "Store page ka saaman" },
  { id: "upload", title: "App upload karein" },
  { id: "testing", title: "Google testing" },
  { id: "live", title: "Live karein" },
];

const PLAY = "https://play.google.com/console";
const HELP = "https://support.google.com/googleplay/android-developer/answer";

function buildSteps(brief: Brief): AppGuideStep[] {
  const path = text(brief, "path");
  const firebase: AppGuideStep = {
    id: "firebase", phase: "build", title: "Firebase jodein",
    points: [
      "Login, admin screen ya notification ka data Firebase me rehta hai. AI ne jo Firebase steps bataye hain, unhe ek ek karke karein.",
      "Firebase console me Create a project dabayein aur app ka naam likhein.",
      `Android app jodein aur package name me ye likhein: ${packageName(brief)}`,
      path === "studio" ? "AI Studio khud Firebase jodne ko pooche to Allow karein. Tab upar wale do kaam wahi kar deta hai." : "google-services.json file download karke project ke app folder me rakhein.",
      "Firestore ke Rules me \"allow read, write: if true\" kabhi na chhodein. Isse koi bhi aapka data badal sakta hai.",
    ],
    note: text(brief, "login") === "phone" ? "Phone OTP ke liye Firebase me billing (Blaze plan) chalu karni padti hai aur SMS ka paisa lagta hai." : undefined,
    links: [{ label: "Firebase console", href: "https://console.firebase.google.com" }],
  };
  const needsFirebase = text(brief, "login") !== "none" || text(brief, "data") === "admin" || list(brief, "features").includes("notify");

  if (path === "website") return [
    {
      id: "web-check", phase: "build", title: "Website ki jaanch karein",
      points: ["PWABuilder kholein, website ka link daalein aur Start dabayein.", "Jo cheez kam batayi jaye (manifest, icon), wo website banane wale se theek karwayein.", "Website phone par kholkar dekhein: har page tez khule, koi button toota na ho."],
      links: [{ label: "PWABuilder kholein", href: "https://www.pwabuilder.com" }],
    },
    {
      id: "web-package", phase: "build", title: "Website se app file banayein", tool: "package",
      points: ["PWABuilder me Package For Stores dabayein, phir Android chunein.", "Package ID me neeche wala naam daalein. App name bhi check karein.", "Signing key me New chunein, taaki nayi key bane.", "Download dabayein aur ZIP file kholein. Google Play ke liye .aab file aur phone par jaanch ke liye .apk file milegi."],
      note: "ZIP me signing key ki file aur password bhi hote hain. Ise Google Drive me sambhal kar rakhein aur kisi ko na bhejein. App ke har update me yahi key lagegi.",
    },
  ];

  if (path === "studio") return [
    {
      id: "studio-build", phase: "build", title: "AI Studio me app banwayein", tool: "prompt",
      points: ["Neeche se prompt copy karein.", "Google AI Studio kholkar apne Google account se login karein. Laptop ka Chrome sabse sahi rehta hai.", "Build me jaakar platform me Android chunein.", "Prompt paste karke bhej dein. App banne me kuch minute lagte hain."],
      links: [{ label: "Google AI Studio kholein", href: "https://aistudio.google.com/apps" }],
    },
    ...(needsFirebase ? [firebase] : []),
    {
      id: "studio-fix", phase: "build", title: "App dekhein aur sudharwayein",
      points: ["App browser ke andar bane phone me khulegi. Har button dabakar dekhein.", "Jo badalna ho, chat me seedhi bhasha me likhein. Ek baar me ek hi badlaav likhein.", "Apni asli photo, rate, phone number aur address daalwayein. Namune wali koi cheez na bache."],
      note: "Beech beech me ZIP download karke rakhein, taaki app ka code aapke paas bhi rahe.",
    },
  ];

  const provider = text(brief, "ai");
  const connect: AppGuideStep = provider === "openai" || provider === "claude" ? {
    id: `connect-${provider}`, phase: "build", title: `${provider === "openai" ? "ChatGPT" : "Claude"} jodein`,
    points: [
      "Neeche wale link se API key banayein. Billing me thoda credit daalna hoga.",
      "Android Studio me Settings kholein, phir Tools → AI → Model Providers.",
      "Add dabayein aur Third-Party Remote Provider chunein.",
      `URL me ye likhein: ${provider === "openai" ? "https://api.openai.com/v1" : "https://api.anthropic.com"}`,
      "API key paste karein, Refresh dabayein, model chunein aur OK karein.",
      "AI chat window me neeche model ki list se apna model chunein.",
    ],
    note: "API key password jaisi hai. Kisi ko na bhejein.",
    links: [provider === "openai" ? { label: "OpenAI API key banayein", href: "https://platform.openai.com/api-keys" } : { label: "Claude API key banayein", href: "https://platform.claude.com/settings/keys" }, { label: "Google ki guide", href: "https://developer.android.com/studio/gemini/use-a-remote-model" }],
  } : {
    id: "connect-gemini", phase: "build", title: "Gemini jodein",
    points: ["Android Studio me upar right side account icon se apne Google account me login karein.", "Right side Gemini ka icon dabayein aur terms accept karein.", "Free model turant chalta hai. Key ki zaroorat nahi."],
    links: [{ label: "Google ki guide", href: "https://developer.android.com/studio/gemini/create-a-new-project-with-ai" }],
  };
  return [
    {
      id: "install", phase: "build", title: "Android Studio download aur install karein",
      points: ["Ye Google ka free software hai. Laptop me kam se kam 8 GB RAM chahiye, 16 GB ho to behtar.", "Neeche wale link se download karein aur file kholkar Next dabate jaayein.", "Pehli baar khulne par Standard setup chunein. Baaki files download hone dein, isme time lagta hai."],
      links: [{ label: "Android Studio download", href: "https://developer.android.com/studio" }],
    },
    connect,
    {
      id: "android-build", phase: "build", title: "Prompt se app banwayein", tool: "prompt",
      points: provider === "openai" || provider === "claude"
        ? ["New Project → Empty Activity chunein. Name me app ka naam aur Package name me prompt wala Application ID likhein, phir Finish.", "AI chat window kholein, Agent mode aur apna model chunein.", "Neeche se prompt copy karke paste karein. Logo ya sample photo ho to saath me attach karein.", "AI jo badlaav dikhaye, unhe Accept karein. Wo app khud build karke errors theek karta hai."]
        : ["Welcome screen par New Project dabayein, phir Create with AI chunein.", "Neeche se prompt copy karke paste karein. Sample design ki photo ho to attach karein. Next dabayein.", "App ka naam likhkar Finish dabayein.", "AI pehle plan dikhata hai. Theek lage to Approve karein. App ban kar tayyar ho jayegi."],
    },
    ...(needsFirebase ? [firebase] : []),
    {
      id: "android-fix", phase: "build", title: "Galtiyan theek karwayein",
      points: ["Upar hara Run button dabayein. App laptop par bane phone me khulegi.", "Laal error aaye to use copy karke AI chat me daalein aur likhein: ise theek karo.", "Apni asli photo, rate, phone number aur address daalwayein. Namune wali koi cheez na bache."],
    },
  ];
}

const phoneSteps = (path: string): AppGuideStep[] => [
  {
    id: `phone-${path}`, phase: "phone", title: "App apne phone me daalein",
    points: path === "website"
      ? ["ZIP wali .apk file apne Android phone par bhejein.", "File kholein. Phone pooche to is baar ke liye install allow karein.", "App me website sahi khul rahi hai, ye dekhein. Upar address bar dikhe to abhi chinta na karein, wo aage theek hogi."]
      : [
        "Phone me Settings → About phone → Build number ko 7 baar dabayein. Developer options khul jayega.",
        "Developer options me USB debugging chalu karein aur phone ko cable se laptop me lagayein.",
        path === "studio" ? "Chrome me AI Studio ka Install on Device dabayein, phone chunein aur phone par Allow dabayein." : "Android Studio me upar phone ki list se apna phone chunein aur Run dabayein. Phone par Allow dabayein.",
        "Cable nahi hai to ye step chhod dein. Aage internal testing ke link se bhi phone me app aa jayegi.",
      ],
  },
  {
    id: "phone-check", phase: "phone", title: "Poori app ek baar check karein",
    points: ["Har screen kholein aur har button dabayein.", "Internet band karke dekhein: app band nahi honi chahiye.", "Ek dost ko phone dein aur bina bataye chalane dein. Jahan wo atke, wahan sudhar karwayein."],
  },
];

function accountSteps(brief: Brief): AppGuideStep[] {
  const choice = text(brief, "console");
  if (choice === "exempt" || choice === "recent") return [{
    id: "console-ready", phase: "account", title: "Apna Play Console account check karein",
    points: ["Play Console me login karein.", "Upar koi warning ya verification baaki dikhe to pehle use poora karein."],
    links: [{ label: "Play Console kholein", href: PLAY }],
  }];
  const company = choice === "company";
  return [
    {
      id: company ? "papers-company" : "papers-personal", phase: "account", title: "Pehle ye cheezein tayyar rakhein",
      points: [
        "Ek Google account jo hamesha aapke paas rahega. Aapki umar 18 ya usse zyada honi chahiye.",
        "Visa, Mastercard ya American Express card, jisme international payment chalu ho. Prepaid card nahi chalta.",
        ...(company
          ? ["Company ka D-U-N-S number. Ye free hai par aane me 30 din tak lag sakte hain, isliye aaj hi apply karein.", "Company ki website, phone number, aur company ke kaagaz. Naam aur address har jagah ek jaisa ho."]
          : ["Sarkari ID, jis par wahi naam ho jo aap account me likhenge.", "Ek asli Android phone. Google usi se account verify karta hai."]),
      ],
      note: company ? "Google Play par company ka naam, address, phone aur email sabko dikhta hai." : "Google Play par aapka asli naam, desh aur email sabko dikhta hai. App se kamaai karenge to poora address bhi dikhega.",
      links: [{ label: "Google ki poori list", href: `${HELP}/13628312` }],
    },
    {
      id: "console-buy", phase: "account", title: "Account kharidein: $25, sirf ek baar",
      points: ["Neeche wale link se Google Play Console kholein aur login karein.", `Account type me ${company ? "An organization" : "Yourself"} chunein.`, "Naam, address, phone aur email bharein, phir terms accept karein.", "$25 card se dein. Rupaye me rate aur charges aapka bank lagata hai. Ye har saal nahi dena hota."],
      note: "Naam ya ID galat hone par account band ho sakta hai aur fees wapas nahi milti. Sab kuch ID ke hisaab se hi bharein.",
      links: [{ label: "Play Console account banayein", href: `${PLAY}/signup` }],
    },
    {
      id: company ? "verify-company" : "verify-personal", phase: "account", title: "Verification poora karein",
      points: ["Play Console ke Home par jo kaam baaki dikhein, unhe ek ek karke karein: ID, phone aur email.", ...(company ? ["Website ki verification maange to Google Search Console se karein."] : ["Phone me Play Console app install karke login karein. Isse device verify hota hai."]), "Google ka email aane tak ruk sakte hain. Tab tak agle hisse ka saaman tayyar karein."],
      links: [{ label: "Play Console kholein", href: PLAY }],
    },
  ];
}

const storeSteps: AppGuideStep[] = [
  { id: "listing", phase: "store", title: "Naam aur description", tool: "listing", points: ["Ye text aapke jawabon se bana hai. Upload ke time yahin se copy karna hai.", "Padhkar dekh lein. \"No. 1\", \"best\" ya \"free\" jaise shabd naam me na likhein, Google mana karta hai."] },
  { id: "images", phase: "store", title: "Icon aur banner", tool: "images", points: ["Logo chunein. Play Store ke size ka icon aur banner yahin ban jayega.", "App ki kam se kam 2 screenshot phone se lein. 4 ya zyada ho to page achha dikhta hai."], note: "Screenshot me kisi customer ka naam ya number na dikhe." },
  { id: "privacy", phase: "store", title: "Privacy policy ka link", tool: "privacy", points: ["Har app ke liye privacy policy ka public link zaroori hai.", "Neeche ka draft padhein, jo galat ho theek karein, phir copy karein.", "Apni website par naya page banakar paste karein. Website nahi hai to Google Sites par free page banayein aur Publish dabayein.", "Wahi link app ke Settings me bhi lagayein."], links: [{ label: "Google Sites kholein", href: "https://sites.google.com/new" }] },
];

function uploadSteps(brief: Brief): AppGuideStep[] {
  const path = text(brief, "path");
  const login = text(brief, "login") !== "none";
  const create: AppGuideStep = {
    id: "create-app", phase: "upload", title: "Play Console me app banayein", tool: "package",
    points: ["Play Console me Create app dabayein.", "App ka naam aur neeche wala package name daalein.", "App chunein, phir Free. Free app ko baad me Paid nahi bana sakte.", "Contact email likhein, teeno declarations par tick karein aur Create app dabayein."],
    note: "Package name kabhi nahi badalta. Wahi hona chahiye jo app me hai.",
    links: [{ label: "Play Console kholein", href: PLAY }],
  };
  const content: AppGuideStep = {
    id: "app-content", phase: "upload", title: "Google ke sawalon ke jawab dein",
    points: [
      "Play Console me Monitor and improve → Policy and programs → App content kholein.",
      "Privacy policy: apna link daalein.",
      "Ads: app me ad nahi hai to No.",
      login ? "Sign-in details: Google ki team ke liye ek test login (ID aur password) banakar dein. Iske bina app reject hoti hai." : "Sign-in details: likhein ki app bina login ke khulti hai.",
      `Target audience: ${text(brief, "age") === "kids" ? "bachchon ki sahi umar bhi chunein. Families ke extra sawal aayenge" : text(brief, "age") === "13" ? "13-15, 16-17 aur 18+ chunein" : "sirf 18 and over chunein"}.`,
      "Content rating: chhota sa form sach sach bharein.",
      "Data safety: privacy policy me jo data likha hai, wahi yahan bhi batayein.",
      ...(login ? ["Data deletion: account delete karne ka link daalein. Privacy policy wale page par iska tareeka likha ho to wahi link chalega."] : []),
      "Baaki jo form dikhein (Government, Financial, Health), unme sahi jawab chunein.",
    ],
    note: "Galat jawab dene par app baad me bhi hat sakti hai.",
    links: [{ label: "Google ki guide", href: `${HELP}/9859455` }],
  };
  const page: AppGuideStep = {
    id: "store-page", phase: "upload", title: "Store page bharein", tool: "listing",
    points: ["Play Console me Dashboard kholein aur Set up your store listing dabayein.", "Neeche se naam, short aur full description copy karke daalein.", "Icon, banner (Feature graphic) aur screenshots upload karein.", "Category chunein, contact email daalein aur Save karein."],
  };
  const join = "Testers tab me Create email list dabayein, apna Gmail daalein aur Save karein. Phir testing link kholkar app phone me install karein.";
  if (path === "studio") return [
    {
      id: "studio-publish", phase: "upload", title: "AI Studio se Play Console me bhejein",
      points: ["AI Studio me Settings → Publish kholein.", "Publish to Play Store dabayein aur usi Google account se login karein jisme Play Console hai.", "AI Studio app ko sign karke Internal testing me daal deta hai. App Play Console me dikhne lagegi.", join],
      note: "AI Studio sirf internal testing tak bhejta hai. Aage ka kaam Play Console me hota hai.",
      links: [{ label: "Google ki guide", href: "https://ai.google.dev/gemini-api/docs/aistudio-android" }],
    },
    page, content,
  ];
  return [
    create, page, content,
    ...(path === "android" ? [{
      id: "sign", phase: "upload" as const, title: "Upload karne wali file banayein",
      points: ["Android Studio me Build → Generate Signed Bundle / APK kholein.", "Android App Bundle chunein, Next dabayein.", "Key store path ke neeche Create new dabayein. Password likhein, Validity 25 saal rakhein, apna naam bharein.", "Next, phir release chunein aur Create dabayein.", "Neeche aaye message me locate dabane par .aab file mil jayegi."],
      note: "Key file (.jks) aur password Google Drive me sambhal kar rakhein. Har update me yahi lagenge.",
      links: [{ label: "Google ki guide", href: "https://developer.android.com/studio/publish/app-signing" }],
    }] : []),
    {
      id: "internal", phase: "upload", title: "App upload karke khud install karein",
      points: ["Play Console me Test and release → Testing → Internal testing kholein.", "Create new release dabayein. Play App Signing ka option aaye to accept karein.", ".aab file upload karein, Next dabayein, phir rollout karein.", join],
      note: `"Target API level" ka error aaye to app me targetSdk ${TARGET_API} karwakar nayi file banayein. "Version code" ka error aaye to version code 1 badha dein.`,
      links: [{ label: "Google ki guide", href: `${HELP}/9859348` }],
    },
    ...(path === "website" ? [{
      id: "assetlinks", phase: "upload" as const, title: "App se address bar hatayein",
      points: ["Play Console me App integrity ke andar App signing kholein aur SHA-256 certificate fingerprint copy karein.", "PWABuilder ke ZIP me assetlinks.json file hai. Usme ye fingerprint bhi jodein, purana rehne dein.", "File ko website par is jagah upload karwayein: /.well-known/assetlinks.json", "App ko phone se hatakar testing link se dobara install karein. Address bar chala jana chahiye."],
      note: "Ye kaam website banane wala 5 minute me kar deta hai. Use ye step dikha dein.",
    }] : []),
  ];
}

function testingSteps(brief: Brief): AppGuideStep[] {
  const upload = "Play Console me Test and release → Testing → Closed testing kholein aur Manage track dabayein.";
  if (!needsTesters(brief)) return [{
    id: "own-test", phase: "testing", title: "Apne logon se jaanch karwayein",
    points: ["Aapke account par 12 logon wali testing zaroori nahi hai.", "Phir bhi 4-5 logon ko internal testing ka link bhejein aur do-teen din chalane dein.", "Jo galti mile, use theek karke nayi file upload karein."],
  }];
  return [
    {
      id: "closed-setup", phase: "testing", title: "Closed testing chalu karein",
      points: [upload, "Countries me India jodein.", "Testers me Create email list dabayein aur testers ke Gmail daalein.", "Releases me Create new release dabayein. Add from library se internal testing wali file chunein, ya nayi file upload karein.", "Rollout karein, phir Publishing overview me jaakar Send for review dabayein.", "Google ki jaanch ke baad Testers tab me testing link milega."],
      note: "Internal testing ke din is 14 din me nahi ginte. Closed testing hi chalu karni hai.",
      links: [{ label: "Google ki guide", href: `${HELP}/9845334` }],
    },
    {
      id: "testers", phase: "testing", title: `${TESTERS} logon se ${TEST_DAYS} din testing`, tool: "testers",
      points: [`Kam se kam ${TESTERS} log link kholkar Become a tester dabayein aur app install karein. 15-20 logon ko jodein, taaki koi nikal jaye to ginti kam na ho.`, `Sab log lagataar ${TEST_DAYS} din jude rahein. Beech me nikalne wale ke din dobara 1 se shuru hote hain.`, "Testers har do-teen din me app kholein aur apni raay bhejein. Google poochta hai ki unhone kya kaha aur aapne kya sudhara.", "Is beech ek-do sudhar karke naya version bhi daalein."],
      note: "Asli log hi jodein: dost, parivaar, staff, customers. Nakli testers se Google mana kar sakta hai.",
      links: [{ label: "Google ka rule", href: `${HELP}/14151465` }],
    },
    {
      id: "apply", phase: "testing", title: "Live hone ki permission maangein",
      points: ["14 din poore hone par Play Console ke Dashboard me Apply for production dabayein.", "Testing ke baare me: log kaise jode, unhone kya chalaya, kya raay di.", "App ke baare me: kiske liye hai, kya kaam aati hai, pehle saal kitne install honge.", "Tayyari ke baare me: testing ke baad kya badla. Jo sach me badla wahi likhein."],
      note: "Jawab aam taur par 7 din me aata hai. Mana ho jaye to email me likhi kami theek karein, testing chalu rakhein aur dobara apply karein.",
    },
  ];
}

const liveSteps = (path: string): AppGuideStep[] => [
  {
    id: "production", phase: "live", title: "App ko sabke liye live karein",
    points: ["Play Console me Test and release → Production kholein.", "Countries me India (ya jahan app chahiye) jodein.", "Create new release dabayein aur Add from library se testing wali aakhri file chunein.", "Next dabayein, jaanch kar Start rollout to production karein.", "Publishing overview me Send for review baaki dikhe to use dabayein."],
    note: "Google pehle app ki jaanch karta hai. Nayi app me kuch din lag sakte hain. Email aane tak ruk jaayein.",
    links: [{ label: "Play Console kholein", href: PLAY }],
  },
  {
    id: "share", phase: "live", title: "Link sabko bhejein",
    points: ["App live hone par Google Play ka link customers ko WhatsApp par bhejein.", "Link apni website, Google Maps listing aur Instagram bio me lagayein.", "Khush customers se rating maangein. Paise ya inaam dekar rating lena mana hai."],
  },
  {
    id: "update", phase: "live", title: "App ko chalu rakhein",
    points: [
      path === "studio" ? "Badlaav AI Studio me karwayein aur dobara Publish karein. Phir Play Console me wahi file Production me daalein." : path === "website" ? "Website badalne par app apne aap badalti hai. App ki file sirf icon, naam ya Google ke naye rule ke liye dobara banani hoti hai." : "Badlaav karwakar version code 1 badhayein, usi key se nayi .aab file banayein aur Production me upload karein.",
      "Play Console ke email padhte rahein. Google har saal naya Android version maangta hai. Update na karne par app naye phones par dikhna band ho jaati hai.",
    ],
  },
];

export function appGuide(brief: Brief): AppGuideStep[] {
  const path = text(brief, "path");
  return [...buildSteps(brief), ...phoneSteps(path), ...accountSteps(brief), ...storeSteps, ...uploadSteps(brief), ...testingSteps(brief), ...liveSteps(path)];
}

export const cleanDone = (raw: unknown): string[] =>
  Array.isArray(raw) ? [...new Set(raw.filter((id): id is string => typeof id === "string" && /^[a-z0-9-]{1,40}$/.test(id)))].slice(0, 80) : [];

export function guideProgress(brief: Brief, done: string[]) {
  const steps = appGuide(brief);
  const count = steps.filter((s) => done.includes(s.id)).length;
  return { steps, done: count, total: steps.length, next: steps.find((s) => !done.includes(s.id)) || null, percent: Math.round((count / steps.length) * 100) };
}

const DAY = 24 * 60 * 60 * 1000;
export const cleanDay = (raw: unknown) => (typeof raw === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw) && !Number.isNaN(Date.parse(raw)) && new Date(raw).toISOString().slice(0, 10) === raw ? raw : "");

/** `started` is the day the twelfth tester joined; `today` is the customer's own date. Both YYYY-MM-DD. */
export function testingClock(started: string, today: string) {
  const applyOn = new Date(Date.parse(started) + TEST_DAYS * DAY).toISOString().slice(0, 10);
  const passed = Math.floor((Date.parse(today) - Date.parse(started)) / DAY);
  return { applyOn, passed: Math.max(0, Math.min(TEST_DAYS, passed)), ready: passed >= TEST_DAYS };
}
