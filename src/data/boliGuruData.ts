export interface BoliLanguage {
  code: string;
  bcp47: string;
  englishName: string;
  nativeName: string;
  greeting: string;
  whatLearnedPrompt: string;
  praise: string;
  encouragement: string;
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
  title: string;
  subject: string;
  languageCode: string;
  classLevel: number;
  type: 'Poem' | 'Story' | 'Science' | 'Maths';
  summary: string;
  recitationText: string;
  downloaded: boolean;
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
}

export interface OfflineLessonRecord {
  id: string;
  title: string;
  languageCode: string;
  boardShort: string;
  classLevel: number;
  spokenText: string;
  savedAt: number;
}

export const BOLI_LANGUAGES: BoliLanguage[] = [
  {
    code: 'mr',
    bcp47: 'mr-IN',
    englishName: 'Marathi',
    nativeName: 'मराठी',
    greeting: 'नमस्ते बाळा!',
    whatLearnedPrompt: 'आज शाळेत काय शिकलास? मला सांग!',
    praise: 'शाब्बास! खूप छान उत्तर दिलंस!',
    encouragement: 'छान प्रयत्न केलास! पुन्हा एकदा शांतपणे ऐक आणि प्रयत्न कर.',
    liveIntro: (name, cls, board) =>
      `नमस्ते ${name}! मी तुझा बोली-गुरू शिक्षक आहे. आज इयत्ता ${cls} (${board}) मध्ये तू कोणती कविता, गोष्ट किंवा धडा शिकलास? माईक दाबून मला सांग!`,
  },
  {
    code: 'hi',
    bcp47: 'hi-IN',
    englishName: 'Hindi',
    nativeName: 'हिन्दी',
    greeting: 'नमस्ते बेटा!',
    whatLearnedPrompt: 'आज स्कूल में क्या सीखा? मुझे बताओ!',
    praise: 'शाबाश! बहुत बढ़िया जवाब दिया!',
    encouragement: 'बहुत अच्छा प्रयास! चलो इसे एक बार फिर से समझते हैं।',
    liveIntro: (name, cls, board) =>
      `नमस्ते ${name}! मैं तुम्हारा बोली-गुरु शिक्षक हूँ। आज कक्षा ${cls} (${board}) में तुमने कौन सी कविता, कहानी या पाठ सीखा? माइक दबाकर बोलो!`,
  },
  {
    code: 'en',
    bcp47: 'en-IN',
    englishName: 'English (India)',
    nativeName: 'English',
    greeting: 'Hello champion!',
    whatLearnedPrompt: 'What did you learn in school today?',
    praise: 'Well done! You did a great job!',
    encouragement: 'Nice try! Listen closely once more and give it another go.',
    liveIntro: (name, cls, board) =>
      `Hello ${name}! I am your Boli-Guru teacher for Class ${cls} (${board}). Tap the mic and tell me which poem, story, or chapter you learned today!`,
  },
  {
    code: 'gu',
    bcp47: 'gu-IN',
    englishName: 'Gujarati',
    nativeName: 'ગુજરાતી',
    greeting: 'નમસ્તે દીકરા!',
    whatLearnedPrompt: 'આજે શાળામાં શું શીખ્યા? મને કહો!',
    praise: 'શાબાશ! ખૂબ સરસ જવાબ આપ્યો!',
    encouragement: 'સરસ પ્રયાસ! ફરીથી શાંતિથી સાંભળો.',
    liveIntro: (name, cls, board) =>
      `નમસ્તે ${name}! હું તમારો બોલી-ગુરુ શિક્ષક છું. આજે ધોરણ ${cls} (${board}) માં શું શીખ્યા તે માઈક દબાવીને કહો!`,
  },
  {
    code: 'ta',
    bcp47: 'ta-IN',
    englishName: 'Tamil',
    nativeName: 'தமிழ்',
    greeting: 'வணக்கம் செல்லம்!',
    whatLearnedPrompt: 'இன்று பள்ளியில் என்ன கற்றுக்கொண்டாய்?',
    praise: 'சபாஷ்! அருமையாக சொன்னாய்!',
    encouragement: 'நல்ல முயற்சி! மீண்டும் ஒருமுறை கேட்டு முயற்சி செய்.',
    liveIntro: (name, cls, board) =>
      `வணக்கம் ${name}! நான் உன் போலி-குரு ஆசிரியர். இன்று வகுப்பு ${cls} (${board}) இல் என்ன பாடம் கற்றாய் என்று பேசு!`,
  },
  {
    code: 'te',
    bcp47: 'te-IN',
    englishName: 'Telugu',
    nativeName: 'తెలుగు',
    greeting: 'నమస్తే చిన్నారి!',
    whatLearnedPrompt: 'ఈరోజు స్కూల్లో ఏం నేర్చుకున్నావు?',
    praise: 'శభాష్! చాలా బాగా చెప్పావు!',
    encouragement: 'మంచి ప్రయత్నం! మరోసారి విను మరియు ప్రయత్నించు.',
    liveIntro: (name, cls, board) =>
      `నమస్తే ${name}! నేను నీ బోలి-గురు టీచర్ ని. ఈరోజు ${cls}వ తరగతి (${board}) లో ఏ పాఠం నేర్చుకున్నావో మైక్ నొక్కి చెప్పు!`,
  },
  {
    code: 'kn',
    bcp47: 'kn-IN',
    englishName: 'Kannada',
    nativeName: 'ಕನ್ನಡ',
    greeting: 'ನಮಸ್ಕಾರ ಮಗು!',
    whatLearnedPrompt: 'ಇಂದು ಶಾಲೆಯಲ್ಲಿ ಏನು ಕಲಿತೆ? ಹೇಳು!',
    praise: 'ಶಭಾಷ್! ತುಂಬಾ ಚೆನ್ನಾಗಿ ಹೇಳಿದೆ!',
    encouragement: 'ಒಳ್ಳೆಯ ಪ್ರಯತ್ನ! ಮತ್ತೊಮ್ಮೆ ಕೇಳು.',
    liveIntro: (name, cls, board) =>
      `ನಮಸ್ಕಾರ ${name}! ನಾನು ನಿನ್ನ ಬೋಲಿ-ಗುರು ಶಿಕ್ಷಕ. ಇಂದು ತರಗತಿ ${cls} (${board}) ನಲ್ಲಿ ಏನು ಕಲಿತೆ ಎಂದು ಮೈಕ್ ಒತ್ತಿ ಹೇಳು!`,
  },
  {
    code: 'ml',
    bcp47: 'ml-IN',
    englishName: 'Malayalam',
    nativeName: 'മലയാളം',
    greeting: 'നമസ്കാരം മോനേ!',
    whatLearnedPrompt: 'ഇന്ന് സ്കൂളിൽ എന്ത് പഠിച്ചു?',
    praise: 'ശബാഷ്! വളരെ നന്നായി പറഞ്ഞു!',
    encouragement: 'നല്ല ശ്രമം! ഒരിക്കൽ കൂടി കേൾക്കൂ.',
    liveIntro: (name, cls, board) =>
      `നമസ്കാരം ${name}! ഞാൻ നിന്റെ ബോലി-ഗുരു അധ്യാപകനാണ്. ഇന്ന് ക്ലാസ് ${cls} (${board}) ൽ എന്താണ് പഠിച്ചതെന്ന് പറയൂ!`,
  },
  {
    code: 'bn',
    bcp47: 'bn-IN',
    englishName: 'Bengali',
    nativeName: 'বাংলা',
    greeting: 'নমস্কার সোনা!',
    whatLearnedPrompt: 'আজ স্কুলে কী শিখলে? বলো!',
    praise: 'সাবাশ! দারুণ উত্তর দিয়েছ!',
    encouragement: 'খুব ভালো চেষ্টা! আবার একবার শোনো।',
    liveIntro: (name, cls, board) =>
      `নমস্কার ${name}! আমি তোমার বলি-গুরু শিক্ষক। আজ ক্লাস ${cls} (${board})-এ কী কবিতা বা গল্প শিখলে মাইক চেপে বলো!`,
  },
  {
    code: 'pa',
    bcp47: 'pa-IN',
    englishName: 'Punjabi',
    nativeName: 'ਪੰਜਾਬੀ',
    greeting: 'ਸਤ ਸ੍ਰੀ ਅਕਾਲ!',
    whatLearnedPrompt: 'ਅੱਜ ਸਕੂਲ ਵਿੱਚ ਕੀ ਸਿੱਖਿਆ?',
    praise: 'ਸ਼ਾਬਾਸ਼! ਬਹੁਤ ਵਧੀਆ ਜਵਾਬ ਦਿੱਤਾ!',
    encouragement: 'ਵਧੀਆ ਕੋਸ਼ਿਸ਼! ਇੱਕ ਵਾਰ ਫਿਰ ਸੁਣੋ।',
    liveIntro: (name, cls, board) =>
      `ਸਤ ਸ੍ਰੀ ਅਕਾਲ ${name}! ਮੈਂ ਤੁਹਾਡਾ ਬੋਲੀ-ਗੁਰੂ ਅਧਿਆਪਕ ਹਾਂ। ਅੱਜ ਕਲਾਸ ${cls} (${board}) ਵਿੱਚ ਕੀ ਸਿੱਖਿਆ ਦੱਸੋ!`,
  },
  {
    code: 'or',
    bcp47: 'or-IN',
    englishName: 'Odia',
    nativeName: 'ଓଡ଼ିଆ',
    greeting: 'ନମସ୍କାର ପିଲା!',
    whatLearnedPrompt: 'ଆଜି ସ୍କୁଲରେ କଣ ଶିଖିଲ?',
    praise: 'ସାବାସ! ବହୁତ ଭଲ ଉତ୍ତର!',
    encouragement: 'ଭଲ ଚେଷ୍ଟା! ଆଉଥରେ ଶୁଣ।',
    liveIntro: (name, cls, board) =>
      `ନମସ୍କାର ${name}! ମୁଁ ତୁମର ବୋଲି-ଗୁରୁ ଶିକ୍ଷକ। ଆଜି ଶ୍ରେଣୀ ${cls} (${board}) ରେ କଣ ଶିଖିଲ କୁହ!`,
  },
  {
    code: 'ur',
    bcp47: 'ur-IN',
    englishName: 'Urdu',
    nativeName: 'اردو',
    greeting: 'آداب بیٹا!',
    whatLearnedPrompt: 'آج اسکول میں کیا سیکھا؟',
    praise: 'شاباش! بہت خوب جواب دیا!',
    encouragement: 'اچھی کوشش! ایک بار پھر سنو۔',
    liveIntro: (name, cls, board) =>
      `آداب ${name}! میں تمہارا بولی-گرو استاد ہوں۔ آج کلاس ${cls} (${board}) میں کیا سیکھا، مائیک دبا کر بتاؤ!`,
  },
];

export const ALL_INDIAN_BOARDS: EducationBoard[] = [
  {code: 'MSBSHSE', shortName: 'Maharashtra State Board', fullName: 'Maharashtra State Board (MSBSHSE / Balbharati)', state: 'Maharashtra', authority: 'Balbharati / SCERT Maharashtra'},
  {code: 'CBSE', shortName: 'CBSE', fullName: 'Central Board of Secondary Education (CBSE)', state: 'National (All India)', authority: 'NCERT', isNational: true},
  {code: 'CISCE', shortName: 'ICSE / CISCE', fullName: 'Council for the Indian School Certificate Examinations (ICSE)', state: 'National (All India)', authority: 'CISCE Primary Curriculum', isNational: true},
  {code: 'NIOS', shortName: 'NIOS', fullName: 'National Institute of Open Schooling (NIOS / OBE)', state: 'National (All India)', authority: 'NIOS Open Basic Education', isNational: true},
  {code: 'IB', shortName: 'IB (PYP)', fullName: 'International Baccalaureate Primary Years Programme', state: 'International (India)', authority: 'IB PYP', isNational: true},
  {code: 'CAMBRIDGE', shortName: 'Cambridge Primary', fullName: 'Cambridge Assessment International Education (Primary)', state: 'International (India)', authority: 'Cambridge Primary', isNational: true},
  {code: 'BSEAP', shortName: 'Andhra Pradesh Board', fullName: 'Andhra Pradesh State Board (BSEAP / SCERT AP)', state: 'Andhra Pradesh', authority: 'SCERT Andhra Pradesh'},
  {code: 'ARUNACHAL_SCERT', shortName: 'Arunachal Pradesh Board', fullName: 'Directorate of School Education / SCERT Arunachal Pradesh', state: 'Arunachal Pradesh', authority: 'SCERT Arunachal Pradesh'},
  {code: 'SEBA', shortName: 'Assam State Board (SEBA)', fullName: 'Board of Secondary Education, Assam (SEBA)', state: 'Assam', authority: 'SCERT Assam'},
  {code: 'BSEB', shortName: 'Bihar Board (BSEB)', fullName: 'Bihar School Examination Board (BSEB)', state: 'Bihar', authority: 'SCERT Bihar'},
  {code: 'CGBSE', shortName: 'Chhattisgarh Board (CGBSE)', fullName: 'Chhattisgarh Board of Secondary Education', state: 'Chhattisgarh', authority: 'SCERT Chhattisgarh'},
  {code: 'DBSE', shortName: 'Delhi Board (DBSE)', fullName: 'Delhi Board of School Education (DBSE)', state: 'Delhi (NCT)', authority: 'SCERT Delhi / NCERT'},
  {code: 'GBSHSE', shortName: 'Goa Board (GBSHSE)', fullName: 'Goa Board of Secondary and Higher Secondary Education', state: 'Goa', authority: 'SCERT Goa'},
  {code: 'GSEB', shortName: 'Gujarat Board (GSEB)', fullName: 'Gujarat Secondary and Higher Secondary Education Board', state: 'Gujarat', authority: 'GCERT Gujarat'},
  {code: 'HBSE', shortName: 'Haryana Board (HBSE)', fullName: 'Board of School Education Haryana (HBSE)', state: 'Haryana', authority: 'SCERT Haryana'},
  {code: 'HPBOSE', shortName: 'Himachal Board (HPBOSE)', fullName: 'Himachal Pradesh Board of School Education', state: 'Himachal Pradesh', authority: 'SCERT Himachal'},
  {code: 'JKBOSE', shortName: 'Jammu & Kashmir (JKBOSE)', fullName: 'Jammu and Kashmir State Board of School Education', state: 'Jammu & Kashmir / Ladakh', authority: 'JKBOSE / SCERT J&K'},
  {code: 'JAC', shortName: 'Jharkhand Board (JAC)', fullName: 'Jharkhand Academic Council (JAC)', state: 'Jharkhand', authority: 'JCERT Jharkhand'},
  {code: 'KSEAB', shortName: 'Karnataka Board (KSEAB)', fullName: 'Karnataka School Examination and Assessment Board', state: 'Karnataka', authority: 'KTBS / DSERT Karnataka'},
  {code: 'KBPE', shortName: 'Kerala State Board (SCERT)', fullName: 'Kerala Board of Public Examinations (SCERT Kerala)', state: 'Kerala', authority: 'SCERT Kerala'},
  {code: 'MPBSE', shortName: 'Madhya Pradesh (MPBSE)', fullName: 'Madhya Pradesh Board of Secondary Education', state: 'Madhya Pradesh', authority: 'SCERT Madhya Pradesh'},
  {code: 'BOSEM', shortName: 'Manipur Board (BOSEM)', fullName: 'Board of Secondary Education, Manipur', state: 'Manipur', authority: 'BOSEM / SCERT Manipur'},
  {code: 'MBOSE', shortName: 'Meghalaya Board (MBOSE)', fullName: 'Meghalaya Board of School Education', state: 'Meghalaya', authority: 'MBOSE / DERT Meghalaya'},
  {code: 'MBSE', shortName: 'Mizoram Board (MBSE)', fullName: 'Mizoram Board of School Education', state: 'Mizoram', authority: 'SCERT Mizoram'},
  {code: 'NBSE', shortName: 'Nagaland Board (NBSE)', fullName: 'Nagaland Board of School Education', state: 'Nagaland', authority: 'SCERT Nagaland'},
  {code: 'BSE_ODISHA', shortName: 'Odisha Board (BSE Odisha)', fullName: 'Board of Secondary Education, Odisha', state: 'Odisha', authority: 'SCERT Odisha'},
  {code: 'PSEB', shortName: 'Punjab Board (PSEB)', fullName: 'Punjab School Education Board (PSEB)', state: 'Punjab', authority: 'SCERT Punjab'},
  {code: 'RBSE', shortName: 'Rajasthan Board (RBSE)', fullName: 'Board of Secondary Education, Rajasthan', state: 'Rajasthan', authority: 'RSCERT Rajasthan'},
  {code: 'SIKKIM_SCERT', shortName: 'Sikkim State Board', fullName: 'Sikkim Board of School Education / SCERT Sikkim', state: 'Sikkim', authority: 'SCERT Sikkim / NCERT'},
  {code: 'TNSCERT', shortName: 'Tamil Nadu Board (Samacheer)', fullName: 'Tamil Nadu State Board (Samacheer Kalvi)', state: 'Tamil Nadu / Puducherry', authority: 'TNSCERT Samacheer Kalvi'},
  {code: 'TSBSE', shortName: 'Telangana Board (TSBSE)', fullName: 'Telangana State Board of Secondary Education', state: 'Telangana', authority: 'SCERT Telangana'},
  {code: 'TBSE', shortName: 'Tripura Board (TBSE)', fullName: 'Tripura Board of Secondary Education', state: 'Tripura', authority: 'SCERT Tripura'},
  {code: 'UPMSP', shortName: 'UP Board (UPMSP)', fullName: 'Uttar Pradesh Madhyamik Shiksha Parishad', state: 'Uttar Pradesh', authority: 'SCERT Uttar Pradesh'},
  {code: 'UBSE', shortName: 'Uttarakhand Board (UBSE)', fullName: 'Uttarakhand Board of School Education', state: 'Uttarakhand', authority: 'SCERT Uttarakhand'},
  {code: 'WBBSE', shortName: 'West Bengal Board (WBBSE)', fullName: 'West Bengal Board of Primary & Secondary Education', state: 'West Bengal', authority: 'WBBPE / SCERT West Bengal'},
  {code: 'UT_NCERT', shortName: 'Union Territory Board (UT)', fullName: 'Union Territory Education Board', state: 'Union Territories', authority: 'NCERT / UT SCERT'},
];

export const DEFAULT_TEXTBOOK_CHAPTERS: TextbookChapter[] = [
  {
    id: 'ch-mr-1',
    title: 'पाऊस आला! (कविता)',
    subject: 'मराठी बालभारती',
    languageCode: 'mr',
    classLevel: 3,
    type: 'Poem',
    summary: 'पावसाचे आगमन, निसर्गातील हिरवळ आणि मुलांचा आनंद सांगणारी लयबद्ध कविता.',
    recitationText:
      'रिमझिम रिमझिम पाऊस आला, धरतीचा रंग हिरवा झाला! मोर नाचतो रानात छान, मुलांच्या चेहऱ्यावर हसू आले छान. आता तू सांग बाळा, पाऊस पडल्यावर तुला काय करायला आवडतं?',
    downloaded: true,
  },
  {
    id: 'ch-mr-2',
    title: 'वनस्पतींचे भाग आणि पाणी',
    subject: 'परिसर अभ्यास (EVS)',
    languageCode: 'mr',
    classLevel: 3,
    type: 'Science',
    summary: 'झाडांची मुळे मातीतून पाणी कशी शोषतात आणि पाने सूर्यप्रकाशात अन्न कसे बनवतात.',
    recitationText:
      'झाडाला मुळे, खोड, पाने, फुले आणि फळे असतात. मुळे जमिनीतून पाणी पितात आणि हिरवी पाने सूर्यप्रकाशात झाडासाठी अन्न तयार करतात. म्हणून आपण झाडांना रोज पाणी द्यावे!',
    downloaded: true,
  },
  {
    id: 'ch-hi-1',
    title: 'सूरज और चिड़िया (कहानी)',
    subject: 'हिन्दी रिमझिम',
    languageCode: 'hi',
    classLevel: 3,
    type: 'Story',
    summary: 'सुबह सवेरे उठने और मेहनत करने की सीख देने वाली प्यारी कहानी।',
    recitationText:
      'सुबह सूरज की पहली किरण निकलते ही नन्हीं चिड़िया चहकने लगी। उसने सभी दोस्तों को जगाया और दाना चुगने निकल पड़ी। समय पर उठने से पूरा दिन खुशहाल बनता है।',
    downloaded: true,
  },
  {
    id: 'ch-en-1',
    title: 'The Little Seed & Sunlight',
    subject: 'English Balbharati / NCERT',
    languageCode: 'en',
    classLevel: 3,
    type: 'Poem',
    summary: 'A cheerful primary poem about how a tiny seed grows with raindrops and warm sunshine.',
    recitationText:
      'Deep in the soft brown soil sleeps a tiny seed. Warm golden sunlight wakes it up, and gentle raindrops give it a drink. Soon two green leaves peek out to say hello to the sky!',
    downloaded: false,
  },
  {
    id: 'ch-en-2',
    title: 'Fun with Fractions & Sharing',
    subject: 'Mathematics',
    languageCode: 'en',
    classLevel: 3,
    type: 'Maths',
    summary: 'Understand halves and quarters by sharing rotis and mango slices equally with friends.',
    recitationText:
      'When you cut one round roti into two equal parts, each piece is called one-half. When you share it equally among four friends, each piece is one-quarter!',
    downloaded: false,
  },
];

export function buildTeacherReply(params: {
  message: string;
  childName: string;
  classLevel: number;
  boardShort: string;
  languageCode: string;
}): string {
  const safeMsg = params.message.trim();
  const lower = safeMsg.toLowerCase();

  // Detect if child says they forgot or can't explain (matching LanguageRegistry.kt!)
  const forgotSignals = [
    'माहित नाही',
    'माहीत नाही',
    'आठवत नाही',
    'विसरलो',
    'नहीं पता',
    'याद नहीं',
    'भूल गया',
    "don't know",
    'forgot',
    'photo',
    'फोटो',
  ];
  const childForgot = forgotSignals.some((s) => lower.includes(s));

  if (params.languageCode === 'mr') {
    if (childForgot) {
      return `काही हरकत नाही ${params.childName}! तू "Take a Textbook Photo" मध्ये तुझ्या पुस्तकाच्या पानाचा फोटो काढून दाखव, म्हणजे मी तुला तो धडा गोष्टीतून छान समजावून सांगेन!`;
    }
    return `शाब्बास ${params.childName}! इयत्ता ${params.classLevel} (${params.boardShort}) साठी "${safeMsg}" हा खूप छान विषय आहे. आपण हा भाग रोजच्या उदाहरणातून सोपा करून पाहूया. आता तू तुझ्या शब्दांत सांग बरं, तुला यातून कोणती गोष्ट सर्वात जास्त आवडली?`;
  }

  if (params.languageCode === 'hi') {
    if (childForgot) {
      return `कोई बात नहीं ${params.childName}! तुम "Take a Textbook Photo" में अपनी किताब के पन्ने की फोटो दिखाओ, मैं तुम्हें कहानी की तरह आसान भाषा में समझा दूँगा!`;
    }
    return `शाबाश ${params.childName}! कक्षा ${params.classLevel} (${params.boardShort}) के लिए "${safeMsg}" बहुत बढ़िया विषय है। चलो इसे आसान उदाहरण से समझते हैं। अब तुम अपने शब्दों में बताओ, इसमें से तुम्हें सबसे पहले क्या समझ आया?`;
  }

  if (childForgot) {
    return `No worries at all, ${params.childName}! Open "Take a Textbook Photo" to snap a picture of your poem or lesson page, and I will explain it step by step like a fun story!`;
  }
  return `Awesome, ${params.childName}! For Class ${params.classLevel} (${params.boardShort}), "${safeMsg}" is a wonderful topic to explore. Picture a real-life example from your home or school. Now tell me in one short sentence—what part do you remember best?`;
}

export function buildQuizForTopic(
  topic: string,
  classLevel: number,
  boardShort: string,
  languageCode: string,
): QuizQuestion[] {
  const cleanTopic = topic.trim() || 'Plants & Nature';

  if (languageCode === 'mr') {
    return [
      {
        id: 'q-1',
        question: `इयत्ता ${classLevel} (${boardShort}) — "${cleanTopic}" या पाठात झाडांना स्वतःचे अन्न बनवण्यासाठी कशाची गरज असते?`,
        options: ['सूर्यप्रकाश आणि पाणी', 'फक्त दगड', 'प्लास्टिकची पिशवी', 'फक्त वाळू'],
        correctIndex: 0,
        explanation: 'हिरवी पाने सूर्यप्रकाश, हवा आणि पाण्याच्या मदतीने स्वतःचे अन्न तयार करतात!',
      },
      {
        id: 'q-2',
        question: `"${cleanTopic}" मधील कोणता भाग जमिनीतून पाणी शोषून घेतो?`,
        options: ['फूल', 'मुळे', 'फळ', 'बिया'],
        correctIndex: 1,
        explanation: 'झाडाची मुळे मातीतून पाणी आणि खनिजे शोषून खोडाकडे पोहोचवतात.',
      },
      {
        id: 'q-3',
        question: 'कविता किंवा गोष्ट लक्षात ठेवण्याचा सर्वात छान मार्ग कोणता?',
        options: [
          'घोकंपट्टी करणे',
          'मोठ्याने लयीत वाचून स्वतःच्या शब्दांत सांगणे',
          'पुस्तक बंद ठेवणे',
          'फक्त चित्रे मोजणे',
        ],
        correctIndex: 1,
        explanation: 'लयीत बोलून आणि आपल्या शब्दांत सांगून कोणताही धडा पटकन लक्षात राहतो!',
      },
    ];
  }

  if (languageCode === 'hi') {
    return [
      {
        id: 'q-1',
        question: `कक्षा ${classLevel} (${boardShort}) — "${cleanTopic}" के अनुसार पौधों को भोजन बनाने के लिए क्या चाहिए?`,
        options: ['सूरज की रोशनी और पानी', 'सिर्फ पत्थर', 'काँच की बोतल', 'सूखी रेत'],
        correctIndex: 0,
        explanation: 'हरी पत्तियाँ सूरज की रोशनी, हवा और पानी की मदद से पौधे के लिए भोजन बनाती हैं।',
      },
      {
        id: 'q-2',
        question: 'पौधे का कौन सा भाग मिट्टी से पानी खींचता है?',
        options: ['फूल', 'जड़ें', 'फल', 'बीज'],
        correctIndex: 1,
        explanation: 'जड़ें मिट्टी से पानी और पोषक तत्व खींचकर पूरे पौधे तक पहुँचाती हैं।',
      },
      {
        id: 'q-3',
        question: 'कविता या पाठ को अच्छे से याद करने का सबसे बढ़िया तरीका क्या है?',
        options: [
          'बिना समझे रटना',
          'बोलकर पढ़ना और अपने शब्दों में सुनाना',
          'पढ़ना छोड़ देना',
          'सिर्फ पन्ने पलटना',
        ],
        correctIndex: 1,
        explanation: 'बोलकर अभ्यास करने और अपने शब्दों में सुनाने से पाठ हमेशा याद रहता है!',
      },
    ];
  }

  return [
    {
      id: 'q-1',
      question: `Class ${classLevel} (${boardShort}) — In "${cleanTopic}", what helps green leaves make food for the plant?`,
      options: ['Sunlight and water', 'Only pebbles', 'Plastic wrap', 'Cold metal'],
      correctIndex: 0,
      explanation: 'Green leaves use sunlight, air, and water to make food for the whole plant!',
    },
    {
      id: 'q-2',
      question: `Which part of a plant drinks water from the soil in "${cleanTopic}"?`,
      options: ['Flowers', 'Roots', 'Seeds', 'Petals'],
      correctIndex: 1,
      explanation: 'Roots absorb water and nutrients from the soil and carry them upward.',
    },
    {
      id: 'q-3',
      question: 'What is the best way to remember a poem or story from your textbook?',
      options: [
        'Skip reading aloud',
        'Recite aloud and retell it in your own words',
        'Close the book quickly',
        'Only count page numbers',
      ],
      correctIndex: 1,
      explanation: 'Speaking aloud and retelling in your own words helps your brain remember deeply!',
    },
  ];
}
