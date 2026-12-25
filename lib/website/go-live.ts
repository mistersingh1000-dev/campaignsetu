/** Domain and hosting choices, and the click-by-click guide for the chosen pair. Provider steps checked on 25 Dec 2026. */

export type Registrar = "hostinger" | "godaddy" | "bigrock" | "namecheap" | "other";
export type Host = "hostinger" | "godaddy" | "netlify" | "cpanel";

export type GoLive = { hasDomain: "" | "yes" | "no"; domain: string; registrar: Registrar | ""; host: Host | ""; done: string[] };

type Link = { label: string; url: string };
export type GuideStep = { id: string; title: string; lines: string[]; links?: Link[]; note?: string; tool?: "domain" | "zip" | "check" };

export const REGISTRARS: { id: Registrar; name: string; detail: string; buy: string; login: string }[] = [
  { id: "hostinger", name: "Hostinger", detail: "Domain aur hosting ek hi jagah, jodna sabse aasaan", buy: "https://www.hostinger.com/in", login: "https://hpanel.hostinger.com" },
  { id: "godaddy", name: "GoDaddy", detail: "Hindi me bhi help milti hai", buy: "https://www.godaddy.com/en-in", login: "https://account.godaddy.com/products" },
  { id: "bigrock", name: "BigRock", detail: "Indian company", buy: "https://www.bigrock.in", login: "https://www.bigrock.in" },
  { id: "namecheap", name: "Namecheap", detail: "Videshi company, .com ke liye theek", buy: "https://www.namecheap.com", login: "https://www.namecheap.com" },
];

export const HOSTS: { id: Host; name: string; price: string; detail: string; buy: string; login: string }[] = [
  { id: "hostinger", name: "Hostinger", price: "Paid", detail: "Business website ke liye. Phone se bhi ho jata hai.", buy: "https://www.hostinger.com/in", login: "https://hpanel.hostinger.com" },
  { id: "netlify", name: "Netlify", price: "Free plan hai", detail: "Hosting ka paisa nahi, sirf domain ka. Free plan ki monthly limit hoti hai.", buy: "https://app.netlify.com/signup", login: "https://app.netlify.com" },
  { id: "godaddy", name: "GoDaddy", price: "Paid", detail: "Web Hosting (cPanel) wala plan lein, Website Builder nahi.", buy: "https://www.godaddy.com/en-in", login: "https://account.godaddy.com/products" },
  { id: "cpanel", name: "Dusri company", price: "Paid", detail: "BigRock ya koi bhi hosting jisme cPanel ho.", buy: "", login: "" },
];

export const emptyGoLive: GoLive = { hasDomain: "", domain: "", registrar: "", host: "", done: [] };

export function readGoLive(saved: Record<string, string | string[]>): GoLive {
  const one = (key: string) => (typeof saved[key] === "string" ? (saved[key] as string) : "");
  return {
    hasDomain: one("has_domain") === "yes" ? "yes" : one("has_domain") === "no" ? "no" : "",
    domain: one("domain"),
    registrar: ([...REGISTRARS.map((r) => r.id), "other"] as string[]).includes(one("registrar")) ? (one("registrar") as Registrar) : "",
    host: HOSTS.find((h) => h.id === one("host"))?.id || "",
    done: Array.isArray(saved.done) ? saved.done : [],
  };
}

export const saveGoLive = (g: GoLive) => ({ has_domain: g.hasDomain, domain: g.domain, registrar: g.registrar, host: g.host, done: g.done });

/** "https://www.Shop.in/about" becomes "shop.in". Empty when it is not a domain name. */
export function cleanDomain(value: string): string {
  const name = value.trim().toLowerCase().replace(/^[a-z]+:\/\//, "").replace(/[/?#:].*$/, "").replace(/^www\./, "").replace(/\.$/, "");
  return /^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(name) ? name : "";
}

/** Names to try, made from the business name. Nobody has checked yet whether they are free. */
export function domainIdeas(business: string, city: string): string[] {
  const words = (s: string) => s.toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9 ]/g, "").split(" ").filter(Boolean);
  const name = words(business).join("");
  const short = words(business).slice(0, 2).join("");
  const place = words(city)[0] || "";
  if (name.length < 3) return [];
  return [...new Set([`${name}.in`, `${name}.com`, `${short}${place}.in`, `${short}${place}.com`])].filter((d) => cleanDomain(d) && d.length <= 34);
}

const nameserverSteps: Record<Registrar, { lines: string[]; links?: Link[] }> = {
  hostinger: { lines: ["Hostinger me login karein, Domains kholein aur apna domain chunein.", "DNS / Nameservers me Change nameservers dabayein.", "Purane naam hata kar hosting wale naam dalein aur Save karein."], links: [{ label: "Hostinger ki guide", url: "https://www.hostinger.com/support/1696789-how-to-change-nameservers-at-hostinger/" }] },
  godaddy: { lines: ["GoDaddy me login karein, Domain Portfolio me apna domain kholein.", "DNS tab, phir Nameservers tab, phir Change Nameservers dabayein.", "Tick lagakar Continue karein, apne nameservers wala option chunein, dono naam dalein aur Save karein."], links: [{ label: "GoDaddy ki guide", url: "https://www.godaddy.com/en-in/help/edit-my-domain-nameservers-664" }] },
  bigrock: { lines: ["BigRock me login karein aur Manage Orders me apna domain kholein.", "Name Servers kholein.", "Purane naam hata kar hosting wale naam dalein aur Update karein."] },
  namecheap: { lines: ["Namecheap me login karein, Domain List me apne domain ke saamne Manage dabayein.", "Nameservers me Custom DNS chunein.", "Hosting wale naam dalein aur hare tick se save karein."], links: [{ label: "Namecheap ki guide", url: "https://www.namecheap.com/support/knowledgebase/article.aspx/767/10/how-do-i-change-the-nameservers-for-my-domain/" }] },
  other: { lines: ["Jahan se domain liya hai wahan login karein aur domain ki settings kholein.", "Nameservers ya DNS settings dhundein. Na mile to unke support se poochein: nameserver kahan badalte hain?", "Purane naam hata kar hosting wale naam dalein aur save karein."] },
};

const where = (id: Registrar | "") => REGISTRARS.find((r) => r.id === id)?.name || "domain company";

export function goLiveGuide(g: GoLive): GuideStep[] {
  if (!g.hasDomain || !g.registrar || !g.host) return [];
  const domain = cleanDomain(g.domain) || "aapkadomain.in";
  const registrar = REGISTRARS.find((r) => r.id === g.registrar);
  const host = HOSTS.find((h) => h.id === g.host)!;
  const sameCompany = (g.registrar as string) === g.host;
  const steps: GuideStep[] = [];

  steps.push(g.hasDomain === "no"
    ? {
        id: "buy_domain", title: `${where(g.registrar)} se domain kharidein`, tool: "domain",
        lines: [
          "Neeche wala link kholein, apna account banayein ya login karein.",
          "Apna naam search karein. Chhota naam lein jo phone par bolne me aasaan ho.",
          "Cart me sirf domain rakhein. Extra cheezein hata dein. Privacy protection free mile to le lein.",
          "Pehle saal ke saath agle saal ka renewal rate bhi dekhein, wo aksar zyada hota hai.",
          "Payment ke baad email me aaya verification link zaroor dabayein.",
        ],
        note: ".in domain me Aadhaar se eKYC zaroori hai. 15 din me na ho to domain band ho jata hai.",
        links: registrar ? [{ label: `${registrar.name} kholein`, url: registrar.buy }] : [],
      }
    : {
        id: "have_domain", title: "Apna domain yahan likhein", tool: "domain",
        lines: [`${where(g.registrar)} me login ho raha hai, ye dekh lein. Aage iski zaroorat padegi.`],
        note: g.host === "netlify" ? "Is domain par pehle se website chal rahi hai to wo hat jayegi." : "Is domain par pehle se website ya email chal raha hai to ruk jayein. Nameserver badalne se wo band ho sakta hai. Pehle hosting company ke support se baat karein.",
        links: registrar ? [{ label: `${registrar.name} login`, url: registrar.login }] : [],
      });

  steps.push(g.host === "netlify"
    ? { id: "hosting", title: "Netlify ka free account banayein", lines: ["Neeche wala link kholein aur email ya Google se account banayein.", "Free plan chunein. Card dene ki zaroorat nahi."], links: [{ label: "Netlify kholein", url: host.buy }] }
    : {
        id: "hosting", title: g.host === "cpanel" ? "Hosting kharidein" : `${host.name} se hosting kharidein`,
        lines: [
          g.host === "godaddy" ? "Web Hosting (cPanel) ka sabse chhota plan kaafi hai." : g.host === "cpanel" ? "Linux hosting lein jisme cPanel ho. Sabse chhota plan kaafi hai." : "Web Hosting ka sabse chhota plan kaafi hai.",
          "Plan me free SSL hai ya nahi, ye dekh lein. SSL se website par taala dikhta hai.",
          `Domain poochhe to ${domain} hi dein.`,
          "Pehle se hosting li hui hai to ye step tick kar dein.",
        ],
        links: host.buy ? [{ label: `${host.name} kholein`, url: host.buy }] : [],
      });

  const zip: GuideStep = { id: "zip", title: "Website ka source code download karein", tool: "zip", lines: ["Isme poori website ka code aur photos hain. Ise kholne ki zaroorat nahi, isi ZIP ko upload karna hai."] };

  if (g.host === "netlify") {
    steps.push(zip, {
      id: "upload", title: "Netlify par upload karein",
      lines: ["Login karke neeche wala link kholein.", "ZIP file wahan dalein. Phone par box ko dabakar file chunein.", "1 minute me netlify.app wala link milega. Use khol kar website dekh lein."],
      links: [{ label: "Upload page kholein", url: "https://app.netlify.com/drop" }],
    }, {
      id: "connect", title: `${domain} ko Netlify se jodein`,
      lines: [
        `Netlify me apni site kholein, Domain management me Add a domain dabayein aur ${domain} likhein.`,
        `${where(g.registrar)} me ${domain} ki DNS settings kholein. @ aur www ke purane A aur CNAME records hata dein.`,
        "Pehla record: type A, name @, value 75.2.60.5",
        "Dusra record: type CNAME, name www, value aapka netlify.app wala naam",
        "Netlify me Pending DNS verification dabane par alag value dikhe to wahi dalein.",
        "Jodne ke baad Netlify SSL apne aap laga deta hai.",
      ],
      links: [{ label: "Netlify ki guide", url: "https://docs.netlify.com/manage/domains/configure-domains/configure-external-dns/" }, ...(registrar ? [{ label: `${registrar.name} login`, url: registrar.login }] : [])],
    });
  } else {
    if (g.host === "hostinger") {
      steps.push({
        id: "add_site", title: "Hosting me domain lagayein",
        lines: ["hPanel me Websites kholein aur Add website dabayein.", "Khaali website (empty) wala option chunein. WordPress ya Website Builder nahi.", `Domain me ${domain} dalein.`],
        links: [{ label: "hPanel kholein", url: host.login }],
      });
    }
    steps.push(sameCompany
      ? { id: "connect", title: "Domain aur hosting ka jod dekh lein", lines: [`Domain aur hosting dono ${host.name} me hain, isliye nameserver aam taur par apne aap lag jate hain.`, "Domain ke saamne Connect ya Pending dikhe to use daba kar pura karein."], links: [{ label: `${host.name} kholein`, url: host.login }] }
      : {
          id: "connect", title: "Domain ko hosting se jodein",
          lines: [
            g.host === "hostinger" ? "hPanel me Websites kholein, Connect dabayein. Wahan 2 nameserver dikhenge. Dono copy karein." : "Hosting company ke welcome email ya account me 2 nameserver likhe hote hain, jaise ns1… aur ns2…. Dono copy karein.",
            ...nameserverSteps[g.registrar].lines,
          ],
          note: "Asar hone me kuch ghante lag sakte hain, kabhi 24 se 48 ghante.",
          links: [...(nameserverSteps[g.registrar].links || []), ...(g.host === "hostinger" ? [{ label: "Hostinger ki guide", url: "https://www.hostinger.com/support/1863967-how-to-point-a-domain-to-hostinger" }] : [])],
        });
    steps.push(zip, {
      id: "upload", title: "Source code upload karein",
      lines: g.host === "hostinger"
        ? ["hPanel me apni website ka Dashboard kholein, phir Files me File Manager.", "public_html folder kholein. Usme default.php jaisi purani file ho to delete karein.", "Upload dabakar ZIP chunein.", "ZIP par right click karein (phone par daba kar rakhein), Extract chunein aur public_html me hi nikaalein.", "index.html seedha public_html me dikhna chahiye, kisi andar wale folder me nahi."]
        : ["cPanel ya hosting ke dashboard me File Manager kholein.", "public_html folder kholein.", "Upload dabakar ZIP chunein aur 100% hone dein.", "ZIP chun kar Extract dabayein. Jagah me /public_html likhein.", "index.html seedha public_html me dikhna chahiye, kisi andar wale folder me nahi."],
      links: g.host === "hostinger"
        ? [{ label: "File Manager kholein", url: host.login }, { label: "Hostinger ki guide", url: "https://www.hostinger.com/tutorials/how-to-upload-your-website/" }]
        : g.host === "godaddy" ? [{ label: "GoDaddy kholein", url: host.login }, { label: "Upload ki guide", url: "https://www.godaddy.com/help/upload-files-16068" }, { label: "Extract ki guide", url: "https://www.godaddy.com/en-uk/help/unzip-files-in-my-web-hosting-cpanel-account-8396" }] : [],
    }, {
      id: "ssl", title: "SSL chalu karein",
      lines: ["Hosting me SSL kholein aur apne domain ke saamne Install ya Active dekhein.", "Isse website https:// se khulti hai aur browser Not secure nahi dikhata.", "SSL na mile to hosting support se bolein: mere domain par free SSL laga dein."],
    });
  }
  steps.push({ id: "live", title: "Check karein ki website live hai", tool: "check", lines: [`Domain jodne ke turant baad na khule to kuch ghante ruk kar dobara check karein.`] });
  return steps;
}

export type LiveState = "live" | "no_domain" | "not_ours";

/** Runs in the browser, so no server ever opens an address typed by a customer. */
export async function checkLive(domain: string, checkPath: string): Promise<{ state: LiveState; address: string }> {
  const load = (address: string) => new Promise<boolean>((resolve) => {
    const picture = new Image();
    const timer = setTimeout(() => resolve(false), 12_000);
    picture.onload = () => { clearTimeout(timer); resolve(true); };
    picture.onerror = () => { clearTimeout(timer); resolve(false); };
    picture.referrerPolicy = "no-referrer";
    picture.src = `${address}/${checkPath}?t=${Date.now()}`;
  });
  for (const address of [`https://${domain}`, `https://www.${domain}`]) if (await load(address)) return { state: "live", address };
  const answer = await fetch(`https://dns.google/resolve?type=A&name=${encodeURIComponent(domain)}`).then((r) => r.json()).catch(() => null);
  const found = !answer || (answer.Answer || []).some((a: any) => a.type === 1);
  return { state: found ? "not_ours" : "no_domain", address: `https://${domain}` };
}
