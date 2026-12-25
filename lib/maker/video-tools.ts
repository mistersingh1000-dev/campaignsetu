/**
 * AI video tools the customer can choose from, and which one fits them.
 * We only link to these tools: the customer makes the account and pays there.
 *
 * Prices come from each tool's own pricing page on PRICES_CHECKED, unless `source` says otherwise.
 * When you update a price, check the page in `pricing` and move the date.
 */

export const PRICES_CHECKED = "25 December 2026";
/** Rupees for one dollar, only for the rounded "about ₹" amounts. */
export const USD_INR = 93;

type Price = { plan: string; usd?: number; inr?: number };

export type VideoTool = {
  id: string;
  name: string;
  url: string;
  pricing: string;
  /** What it is good at, in the customer's words. */
  about: string;
  /** What can be made without paying. Left out when a video always needs a paid plan. */
  free?: string;
  /** Monthly prices without a yearly contract, cheapest first. */
  plans: Price[];
  note?: string;
  /** Set when the tool shows its price only after login, so it was read somewhere else. */
  source?: string;
};

export const VIDEO_TOOLS: VideoTool[] = [
  {
    id: "flow", name: "Google Flow (Veo 3.1)", url: "https://flow.google.com", pricing: "https://gemini.google/in/about/",
    about: "Asli jaise scene, awaaz ke saath. India me chalta hai aur rupaye me plan milta hai.",
    free: "Roz 50 credit, lagbhag 16 second ki 720p video. Shaam 7:30 se 10:30 ke beech free video band ho sakti hai.",
    plans: [{ plan: "Google AI Plus", inr: 399 }, { plan: "Google AI Pro", inr: 1950 }, { plan: "Google AI Ultra", inr: 6500 }],
  },
  {
    id: "gemini", name: "Gemini", url: "https://gemini.google.com/app", pricing: "https://gemini.google/in/about/",
    about: "Chat me likhein aur chhoti video paayein. Flow wala hi Google plan isme bhi chalta hai.",
    plans: [{ plan: "Google AI Plus", inr: 399 }, { plan: "Google AI Pro", inr: 1950 }, { plan: "Google AI Ultra", inr: 6500 }],
  },
  {
    id: "kling", name: "Kling AI", url: "https://kling.ai/app", pricing: "https://kling.ai/explore/kling_ai_membership_plans_%7C_ai_video_%26_image_generation_pricing",
    about: "Photo ko video banane aur insaan ki natural movement me bahut accha.",
    free: "Har mahine thode free credit. Free video business ke kaam me nahi le sakte.",
    plans: [{ plan: "Standard", usd: 8.8 }, { plan: "Pro", usd: 32.56 }, { plan: "Premier", usd: 80.96 }],
    source: "magichour.ai",
  },
  {
    id: "runway", name: "Runway", url: "https://app.runwayml.com/", pricing: "https://runway.com/en/pricing",
    about: "Bani hui video ko AI se badalna. Paid plan me Seedance, Kling aur Veo 3.1 bhi isi me chalte hain.",
    free: "Ek baar 125 credit, kuch hi model ke saath.",
    plans: [{ plan: "Standard", usd: 15 }, { plan: "Pro", usd: 35 }, { plan: "Max", usd: 95 }],
  },
  {
    id: "higgsfield", name: "Higgsfield", url: "https://higgsfield.ai/", pricing: "https://higgsfield.ai/pricing",
    about: "Film jaise camera movement aur product ad. Kai AI model ek hi jagah.",
    plans: [{ plan: "Starter", usd: 19 }, { plan: "Plus", usd: 59 }, { plan: "Ultra", usd: 129 }],
  },
  {
    id: "dreamina", name: "Seedance (Dreamina)", url: "https://dreamina.capcut.com/", pricing: "https://dreamina.capcut.com/seedance/seedance-price",
    about: "Seedance banane wali company ki apni site. Kahani wali aur tez action video.",
    free: "Kuch desh me roz thode credit.",
    plans: [{ plan: "Basic", usd: 15 }, { plan: "Standard", usd: 36 }, { plan: "Advanced", usd: 159 }],
    note: "India me shayad na khule. Seedance chahiye to Runway ka paid plan le sakte hain. Ye daam America ke hain.",
  },
  {
    id: "heygen", name: "HeyGen", url: "https://app.heygen.com/", pricing: "https://www.heygen.com/en-in/pricing",
    about: "AI insaan camera ke saamne aapki baat bolta hai. Bina shooting ke business video.",
    free: "Mahine me 3 video, 1 minute tak, HeyGen ke nishaan ke saath.",
    plans: [{ plan: "Creator", usd: 29 }, { plan: "Pro", usd: 49 }, { plan: "Business", usd: 149 }],
  },
  {
    id: "synthesia", name: "Synthesia", url: "https://app.synthesia.io/", pricing: "https://www.synthesia.io/pricing",
    about: "Training aur samjhane wali video, AI presenter ke saath.",
    free: "Mahine me 10 minute tak, Synthesia ke nishaan ke saath.",
    plans: [{ plan: "Starter", usd: 19 }, { plan: "Pro", usd: 89 }],
  },
  {
    id: "invideo", name: "invideo AI", url: "https://ai.invideo.io/", pricing: "https://invideo.io/pricing/",
    about: "Topic likhein, script, awaaz, clip aur music ke saath poori video banti hai.",
    free: "Har hafte thode credit. Video par nishaan aa sakta hai.",
    plans: [{ plan: "Starter", usd: 20 }, { plan: "Plus", usd: 60 }, { plan: "Max", usd: 150 }],
  },
  {
    id: "canva", name: "Canva", url: "https://www.canva.com/features/ai-video-generator/", pricing: "https://www.canva.com/en_in/pricing/",
    about: "Ready template me apni photo, text aur music. Sabse aasaan.",
    plans: [{ plan: "Pro", inr: 500 }],
    note: "Saal bhar ka Pro ₹4,000 me. AI se video clip banane ke liye Pro chahiye.",
  },
  {
    id: "pictory", name: "Pictory", url: "https://pictory.ai/", pricing: "https://pictory.ai/pricing/",
    about: "Likhe hue article ya script se awaaz wali video.",
    free: "14 din ka trial, 3 video tak.",
    plans: [{ plan: "Starter", usd: 29 }, { plan: "Professional", usd: 59 }],
  },
  {
    id: "hailuo", name: "Hailuo AI", url: "https://hailuoai.video/", pricing: "https://hailuoai.video/subscribe",
    about: "Chehre ke bhaav aur action wale chhote scene.",
    free: "Naye account par thode trial credit, kuch din ke liye.",
    plans: [{ plan: "Standard", usd: 14.99 }, { plan: "Pro", usd: 54.99 }, { plan: "Master", usd: 119.99 }],
    source: "wavespeed.ai",
  },
  {
    id: "pixverse", name: "PixVerse", url: "https://app.pixverse.ai/", pricing: "https://app.pixverse.ai/subscribe",
    about: "Reel ke liye jaldi banne wale effect aur cartoon video.",
    free: "Shuru me 60 credit, phir roz 30. Quality 540p, PixVerse ke nishaan ke saath.",
    plans: [{ plan: "Standard", usd: 10 }, { plan: "Pro", usd: 30 }, { plan: "Premium", usd: 60 }],
  },
  {
    id: "pika", name: "Pika", url: "https://pika.art/", pricing: "https://pika.art/pricing",
    about: "Mazedaar effect aur photo se chhoti video.",
    plans: [{ plan: "Starter", usd: 10 }, { plan: "Creator", usd: 35 }, { plan: "Fancy", usd: 95 }],
  },
  {
    id: "firefly", name: "Adobe Firefly", url: "https://firefly.adobe.com/", pricing: "https://www.adobe.com/products/firefly/plans.html",
    about: "Product aur brand ki saaf video, saath me video editor.",
    free: "Roz thodi si video, limit ke saath.",
    plans: [{ plan: "Standard", usd: 9.99 }, { plan: "Pro", usd: 19.99 }, { plan: "Pro Plus", usd: 49.99 }],
  },
];

export type VideoBudget = "free" | "low" | "mid" | "any";
const LIMIT: Record<VideoBudget, number> = { free: 0, low: 1000, mid: 3000, any: Infinity };

/** Best tools for each kind of video, best first. Dreamina is only listed, because it may not open in India. */
const BEST: Record<string, string[]> = {
  scene: ["flow", "kling", "runway", "higgsfield", "hailuo", "pixverse", "gemini", "pika"],
  ad: ["flow", "kling", "higgsfield", "firefly", "canva", "runway", "invideo"],
  presenter: ["heygen", "synthesia", "flow"],
  story: ["invideo", "pictory", "canva", "flow"],
  photo: ["kling", "flow", "pixverse", "hailuo", "pika", "runway"],
  cartoon: ["flow", "kling", "pixverse", "hailuo", "pika"],
  edit: ["runway", "flow", "kling", "firefly", "canva"],
};

export const videoTool = (id: string) => VIDEO_TOOLS.find((t) => t.id === id)!;
export const rupees = (price: Price) => price.inr ?? price.usd! * USD_INR;
const amount = (n: number) => `₹${n.toLocaleString("en-IN")}`;

/** "₹399" or "$15 (lagbhag ₹1,400)", for one month. */
export const priceText = (price: Price) =>
  price.inr ? amount(price.inr) : `$${price.usd} (lagbhag ${amount(Math.round(rupees(price) / 50) * 50)})`;

/** Tools that suit this video and budget, best first. A free plan fits every budget. */
export function suggestVideoTools(kind: string, budget: string): VideoTool[] {
  const limit = LIMIT[budget as VideoBudget] ?? Infinity;
  return (BEST[kind] || BEST.scene).map(videoTool).filter((t) => t.free || rupees(t.plans[0]) <= limit);
}
