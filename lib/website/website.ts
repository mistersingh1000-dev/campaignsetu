import { briefLines, text, type Brief } from "@/lib/maker/brief";
import { FILE_FORMAT, writeCode, type CodeFile } from "@/lib/maker/code";
import type { MakerFile, MakerKind } from "@/lib/maker/kinds";
import { websiteSteps } from "./questions";

/** The website prompt, the check of the finished code and the preview page. */

const FILE_NAME = /^[a-z0-9][a-z0-9_-]{0,60}\.(html|css|js)$/;

const SYSTEM = `You are a senior web designer and front-end developer. You build finished websites for small businesses in India. Most visitors use a phone on a slow connection. You follow the customer's brief exactly and never invent facts about the business.`;

const FILE_USE: Record<MakerFile["kind"], string> = {
  logo: "the logo, use it in the header",
  photo: "photo for the website",
  sample: "sample design for reference only, never show it on the website",
  document: "reference document with details about the business",
};

/** 10-digit Indian numbers get 91, everything else is kept as typed. */
export function whatsappNumber(brief: Brief) {
  const digits = text(brief, "whatsapp").replace(/\D/g, "").replace(/^0+/, "");
  return digits.length === 10 ? `91${digits}` : digits;
}

export function websitePrompt(brief: Brief, files: MakerFile[]): string {
  const pictures = files.filter((f) => f.kind === "logo" || f.kind === "photo");
  const references = files.filter((f) => f.kind === "sample" || f.kind === "document");
  const about = (f: MakerFile) => `${FILE_USE[f.kind]}${f.note ? `. The customer says: ${f.note}` : ""}`;
  return [
    `Build a complete, ready-to-publish website for "${text(brief, "name").trim()}".`,
    `## Brief from the customer\n${briefLines(websiteSteps, brief, ["name"]).join("\n")}`,
    `## Files\n${
      pictures.length
        ? `Use these pictures with exactly these paths:\n${pictures.map((f) => `- ${f.path}: ${about(f)}`).join("\n")}`
        : "No pictures were given. Use colour, type and simple inline SVG drawings instead."
    }${references.length ? `\nReference material, attached:\n${references.map((f) => `- ${f.name}: ${about(f)}`).join("\n")}` : ""}`,
    `## Rules
- Plain HTML, CSS and JavaScript only, so it runs on any hosting. No build step, no framework, no server code.
- Put all styles in style.css and all scripts in script.js. The home page is index.html. All files sit in one folder.
- File names use small letters, numbers and hyphens only.
- Design for a 360px wide phone first, then tablets and computers. Nothing may scroll sideways. Buttons are at least 44px high.
- Every WhatsApp link is https://wa.me/${whatsappNumber(brief)} with a short message already filled in.
- Forms never post to a server. On submit they open WhatsApp with the details as the message.
- Do not invent prices, reviews, awards, years, numbers, addresses or people. If a chosen section has no details in the brief, write general text that is true for this kind of business, and leave out reviews completely.
- Do not link to pictures on other websites. Google Fonts is the only outside font source.
- Every page has a title, a meta description, a viewport tag and one h1. Pictures have alt text. Text has strong contrast.
- Animation is light and is turned off for people who prefer reduced motion.
- Keep the code compact: about 900 lines in total for all files.`,
    FILE_FORMAT,
  ].join("\n\n");
}

export function websiteChangePrompt(files: CodeFile[], change: string, assets: MakerFile[]): string {
  const pictures = assets.filter((f) => f.kind === "logo" || f.kind === "photo");
  return [
    "This is the current code of a customer's website:",
    writeCode(files),
    pictures.length ? `Pictures you may use:\n${pictures.map((f) => `- ${f.path}${f.note ? `: ${f.note}` : ""}`).join("\n")}` : "",
    `The customer asks for this change:\n${change}`,
    "Make this change and keep everything else as it is. Do not invent facts about the business. Return only the files that change, each one complete.",
    FILE_FORMAT,
  ].filter(Boolean).join("\n\n");
}

export type CodeCheck = { id: string; label: string; ok: boolean; fix: string };

const pagesOf = (files: CodeFile[]) => files.filter((f) => f.path.endsWith(".html"));

export function checkWebsite(files: CodeFile[], assets: Pick<MakerFile, "path">[], brief: Brief): CodeCheck[] {
  const pages = pagesOf(files);
  const all = files.map((f) => f.content).join("\n");
  const names = new Set([...files.map((f) => f.path), ...assets.map((a) => a.path)]);
  const local = pages.flatMap((p) => [...p.content.matchAll(/\b(?:href|src)=["']([^"'#?]+)[^"']*["']/gi)].map((m) => m[1]))
    .filter((link) => !/^(?:[a-z]+:|\/\/|\$\{)/i.test(link)).map((link) => link.replace(/^\.?\//, ""));
  const missing = [...new Set(local.filter((l) => l && !names.has(l)))];
  const lost = [...new Set([...all.matchAll(/images\/[\w.-]+/g)].map((m) => m[0]).filter((path) => !names.has(path)))];
  const numbers = [...all.matchAll(/wa\.me\/(\d+)/g)].map((m) => m[1]);
  const number = whatsappNumber(brief);
  const broken = [...new Set([...missing, ...lost])];
  return [
    { id: "home", label: "Home page bana hai", ok: files.some((f) => f.path === "index.html" && /<\/html>/i.test(f.content)), fix: "Website dobara banayein." },
    { id: "phone", label: "Phone par sahi dikhne ki setting hai", ok: pages.every((p) => /name=["']viewport["']/i.test(p.content)), fix: "Badlaav me likhein: har page me viewport tag lagao." },
    { id: "title", label: "Google ke liye title aur description hai", ok: pages.every((p) => /<title>[^<]+<\/title>/i.test(p.content) && /name=["']description["']/i.test(p.content)), fix: "Badlaav me likhein: har page me title aur description lagao." },
    { id: "whatsapp", label: "WhatsApp button me aapka number hai", ok: numbers.length > 0 && numbers.every((n) => n === number), fix: `Badlaav me likhein: WhatsApp link me number ${number} lagao.` },
    { id: "links", label: "Saare page aur photo maujood hain", ok: broken.length === 0, fix: `Ye nahi mile: ${broken.slice(0, 5).join(", ")}. Badlaav me likhein: inhe hatao ya theek karo.` },
  ];
}

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Runs inside the sandboxed preview: opens other pages of the site and jumps to sections. */
const PREVIEW_SCRIPT = `document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("a[href]");if(!a)return;var h=a.getAttribute("href");if(/^[a-z]+:|^\\/\\//i.test(h)){if(/^https?:/i.test(h))a.target="_blank";return}e.preventDefault();var p=h.split("#");if(p[0])parent.postMessage({makerPage:p[0].replace(/^\\.?\\//,"").split("?")[0]},"*");else if(p[1]){var t=document.getElementById(p[1]);if(t)t.scrollIntoView({behavior:"smooth"})}else scrollTo({top:0,behavior:"smooth"})});`;

/** Saved settings are blocked in the locked frame and would stop the website's own script. */
const PREVIEW_STORAGE = `["localStorage","sessionStorage"].forEach(function(n){try{window[n]}catch(e){var d={};Object.defineProperty(window,n,{value:{getItem:function(k){return k in d?d[k]:null},setItem:function(k,v){d[k]=String(v)},removeItem:function(k){delete d[k]},clear:function(){d={}}}})}});`;

/** One self-contained page for a sandboxed iframe. pictures maps "images/x.jpg" to a data URL. */
export function previewPage(files: CodeFile[], pictures: Record<string, string>, path = "index.html"): string {
  const page = files.find((f) => f.path === path)?.content || "";
  const file = (name: string) => files.find((f) => f.path === name.replace(/^\.?\//, "").split("?")[0]);
  const scripts: string[] = [];
  let html = page
    .replace(/<link\b[^>]*href=["']([^"']+\.css[^"']*)["'][^>]*>/gi, (tag, href) => {
      const css = file(href);
      return css ? `<style>${css.content.replace(/<\/style/gi, "<\\/style")}</style>` : tag;
    })
    .replace(/<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>\s*<\/script>/gi, (tag, src) => {
      const js = file(src);
      if (!js) return tag;
      // Inline code can't be deferred, so it moves to the end of the page.
      scripts.push(`<script>${js.content.replace(/<\/script/gi, "<\\/script")}</script>`);
      return "";
    });
  for (const [name, url] of Object.entries(pictures)) html = html.replace(new RegExp(`(?:\\.?/)?${escapeRegExp(name)}`, "g"), () => url);
  const helper = `<script>${PREVIEW_STORAGE}${PREVIEW_SCRIPT}</script>${scripts.join("")}`;
  return /<\/body>/i.test(html) ? html.replace(/<\/body>/i, () => `${helper}</body>`) : html + helper;
}

/** A tiny picture in the ZIP. When it loads from the customer's domain, this website is live there. */
export const liveCheckPath = (id: string) => `las-check-${id.toLowerCase()}.svg`;
export const liveCheckFile = '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>';

export const websiteKind: MakerKind = {
  steps: websiteSteps,
  untitled: "Nayi website",
  title: (brief) => text(brief, "name").trim(),
  allowed: FILE_NAME,
  system: SYSTEM,
  prompt: websitePrompt,
  changePrompt: websiteChangePrompt,
  accept: (files) => files.some((f) => f.path === "index.html") || "Code me index.html nahi mila. Dobara banayein.",
};

