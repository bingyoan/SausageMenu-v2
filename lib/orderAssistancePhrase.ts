export interface OrderAssistancePhrase {
  text: string;
  /** A language name accepted by the shared useTTS language resolver. */
  speechLanguage: string;
}

const PHRASES: Record<string, OrderAssistancePhrase> = {
  zh: {
    text: '不好意思，我不會說中文。麻煩你照著這裡幫我點餐，謝謝你。',
    speechLanguage: 'Chinese',
  },
  en: {
    text: "Excuse me, I don't speak English. Could you please help me order by following what's shown here? Thank you.",
    speechLanguage: 'English',
  },
  ja: {
    text: 'すみません、日本語が話せません。こちらを見ながら注文を手伝っていただけますか？ありがとうございます。',
    speechLanguage: '日本語',
  },
  ko: {
    text: '실례합니다. 저는 한국어를 하지 못합니다. 여기 적힌 대로 주문할 수 있도록 도와주시겠어요? 감사합니다.',
    speechLanguage: '한국어',
  },
  fr: {
    text: "Excusez-moi, je ne parle pas français. Pourriez-vous m'aider à commander en suivant ce qui est indiqué ici ? Merci.",
    speechLanguage: 'Français',
  },
  es: {
    text: 'Disculpe, no hablo español. ¿Podría ayudarme a pedir siguiendo lo que aparece aquí? Muchas gracias.',
    speechLanguage: 'Español',
  },
  th: {
    text: 'ขอโทษนะ ฉันพูดภาษาไทยไม่ได้ รบกวนช่วยสั่งอาหารตามรายการนี้ให้หน่อยได้ไหม ขอบคุณมาก',
    speechLanguage: 'ไทย',
  },
  vi: {
    text: 'Xin lỗi, tôi không nói được tiếng Việt. Vui lòng giúp tôi gọi món theo nội dung ở đây. Cảm ơn bạn.',
    speechLanguage: 'Tiếng Việt',
  },
  de: {
    text: 'Entschuldigung, ich spreche kein Deutsch. Können Sie mir bitte helfen, anhand dieser Liste zu bestellen? Vielen Dank.',
    speechLanguage: 'Deutsch',
  },
  ru: {
    text: 'Извините, я не говорю по-русски. Не могли бы вы помочь мне сделать заказ по этому списку? Спасибо.',
    speechLanguage: 'Русский',
  },
  tl: {
    text: 'Pasensya na po, hindi po ako marunong magsalita ng Tagalog. Maaari po ba ninyo akong tulungang umorder ayon sa nakasulat dito? Salamat po.',
    speechLanguage: 'Tagalog',
  },
  id: {
    text: 'Permisi, saya tidak bisa berbahasa Indonesia. Bisakah Anda membantu saya memesan sesuai dengan yang tertera di sini? Terima kasih.',
    speechLanguage: 'Bahasa Indonesia',
  },
  pl: {
    text: 'Przepraszam, nie mówię po polsku. Czy może mi Pan/Pani pomóc złożyć zamówienie na podstawie tego, co jest tutaj? Dziękuję.',
    speechLanguage: 'Polski',
  },
  ms: {
    text: 'Maaf, saya tidak boleh bertutur dalam bahasa Melayu. Boleh bantu saya membuat pesanan berdasarkan senarai ini? Terima kasih.',
    speechLanguage: 'Bahasa Melayu',
  },
  it: {
    text: "Mi scusi, non parlo italiano. Potrebbe aiutarmi a ordinare seguendo quello che c'è qui? Grazie.",
    speechLanguage: 'Italiano',
  },
  pt: {
    text: 'Com licença, não falo português. Poderia me ajudar a fazer o pedido seguindo o que está aqui? Agradeço muito.',
    speechLanguage: 'Português',
  },
  ar: {
    text: 'عذرًا، لا أتحدث العربية. هل يمكنك مساعدتي في الطلب حسب ما هو مكتوب هنا؟ شكرًا لك.',
    speechLanguage: 'Arabic',
  },
  hi: {
    text: 'माफ़ कीजिए, मुझे हिंदी नहीं आती। कृपया यहाँ लिखी बातों के अनुसार ऑर्डर करने में मेरी मदद करें। धन्यवाद।',
    speechLanguage: 'Hindi',
  },
  tr: {
    text: 'Affedersiniz, Türkçe konuşamıyorum. Buradaki bilgilere göre sipariş vermeme yardımcı olur musunuz? Teşekkür ederim.',
    speechLanguage: 'Turkish',
  },
};

const LANGUAGE_ALIASES: Record<string, string> = {
  'zh': 'zh',
  'zh-cn': 'zh',
  'zh-sg': 'zh',
  'zh-tw': 'zh',
  'zh-hk': 'zh',
  'chinese': 'zh',
  'mandarin': 'zh',
  '中文': 'zh',
  '繁體中文': 'zh',
  '繁體中文-hk': 'zh',
  '简体中文': 'zh',
  '簡體中文': 'zh',
  '國語': 'zh',
  '華語': 'zh',
  'cantonese': 'zh',
  'en': 'en',
  'en-us': 'en',
  'en-gb': 'en',
  'english': 'en',
  '英文': 'en',
  '英語': 'en',
  'ja': 'ja',
  'ja-jp': 'ja',
  'japanese': 'ja',
  '日本語': 'ja',
  '日語': 'ja',
  '日文': 'ja',
  'ko': 'ko',
  'ko-kr': 'ko',
  'korean': 'ko',
  '한국어': 'ko',
  '韓語': 'ko',
  '韓文': 'ko',
  'fr': 'fr',
  'fr-fr': 'fr',
  'french': 'fr',
  'français': 'fr',
  '法語': 'fr',
  'es': 'es',
  'es-es': 'es',
  'spanish': 'es',
  'español': 'es',
  '西班牙語': 'es',
  'th': 'th',
  'th-th': 'th',
  'thai': 'th',
  'ไทย': 'th',
  '泰語': 'th',
  'vi': 'vi',
  'vi-vn': 'vi',
  'vietnamese': 'vi',
  'tiếng việt': 'vi',
  '越南語': 'vi',
  'de': 'de',
  'de-de': 'de',
  'german': 'de',
  'deutsch': 'de',
  '德語': 'de',
  'ru': 'ru',
  'ru-ru': 'ru',
  'russian': 'ru',
  'русский': 'ru',
  '俄語': 'ru',
  'tl': 'tl',
  'fil': 'tl',
  'fil-ph': 'tl',
  'tagalog': 'tl',
  'filipino': 'tl',
  'tagalog language': 'tl',
  'tagalog': 'tl',
  'id': 'id',
  'id-id': 'id',
  'indonesian': 'id',
  'bahasa indonesia': 'id',
  '印尼語': 'id',
  'pl': 'pl',
  'pl-pl': 'pl',
  'polish': 'pl',
  'polski': 'pl',
  'ms': 'ms',
  'ms-my': 'ms',
  'malay': 'ms',
  'bahasa melayu': 'ms',
  'italian': 'it',
  'it': 'it',
  'it-it': 'it',
  'italiano': 'it',
  'portuguese': 'pt',
  'pt': 'pt',
  'pt-br': 'pt',
  'pt-pt': 'pt',
  'português': 'pt',
  'arabic': 'ar',
  'ar': 'ar',
  'ar-sa': 'ar',
  'العربية': 'ar',
  'hindi': 'hi',
  'hi': 'hi',
  'hi-in': 'hi',
  'हिंदी': 'hi',
  'turkish': 'tr',
  'tr': 'tr',
  'tr-tr': 'tr',
  'türkçe': 'tr',
};

export function getOrderAssistancePhrase(detectedLanguage?: string): OrderAssistancePhrase {
  const normalized = (detectedLanguage || '').trim().toLowerCase().replace(/_/g, '-');
  const key = LANGUAGE_ALIASES[normalized]
    || Object.entries(LANGUAGE_ALIASES)
      .filter(([alias]) => alias.length >= 3)
      .sort(([left], [right]) => right.length - left.length)
      .find(([alias]) => normalized.includes(alias))?.[1];

  return PHRASES[key || 'en'];
}
