import type { IconName } from "@/components/Icons";

/**
 * Everything the all-in-one platform offers, shown on the home page.
 * Set `live: true` and an `href` once customers can use the service from their dashboard.
 * `draftOnly` is for a page that is open but cannot publish yet: Google and YouTube ads
 * need GOOGLE_OAUTH_CLIENT_ID and GOOGLE_OAUTH_CLIENT_SECRET on the server first.
 */
export type Service = { title: string; desc: string; icon: IconName; live: boolean; href?: string; draftOnly?: boolean };

export const services: Service[] = [
  { title: "WhatsApp API & CRM", desc: "Leads, inbox, template campaigns and chatbot replies in one CRM.", icon: "whatsapp", live: true, href: "/dashboard/lead-crm" },
  { title: "Facebook & Meta Ads", desc: "Build a Meta ad from your phone by answering simple questions.", icon: "facebook", live: true, href: "/dashboard/ad-maker" },
  { title: "Instagram Ads", desc: "Reach customers on Instagram from the same Ad Maker.", icon: "spark", live: true, href: "/dashboard/ad-maker" },
  { title: "Social Media Management", desc: "Publish or schedule posts, reels and stories on Facebook and Instagram.", icon: "send", live: true, href: "/dashboard/social" },
  { title: "Google Ads", desc: "Show up when people search for what you sell.", icon: "search", live: true, href: "/dashboard/google-ads", draftOnly: true },
  { title: "YouTube Ads", desc: "Promote your business with video ads on YouTube.", icon: "play", live: true, href: "/dashboard/youtube-ads", draftOnly: true },
  { title: "Google Maps Listing", desc: "Prepare your listing step by step and put your shop on Google Maps.", icon: "pin", live: true, href: "/dashboard/google-maps" },
  { title: "Website Development", desc: "Answer a few questions and get a website for your business.", icon: "globe", live: true, href: "/dashboard/website-maker" },
  { title: "Mobile App Development", desc: "Plan and build a mobile app, one step at a time.", icon: "bolt", live: true, href: "/dashboard/app-maker" },
  { title: "Android App Publishing", desc: "Guided steps to test your app and publish it on Google Play.", icon: "shield", live: true, href: "/dashboard/app-maker" },
  { title: "AI Video Creation", desc: "Say what video you want, get the prompt and the right AI tool with its price.", icon: "play", live: true, href: "/dashboard/ai-video" },
  { title: "Prompt Engineering", desc: "Turn a simple idea into a professional AI prompt.", icon: "bot", live: true, href: "/dashboard/prompt-maker" },
];
