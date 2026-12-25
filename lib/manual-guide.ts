// Click-by-click guide for customers who connect their own Meta app manually.
// Menu names follow Meta's screens (English); explanations are in simple Hinglish.

export type GuideStep = { title: string; link?: { label: string; href: string }; points: string[]; copy?: string };
export type GuidePart = { id: string; title: string; intro: string; steps: GuideStep[] };

export const SITE = "https://lasmediaagency.online";
export const WA_WEBHOOK = `${SITE}/api/webhooks/whatsapp`;
export const PAGE_WEBHOOK = `${SITE}/api/webhooks/facebook-leads`;

export const beforeYouStart = [
  "Ek Facebook account jo aapke Business Portfolio (business.facebook.com) ka Admin ho.",
  "Ek phone number jo abhi kisi WhatsApp / WhatsApp Business app me use nahi ho raha (ya pehle us app se delete karein). Is number par OTP (SMS ya call) aana chahiye.",
  "Laptop/computer par Chrome. Mobile par Meta ke ye pages theek se nahi khulte.",
  "Ek notepad khol lein. Har step me jo cheez copy karni hai, wahan paste karke rakhein: Phone Number ID, WhatsApp Business Account ID, App Secret, Token.",
];

export const guideParts: GuidePart[] = [
  {
    id: "app",
    title: "Part 1: Apna Meta app banayein",
    intro: "Ye ek baar ka kaam hai. Isse aapka khud ka WhatsApp API account banega.",
    steps: [
      {
        title: "Meta for Developers kholein",
        link: { label: "developers.facebook.com/apps", href: "https://developers.facebook.com/apps" },
        points: [
          "Link kholein aur apne Facebook account se login karein.",
          "Pehli baar hai to \"Get Started\" aayega: apna naam/email confirm karke developer account bana lein.",
          "Ab \"Apps\" page khulega. Upar right me hara button \"Create app\" dabayein.",
        ],
      },
      {
        title: "App ka naam aur use case chunein",
        points: [
          "App name: apne business ka naam likhein (jaise \"Sharma Traders CRM\"), email check karein, \"Next\" dabayein.",
          "Use cases list aayegi. \"Connect with customers through WhatsApp\" select karein. \"Next\".",
          "Business portfolio wale step par apna business chunein. \"Next\".",
          "Last screen par \"Create app\" (ya \"Go to dashboard\") dabayein. Facebook password maange to daal dein.",
        ],
      },
      {
        title: "Privacy policy aur app details bharein (Publish ke liye zaroori)",
        points: [
          "Left menu me \"App settings\" → \"Basic\" kholein.",
          `\"Privacy policy URL\" me apni website ki privacy policy daalein. Agar aapki website nahi hai to ye daal sakte hain: ${SITE}/privacy-policy`,
          "\"Category\" me \"Business and pages\" chunein, \"App icon\" me apna logo (1024x1024) upload karein.",
          "Neeche \"Save changes\" dabayein.",
        ],
      },
      {
        title: "App Secret copy karein",
        points: [
          "Isi \"App settings\" → \"Basic\" page par \"App secret\" ke saamne \"Show\" dabayein.",
          "Facebook password daalein. 32 letters/numbers ka App Secret dikhega.",
          "Ise copy karke notepad me \"App Secret\" naam se paste karein.",
        ],
        copy: "App Secret",
      },
    ],
  },
  {
    id: "number",
    title: "Part 2: WhatsApp number jodein aur IDs copy karein",
    intro: "Yahan se aapko Phone Number ID aur WhatsApp Business Account ID milegi.",
    steps: [
      {
        title: "API Setup page kholein",
        points: [
          "App dashboard ke left menu me \"WhatsApp\" → \"API Setup\" (kuch accounts me \"Use cases\" → WhatsApp → \"Customize\" → \"API Setup\") kholein.",
          "Yahan ek test number pehle se diya hota hai. Hume apna asli number jodna hai.",
        ],
      },
      {
        title: "Apna number add karein",
        points: [
          "Page ke neeche \"Add phone number\" dabayein.",
          "WhatsApp Business profile: Display name (business ka naam), category aur description bharein. \"Next\".",
          "Apna number daalein, OTP ke liye \"Text message\" ya \"Phone call\" chunein, \"Next\".",
          "Number par aaya 6 digit code daalein aur \"Next\" dabayein.",
        ],
      },
      {
        title: "Phone Number ID aur WABA ID copy karein",
        points: [
          "API Setup page par \"From\" / \"Step 1\" wale dropdown me apna naya number chunein.",
          "Number ke neeche \"Phone number ID\" likha hoga. Copy karke notepad me paste karein.",
          "Usi jagah \"WhatsApp Business Account ID\" likha hoga. Ise bhi copy karein.",
          "Dhyan dein: ye dono sirf numbers hote hain (15-17 digit). Mobile number nahi.",
        ],
        copy: "Phone Number ID + WhatsApp Business Account ID",
      },
    ],
  },
  {
    id: "token",
    title: "Part 3: Permanent token banayein (kabhi expire na ho)",
    intro: "API Setup page wala temporary token 24 ghante me band ho jata hai. Isliye System User ka permanent token banana hai.",
    steps: [
      {
        title: "Business settings me System user banayein",
        link: { label: "business.facebook.com/settings/system-users", href: "https://business.facebook.com/settings/system-users" },
        points: [
          "Link kholein (sahi business portfolio select ho, upar left check karein).",
          "Left menu \"Users\" → \"System users\" → \"+ Add\" dabayein.",
          "Naam likhein (jaise \"crm-bot\"), role \"Admin\" chunein, \"Create system user\" dabayein.",
        ],
      },
      {
        title: "System user ko app aur WhatsApp account dein",
        points: [
          "Naye system user ke naam par click karein, phir \"Assign assets\" dabayein.",
          "\"Apps\" me apna app chunein aur \"Manage app\" / \"Full control\" on karein.",
          "\"WhatsApp accounts\" me apna WhatsApp account chunein aur \"Full control\" on karein.",
          "Facebook leads aur Messenger/Instagram DMs bhi chahiye to \"Pages\" me apna Page chunein aur \"Full control\" on karein.",
          "\"Assign assets\" dabayein. 1-2 minute baad page reload karein.",
        ],
      },
      {
        title: "Token generate karein",
        points: [
          "System user ke page par \"Generate token\" dabayein.",
          "App chunein. \"Token expiration\" me \"Never\" chunein.",
          "Permissions me ye tick karein: business_management, whatsapp_business_management, whatsapp_business_messaging.",
          "Facebook leads + DMs ke liye ye bhi tick karein: pages_show_list, pages_read_engagement, pages_manage_metadata, pages_manage_ads, leads_retrieval, pages_messaging, instagram_basic, instagram_manage_messages (jo list me na dikhe use chhod dein).",
          "\"Generate token\" dabayein. Lamba token (EAA... se shuru) dikhega. Abhi copy kar lein, ye dobara nahi dikhega.",
        ],
        copy: "Permanent token",
      },
    ],
  },
  {
    id: "connect",
    title: "Part 4: Las Media Agency dashboard me paste karein",
    intro: "Ab saari cheezein hamare dashboard me daalni hain.",
    steps: [
      {
        title: "Manual API Connect form kholein",
        link: { label: "lasmediaagency.online/dashboard/channels", href: "/dashboard/channels" },
        points: [
          "Login karke \"Channels\" page kholein. \"Manual API Connect\" form dikhega.",
          "Phone Number ID, WhatsApp Business Account ID, Permanent token aur App Secret apni-apni jagah paste karein.",
          "\"6 digit PIN\": apni marzi ka 6 number ka PIN likhein (number register karne ke liye). Agar number pehle se API par chal raha hai to khali chhod dein. PIN yaad rakhein.",
          "\"Connect WhatsApp\" dabayein. Sab sahi hua to hara \"Connected\" aayega.",
        ],
      },
      {
        title: "Webhook details copy karein",
        points: [
          "Connect hone ke baad form ke neeche 2 cheezein dikhengi: \"Callback URL\" aur \"Verify token\".",
          "Dono ke saamne \"Copy\" button hai. Inhe agle Part me Meta par paste karna hai.",
        ],
        copy: "Callback URL + Verify token",
      },
    ],
  },
  {
    id: "webhook",
    title: "Part 5: Webhook lagayein (customer ke message CRM me aayenge)",
    intro: "Iske bina aapke customers ke reply CRM me nahi aayenge aur chatbot jawab nahi dega.",
    steps: [
      {
        title: "WhatsApp webhook",
        link: { label: "developers.facebook.com/apps", href: "https://developers.facebook.com/apps" },
        points: [
          "Apna app kholein → left menu \"WhatsApp\" → \"Configuration\".",
          "\"Webhook\" section me \"Edit\" dabayein.",
          `\"Callback URL\" me paste karein: ${WA_WEBHOOK}`,
          "\"Verify token\" me dashboard wala Verify token paste karein. \"Verify and save\" dabayein.",
          "Neeche \"Webhook fields\" me \"messages\" ke saamne \"Subscribe\" dabayein.",
        ],
      },
      {
        title: "Facebook Page webhook (ad leads + Messenger)",
        points: [
          "App dashboard me left menu \"Webhooks\" kholein (na dikhe to \"Add product\" se \"Webhooks\" jodein).",
          "Upar dropdown me \"Page\" chunein → \"Subscribe to this object\".",
          `Callback URL: ${PAGE_WEBHOOK}  |  Verify token: wahi dashboard wala token. \"Verify and save\".`,
          "List me \"leadgen\", \"messages\" aur \"messaging_postbacks\" ke saamne \"Subscribe\" dabayein.",
          "Instagram DMs ke liye dropdown me \"Instagram\" chunein, wahi URL aur token daalein, aur \"messages\" Subscribe karein.",
        ],
      },
      {
        title: "Page dashboard me connect karein",
        link: { label: "Lead CRM → Connect your Facebook Page", href: "/dashboard/lead-crm" },
        points: [
          "Facebook Page kholein → \"About\" / \"Page transparency\" me Page ID milegi (sirf numbers). Copy karein.",
          "Dashboard me Lead CRM → \"Manual Page connect\" me Page ID, wahi Permanent token aur App Secret paste karein → \"Connect Page\".",
          "Page par Instagram professional account linked hai to Instagram DMs apne aap jud jayenge.",
        ],
      },
    ],
  },
  {
    id: "publish",
    title: "Part 6: App ko Live (Publish) karein — sabse zaroori",
    intro: "Meta development mode wale app ko asli messages aur leads nahi bhejta. Publish karna hi padega.",
    steps: [
      {
        title: "Publish dabayein",
        points: [
          "App dashboard ke left menu me \"Publish\" (ya upar \"App mode: Development\" switch) kholein.",
          "Agar koi cheez missing batayi (privacy policy, icon, category) to Part 1 ka step 3 dobara karein.",
          "\"Publish\" dabayein. App mode \"Live\" ho jayega.",
        ],
      },
      {
        title: "Test karein",
        points: [
          "Kisi dusre phone se apne business number par \"Hi\" bhejein. 1 minute me dashboard ke Inbox / Lead CRM me dikhna chahiye.",
          "Automation me keyword rule banayein (jaise \"price\" → jawab). Dobara message bhejein, chatbot reply karega.",
          "Facebook lead test ke liye Meta ka \"Lead Ads Testing Tool\" use karein: developers.facebook.com/tools/lead-ads-testing",
        ],
      },
    ],
  },
  {
    id: "ads",
    title: "Part 7: Ad account jodein (phone se ad banane ke liye)",
    intro: "Facebook aur Instagram ads chalane hain tabhi ye part karein. Ek baar jodne ke baad ad phone se ban jaata hai.",
    steps: [
      {
        title: "System user ko ad account dein",
        link: { label: "business.facebook.com/settings/system-users", href: "https://business.facebook.com/settings/system-users" },
        points: [
          "Part 3 wala system user kholein → \"Assign assets\".",
          "\"Ad accounts\" me apna ad account chunein aur \"Full control\" (Manage ad account) on karein.",
          "\"Pages\" me apna Page bhi \"Full control\" ke saath diya hona chahiye.",
          "App dashboard me \"Marketing API\" use case / product juda hona chahiye. Na ho to \"Add use case\" se jodein.",
        ],
      },
      {
        title: "Ads permission wala token banayein",
        points: [
          "Wahin \"Generate token\" dabayein, app chunein, expiration \"Never\".",
          "Part 3 wali saari permissions ke saath ye bhi tick karein: ads_management, ads_read, pages_manage_ads.",
          "Naya token copy karein. Purana token bhi chalta rahega.",
        ],
        copy: "Ads wala token",
      },
      {
        title: "Ad account ID copy karke connect karein",
        link: { label: "lasmediaagency.online/dashboard/ad-maker", href: "/dashboard/ad-maker" },
        points: [
          "Meta Ads Manager kholein. Upar account ke naam ke saath bracket me lamba number likha hota hai, wahi ad account ID hai.",
          "Ads Manager → Billing me payment method (card, UPI ya balance) jodein.",
          "Dashboard me \"Ad Maker\" → \"Meta ad account\" me ID aur token paste karein → \"Ad account connect karein\".",
          "WhatsApp wale ad ke liye: Facebook Page → Settings → Linked accounts → WhatsApp me apna number jodein.",
        ],
      },
    ],
  },
  {
    id: "social",
    title: "Part 8: Post, reel aur story daalne ke liye Page aur Instagram jodein",
    intro: "Social Media Manager se post aur bulk upload karna hai tabhi ye part karein. Ek hi baar ka kaam hai.",
    steps: [
      {
        title: "Instagram ko Facebook Page se jodein",
        points: [
          "Instagram app → Settings → Account type → Professional account (Business ya Creator) chunein.",
          "Facebook Page → Settings → Linked accounts → Instagram me apna account jodein.",
        ],
      },
      {
        title: "System user ko Page aur Instagram dein",
        link: { label: "business.facebook.com/settings/system-users", href: "https://business.facebook.com/settings/system-users" },
        points: [
          "Part 3 wala system user kholein → \"Assign assets\".",
          "\"Pages\" me apna Page \"Full control\" ke saath dein. \"Instagram accounts\" dikhe to usme apna account bhi dein.",
        ],
      },
      {
        title: "Post karne wala token banayein",
        points: [
          "\"Generate token\" dabayein, app chunein, expiration \"Never\".",
          "Pehle wali saari permissions ke saath ye bhi tick karein: pages_show_list, pages_read_engagement, pages_manage_posts, instagram_basic, instagram_content_publish, business_management.",
          "Facebook reel par cover lagana ho to ye bhi: pages_manage_engagement, pages_read_user_content.",
          "Koi permission list me na dikhe to App dashboard → \"Use cases\" me \"Manage everything on your Page\" aur \"Instagram\" wale use case jodein.",
        ],
        copy: "Post karne wala token",
      },
      {
        title: "Dashboard me jodein",
        link: { label: "lasmediaagency.online/dashboard/social", href: "/dashboard/social" },
        points: [
          "\"Social Media Manager\" → \"Accounts\" me token paste karein → \"Page aur Instagram jodein\".",
          "YouTube ke liye token nahi chahiye: \"Google se sign in karke YouTube jodein\" dabayein.",
        ],
      },
    ],
  },
];

export const guideFaq = [
  { q: "Kya Meta approval / App Review chahiye?", a: "Apne hi business ke number aur Page ke liye aam taur par App Review nahi lagta, kyunki app aur assets aapke hi business ke hain. Lekin app ko Publish (Live) karna zaroori hai. Business verification na ho to Meta naye numbers par roz ke messages ki limit kam rakhta hai; verification se limit badhti hai." },
  { q: "\"Invalid OAuth access token\" error", a: "Token galat copy hua ya expire ho gaya. Part 3 se dobara token banayein, expiration \"Never\" rakhein." },
  { q: "Webhook \"Verify and save\" fail hota hai", a: "Callback URL bilkul same hona chahiye aur Verify token dashboard wala hi ho (shuru me \"cs_\"). Pehle dashboard me Connect complete karein." },
  { q: "Message aa raha hai par CRM me nahi dikh raha", a: "Check karein: (1) app Live hai, (2) WhatsApp Configuration me \"messages\" Subscribed hai, (3) dashboard me App Secret wahi hai jo App settings → Basic me hai." },
  { q: "Number pehle WhatsApp Business app me chal raha hai", a: "Us number ko API par lane ke liye WhatsApp app se account delete karna padta hai (chats chali jayengi). Ya naya number use karein." },
];
