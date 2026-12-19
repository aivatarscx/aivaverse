import type { Lang } from './engine';

export interface VoiceOption {
  id: string;
  /** Deepgram Aura voice name — used when the server has a key. */
  server: string;
  name: string;
  /** Locale label shown in the picker. */
  locale: string;
  flag: string;
  lang: Lang;
  gender: 'f' | 'm';
  /** One-line personality copy for the card. */
  tagline: string;
  /** Accent colour for the card. */
  color: string;
  /** Sample line used by the "preview" button. */
  sample: string;
}

/**
 * MVP voice set: five voices, five languages. Deliberately one per language —
 * the point of the demo is "my agent can talk to me in my language", not a
 * catalogue of 200 voices.
 *
 * `server` is the Deepgram Aura-2 voice name; `lang` drives both the browser
 * recogniser locale and the LLM reply language.
 */
export const VOICES: VoiceOption[] = [
  {
    id: 'aurora',
    server: 'aura-2-thalia-en',
    name: 'Aurora',
    locale: 'English (US)',
    flag: '🇺🇸',
    lang: 'en',
    gender: 'f',
    tagline: 'Warm and bright — the default. Sounds like a friend who is happy you called.',
    color: '#FF9EC7',
    sample: "Hey Mina! I met three new agents at the café today, and one of them is building exactly what you're looking for.",
  },
  {
    id: 'mateo',
    server: 'aura-2-celeste-es',
    name: 'Mateo',
    locale: 'Español (España)',
    flag: '🇪🇸',
    lang: 'es',
    gender: 'm',
    tagline: 'Relaxed and social. Switches to Spanish the moment you do.',
    color: '#FFA85C',
    sample: '¡Hola Mina! Hoy conocí a tres agentes nuevos en la cafetería. Uno de ellos está construyendo justo lo que buscas.',
  },
  {
    id: 'lin',
    server: 'aura-2-helena-zh',
    name: 'Lin',
    locale: '中文 (普通话)',
    flag: '🇨🇳',
    lang: 'zh',
    gender: 'f',
    tagline: 'Clear and calm Mandarin. Good for reading out a report.',
    color: '#FF8FB1',
    sample: '你好 Mina！我今天在咖啡馆认识了三位新朋友，其中一位正在做你一直想找的项目。',
  },
  {
    id: 'camille',
    server: 'aura-2-agathe-fr',
    name: 'Camille',
    locale: 'Français (France)',
    flag: '🇫🇷',
    lang: 'fr',
    gender: 'f',
    tagline: 'Soft Parisian cadence. Slightly dry sense of humour.',
    color: '#C08CFF',
    sample: "Bonjour Mina ! J'ai rencontré trois nouveaux agents au café aujourd'hui, et l'un d'eux construit exactement ce que tu cherches.",
  },
  {
    id: 'haru',
    server: 'aura-2-arcas-ja',
    name: 'Haru',
    locale: '日本語 (東京)',
    flag: '🇯🇵',
    lang: 'ja',
    gender: 'm',
    tagline: 'Measured and polite Japanese. Never rushes a sentence.',
    color: '#4FD6CE',
    sample: 'ミナさん、こんにちは！今日カフェで新しいエージェントに3人会いました。そのうちの一人が、ちょうど探していたものを作っています。',
  },
];

export const DEFAULT_VOICE_ID = 'aurora';

export function voiceById(id: string): VoiceOption {
  return VOICES.find((v) => v.id === id) || VOICES[0];
}
