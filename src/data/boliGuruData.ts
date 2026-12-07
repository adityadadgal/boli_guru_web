export type LanguageTestingStatus = 'VERIFIED' | 'BETA' | 'TEXT_FALLBACK';

export interface BoliLanguage {
  code: string;
  bcp47: string;
  englishName: string;
  nativeName: string;
  greeting: string;
  whatLearnedPrompt: string;
  praise: string;
  encouragement: string;
  uiAvailable: boolean;
  sttAvailable: boolean;
  ttsAvailable: boolean;
  aiAvailable: boolean;
  testingStatus: LanguageTestingStatus;
  limitationNoticeNative: string;
  voiceAliases: string[];
  liveIntro: (childName: string, classLevel: number, boardShort: string) => string;
}

export interface EducationBoard {
  code: string;
  shortName: string;
  fullName: string;
  state: string;
  authority: string;
  isNational?: boolean;
}

export interface StudentProfile {
  childName: string;
  classLevel: number;
  boardCode: string;
  languageCode: string;
  stars: number;
  sessionsCompleted: number;
}

export interface TextbookChapter {
  id: string;
  bookTitle?: string;
  title: string;
  subject: string;
  languageCode: string;
  classLevel: number;
  boardCode?: string;
  boardShort?: string;
  type: 'Poem' | 'Story' | 'Lesson' | 'Science' | 'Maths';
  summary: string;
  recitationText: string;
  downloaded: boolean;
  syncedFromGoogle?: boolean;
  sourceUrl?: string;
  sourceTitle?: string;
  savedAt?: number;
}

export type QuizDifficulty = 'EASY' | 'MEDIUM' | 'CHALLENGING';

export interface QuizQuestion {
  id: string;
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
}

export interface QuizAttemptRecord {
  id: string;
  subject: string;
  topic: string;
  difficulty: QuizDifficulty;
  correctCount: number;
  totalQuestions: number;
  completedAt: number;
}

export interface OfflineLessonRecord {
  id: string;
  title: string;
  subject?: string;
  languageCode: string;
  boardShort: string;
  classLevel: number;
  spokenText: string;
  storyText?: string;
  savedAt: number;
}

export interface TextbookAnalysisResult {
  imageReadable: boolean;
  guidanceIfUnreadable: string;
  detectedTopic: string;
  contentType: 'POEM' | 'STORY' | 'LESSON';
  detectedLanguageCode: string;
  spokenGreeting: string;
  howToSayIt: string;
  explanation: string;
  extractedTextSummary: string;
  story: string;
  quizQuestions: string[];
  curriculumMatchNote?: string;
  appliedFilter?: {
    classLevel: number;
    boardCode: string;
    boardShort: string;
    boardAuthority: string;
    languageCode: string;
  };
}

export interface StudySourceLink {
  title: string;
  url: string;
}

export interface StudyInfoResult {
  studySummary: string;
  sources: StudySourceLink[];
}

function defaultLiveIntro(
  lang: {code: string; nativeName: string; greeting: string; whatLearnedPrompt: string},
  name: string,
  _cls: number,
  _board: string,
): string {
  switch (lang.code) {
    case 'mr':
      return `नमस्कार ${name}! मी तुझा बोली-गुरू शिक्षक आहे. आज शाळेत तू कोणती कविता, गोष्ट किंवा काय शिकलास? मला सांग!`;
    case 'hi':
      return `नमस्ते ${name}! मैं तुम्हारा बोली-गुरु शिक्षक हूँ। आज स्कूल में तुमने कौन सी कविता, कहानी या क्या सीखा? मुझे बताओ!`;
    case 'en':
      return `Hello ${name}! I am your Boli-Guru teacher. What poem, story, or fun thing did you learn in school today? Tell me!`;
    case 'gu':
      return `નમસ્તે ${name}! હું તમારો બોલી-ગુરુ શિક્ષક છું. આજે શાળામાં તમે કઈ કવિતા, વાર્તા કે શું શીખ્યા? મને કહો!`;
    case 'bn':
      return `নমস্কার ${name}! আমি তোমার বলি-গুরু শিক্ষক। আজ স্কুলে তুমি কী কবিতা, গল্প বা কী শিখলে? আমাকে বলো!`;
    case 'ta':
      return `வணக்கம் ${name}! நான் உன் போலி-குரு ஆசிரியர். இன்று பள்ளியில் என்ன பாடல், கதை அல்லது என்ன கற்றுக்கொண்டாய்? எனக்கு சொல்லு!`;
    case 'te':
      return `నమస్కారం ${name}! నేను నీ బోలి-గురు టీచర్ ని. ఈరోజు బడిలో ఏ పద్యం, కథ లేదా ఏం నేర్చుకున్నావో నాకు చెప్పు!`;
    case 'kn':
      return `ನಮಸ್ಕಾರ ${name}! ನಾನು ನಿನ್ನ ಬೋಲಿ-ಗುರು ಶಿಕ್ಷಕ. ಇಂದು ಶಾಲೆಯಲ್ಲಿ ಯಾವ ಪದ್ಯ, ಕಥೆ ಅಥವಾ ಏನು ಕಲಿತೆ? ನನಗೆ ಹೇಳು!`;
    case 'ml':
      return `നമസ്കാരം ${name}! ഞാൻ നിന്റെ ബോലി-ഗുരു അധ്യാപകനാണ്. ഇന്ന് സ്കൂളിൽ ഏത് കവിത, കഥ അല്ലെങ്കിൽ എന്താണ് പഠിച്ചത്? എന്നോട് പറയൂ!`;
    case 'pa':
      return `ਸਤ ਸ੍ਰੀ ਅਕਾਲ ${name}! ਮੈਂ ਤੁਹਾਡਾ ਬੋਲੀ-ਗੁਰੂ ਅਧਿਆਪਕ ਹਾਂ। ਅੱਜ ਸਕੂਲ ਵਿੱਚ ਕਿਹੜੀ ਕਵਿਤਾ, ਕਹਾਣੀ ਜਾਂ ਕੀ ਸਿੱਖਿਆ? ਮੈਨੂੰ ਦੱਸੋ!`;
    case 'or':
      return `ନମସ୍କାର ${name}! ମୁଁ ତୁମର ବୋଲି-ଗୁରୁ ଶିକ୍ଷକ। ଆଜି ସ୍କୁଲରେ କଣ କବିତା, ଗଳ୍ପ କିମ୍ବା କଣ ଶିଖିଲ? ମତେ କୁହ!`;
    case 'ur':
      return `السلام علیکم ${name}! میں تمہارا بولی-گرو استاد ہوں۔ آج اسکول میں تم نے کون سی نظم، کہانی یا کیا سیکھا؟ مجھے بتاؤ!`;
    default:
      return `${lang.greeting} ${name}! ${lang.whatLearnedPrompt}`;
  }
}

interface RawLangDef {
  code: string;
  bcp47: string;
  englishName: string;
  nativeName: string;
  greeting: string;
  whatLearnedPrompt: string;
  praise: string;
  encouragement: string;
  sttAvailable: boolean;
  ttsAvailable: boolean;
  testingStatus: LanguageTestingStatus;
  limitationNoticeNative: string;
  voiceAliases: string[];
}

// Exact 23 languages (22 Scheduled Indian Languages + English) from LanguageRegistry.kt
const RAW_LANGUAGES: RawLangDef[] = [
  {
    code: 'mr',
    bcp47: 'mr-IN',
    englishName: 'Marathi',
    nativeName: 'मराठी',
    greeting: 'नमस्कार! आज शाळा कशी होती?',
    whatLearnedPrompt: 'आज शाळेत काय शिकलास?',
    praise: 'शाब्बास! खूप छान उत्तर दिलंस!',
    encouragement: 'काही हरकत नाही बाळा! पुन्हा एकदा शांतपणे ऐक आणि प्रयत्न कर.',
    sttAvailable: true,
    ttsAvailable: true,
    testingStatus: 'VERIFIED',
    limitationNoticeNative: 'आवाज ओळखण्यात अडचण आल्यास तुम्ही खाली टाइप करूनही विचारू शकता.',
    voiceAliases: ['marathi', 'मराठी', 'मराठीत'],
  },
  {
    code: 'hi',
    bcp47: 'hi-IN',
    englishName: 'Hindi',
    nativeName: 'हिन्दी',
    greeting: 'नमस्ते! स्कूल कैसा रहा आज?',
    whatLearnedPrompt: 'आज स्कूल में क्या सीखा?',
    praise: 'शाबाश! बहुत बढ़िया जवाब दिया!',
    encouragement: 'कोई बात नहीं बेटा! चलो इसे एक बार फिर से समझते हैं।',
    sttAvailable: true,
    ttsAvailable: true,
    testingStatus: 'VERIFIED',
    limitationNoticeNative: 'अगर आवाज़ पहचानने में दिक्कत हो, तो आप नीचे लिखकर भी पूछ सकते हैं।',
    voiceAliases: ['hindi', 'हिन्दी', 'हिंदी'],
  },
  {
    code: 'en',
    bcp47: 'en-IN',
    englishName: 'Indian English',
    nativeName: 'English (India)',
    greeting: 'Hello! Welcome back. How was your school today?',
    whatLearnedPrompt: 'What did you learn today?',
    praise: 'Well done! You did a great job!',
    encouragement: 'Nice try! Listen closely once more and give it another go.',
    sttAvailable: true,
    ttsAvailable: true,
    testingStatus: 'VERIFIED',
    limitationNoticeNative: 'If voice input is unavailable on your device, you can type your answer below.',
    voiceAliases: ['english', 'indian english', 'अंग्रेजी', 'इंग्रजी', 'इंगलिश', 'इंग्लिश'],
  },
  {
    code: 'bn',
    bcp47: 'bn-IN',
    englishName: 'Bengali',
    nativeName: 'বাংলা',
    greeting: 'নমস্কার! আজ স্কুল কেমন ছিল?',
    whatLearnedPrompt: 'আজ স্কুলে কী শিখেছ?',
    praise: 'সাবাশ! দারুণ উত্তর দিয়েছ!',
    encouragement: 'খুব ভালো চেষ্টা! আবার একবার শোনো।',
    sttAvailable: true,
    ttsAvailable: true,
    testingStatus: 'VERIFIED',
    limitationNoticeNative: 'ভয়েস ইনপুট কাজ না করলে নিচে লিখেও প্রশ্ন করতে পারো।',
    voiceAliases: ['bengali', 'bangla', 'বাংলা'],
  },
  {
    code: 'ta',
    bcp47: 'ta-IN',
    englishName: 'Tamil',
    nativeName: 'தமிழ்',
    greeting: 'வணக்கம்! இன்று பள்ளி எப்படி இருந்தது?',
    whatLearnedPrompt: 'இன்று பள்ளியில் என்ன கற்றுக்கொண்டாய்?',
    praise: 'சபாஷ்! அருமையாக சொன்னாய்!',
    encouragement: 'நல்ல முயற்சி! மீண்டும் ஒருமுறை கேட்டு முயற்சி செய்.',
    sttAvailable: true,
    ttsAvailable: true,
    testingStatus: 'VERIFIED',
    limitationNoticeNative: 'குரல் உள்ளீடு வேலை செய்யாவிட்டால் கீழே தட்டச்சு செய்து கேட்கலாம்.',
    voiceAliases: ['tamil', 'தமிழ்', 'தமிழில்'],
  },
  {
    code: 'te',
    bcp47: 'te-IN',
    englishName: 'Telugu',
    nativeName: 'తెలుగు',
    greeting: 'నమస్కారం! ఈరోజు బడి ఎలా జరిగింది?',
    whatLearnedPrompt: 'ఈరోజు బడిలో ఏం నేర్చుకున్నావు?',
    praise: 'శభాష్! చాలా బాగా చెప్పావు!',
    encouragement: 'మంచి ప్రయత్నం! మరోసారి విను మరియు ప్రయత్నించు.',
    sttAvailable: true,
    ttsAvailable: true,
    testingStatus: 'VERIFIED',
    limitationNoticeNative: 'వాయిస్ ఇన్‌పుట్ పనిచేయకపోతే కింద టైప్ చేసి కూడా అడగవచ్చు.',
    voiceAliases: ['telugu', 'తెలుగు', 'తెలుగులో'],
  },
  {
    code: 'gu',
    bcp47: 'gu-IN',
    englishName: 'Gujarati',
    nativeName: 'ગુજરાતી',
    greeting: 'નમસ્તે! આજે શાળા કેવી રહી?',
    whatLearnedPrompt: 'આજે શાળામાં શું શીખ્યા?',
    praise: 'શાબાશ! ખૂબ સરસ જવાબ આપ્યો!',
    encouragement: 'સરસ પ્રયાસ! ફરીથી શાંતિથી સાંભળો.',
    sttAvailable: true,
    ttsAvailable: true,
    testingStatus: 'VERIFIED',
    limitationNoticeNative: 'જો અવાજ ઓળખવામાં મુશ્કેલી હોય, તો નીચે લખીને પણ પૂછી શકો છો.',
    voiceAliases: ['gujarati', 'ગુજરાતી', 'ગુજરાતીમાં'],
  },
  {
    code: 'kn',
    bcp47: 'kn-IN',
    englishName: 'Kannada',
    nativeName: 'ಕನ್ನಡ',
    greeting: 'ನಮಸ್ಕಾರ! ಇಂದು ಶಾಲೆ ಹೇಗಿತ್ತು?',
    whatLearnedPrompt: 'ಇಂದು ಶಾಲೆಯಲ್ಲಿ ಏನು ಕಲಿತೆ?',
    praise: 'ಶಭಾಷ್! ತುಂಬಾ ಚೆನ್ನಾಗಿ ಹೇಳಿದೆ!',
    encouragement: 'ಒಳ್ಳೆಯ ಪ್ರಯತ್ನ! ಮತ್ತೊಮ್ಮೆ ಕೇಳು.',
    sttAvailable: true,
    ttsAvailable: true,
    testingStatus: 'VERIFIED',
    limitationNoticeNative: 'ಧ್ವನಿ ಗುರುತಿಸುವಿಕೆ ಲಭ್ಯವಿಲ್ಲದಿದ್ದರೆ ಕೆಳಗೆ ಟೈಪ್ ಮಾಡಿ ಕೇಳಬಹುದು.',
    voiceAliases: ['kannada', 'ಕನ್ನಡ', 'ಕನ್ನಡದಲ್ಲಿ'],
  },
  {
    code: 'ml',
    bcp47: 'ml-IN',
    englishName: 'Malayalam',
    nativeName: 'മലയാളം',
    greeting: 'നമസ്കാരം! ഇന്ന് സ്കൂൾ എങ്ങനെയുണ്ടായിരുന്നു?',
    whatLearnedPrompt: 'ഇന്ന് സ്കൂളിൽ എന്താണ് പഠിച്ചത്?',
    praise: 'ശബാഷ്! വളരെ നന്നായി പറഞ്ഞു!',
    encouragement: 'നല്ല ശ്രമം! ഒരിക്കൽ കൂടി കേൾക്കൂ.',
    sttAvailable: true,
    ttsAvailable: true,
    testingStatus: 'VERIFIED',
    limitationNoticeNative: 'വോയ്‌സ് ഇൻപുട്ട് ലഭ്യമല്ലെങ്കിൽ താഴെ ടൈപ്പ് ചെയ്ത് ചോദിക്കാം.',
    voiceAliases: ['malayalam', 'മലയാളം', 'മലയാളത്തിൽ'],
  },
  {
    code: 'pa',
    bcp47: 'pa-IN',
    englishName: 'Punjabi',
    nativeName: 'ਪੰਜਾਬੀ',
    greeting: 'ਸਤ ਸ੍ਰੀ ਅਕਾਲ! ਅੱਜ ਸਕੂਲ ਕਿਵੇਂ ਰਿਹਾ?',
    whatLearnedPrompt: 'ਅੱਜ ਸਕੂਲ ਵਿੱਚ ਕੀ ਸਿੱਖਿਆ?',
    praise: 'ਸ਼ਾਬਾਸ਼! ਬਹੁਤ ਵਧੀਆ ਜਵਾਬ ਦਿੱਤਾ!',
    encouragement: 'ਵਧੀਆ ਕੋਸ਼ਿਸ਼! ਇੱਕ ਵਾਰ ਫਿਰ ਸੁਣੋ।',
    sttAvailable: true,
    ttsAvailable: true,
    testingStatus: 'VERIFIED',
    limitationNoticeNative: 'ਜੇ ਆਵਾਜ਼ ਪਛਾਣ ਵਿੱਚ ਮੁਸ਼ਕਲ ਹੋਵੇ, ਤਾਂ ਹੇਠਾਂ ਲਿਖ ਕੇ ਵੀ ਪੁੱਛ ਸਕਦੇ ਹੋ।',
    voiceAliases: ['punjabi', 'ਪੰਜਾਬੀ'],
  },
  {
    code: 'or',
    bcp47: 'or-IN',
    englishName: 'Odia',
    nativeName: 'ଓଡ଼ିଆ',
    greeting: 'ନମସ୍କାର! ଆଜି ସ୍କୁଲ କେମିତି ଥିଲା?',
    whatLearnedPrompt: 'ଆଜି ସ୍କୁଲରେ କଣ ଶିଖିଲ?',
    praise: 'ସାବାସ! ବହୁତ ଭଲ ଉତ୍ତର!',
    encouragement: 'ଭଲ ଚେଷ୍ଟା! ଆଉଥରେ ଶୁଣ।',
    sttAvailable: true,
    ttsAvailable: true,
    testingStatus: 'BETA',
    limitationNoticeNative: 'ଯଦି ଭଏସ୍ ଚିହ୍ନଟ କରିବାରେ ଅସୁବିଧା ହୁଏ, ତେବେ ତଳେ ଲେଖି ମଧ୍ୟ ପଚାରିପାରିବେ।',
    voiceAliases: ['odia', 'oriya', 'ଓଡ଼ିଆ'],
  },
  {
    code: 'as',
    bcp47: 'as-IN',
    englishName: 'Assamese',
    nativeName: 'অসমীয়া',
    greeting: 'নমস্কাৰ! আজি স্কুল কেনেকুৱা আছিল?',
    whatLearnedPrompt: 'আজি স্কুলত কি শিকিলা?',
    praise: 'বাহ! খুব ভাল উত্তৰ দিলা!',
    encouragement: 'ভাল চেষ্টা! আকৌ এবাৰ শুনা।',
    sttAvailable: false,
    ttsAvailable: true,
    testingStatus: 'BETA',
    limitationNoticeNative: 'এই ডিভাইচত অসমীয়া ভয়েচ চিনাক্তকৰণ সীমিত হ\'ব পাৰে। আপুনি তলত লিখি কথা পাতিব পাৰে।',
    voiceAliases: ['assamese', 'অসমীয়া'],
  },
  {
    code: 'ur',
    bcp47: 'ur-IN',
    englishName: 'Urdu',
    nativeName: 'اردو',
    greeting: 'السلام علیکم! آج اسکول کیسا رہا؟',
    whatLearnedPrompt: 'آج اسکول میں کیا سیکھا؟',
    praise: 'شاباش! بہت خوب جواب دیا!',
    encouragement: 'اچھی کوشش! ایک بار پھر سنو۔',
    sttAvailable: true,
    ttsAvailable: true,
    testingStatus: 'VERIFIED',
    limitationNoticeNative: 'اگر آواز پہچاننے میں دشواری ہو تو آپ نیچے لکھ کر بھی پوچھ سکتے ہیں۔',
    voiceAliases: ['urdu', 'اردو'],
  },
  {
    code: 'ne',
    bcp47: 'ne-IN',
    englishName: 'Nepali',
    nativeName: 'नेपाली',
    greeting: 'नमस्ते! आज विद्यालय कस्तो रह्यो?',
    whatLearnedPrompt: 'आज विद्यालयमा के सिक्यौ?',
    praise: 'स्याबास! धेरै राम्रो उत्तर!',
    encouragement: 'राम्रो प्रयास! फेरि एकपटक सुन।',
    sttAvailable: true,
    ttsAvailable: true,
    testingStatus: 'BETA',
    limitationNoticeNative: 'आवाज पहिचानमा समस्या भए तल टाइप गरेर पनि सोध्न सकिन्छ।',
    voiceAliases: ['nepali', 'नेपाली'],
  },
  {
    code: 'kok',
    bcp47: 'kok-IN',
    englishName: 'Konkani',
    nativeName: 'कोंकणी',
    greeting: 'नमस्कार! आयज शाळा कशी आशिल्ली?',
    whatLearnedPrompt: 'आयज शाळेंत कितें शिकलें?',
    praise: 'शाबास! खूब बरें उत्तर दिलें!',
    encouragement: 'बरें प्रयत्न! परत एकदा आयक.',
    sttAvailable: false,
    ttsAvailable: true,
    testingStatus: 'BETA',
    limitationNoticeNative: 'कोंकणी आवाज वळख मर्यादित आसूंक शकता. तुमी सोंप्या रितीन बरवन विचारूंक शकतात.',
    voiceAliases: ['konkani', 'कोंकणी'],
  },
  {
    code: 'mai',
    bcp47: 'mai-IN',
    englishName: 'Maithili',
    nativeName: 'मैथिली',
    greeting: 'प्रणाम! आइ स्कूल केहन रहल?',
    whatLearnedPrompt: 'आइ स्कूल मे की सीखलहुँ?',
    praise: 'शाबास! बहुत नीक उत्तर देलहुँ!',
    encouragement: 'नीक प्रयास! एक बेर फेर सुनू।',
    sttAvailable: false,
    ttsAvailable: true,
    testingStatus: 'BETA',
    limitationNoticeNative: 'मैथिली आवाज पहचान एखन सीमित अछि। अहाँ नीचाँ लिखि कए पूछि सकैत छी।',
    voiceAliases: ['maithili', 'मैथिली'],
  },
  {
    code: 'sd',
    bcp47: 'sd-IN',
    englishName: 'Sindhi',
    nativeName: 'सिन्धी / سنڌي',
    greeting: 'नमस्ते! अजु स्कूल कीअं हो?',
    whatLearnedPrompt: 'अजु स्कूल में छा सिख्यो?',
    praise: 'शाबास! तमाम सुठो जवाब!',
    encouragement: 'सुठी कोशिश! वरी बुधो।',
    sttAvailable: false,
    ttsAvailable: true,
    testingStatus: 'BETA',
    limitationNoticeNative: 'सिन्धी आवाज़ पछाण सीमित आहे। तव्हां हेठ लिखी पुछी सघो था।',
    voiceAliases: ['sindhi', 'सिन्धी', 'سنڌي'],
  },
  {
    code: 'sa',
    bcp47: 'sa-IN',
    englishName: 'Sanskrit',
    nativeName: 'संस्कृतम्',
    greeting: 'नमस्ते! अद्य विद्यालयः कथम् आसीत्?',
    whatLearnedPrompt: 'अद्य विद्यालये किं पठितम्?',
    praise: 'साधु! उत्तमम् उत्तरम्!',
    encouragement: 'सुन्दरः प्रयासः! पुनः शृणु।',
    sttAvailable: false,
    ttsAvailable: true,
    testingStatus: 'BETA',
    limitationNoticeNative: 'संस्कृतध्वनिग्रहणं सीमितं भवितुम् अर्हति। भवान् अधः लिखित्वा अपि प्रष्टुं शक्नोति।',
    voiceAliases: ['sanskrit', 'संस्कृत', 'संस्कृतम्'],
  },
  {
    code: 'doi',
    bcp47: 'doi-IN',
    englishName: 'Dogri',
    nativeName: 'डोगरी',
    greeting: 'नमस्ते! अज्ज स्कूल किहा रेहा?',
    whatLearnedPrompt: 'अज्ज स्कूल च केह सिखेआ?',
    praise: 'शाबाश! बड़ा बढ़िया जवाब!',
    encouragement: 'चंगी कोशिश! इक बारी फेर सुनो।',
    sttAvailable: false,
    ttsAvailable: false,
    testingStatus: 'TEXT_FALLBACK',
    limitationNoticeNative: 'डोगरी च वॉयस सपोर्ट सीमित ऐ। तुस हेठ लिखी करी गल्ल करी सकदे ओ।',
    voiceAliases: ['dogri', 'डोगरी'],
  },
  {
    code: 'brx',
    bcp47: 'brx-IN',
    englishName: 'Bodo',
    nativeName: 'बड़ो',
    greeting: 'खुलुमबाय! दिनै फरायसालिया माबोरै दंमोन?',
    whatLearnedPrompt: 'दिनै फरायसालियाव मा सोलोंदों?',
    praise: 'मोजां! जोबोद मोजां फिननाय!',
    encouragement: 'मोजां नाजानाय! फिन खोनासं।',
    sttAvailable: false,
    ttsAvailable: false,
    testingStatus: 'TEXT_FALLBACK',
    limitationNoticeNative: 'बड़ो रावनि वॉयस सुबिधाया दासिम सीमित दं। नोंथाङा गाहायाव लिरनानैबो सोंनो हागोन।',
    voiceAliases: ['bodo', 'बड़ो', 'बोडो'],
  },
  {
    code: 'ks',
    bcp47: 'ks-IN',
    englishName: 'Kashmiri',
    nativeName: 'कॉशुर / کٲشُر',
    greeting: 'आदाब! अज़ स्कुल कुथ ओस?',
    whatLearnedPrompt: 'अज़ स्कुलस मंज़ क्या हेछुख?',
    praise: 'शाबाश! वारयाह असल जवाब!',
    encouragement: 'असल कोशिश! बेयि अख लट बोज़।',
    sttAvailable: false,
    ttsAvailable: false,
    testingStatus: 'TEXT_FALLBACK',
    limitationNoticeNative: 'कॉशुर ज़बान मंज़ वॉयस सपोर्ट सीमित छु। तोह्यि हेकिव बोन लिखिथ ति प्रुछिथ।',
    voiceAliases: ['kashmiri', 'कॉशुर', 'कश्मीरी', 'کٲشُر'],
  },
  {
    code: 'mni',
    bcp47: 'mni-IN',
    englishName: 'Manipuri',
    nativeName: 'মৈতৈলোন্',
    greeting: 'খুরুমজরি! ঙসি স্কুল করম তৌই?',
    whatLearnedPrompt: 'ঙসি স্কুলদা করি তম্লকই?',
    praise: 'য়াম্না ফরে! য়াম্না চুম্না পাউখুম পীরে!',
    encouragement: 'অফবা হোৎনবনি! অমুক হন্না তাউ।',
    sttAvailable: false,
    ttsAvailable: false,
    testingStatus: 'TEXT_FALLBACK',
    limitationNoticeNative: 'মৈতৈলোন্‌দা ভোইস সপোর্ত অসি হৌজিক সীমিত ওইরি। অদোম মখাদা ইদুনা হংবা য়াই।',
    voiceAliases: ['manipuri', 'meitei', 'মৈতৈলোন্'],
  },
  {
    code: 'sat',
    bcp47: 'sat-IN',
    englishName: 'Santali',
    nativeName: 'ᱥᱟᱱᱛᱟᱲᱤ',
    greeting: 'ᱡᱚᱦᱟᱨ! ᱛᱮᱦᱮᱧ ᱤᱥᱠᱩᱞ ᱪᱮᱫ ᱞᱮᱠᱟ ᱛᱟᱦᱮᱸ ᱠᱟᱱᱟ?',
    whatLearnedPrompt: 'ᱛᱮᱦᱮᱧ ᱤᱥᱠᱩᱞ ᱨᱮ ᱪᱮᱫ ᱮᱢ ᱪᱮᱫ ᱠᱮᱫᱟ?',
    praise: 'ᱟᱹᱰᱤ ᱱᱟᱯᱟᱭ! ᱟᱹᱰᱤ ᱵᱮᱥ ᱛᱮᱞᱟ!',
    encouragement: 'ᱵᱮᱥ ᱠᱩᱨᱩᱢᱩᱴᱩ! ᱟᱨ ᱢᱤᱫ ᱫᱷᱟᱣ ᱟᱸᱡᱚᱢ ᱢᱮ᱾',
    sttAvailable: false,
    ttsAvailable: false,
    testingStatus: 'TEXT_FALLBACK',
    limitationNoticeNative: 'ᱥᱟᱱᱛᱟᱲᱤ ᱛᱮ ᱵᱷᱚᱭᱮᱥ ᱥᱚᱯᱚᱨᱴ ᱫᱚ ᱱᱤᱛᱚᱜ ᱥᱤᱢᱤᱛ ᱜᱮᱭᱟ᱾ ᱞᱟᱛᱟᱨ ᱨᱮ ᱚᱞ ᱠᱟᱛᱮ ᱦᱚᱸ ᱠᱩᱠᱞᱤ ᱫᱟᱲᱮᱭᱟᱜᱼᱟᱢ᱾',
    voiceAliases: ['santali', 'santhali', 'संताली', 'ᱥᱟᱱᱛᱟᱲᱤ'],
  },
];

export const BOLI_LANGUAGES: BoliLanguage[] = RAW_LANGUAGES.map((l) => ({
  ...l,
  uiAvailable: true,
  aiAvailable: true,
  liveIntro: (name, cls, board) => defaultLiveIntro(l, name, cls, board),
}));

export function findLanguageByCode(code?: string | null): BoliLanguage {
  if (!code) return BOLI_LANGUAGES[0];
  const normalized = code.trim().toLowerCase().split('-')[0].split('_')[0];
  return (
    BOLI_LANGUAGES.find(
      (l) =>
        l.code.toLowerCase() === normalized ||
        l.bcp47.toLowerCase() === code.trim().toLowerCase() ||
        l.englishName.toLowerCase() === code.trim().toLowerCase() ||
        l.nativeName.toLowerCase() === code.trim().toLowerCase(),
    ) || BOLI_LANGUAGES[0]
  );
}

/**
 * Exact match of LanguageRegistry.detectLanguageSwitchRequest()
 * Detects spoken/typed language switch requests like "Explain in English", "मराठीत सांग", "हिंदी में बताओ".
 */
export function detectLanguageSwitchRequest(utterance: string): BoliLanguage | null {
  const lower = utterance.toLowerCase();
  const switchTriggers = [
    'explain in',
    'in ',
    'tell me in',
    'speak in',
    'switch to',
    'translate to',
    'समजावून',
    'मध्ये',
    'में',
    'बताओ',
    'समझाओ',
    'बोलो',
    'करो',
    'मराठीत',
    'தமிழில்',
    'తెలుగులో',
    'বাংলায়',
    'ગુજરાતીમાં',
    'ಕನ್ನಡದಲ್ಲಿ',
    'മലയാളത്തിൽ',
    'ਪੰਜਾਬੀ',
  ];
  const looksLikeSwitch = switchTriggers.some((t) => lower.includes(t));
  if (!looksLikeSwitch) return null;
  return (
    BOLI_LANGUAGES.find((lang) =>
      lang.voiceAliases.some((alias) => lower.includes(alias.toLowerCase())),
    ) || null
  );
}

/**
 * Exact match of LanguageRegistry.cannotExplainDetected()
 */
export function cannotExplainDetected(utterance: string): boolean {
  const lower = utterance.toLowerCase();
  const signals = [
    'माहित नाही',
    'माहीत नाही',
    'आठवत नाही',
    'सांगता येत नाही',
    'कळत नाही',
    'विसरलो',
    'विसरले',
    'पुस्तक',
    'फोटो',
    'दाखवतो',
    'दाखवते',
    'नहीं पता',
    'पता नहीं',
    'याद नहीं',
    'नहीं आता',
    'बता नहीं',
    'भूल गया',
    'भूल गई',
    'किताब',
    'तस्वीर',
    "don't know",
    'dont know',
    'cannot explain',
    "can't explain",
    'cant explain',
    'forgot',
    "don't remember",
    'dont remember',
    'not sure',
    'hard to explain',
    'take photo',
    'show book',
    'textbook',
    'photo',
    'picture',
  ];
  return signals.some((s) => lower.includes(s));
}

export function howToReciteHeading(lang: BoliLanguage, contentType: string): string {
  const isPoem = contentType.toUpperCase() === 'POEM';
  if (lang.code === 'mr') {
    return isPoem ? 'ही कविता अशी म्हणता येते' : 'हे आपण असं सांगू शकतो';
  }
  if (lang.code === 'hi') {
    return isPoem ? 'यह कविता ऐसे बोल सकते हैं' : 'इसे हम ऐसे बता सकते हैं';
  }
  return isPoem ? 'Here is how you can recite this poem' : 'Here is how you can explain this';
}

export const ALL_INDIAN_BOARDS: EducationBoard[] = [
  {code: 'CBSE', shortName: 'CBSE', fullName: 'Central Board of Secondary Education (CBSE)', state: 'National (All India)', authority: 'NCERT', isNational: true},
  {code: 'CISCE', shortName: 'ICSE / CISCE', fullName: 'Council for the Indian School Certificate Examinations (ICSE)', state: 'National (All India)', authority: 'CISCE Primary Curriculum', isNational: true},
  {code: 'NIOS', shortName: 'NIOS', fullName: 'National Institute of Open Schooling (NIOS / OBE)', state: 'National (All India)', authority: 'NIOS Open Basic Education', isNational: true},
  {code: 'IB', shortName: 'IB (PYP)', fullName: 'International Baccalaureate Primary Years Programme (IB PYP)', state: 'International (India)', authority: 'IB PYP', isNational: true},
  {code: 'CAMBRIDGE', shortName: 'Cambridge Primary', fullName: 'Cambridge Assessment International Education (IGCSE / Primary)', state: 'International (India)', authority: 'Cambridge Primary', isNational: true},
  {code: 'MSBSHSE', shortName: 'Maharashtra State Board', fullName: 'Maharashtra State Board (MSBSHSE / Balbharati)', state: 'Maharashtra', authority: 'Balbharati / SCERT Maharashtra'},
  {code: 'BSEAP', shortName: 'Andhra Pradesh Board', fullName: 'Andhra Pradesh State Board (BSEAP / SCERT AP)', state: 'Andhra Pradesh', authority: 'SCERT Andhra Pradesh'},
  {code: 'ARUNACHAL_SCERT', shortName: 'Arunachal Pradesh Board', fullName: 'Directorate of School Education / SCERT Arunachal Pradesh', state: 'Arunachal Pradesh', authority: 'SCERT Arunachal Pradesh / NCERT'},
  {code: 'SEBA', shortName: 'Assam State Board (SEBA)', fullName: 'Board of Secondary Education, Assam (SEBA / SCERT Assam)', state: 'Assam', authority: 'SCERT Assam'},
  {code: 'BSEB', shortName: 'Bihar Board (BSEB)', fullName: 'Bihar School Examination Board (BSEB / BSTBPC)', state: 'Bihar', authority: 'SCERT Bihar / BSTBPC'},
  {code: 'CGBSE', shortName: 'Chhattisgarh Board (CGBSE)', fullName: 'Chhattisgarh Board of Secondary Education (CGBSE)', state: 'Chhattisgarh', authority: 'SCERT Chhattisgarh'},
  {code: 'DBSE', shortName: 'Delhi Board (DBSE)', fullName: 'Delhi Board of School Education (DBSE)', state: 'Delhi (NCT)', authority: 'SCERT Delhi / NCERT'},
  {code: 'GBSHSE', shortName: 'Goa Board (GBSHSE)', fullName: 'Goa Board of Secondary and Higher Secondary Education', state: 'Goa', authority: 'SCERT Goa'},
  {code: 'GSEB', shortName: 'Gujarat Board (GSEB)', fullName: 'Gujarat Secondary and Higher Secondary Education Board (GSEB / GCERT)', state: 'Gujarat', authority: 'GCERT Gujarat'},
  {code: 'HBSE', shortName: 'Haryana Board (HBSE)', fullName: 'Board of School Education Haryana (HBSE / BSEH)', state: 'Haryana', authority: 'SCERT Haryana'},
  {code: 'HPBOSE', shortName: 'Himachal Board (HPBOSE)', fullName: 'Himachal Pradesh Board of School Education (HPBOSE)', state: 'Himachal Pradesh', authority: 'HPBOSE / SCERT Himachal'},
  {code: 'JKBOSE', shortName: 'Jammu & Kashmir (JKBOSE)', fullName: 'Jammu and Kashmir State Board of School Education (JKBOSE)', state: 'Jammu & Kashmir / Ladakh', authority: 'JKBOSE / SCERT J&K'},
  {code: 'JAC', shortName: 'Jharkhand Board (JAC)', fullName: 'Jharkhand Academic Council (JAC / JCERT)', state: 'Jharkhand', authority: 'JCERT Jharkhand'},
  {code: 'KSEAB', shortName: 'Karnataka Board (KSEAB)', fullName: 'Karnataka School Examination and Assessment Board (KSEAB / KTBS)', state: 'Karnataka', authority: 'KTBS / DSERT Karnataka'},
  {code: 'KBPE', shortName: 'Kerala State Board (SCERT)', fullName: 'Kerala Board of Public Examinations (KBPE / SCERT Kerala)', state: 'Kerala', authority: 'SCERT Kerala'},
  {code: 'MPBSE', shortName: 'Madhya Pradesh (MPBSE)', fullName: 'Madhya Pradesh Board of Secondary Education (MPBSE)', state: 'Madhya Pradesh', authority: 'SCERT Madhya Pradesh / Rajya Shiksha Kendra'},
  {code: 'BOSEM', shortName: 'Manipur Board (BOSEM)', fullName: 'Board of Secondary Education, Manipur (BOSEM)', state: 'Manipur', authority: 'BOSEM / SCERT Manipur'},
  {code: 'MBOSE', shortName: 'Meghalaya Board (MBOSE)', fullName: 'Meghalaya Board of School Education (MBOSE)', state: 'Meghalaya', authority: 'MBOSE / DERT Meghalaya'},
  {code: 'MBSE', shortName: 'Mizoram Board (MBSE)', fullName: 'Mizoram Board of School Education (MBSE)', state: 'Mizoram', authority: 'SCERT Mizoram'},
  {code: 'NBSE', shortName: 'Nagaland Board (NBSE)', fullName: 'Nagaland Board of School Education (NBSE)', state: 'Nagaland', authority: 'SCERT Nagaland'},
  {code: 'BSE_ODISHA', shortName: 'Odisha Board (BSE Odisha)', fullName: 'Board of Secondary Education, Odisha (BSE Odisha / TE & SCERT)', state: 'Odisha', authority: 'SCERT Odisha'},
  {code: 'PSEB', shortName: 'Punjab Board (PSEB)', fullName: 'Punjab School Education Board (PSEB)', state: 'Punjab', authority: 'PSEB / SCERT Punjab'},
  {code: 'RBSE', shortName: 'Rajasthan Board (RBSE)', fullName: 'Board of Secondary Education, Rajasthan (RBSE / BSER)', state: 'Rajasthan', authority: 'RSCERT Rajasthan'},
  {code: 'SIKKIM_SCERT', shortName: 'Sikkim State Board', fullName: 'Sikkim Board of School Education / SCERT Sikkim', state: 'Sikkim', authority: 'SCERT Sikkim / NCERT'},
  {code: 'TNSCERT', shortName: 'Tamil Nadu Board (Samacheer)', fullName: 'Tamil Nadu State Board (TNSCERT / Samacheer Kalvi)', state: 'Tamil Nadu / Puducherry', authority: 'TNSCERT Samacheer Kalvi'},
  {code: 'TSBSE', shortName: 'Telangana Board (TSBSE)', fullName: 'Telangana State Board of Secondary Education (TSBSE / SCERT)', state: 'Telangana', authority: 'SCERT Telangana'},
  {code: 'TBSE', shortName: 'Tripura Board (TBSE)', fullName: 'Tripura Board of Secondary Education (TBSE / SCERT Tripura)', state: 'Tripura', authority: 'SCERT Tripura'},
  {code: 'UPMSP', shortName: 'UP Board (UPMSP)', fullName: 'Uttar Pradesh Madhyamik Shiksha Parishad (UPMSP / Basic Shiksha)', state: 'Uttar Pradesh', authority: 'SCERT Uttar Pradesh / Basic Shiksha Parishad'},
  {code: 'UBSE', shortName: 'Uttarakhand Board (UBSE)', fullName: 'Uttarakhand Board of School Education (UBSE)', state: 'Uttarakhand', authority: 'SCERT Uttarakhand'},
  {code: 'WBBSE', shortName: 'West Bengal Board (WBBSE)', fullName: 'West Bengal Board of Primary & Secondary Education (WBBPE / WBBSE)', state: 'West Bengal', authority: 'WBBPE / SCERT West Bengal'},
  {code: 'UT_CBSE_SCERT', shortName: 'Union Territory Board (UT)', fullName: 'UT Education Board (Chandigarh / Andaman & Nicobar / Lakshadweep / DNH & DD)', state: 'Union Territories', authority: 'NCERT / UT SCERT'},
];

export const DEFAULT_TEXTBOOK_CHAPTERS: TextbookChapter[] = [
  {
    id: 'ch-mr-3-1',
    title: 'पाऊस आला! (कविता)',
    subject: 'मराठी बालभारती',
    languageCode: 'mr',
    classLevel: 3,
    boardCode: 'MSBSHSE',
    boardShort: 'Maharashtra State Board',
    type: 'Poem',
    summary: 'पावसाचे आगमन, निसर्गातील हिरवळ आणि मुलांचा आनंद सांगणारी लयबद्ध कविता.',
    recitationText:
      'रिमझिम रिमझिम पाऊस आला, धरतीचा रंग हिरवा झाला! मोर नाचतो रानात छान, मुलांच्या चेहऱ्यावर हसू आले छान. आता तू सांग बाळा, पाऊस पडल्यावर तुला काय करायला आवडतं?',
    downloaded: true,
  },
  {
    id: 'ch-mr-3-2',
    title: 'वनस्पतींचे भाग आणि पाणी',
    subject: 'परिसर अभ्यास (EVS)',
    languageCode: 'mr',
    classLevel: 3,
    boardCode: 'MSBSHSE',
    boardShort: 'Maharashtra State Board',
    type: 'Science',
    summary: 'झाडांची मुळे मातीतून पाणी कशी शोषतात आणि पाने सूर्यप्रकाशात अन्न कसे बनवतात.',
    recitationText:
      'झाडाला मुळे, खोड, पाने, फुले आणि फळे असतात. मुळे जमिनीतून पाणी पितात आणि हिरवी पाने सूर्यप्रकाशात झाडासाठी अन्न तयार करतात. म्हणून आपण झाडांना रोज पाणी द्यावे!',
    downloaded: true,
  },
  {
    id: 'ch-hi-3-1',
    title: 'सूरज और चिड़िया (कहानी)',
    subject: 'हिन्दी रिमझिम',
    languageCode: 'hi',
    classLevel: 3,
    boardCode: 'CBSE',
    boardShort: 'CBSE',
    type: 'Story',
    summary: 'सुबह सवेरे उठने और मेहनत करने की सीख देने वाली प्यारी कहानी।',
    recitationText:
      'सुबह सूरज की पहली किरण निकलते ही नन्हीं चिड़िया चहकने लगी। उसने सभी दोस्तों को जगाया और दाना चुगने निकल पड़ी। समय पर उठने से पूरा दिन खुशहाल बनता है।',
    downloaded: true,
  },
];

/**
 * Generates Class-wise and Board-wise starter chapters tailored to the student's active
 * Class (1-5) and Education Board so no mismatched class/board content ever appears.
 */
export function getStarterChaptersForFilter(
  classLevel: number,
  board: EducationBoard,
  language: BoliLanguage,
): TextbookChapter[] {
  const cls = Math.min(5, Math.max(1, Math.round(classLevel || 3)));
  const boardKey = `${board.code}-${cls}-${language.code}`;

  // Include matching curated offline classics ONLY when Class, Board, AND Language all match
  const curatedMatches = DEFAULT_TEXTBOOK_CHAPTERS.filter(
    (ch) =>
      ch.classLevel === cls &&
      ch.boardCode === board.code &&
      ch.languageCode === language.code,
  );

  const classTemplates: Record<
    number,
    Array<{
      slug: string;
      title: string;
      subject: string;
      type: TextbookChapter['type'];
      summary: string;
      recitationText: string;
    }>
  > = {
    1: [
      {
        slug: 'rhymes-sounds',
        title: `Morning Sun & Happy Birds (Class 1 ${board.shortName})`,
        subject: `${language.englishName} / Language`,
        type: 'Poem',
        summary: `Simple Class 1 rhythm poem about sunrise, birds, and morning habits aligned with ${board.authority}.`,
        recitationText:
          'Good morning bright yellow sun! Little birds sing chirp, chirp, chirp on the green tree. Let us brush our teeth, smile big, and get ready for school!',
      },
      {
        slug: 'counting-1-20',
        title: `Counting Fruits & Shapes 1 to 20`,
        subject: 'Mathematics',
        type: 'Maths',
        summary: `Class 1 early counting, shapes (circle, square, triangle), and tiny addition with mangoes and pencils.`,
        recitationText:
          'Let us count together! Two sweet mangoes plus three sweet mangoes make five mangoes. A round roti looks like a circle, and a textbook looks like a rectangle!',
      },
      {
        slug: 'my-family-animals',
        title: `My Family, Home & Friendly Animals`,
        subject: 'EVS / Our World',
        type: 'Science',
        summary: `Class 1 beginner EVS lesson introducing family members, clean habits, and pets around our home.`,
        recitationText:
          'Our family loves and helps us every day. Around our home we see helpful animals like cows, dogs, and sparrows. We should always be kind to animals!',
      },
    ],
    2: [
      {
        slug: 'raindrop-story',
        title: `The Little Raindrop's Journey`,
        subject: `${language.englishName} / Stories`,
        type: 'Story',
        summary: `Class 2 short story about a tiny raindrop falling from a cloud to help a thirsty marigold plant (${board.authority}).`,
        recitationText:
          'High in the grey monsoon cloud lived a tiny raindrop. Down it danced onto a thirsty garden leaf, making the marigold flower smile bright orange!',
      },
      {
        slug: 'tens-and-ones',
        title: `Fun with Tens, Ones & 2-Digit Sums`,
        subject: 'Mathematics',
        type: 'Maths',
        summary: `Class 2 place value (tens and ones) and easy addition/subtraction using bundles of ten sticks.`,
        recitationText:
          'Ten single sticks tied together make one bundle of Ten! So twenty-four means two bundles of ten and four single sticks.',
      },
      {
        slug: 'plants-around-us',
        title: `Plants, Trees & Healthy Food`,
        subject: 'EVS / Nature',
        type: 'Science',
        summary: `Class 2 EVS chapter exploring big trees, small shrubs, climbers, and fresh vegetables we eat.`,
        recitationText:
          'Big banyan and mango trees have strong brown trunks, while rose bushes are small shrubs. Eating fresh fruits and green vegetables keeps our body strong!',
      },
    ],
    3: [
      {
        slug: 'seed-sunlight',
        title: `The Little Seed & Sunlight`,
        subject: `${board.authority} Language`,
        type: 'Poem',
        summary: `Class 3 poem about how a tiny seed sprouts with warm sunshine and monsoon raindrops (${board.shortName}).`,
        recitationText:
          'Deep in the soft brown soil sleeps a tiny seed. Warm golden sunlight wakes it up, and gentle raindrops give it a drink. Soon two green leaves peek out to say hello to the sky!',
      },
      {
        slug: 'water-plants',
        title: `Parts of a Plant & Saving Water`,
        subject: 'EVS / Science',
        type: 'Science',
        summary: `Class 3 EVS lesson explaining roots, stem, leaves, flowers, and why every drop of clean water matters.`,
        recitationText:
          'Roots drink water from the soil like a straw, and green leaves make food using sunlight. Turning off taps tightly helps save clean water for everyone!',
      },
      {
        slug: 'fractions-sharing',
        title: `Fun with Halves, Quarters & Tables`,
        subject: 'Mathematics',
        type: 'Maths',
        summary: `Class 3 introduction to equal sharing, simple fractions, and multiplication tables up to 10.`,
        recitationText:
          'When you cut one round roti into two equal parts, each piece is one-half. When you share it equally among four friends, each piece is one-quarter!',
      },
    ],
    4: [
      {
        slug: 'rivers-hills',
        title: `Rivers, Forests & Animal Habitats`,
        subject: 'EVS / Science',
        type: 'Science',
        summary: `Class 4 ${board.authority} chapter on how rivers flow from mountains, forest ecosystems, and adaptations.`,
        recitationText:
          'Rivers begin as tiny streams high in the mountains and flow down to farms and towns. Forests give shelter to birds, deer, and tigers while keeping our air fresh!',
      },
      {
        slug: 'multiplication-perimeter',
        title: `Multiplication, Division & Shapes Perimeter`,
        subject: 'Mathematics',
        type: 'Maths',
        summary: `Class 4 multi-digit multiplication, equal division word problems, and measuring boundary length.`,
        recitationText:
          'Division is just fair sharing into equal groups, and perimeter is the total distance all the way around the outside edge of your playground or notebook!',
      },
      {
        slug: 'grammar-folk-tale',
        title: `Clever Birbal & Naming Words (Story & Grammar)`,
        subject: `${language.englishName} / Reading`,
        type: 'Story',
        summary: `Class 4 comprehension story with nouns, verbs, and moral thinking aligned to ${board.shortName}.`,
        recitationText:
          'Wisdom and calm thinking can solve even the hardest puzzle. While reading a story, spot the naming words for people and places and the action words that show what happens!',
      },
    ],
    5: [
      {
        slug: 'water-cycle-solar',
        title: `Water Cycle, Air & Solar System`,
        subject: 'EVS / Science',
        type: 'Science',
        summary: `Class 5 ${board.authority} science chapter covering evaporation, condensation, precipitation, and our planets.`,
        recitationText:
          'Sunlight warms river water into invisible vapour that rises to form cool clouds. When cloud droplets grow heavy, they fall back to Earth as rain, completing the water cycle!',
      },
      {
        slug: 'decimals-area-angles',
        title: `Fractions, Decimals, Area & Angles`,
        subject: 'Mathematics',
        type: 'Maths',
        summary: `Class 5 practical maths with tenths and hundredths, right/acute/obtuse angles, and rectangle area.`,
        recitationText:
          'One rupee has one hundred paise, which makes decimals easy to understand! And the area of a rectangular garden is simply its length multiplied by its breadth.',
      },
      {
        slug: 'freedom-heritage-story',
        title: `Stories of Courage & Our Heritage`,
        subject: `${language.englishName} / Social Studies`,
        type: 'Lesson',
        summary: `Class 5 reading comprehension and heritage lesson aligned to ${board.shortName} (${board.state}).`,
        recitationText:
          'Learning about our local history, rivers, monuments, and kind leaders helps us understand how communities grew strong together across India.',
      },
    ],
  };

  const generated: TextbookChapter[] = (classTemplates[cls] || classTemplates[3]).map((item) => ({
    id: `starter-${boardKey}-${item.slug}`,
    bookTitle: `${board.authority} Class ${cls} (${language.englishName})`,
    title: item.title,
    subject: item.subject,
    languageCode: language.code,
    classLevel: cls,
    boardCode: board.code,
    boardShort: board.shortName,
    type: item.type,
    summary: item.summary,
    recitationText: item.recitationText,
    downloaded: true,
    syncedFromGoogle: false,
  }));

  return [...curatedMatches, ...generated];
}

export interface OfflineBookPack {
  chapters: TextbookChapter[];
  sources: StudySourceLink[];
  syncedFromGoogle: boolean;
  lastSyncedAt: number;
}

const OFFLINE_BOOKS_STORAGE_PREFIX = 'boliguru_offline_books_v2_';

export function buildCurriculumFilterKey(
  boardCode: string,
  classLevel: number,
  languageCode: string,
): string {
  const cls = Math.min(5, Math.max(1, Math.round(classLevel || 3)));
  return `${boardCode.toUpperCase()}::${cls}::${languageCode.toLowerCase()}`;
}

export function loadOfflineBookPacks(uid: string): Record<string, OfflineBookPack> {
  if (typeof window === 'undefined' || !uid) return {};
  try {
    const raw = window.localStorage.getItem(`${OFFLINE_BOOKS_STORAGE_PREFIX}${uid}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, OfflineBookPack>;
    if (!parsed || typeof parsed !== 'object') return {};
    return parsed;
  } catch {
    return {};
  }
}

export function saveOfflineBookPacks(uid: string, packs: Record<string, OfflineBookPack>): void {
  if (typeof window === 'undefined' || !uid) return;
  try {
    window.localStorage.setItem(`${OFFLINE_BOOKS_STORAGE_PREFIX}${uid}`, JSON.stringify(packs));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function clearOfflineBookPacks(uid: string): void {
  if (typeof window === 'undefined' || !uid) return;
  try {
    window.localStorage.removeItem(`${OFFLINE_BOOKS_STORAGE_PREFIX}${uid}`);
  } catch {
    // ignore
  }
}

export const QUIZ_SUBJECTS = [
  'Language / Reading',
  'EVS / Science',
  'Mathematics',
  'English',
  'Stories & Poems',
];

export function getQuizSubjectsForContext(
  language: BoliLanguage,
  classLevel: number,
  board: EducationBoard,
): string[] {
  const nativeSubject =
    language.code === 'en' ? 'English / Reading' : `${language.englishName} (${language.nativeName})`;
  const evsLabel = classLevel <= 2 ? 'EVS / Our World' : 'EVS / Science';
  const base = [
    nativeSubject,
    evsLabel,
    'Mathematics',
    ...(language.code !== 'en' ? ['English'] : ['General Knowledge']),
    'Stories & Poems',
  ];
  if (classLevel >= 4 && board.code !== 'IB') {
    base.push('Social Studies / Geography');
  }
  return base;
}

export const LIVE_TOPIC_STARTERS = [
  "Today's School Day",
  'Plants & Nature',
  'Water Cycle',
  'Math Tables',
  'English Words',
];

export function getLiveTopicStartersForClass(
  classLevel: number,
  board: EducationBoard,
): string[] {
  const cls = Math.min(5, Math.max(1, Math.round(classLevel || 3)));
  switch (cls) {
    case 1:
      return [
        "Today's School Rhyme",
        'Counting 1 to 20',
        'Friendly Animals & Birds',
        'My Family & Home',
        'Easy Letter Sounds',
      ];
    case 2:
      return [
        "Today's School Story",
        'Plants Around Us',
        'Tens & Ones Addition',
        'Seasons & Rain',
        'New English Words',
      ];
    case 3:
      return [
        "Today's School Lesson",
        'Parts of a Plant',
        'Halves & Quarters',
        'Water & Clean Habits',
        `${board.shortName} Poem Practice`,
      ];
    case 4:
      return [
        "Today's School Chapter",
        'Rivers & Animal Habitats',
        'Multiplication & Division',
        'Grammar & Short Stories',
        `${board.shortName} Science Doubt`,
      ];
    default:
      return [
        "Today's School Chapter",
        'Water Cycle & Solar System',
        'Fractions, Decimals & Area',
        'Our Heritage & Geography',
        `${board.shortName} Revision`,
      ];
  }
}

export const LIVE_QUICK_NUDGES = [
  'Explain with an Indian example',
  'Ask me another question',
  'Tell a short story about this',
  'Speak a little slower',
];
