export const site = {
  name: "CampaignSetu",
  shortName: "CampaignSetu",
  agencyName: "Las Media and Ads",
  domain:
    process.env.NEXT_PUBLIC_SITE_URL ||
    "https://lasmediaagency.online",
  tagline: "Independent business messaging, onboarding and automation",
  description:
    "Connect customer-owned WhatsApp Business Platform accounts with your own Meta app credentials, capture Meta ad leads into a built-in CRM, manage conversations and contacts, run consented template campaigns, and automate inbound replies from one dashboard.",
  email: "codecraftm@gmail.com",
  phone: "+91 70097 32517",
  whatsapp: "917009732517",
  whatsappMessage: "Hi, I am interested in the CampaignSetu platform.",

  // Owner-selected manual UPI payments, activated only after administrator verification.
  upiId: "9501216365@mbk",
  upiName: "Ludhiana ad Service",
  upiQrImage: "/upi-payment-ludhiana.jpeg",
};

export const nav = [
  { label: "Home", href: "/" },
  { label: "Features", href: "/features" },
  { label: "API Pricing", href: "/pricing" },
  { label: "CRM Pricing", href: "/crm-pricing" },
  { label: "API Setup", href: "/api-setup" },
  { label: "Dashboard", href: "/dashboard" },
  { label: "FAQ", href: "/faq" },
];

export const footerLinks = {
  Product: [
    { label: "Home", href: "/" },
    { label: "Features", href: "/features" },
    { label: "API Pricing", href: "/pricing" },
    { label: "CRM Pricing", href: "/crm-pricing" },
    { label: "Dashboard", href: "/dashboard" },
  ],
  Developers: [
    { label: "API Setup", href: "/api-setup" },
    { label: "Setup Guide", href: "/api-setup#app" },
    { label: "API Documentation", href: "/api-setup#connect" },
    { label: "Webhooks", href: "/api-setup#webhook" },
  ],
  Company: [
    { label: "Contact", href: "/contact" },
    { label: "Support tickets", href: "/dashboard/support" },
    { label: "FAQ", href: "/faq" },
  ],
  Legal: [
    { label: "Privacy Policy", href: "/privacy" },
    { label: "Terms & Conditions", href: "/terms" },
    { label: "Data Deletion", href: "/data-deletion" },
  ],
};

export type Plan = {
  id: string;
  name: string;
  price: number;
  per?: string;
  note?: string;
  badge?: string;
  highlight?: boolean;
  features: string[];
  cta: string;
};

const planCore = ["Manual API connect + guide", "Built-in lead CRM", "Inbox & contacts", "Template campaigns", "Keyword chatbot"];

export const plans: Plan[] = [
  { id: "monthly", name: "Monthly", price: 499, per: "/month", features: planCore, cta: "Start now" },
  { id: "quarterly", name: "3 Months", price: 999, per: "/quarter", features: [...planCore, "Priority support"], cta: "Choose plan" },
  { id: "halfyear", name: "6 Months", price: 1499, per: "/6 mo", features: [...planCore, "Onboarding assistance"], cta: "Choose plan" },
  { id: "yearly", name: "1 Year", price: 1999, per: "/year", badge: "Best seller", features: [...planCore, "Priority support"], cta: "Choose plan" },
  { id: "3year", name: "3 Years", price: 2999, per: "/3 yr", features: [...planCore, "Long-term access"], cta: "Choose plan" },
  { id: "5year", name: "5 Years", price: 3999, per: "/5 yr", features: [...planCore, "Long-term access"], cta: "Choose plan" },
  { id: "10year", name: "10 Years", price: 4999, per: "/10 yr", features: [...planCore, "Long-term access"], cta: "Choose plan" },
  {
    id: "lifetime",
    name: "Lifetime",
    price: 5999,
    note: "one-time platform access",
    badge: "Most popular",
    highlight: true,
    features: [...planCore, "Product updates included", "Priority support"],
    cta: "Buy lifetime plan",
  },
];

export const features = [
  { title: "Manual API Connect", desc: "Customers paste their own Phone Number ID, WABA ID, permanent token and App Secret, with a click-by-click setup guide.", icon: "spark" },
  { title: "Conversation Inbox", desc: "View inbound conversations and reply from the dashboard within applicable messaging rules.", icon: "inbox" },
  { title: "Contacts & Consent", desc: "Import and organize contacts with tags, marketing opt-in records and Do Not Message protection.", icon: "link" },
  { title: "Template Campaigns", desc: "Send Meta-approved WhatsApp templates to consented audiences or CRM tag segments.", icon: "send" },
  { title: "Keyword Chatbot", desc: "Create priority keyword rules and a default fallback reply with optional CRM tagging.", icon: "bot" },
  { title: "Signed Webhooks", desc: "Process authenticated Meta webhook events for messages and delivery/read status updates.", icon: "webhook" },
  { title: "Account Analytics", desc: "See conversation, contact, message, unread and connection metrics.", icon: "chart" },
  { title: "Subscription Access", desc: "7-day trial, paid access gating, automatic online checkout when configured and manual UPI fallback.", icon: "shield" },
];

export const signupSteps = [
  {
    n: 1,
    title: "Create your account",
    desc: "Register for CampaignSetu and start the 7-day platform trial.",
  },
  {
    n: 2,
    title: "Connect WhatsApp",
    desc: "Follow the setup guide: create your Meta app, add your number and generate a permanent System User token.",
  },
  {
    n: 3,
    title: "Paste details in the dashboard",
    desc: "Paste Phone Number ID, WABA ID, token and App Secret in Channels, then add the webhook URL and verify token to your Meta app.",
  },
  {
    n: 4,
    title: "Complete Meta verification",
    desc: "Publish your Meta app (Live mode) so real messages and leads reach the CRM. Business verification raises Meta's messaging limits.",
  },
  {
    n: 5,
    title: "Use automation tools",
    desc: "After activation, use inbox, contacts, templates, broadcasts and keyword chatbot rules from the dashboard.",
  },
];

export const faqs = [
  {
    q: "What is the WhatsApp Business Platform Cloud API?",
    a: "It is Meta's official programmatic WhatsApp interface for eligible businesses. Businesses can send and receive messages through approved integrations, subject to Meta's policies, permissions, templates and messaging rules.",
  },
  {
    q: "How do I connect my WhatsApp API?",
    a: "Create your own Meta app, add your number, generate a permanent System User token, and paste the IDs, token and App Secret in Dashboard → Channels. The API Setup guide shows every click.",
  },
  {
    q: "Do I need Meta approval?",
    a: "For your own business number and Page, App Review is usually not needed, but your Meta app must be published (Live). Meta still controls business verification, number eligibility and messaging limits.",
  },
  {
    q: "Can I use an existing WhatsApp number?",
    a: "It depends on the number's current WhatsApp setup and Meta's supported migration or coexistence options at the time you onboard it. Talk to support before deleting an existing account without confirming the migration path.",
  },
  {
    q: "Can I send bulk or marketing messages?",
    a: "Business-initiated messaging must follow Meta's current opt-in, template, category and policy requirements. CampaignSetu automatically excludes contacts without recorded marketing opt-in and contacts marked Do Not Message from campaigns.",
  },
  {
    q: "How does the chatbot work?",
    a: "You can create keyword or phrase rules, choose contains or exact matching, set rule priority, add a default fallback reply and optionally tag matching contacts. Replies run from authenticated inbound webhook events while the account subscription is active.",
  },
  {
    q: "Are Meta messaging charges included in the platform price?",
    a: "No. The prices shown are for CampaignSetu platform access. WhatsApp Business Platform usage charges billed by Meta are separate and depend on the customer's own account activity and Meta's current pricing.",
  },
  {
    q: "How are subscriptions activated?",
    a: "Pay using the displayed UPI QR and submit your transaction reference. Your request remains pending until an administrator verifies receipt and approves it. Approval activates the selected plan; submitting a reference alone does not activate access.",
  },
];

export const stats = [
  { value: 8, suffix: "", label: "Core platform capabilities" },
  { value: 7, suffix: " days", label: "Dashboard trial" },
  { value: 1, suffix: "", label: "Unified automation dashboard" },
  { value: 0, suffix: "", label: "Unsupported performance claims" },
];
