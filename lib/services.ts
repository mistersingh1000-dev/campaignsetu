import type { IconName } from "@/components/Icons";

/**
 * Everything the all-in-one platform offers, shown on the home page.
 * Set `live: true` once customers can use the service from their dashboard.
 */
export type Service = { title: string; desc: string; icon: IconName; live: boolean };

export const services: Service[] = [
  { title: "WhatsApp API & CRM", desc: "Leads, inbox, template campaigns and chatbot replies in one CRM.", icon: "whatsapp", live: true },
  { title: "Facebook & Meta Ads", desc: "Build a Meta ad from your phone by answering simple questions.", icon: "facebook", live: true },
  { title: "Instagram Ads", desc: "Reach customers on Instagram from the same Ad Maker.", icon: "spark", live: true },
  { title: "Social Media Management", desc: "Publish or schedule posts, reels and stories on Facebook and Instagram.", icon: "send", live: true },
  { title: "Google Ads", desc: "Show up when people search for what you sell.", icon: "search", live: false },
  { title: "YouTube Ads", desc: "Promote your business with video ads on YouTube.", icon: "play", live: false },
  { title: "Google Maps Listing", desc: "Prepare your listing step by step and put your shop on Google Maps.", icon: "pin", live: true },
  { title: "Website Development", desc: "Answer a few questions and get a website for your business.", icon: "report", live: false },
  { title: "Mobile App Development", desc: "Plan and build a mobile app, one step at a time.", icon: "bolt", live: true },
  { title: "Android App Publishing", desc: "Guided steps to test your app and publish it on Google Play.", icon: "shield", live: true },
  { title: "Prompt Engineering", desc: "Turn a simple idea into a professional AI prompt.", icon: "bot", live: false },
];
