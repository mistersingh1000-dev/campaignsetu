import type { BriefField, BriefOption, BriefStep } from "./brief";

/** Questions of the AI Video section. The answers go through the Prompt Maker, which saves and writes the prompt. */

const option = (id: string, label: string, prompt?: string, detail?: string): BriefOption => ({ id, label, prompt, detail });

export type VideoKind = {
  id: string;
  label: string;
  detail: string;
  /** What the video is, for the prompt. */
  prompt: string;
  example: string;
  role: string;
  fields: string[];
  rules: string[];
  /** How the AI should lay out the finished prompt. */
  shape: string;
};

const SHOTS = "Write numbered shots. For each: subject with clothes and looks, action, place, camera movement, light, style, sound and spoken words in quotation marks. Each shot may be generated separately, so repeat the description of people and place in every shot. State the aspect ratio.";
const SHOT_RULES = ["Describe subject, action, place, camera movement, light and sound for each shot.", "Movements stay natural and faces stay the same.", "No subtitles, captions or watermark on the video."];
const SHOT_FIELDS = ["video_length", "video_shape", "speech", "speech_language"];

export const VIDEO_KINDS: VideoKind[] = [
  {
    id: "scene", label: "Asli jaisa scene ya reel", detail: "Log, jagah, kaam karte hue", prompt: "realistic scene or reel",
    example: "Mere gym ka ek reel, jisme log subah exercise kar rahe hain", role: "a film director",
    fields: ["video_style", ...SHOT_FIELDS], rules: SHOT_RULES, shape: SHOTS,
  },
  {
    id: "ad", label: "Product ya dukaan ka ad", detail: "Bechne ke liye chhoti video", prompt: "advertising video",
    example: "Meri mithai ki dukaan ka Diwali ad, garam jalebi dikhani hai", role: "a commercial film director",
    fields: ["video_style", ...SHOT_FIELDS], rules: ["The product or shop is clearly visible in the first two seconds.", ...SHOT_RULES], shape: SHOTS,
  },
  {
    id: "presenter", label: "Koi bolta hua insaan", detail: "AI presenter aapki baat bolega", prompt: "video of one presenter talking to the camera",
    example: "Ek madam meri coaching ke naye batch ke baare me batayein", role: "a video script writer",
    fields: ["minutes", "video_shape", "speech", "speech_language"],
    rules: ["Write the full script word by word, in short spoken sentences.", "Describe the presenter, clothes, background and mood in two lines before the script.", "Catch attention in the first sentence and end with one clear action."],
    shape: "First two lines: presenter, clothes, background and mood. Then the complete script, word for word, that the presenter says. State the language, the length and the aspect ratio. No camera shots.",
  },
  {
    id: "story", label: "Awaaz aur clips wali video", detail: "YouTube, jaankari, bina chehra dikhaye", prompt: "narrated video made of clips, with no presenter on screen",
    example: "Ghar par paise bachane ke 5 tareeke, YouTube ke liye", role: "a YouTube video producer",
    fields: ["minutes", "video_shape", "speech", "speech_language"],
    rules: ["Write the full narration, split into scenes.", "For each scene say which clip or picture is shown.", "Start with a strong hook in the first five seconds.", "Keep facts correct and leave out anything uncertain."],
    shape: "A list of scenes. For each: the narration word for word, and the clip or picture that is shown. Then voice, music, language, length and aspect ratio.",
  },
  {
    id: "photo", label: "Meri photo ko video banana", detail: "Photo me jaan daalna", prompt: "video that brings the attached photo to life",
    example: "Meri dukaan ki photo, jisme deepak jalein aur camera andar jaye", role: "a film director",
    fields: ["video_shape", "speech", "speech_language"],
    rules: ["Start exactly from the attached photo and keep the face, clothes, product and text unchanged.", "Describe only what moves, how the camera moves, and the sound.", "Keep the movement small and natural."],
    shape: "One short paragraph for a single shot that starts from the attached photo: what moves, how the camera moves, light and sound. Do not describe again what the photo already shows.",
  },
  {
    id: "cartoon", label: "Cartoon ya kahani", detail: "Bachchon ki kahani, animation", prompt: "animated story",
    example: "Ek chalaak khargosh aur sher ki kahani bachchon ke liye", role: "an animation director",
    fields: ["cartoon_style", ...SHOT_FIELDS], rules: ["Every character keeps the same look, colours and clothes in all shots.", ...SHOT_RULES.slice(0, 1), SHOT_RULES[2]], shape: SHOTS,
  },
  {
    id: "edit", label: "Apni video badalni hai", detail: "Background, kapde, mausam, style", prompt: "change to the attached video",
    example: "Meri video ka background badal kar pahaad kar do", role: "a video editor",
    fields: [],
    rules: ["Change only what is asked and keep everything else in the attached video exactly the same.", "Keep the faces, the movement and the timing."],
    shape: "One short paragraph with direct instructions for editing the attached video: what to change, what it becomes, and what must stay the same.",
  },
];

export const videoKind = (id: unknown) => VIDEO_KINDS.find((k) => k.id === id);

/** Fields the reference video can fill in. */
export const VIDEO_FIELDS: BriefField[] = [
  {
    id: "video_style", kind: "one", label: "Dikhna kaisa chahiye?", prompt: "Style",
    options: [option("real", "Asli video jaisa", "realistic live-action footage"), option("cinema", "Film jaisa", "cinematic, shallow depth of field, dramatic light"), option("ad", "Chamakta product ad", "polished product commercial"), option("three", "3D animation", "3D animation")],
  },
  {
    id: "cartoon_style", kind: "one", label: "Cartoon kaisa ho?", prompt: "Style",
    options: [option("three", "3D film jaisa", "polished 3D animated film"), option("flat", "Seedha 2D cartoon", "bright flat 2D cartoon"), option("anime", "Anime", "Japanese anime"), option("clay", "Mitti ke khilaune jaisa", "clay stop-motion")],
  },
  {
    id: "video_length", kind: "one", label: "Kitna lamba?", prompt: "Length",
    options: [option("one", "Ek chhota scene", "one continuous shot of about 8 seconds"), option("few", "Do teen scene", "3 numbered shots of about 8 seconds each, with the same people, clothes and place described again in every shot"), option("many", "Poori kahani", "6 numbered shots of about 8 seconds each, with the same people, clothes and place described again in every shot")],
  },
  {
    id: "minutes", kind: "one", label: "Kitni lambi?", prompt: "Length",
    options: [option("half", "30 second", "30 seconds"), option("one", "1 minute", "1 minute"), option("three", "3 minute", "3 minutes")],
  },
  {
    id: "video_shape", kind: "one", label: "Size", prompt: "Aspect ratio",
    options: [option("tall", "Khada, reel jaisa", "9:16"), option("wide", "Chauda, YouTube jaisa", "16:9")],
  },
  { id: "speech", kind: "area", label: "Video me kya bola jaye?", hint: "Kuch nahi bolna, ya pata nahi, to khaali chhod dein.", prompt: "Spoken words, said exactly like this", placeholder: "Jaise: Aaj hi aayein, pehla din free!", max: 600 },
  {
    id: "speech_language", kind: "one", label: "Kis bhasha me bole?", prompt: "Spoken language",
    options: [option("hindi", "Hindi"), option("punjabi", "Punjabi"), option("english", "English", "Indian English"), option("none", "Koi nahi bolega", "nobody speaks, only music and natural sound")],
  },
];
const REFERENCE: BriefField = {
  id: "reference", kind: "area", label: "Kis video jaisi chahiye?", hint: "Reference video dikhane par ye apne aap bhar jata hai. Khud bhi likh sakte hain.",
  prompt: "Look and pace to follow, without copying any person, logo or words", placeholder: "Jaise: tez music, jaldi badalte scene, chamakte rang", max: 1500,
};
const KIND: BriefField = { id: "video_kind", kind: "one", prompt: "Type of video", required: true, options: VIDEO_KINDS.map(({ id, label, detail, prompt }) => ({ id, label, detail, prompt })) };
const BUDGET: BriefField = {
  id: "budget", kind: "one", prompt: "Budget", required: true,
  options: [option("free", "Abhi free me", undefined, "Pehle try karna hai"), option("low", "₹1,000 mahina tak"), option("mid", "₹3,000 mahina tak"), option("any", "Jo sabse accha ho", undefined, "Daam ki chinta nahi")],
};

export const VIDEO_KIND_STEP: BriefStep = { id: "video_kind", title: "Kaisi video banani hai?", fields: [KIND] };
export const VIDEO_BUDGET_STEP: BriefStep = { id: "budget", title: "Video par kitna kharch karna hai?", hint: "Isi se sahi tool batayenge. Paisa aap seedhe us tool ki site par dete hain.", fields: [BUDGET] };

/** Detail questions that make sense for this kind. Without a kind: all of them. */
export const videoDetails = (kind?: VideoKind): BriefField[] => [...(kind ? VIDEO_FIELDS.filter((f) => kind.fields.includes(f.id)) : VIDEO_FIELDS), REFERENCE];
