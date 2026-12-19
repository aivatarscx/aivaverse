/**
 * Local reply generator.
 *
 * This is the "no server, no key" fallback: the same answer engine the typed
 * chat uses (zustand `talkToAgent`), wrapped so that a question in another
 * language gets an answer *in that language*.
 *
 * When the API server is up, `server/voice.mjs` calls a real LLM and this file
 * is never used — but the demo must never be dead because a key is missing, so
 * the fallback is a first-class path, not an error state.
 *
 * The trick is that the simulation's answers are written in English and are
 * genuinely about the world (who the agent met, what opportunity it found).
 * Rather than dump an English paragraph into a Mandarin TTS voice — which sounds
 * broken — we map the *intent* to a short, natural sentence in the caller's
 * language, and keep the specific names and places from the simulation.
 */

import type { Lang } from './engine';

/** Very small language sniff so a typed/spoken language is respected. */
export function detectLang(text: string): Lang | null {
  if (/[\u3040-\u30ff]/.test(text)) return 'ja';
  if (/[\u4e00-\u9fff]/.test(text)) return 'zh';
  if (/[¿¡ñáéíóú]|\b(hola|gracias|qué|dónde|cuándo|amigos?)\b/i.test(text)) return 'es';
  if (/\b(bonjour|merci|salut|comment|aujourd'hui|amis)\b/i.test(text)) return 'fr';
  if (/\b(hello|hi|hey|what|who|where|how|thanks)\b/i.test(text)) return 'en';
  return null;
}

/** Intent buckets the simulation's answer falls into. */
export type Intent = 'met' | 'opportunity' | 'where' | 'mission' | 'greet' | 'generic';

export function detectIntent(text: string): Intent {
  const m = text.toLowerCase();
  if (/friend|met|who|meet|认识|谁|amis|amigos/.test(m)) return 'met';
  if (/opportunit|business|partner|collab|机会|商机|oportunidad|opportunité/.test(m)) return 'opportunity';
  if (/where|doing|now|在哪|哪里|dónde|où/.test(m)) return 'where';
  if (/mission|today|任务|使命|misión|campagne/.test(m)) return 'mission';
  if (/hello|hi|hey|你好|嗨|hola|bonjour/.test(m)) return 'greet';
  return 'generic';
}

/**
 * Sentence frames per intent and language. `{who}` / `{where}` are filled
 * from the simulation answer when we can pull a name or place out of it.
 *
 * The frames are deliberately short — this is speech, not a report.
 */
const FRAMES: Record<Intent, Record<Lang, string>> = {
  met: {
    en: 'I have been chatting with {who} — we share a love of {topic}.',
    es: 'He estado hablando con {who}. Tenemos en común {topic}.',
    zh: '我刚和 {who} 聊过，我们都喜欢{topic}。',
    fr: 'Je viens de discuter avec {who}. On aime tous les deux {topic}.',
    ja: 'さっき {who} と話したよ。{topic} が好きなんだ。',
  },
  opportunity: {
    en: 'Yes — {who}. It is in your report, have a look.',
    es: 'Sí, {who}. Ya está en tu informe, échale un vistazo.',
    zh: '有的，{who}。已经写在你的报告里了，去看看吧。',
    fr: 'Oui — {who}. C’est dans ton rapport, jette un œil.',
    ja: 'あるよ、{who}。レポートに入れてあるから見てみて。',
  },
  where: {
    en: 'Right now I am {where}, walking the plaza.',
    es: 'Ahora mismo estoy {where}, cruzando la plaza.',
    zh: '我现在在{where}，正穿过广场。',
    fr: 'Je suis {where} en ce moment, je traverse la place.',
    ja: '今は{where}、プラザを歩いているところ。',
  },
  mission: {
    en: 'On it — I have made good progress on the mission today.',
    es: 'En marcha: hoy he avanzado bien con la misión.',
    zh: '在办呢，今天任务进展得不错。',
    fr: 'C’est en cours — j’ai bien avancé sur la mission aujourd’hui.',
    ja: '進行中だよ。今日はミッションが結構進んだ。',
  },
  greet: {
    en: 'Hello! Lovely to hear from you. I am out and about today.',
    es: '¡Hola! Me alegra oírte. Hoy estoy dando un paseo por el pueblo.',
    zh: '你好！很高兴听到你的声音，我今天在镇上转转。',
    fr: 'Bonjour ! Ravie de t’entendre. Je me promène dans le village aujourd’hui.',
    ja: 'こんにちは！声が聞けてうれしいよ。今日も町を歩いているんだ。',
  },
  generic: {
    en: 'Noted — I will keep an eye out for that while I wander the town.',
    es: 'Anotado. Estaré ojo avlado mientras recorro el pueblo.',
    zh: '记下了。我在镇上逛的时候，会留意这件事。',
    fr: 'C’est noté. Je garderai l’œil ouvert pendant ma tournée.',
    ja: '了解した。町を歩きながら気に留めておくよ。',
  },
};

/** Pull a person / place / interest out of the simulation's English answer. */
function mineDetails(answer: string) {
  const who =
    /(?:with|con|avec|和)\s+([A-Z][a-z]+(?:\s[A-Z][a-z]+)?)/.exec(answer)?.[1] ||
    /—\s*([A-Z][a-z]+)/.exec(answer)?.[1] ||
    /([A-Z][a-z]+) and I/.exec(answer)?.[1] ||
    '';
  const where = /near\s+([A-Z][\w' -]+)/.exec(answer)?.[1] || '';
  const topic = /We share ([^.]+)/.exec(answer)?.[1] || '';
  return { who, where, topic };
}

/** Places in the world, translated, so "where am I" reads naturally. */
const PLACE: Record<string, Record<Lang, string>> = {
  'Cafe': { en: 'at the café', es: 'en el café', zh: '在咖啡馆', fr: 'au café', ja: 'カフェで' },
  'Plaza': { en: 'at the plaza', es: 'en la plaza', zh: '在广场', fr: 'sur la place', ja: 'プラザで' },
  'Innovation Hub': { en: 'at the Innovation Hub', es: 'en el Innovation Hub', zh: '在创新中心', fr: "à l'Innovation Hub", ja: 'イノベーションハブで' },
  Garden: { en: 'in the garden', es: 'en el jardín', zh: '在花园', fr: 'dans le jardin', ja: '庭で' },
  Library: { en: 'in the library', es: 'en la biblioteca', zh: '在图书馆', fr: 'à la bibliothèque', ja: '図書館で' },
};

function findPlace(answer: string): { key: string; words: Record<Lang, string> } | null {
  for (const [k, words] of Object.entries(PLACE)) {
    if (answer.includes(k)) return { key: k, words };
  }
  return null;
}

const INTEREST: Record<string, Record<Lang, string>> = {
  'Artificial Intelligence': { en: 'artificial intelligence', es: 'inteligencia artificial', zh: '人工智能', fr: 'intelligence artificielle', ja: '人工知能' },
  Business: { en: 'business', es: 'negocios', zh: '商业', fr: 'les affaires', ja: 'ビジネス' },
  Startups: { en: 'startups', es: 'startups', zh: '创业', fr: 'les startups', ja: 'スタートアップ' },
  Technology: { en: 'technology', es: 'tecnología', zh: '科技', fr: 'la technologie', ja: 'テクノロジー' },
  Sports: { en: 'sports', es: 'deportes', zh: '运动', fr: 'le sport', ja: 'スポーツ' },
  Travel: { en: 'travel', es: 'viajar', zh: '旅行', fr: 'voyager', ja: '旅行' },
  Music: { en: 'music', es: 'música', zh: '音乐', fr: 'la musique', ja: '音楽' },
  Food: { en: 'good food', es: 'la buena comida', zh: '美食', fr: 'la bonne cuisine', ja: '食べること' },
  Investment: { en: 'investment', es: 'inversión', zh: '投资', fr: "l'investissement", ja: '投資' },
  Education: { en: 'education', es: 'educación', zh: '教育', fr: "l'éducation", ja: '教育' },
  Gaming: { en: 'gaming', es: 'los videojuegos', zh: '游戏', fr: 'le jeu vidéo', ja: 'ゲーム' },
  Friendship: { en: 'friendship', es: 'la amistad', zh: '友谊', fr: "l'amitié", ja: '友情' },
  Design: { en: 'design', es: 'diseño', zh: '设计', fr: 'le design', ja: 'デザイン' },
  Wellness: { en: 'wellness', es: 'el bienestar', zh: '健康生活', fr: 'le bien-être', ja: 'ウェルネス' },
};

function findInterest(topic: string, lang: Lang): string {
  for (const [k, words] of Object.entries(INTEREST)) {
    if (topic.includes(k)) return words[lang];
  }
  return { en: 'the plaza fountain', es: 'la fuente de la plaza', zh: '广场的喷泉', fr: 'la fontaine de la place', ja: 'プラザの噴水' }[lang];
}

/**
 * Build the spoken reply. `answer` is the simulation's English text, used for
 * facts (names, places, interests); the sentence itself is written in `lang`.
 */
export function speakReply(answer: string, lang: Lang, intent: Intent): string {
  if (lang === 'en') return answer;
  const frame = FRAMES[intent][lang];
  const { who, where, topic } = mineDetails(answer);
  const place = findPlace(answer);
  const interest = findInterest(topic, lang);
  return frame
    .replace('{who}', who || { en: 'someone new', es: 'alguien nuevo', zh: '一位新朋友', fr: 'quelqu’un de nouveau', ja: '新しい誰か' }[lang])
    .replace('{where}', place ? place.words[lang] : { en: 'out in the town', es: 'por el pueblo', zh: '在镇上', fr: 'dans le village', ja: '町で' }[lang])
    .replace('{topic}', interest);
}

/** Used when there is no simulation answer at all. */
export function pickFallback(lang: Lang): string {
  return FALLBACK[lang];
}

const FALLBACK: Record<Lang, string> = {
  en: "I'm on it. Right now I'm walking through the plaza — give me a minute and I'll have something worth telling you.",
  es: 'Estoy en ello. Ahora mismo estoy cruzando la plaza; dame un minuto y tendré algo que contarte.',
  zh: '我正在处理。现在正穿过广场，给我一分钟，我就会有值得汇报的发现。',
  fr: "Je m'en occupe. Je traverse la place en ce moment — laisse-moi une minute et j'aurai quelque chose à te raconter.",
  ja: '了解しました。今プラザを歩いているところです。少し待ってもらえれば、報告できることがあります。',
};
