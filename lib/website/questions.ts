import type { BriefStep } from "@/lib/maker/brief";

/** Everything we ask a customer before making their website, one screen at a time. */

const AI_CHOOSES = "Choose what suits this business best";

export const websiteSteps: BriefStep[] = [
  {
    id: "type", title: "Kis tarah ki website chahiye?",
    fields: [{
      id: "type", kind: "one", required: true, prompt: "Kind of website",
      options: [
        { id: "shop", label: "Dukaan ya local business", prompt: "Local shop or business website" },
        { id: "service", label: "Service", detail: "Repair, salon, travel, agency, CA, wakeel", prompt: "Service business website" },
        { id: "catalogue", label: "Product catalogue", detail: "Products dikhana, order WhatsApp par", prompt: "Product catalogue where orders come through WhatsApp" },
        { id: "food", label: "Restaurant ya cafe", prompt: "Restaurant or cafe website" },
        { id: "clinic", label: "Doctor ya clinic", prompt: "Doctor or clinic website" },
        { id: "education", label: "School ya coaching", prompt: "School or coaching institute website" },
        { id: "property", label: "Property", prompt: "Real estate website" },
        { id: "portfolio", label: "Portfolio", detail: "Apna kaam dikhane ke liye", prompt: "Personal portfolio website" },
        { id: "landing", label: "Ad ke liye landing page", detail: "Ek hi page, ek hi kaam: lead lana", prompt: "Single landing page for paid ads, focused on one action" },
        { id: "event", label: "Shaadi ya event", prompt: "Wedding or event website" },
        { id: "ngo", label: "NGO ya sanstha", prompt: "NGO or community organisation website" },
        { id: "other", label: "Kuch aur", detail: "Agle sawal me batayein", prompt: "Other, see the business description" },
      ],
    }],
  },
  {
    id: "business", title: "Apne business ke baare me batayein",
    fields: [
      { id: "name", kind: "text", label: "Business ka naam", placeholder: "Sharma Furniture House", max: 80, required: true, prompt: "Business name" },
      { id: "about", kind: "area", label: "Aap kya karte hain?", hint: "Jaise kisi naye customer ko batate hain. 2-3 line kaafi hain.", placeholder: "Hum Ludhiana me 15 saal se lakdi ka furniture banate hain. Sofa, bed aur modular kitchen order par.", max: 1500, required: true, prompt: "What the business does" },
      { id: "city", kind: "text", label: "Sheher ya area", placeholder: "Ludhiana, Punjab", max: 100, prompt: "City or service area" },
      { id: "tagline", kind: "text", label: "Tagline (ho to)", max: 120, prompt: "Tagline" },
    ],
  },
  {
    id: "goal", title: "Website dekh kar customer kya kare?",
    hint: "Website ka sabse bada button isi kaam ka hoga.",
    fields: [{
      id: "goal", kind: "one", required: true, prompt: "Main action for visitors",
      options: [
        { id: "whatsapp", label: "WhatsApp par message kare", prompt: "Send a WhatsApp message" },
        { id: "call", label: "Phone kare", prompt: "Call the business" },
        { id: "form", label: "Form bhare", detail: "Form ki details aapke WhatsApp par aati hain", prompt: "Fill in the enquiry form" },
        { id: "visit", label: "Dukaan ya office aaye", prompt: "Visit the shop or office" },
        { id: "book", label: "Booking ya appointment le", detail: "Request WhatsApp par aati hai", prompt: "Request a booking or appointment" },
      ],
    }],
  },
  {
    id: "language", title: "Website kis bhasha me ho?",
    fields: [
      {
        id: "language", kind: "one", prompt: "Language of the website text",
        options: [
          { id: "en", label: "English", prompt: "Simple English" },
          { id: "hi", label: "हिंदी", prompt: "Hindi in Devanagari script" },
          { id: "hinglish", label: "Hinglish", prompt: "Hinglish: Hindi written in English letters" },
          { id: "pa", label: "ਪੰਜਾਬੀ", prompt: "Punjabi in Gurmukhi script" },
          { id: "both", label: "English + हिंदी", detail: "Upar button se bhasha badlegi", prompt: "English and Hindi, with a switch at the top that changes the language" },
        ],
      },
      { id: "audience", kind: "text", label: "Aapke customer kaun hain?", placeholder: "Naye ghar wale parivaar", max: 200, prompt: "Customers of the business" },
    ],
  },
  {
    id: "layout", title: "Page ka layout chunein",
    fields: [
      {
        id: "pages_mode", kind: "one", label: "Kitne page?", prompt: "Page structure",
        options: [
          { id: "one", label: "Ek lamba page", detail: "Sab kuch scroll karke dikhe. Phone par sabse aasaan.", sketch: "single", prompt: "One long page (only index.html) with a menu that scrolls to each section" },
          { id: "multi", label: "Alag alag page", detail: "Home, About, Services, Contact ke apne page", sketch: "multi", prompt: "Separate HTML pages with the same menu and footer on each page, at most 5 pages" },
        ],
      },
      {
        id: "hero", kind: "one", label: "Sabse upar kya dikhe?", prompt: "Top section layout",
        options: [
          { id: "full", label: "Badi photo", sketch: "full", prompt: "Large full-width photo with the headline over it, kept readable" },
          { id: "split", label: "Text aur photo saath me", sketch: "split", prompt: "Headline on one side and a photo on the other, stacked on phones" },
          { id: "center", label: "Sirf text, beech me", sketch: "center", prompt: "Centred headline and button on a plain coloured background" },
          { id: "cards", label: "Products ya services seedha upar", sketch: "cards", prompt: "Short headline followed at once by a grid of products or services" },
        ],
      },
    ],
  },
  {
    id: "sections", title: "Website me kya kya hona chahiye?",
    hint: "Jitne chahiye utne chunein. Kam cheezein, saaf website.",
    fields: [{
      id: "sections", kind: "many", prompt: "Sections or pages to include",
      options: [
        { id: "about", label: "Hamare baare me", prompt: "About us" },
        { id: "services", label: "Services", prompt: "Services" },
        { id: "products", label: "Products", prompt: "Products" },
        { id: "prices", label: "Rate list ya menu", prompt: "Price list or menu" },
        { id: "gallery", label: "Photo gallery", prompt: "Photo gallery" },
        { id: "offers", label: "Offer", prompt: "Current offer" },
        { id: "process", label: "Kaam kaise hota hai", prompt: "How it works, step by step" },
        { id: "team", label: "Team", prompt: "Team" },
        { id: "reviews", label: "Customer reviews", prompt: "Customer reviews (only real ones given below)" },
        { id: "faq", label: "Sawal jawab", prompt: "Frequently asked questions" },
        { id: "contact", label: "Contact aur address", prompt: "Contact details and address" },
      ],
    }],
  },
  {
    id: "features", title: "Kaunse feature chahiye?",
    fields: [
      {
        id: "features", kind: "many", prompt: "Features",
        options: [
          { id: "wa", label: "WhatsApp button", detail: "Har page par neeche", prompt: "WhatsApp button fixed at the bottom corner of every page" },
          { id: "call", label: "Call button", prompt: "Tap-to-call button" },
          { id: "form", label: "Enquiry form", detail: "Details aapke WhatsApp par aayengi", prompt: "Enquiry form that opens WhatsApp with the filled details as the message" },
          { id: "map", label: "Google Map", prompt: "Google Map of the address, with a directions button" },
          { id: "social", label: "Instagram aur Facebook links", prompt: "Links to social media pages" },
          { id: "video", label: "YouTube video", prompt: "Embedded YouTube video" },
          { id: "pay", label: "Online payment button", detail: "Razorpay ya UPI ka payment link lagega", prompt: "Payment button that opens the payment link" },
          { id: "slider", label: "Photo slider", prompt: "Photo slider that also works with touch" },
          { id: "dark", label: "Dark mode", prompt: "Light and dark mode switch" },
        ],
      },
      { id: "links", kind: "area", label: "In features ke links", hint: "Instagram, Facebook, YouTube video, Google Map ya payment link. Har link nayi line me.", placeholder: "https://instagram.com/aapkapage", max: 1000, prompt: "Links to use" },
    ],
  },
  {
    id: "colors", title: "Kaunse rang pasand hain?",
    fields: [
      {
        id: "palette", kind: "one", prompt: "Colours",
        options: [
          { id: "ai", label: "AI chune", detail: "Logo aur business ke hisaab se", prompt: `${AI_CHOOSES}. If a logo is attached, take the colours from it` },
          { id: "blue", label: "Neela", detail: "Bharosa", prompt: "Blue: main, dark and background colour", colors: ["#1d4ed8", "#0f172a", "#eff6ff"] },
          { id: "green", label: "Hara", detail: "Taazgi", prompt: "Green: main, dark and background colour", colors: ["#15803d", "#14532d", "#f0fdf4"] },
          { id: "maroon", label: "Maroon aur gold", detail: "Shaadi, jewellery", prompt: "Maroon and gold: main, dark and background colour", colors: ["#7f1d1d", "#b8860b", "#fffaf0"] },
          { id: "orange", label: "Narangi", detail: "Khana, offer", prompt: "Orange: main, dark and background colour", colors: ["#ea580c", "#431407", "#fff7ed"] },
          { id: "teal", label: "Teal", detail: "Clinic, health", prompt: "Teal: main, dark and background colour", colors: ["#0f766e", "#134e4a", "#f0fdfa"] },
          { id: "pink", label: "Gulabi", detail: "Beauty, boutique", prompt: "Pink: main, dark and background colour", colors: ["#be185d", "#500724", "#fdf2f8"] },
          { id: "black", label: "Kaala aur gold", detail: "Premium", prompt: "Black and gold: main, dark and background colour", colors: ["#111111", "#c9a227", "#f7f5ef"] },
          { id: "mono", label: "Safed aur kaala", detail: "Saaf", prompt: "Black and white: main, dark and background colour", colors: ["#111827", "#6b7280", "#ffffff"] },
        ],
      },
      { id: "own_colors", kind: "text", label: "Apne rang (ho to)", placeholder: "Gehra neela aur peela, ya #1d4ed8", max: 150, prompt: "Colours asked for by the customer, these win over the palette" },
    ],
  },
  {
    id: "style", title: "Design kaisa lage?",
    fields: [{
      id: "style", kind: "one", prompt: "Design style",
      options: [
        { id: "ai", label: "AI chune", prompt: AI_CHOOSES },
        { id: "modern", label: "Modern aur saaf", prompt: "Modern and clean, generous space, crisp type" },
        { id: "premium", label: "Premium", prompt: "Premium and calm, elegant serif headings, large photos" },
        { id: "friendly", label: "Rangeen aur khushmizaj", prompt: "Colourful, warm and friendly" },
        { id: "simple", label: "Ekdum simple", prompt: "Very simple, large text, easy for older people" },
        { id: "indian", label: "Traditional Indian", prompt: "Traditional Indian feel with tasteful pattern details" },
        { id: "bold", label: "Bold", prompt: "Bold, very large headings, strong contrast" },
      ],
    }],
  },
  {
    id: "content", title: "Website par kya likhna hai?",
    hint: "Jo pata hai wahi likhein. AI apni taraf se rate ya review nahi banayega.",
    fields: [
      { id: "items", kind: "area", label: "Products ya services, rate ke saath", hint: "Har cheez nayi line me.", placeholder: "3 seater sofa - ₹18,000 se\nDouble bed - ₹22,000 se", max: 4000, prompt: "Products or services with prices" },
      { id: "strengths", kind: "area", label: "Log aapko kyun chunein?", placeholder: "15 saal ka anubhav, free delivery, 5 saal warranty", max: 1000, prompt: "Reasons to choose this business" },
      { id: "offer", kind: "text", label: "Abhi ka offer (ho to)", max: 200, prompt: "Current offer" },
      { id: "reviews", kind: "area", label: "Asli customer reviews (ho to)", hint: "Naam aur unki baat.", max: 2000, prompt: "Real customer reviews" },
    ],
  },
  {
    id: "contact", title: "Customer aap tak kaise pahunche?",
    fields: [
      { id: "whatsapp", kind: "text", label: "WhatsApp number", placeholder: "98765 43210", input: "tel", max: 20, required: true, prompt: "WhatsApp number" },
      { id: "phone", kind: "text", label: "Call wala number (alag ho to)", input: "tel", max: 20, prompt: "Phone number for calls" },
      { id: "email", kind: "text", label: "Email", input: "email", max: 120, prompt: "Email" },
      { id: "address", kind: "area", label: "Poora address", max: 400, prompt: "Address" },
      { id: "hours", kind: "text", label: "Khulne ka samay", placeholder: "Som-Shani, 10 se 8 baje", max: 150, prompt: "Opening hours" },
    ],
  },
  {
    id: "samples", title: "Koi website pasand hai?",
    hint: "Sample se AI samajhta hai ki aapko kaisa design chahiye. Usse copy nahi karega.",
    fields: [
      { id: "samples", kind: "files", label: "Sample ke screenshot", hint: "AI screenshot dekh kar design samajhta hai, isliye link ke saath screenshot zaroor lagayein.", accepts: "sample" },
      { id: "sample_links", kind: "area", label: "Website ke link", placeholder: "https://", max: 800, prompt: "Websites the customer likes (use the attached sample screenshots if you cannot open these)" },
      { id: "sample_like", kind: "area", label: "Usme kya pasand hai, kya nahi?", max: 800, prompt: "What the customer likes or dislikes in the samples" },
    ],
  },
  {
    id: "files", title: "Logo, photo aur files",
    fields: [
      { id: "logo", kind: "files", label: "Logo", accepts: "logo" },
      { id: "photos", kind: "files", label: "Dukaan, kaam ya products ki photo", hint: "Ye photos website par lagengi. Naam likhein ki photo me kya hai.", accepts: "photo" },
      { id: "documents", kind: "files", label: "Brochure, rate list ya plan", hint: "PDF ya text file.", accepts: "document" },
    ],
  },
  {
    id: "extra", title: "Aur kuch batana hai?",
    hint: "Jo upar nahi poocha, wo yahan likhein.",
    fields: [{ id: "extra", kind: "area", label: "Extra details", placeholder: "Jaise: website par GST number dikhana hai. Diwali offer sabse upar chahiye.", max: 4000, prompt: "Extra instructions from the customer" }],
  },
];
