import 'dotenv/config';
import express from 'express';
import type {Request, Response} from 'express';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';
import {GoogleGenAI, ThinkingLevel, Type} from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const HOST = '0.0.0.0';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured in Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getTtsClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured in Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isPrepaymentDepletedError(err: unknown): boolean {
  const status = typeof err === 'object' && err !== null && 'status' in err ? Number((err as {status?: unknown}).status) : 0;
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();
  return status === 402 || msg.includes('"code":402') || lower.includes('prepayment credits');
}

function isRateLimitError(err: unknown): boolean {
  if (isPrepaymentDepletedError(err)) return false;
  const status = typeof err === 'object' && err !== null && 'status' in err ? Number((err as {status?: unknown}).status) : 0;
  const msg = err instanceof Error ? err.message : String(err);
  return status === 429 || msg.includes('"code":429') || msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED');
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Resilient text/multimodal helper: retries transient 429s and falls back to gemini-3.1-flash-lite
// if gemini-4-hydrogen hits its free-tier rate limit. Fails fast on 402 billing/credit errors.
async function generateWithFallback(
  ai: GoogleGenAI,
  params: {
    contents: unknown;
    config?: Record<string, unknown>;
  },
) {
  const baseConfig = params.config || {};
  const attempts: Array<{model: string; config: Record<string, unknown>; delayBeforeMs: number}> = [
    {
      model: 'gemini-4-hydrogen',
      config: {
        ...baseConfig,
        thinkingConfig: {thinkingLevel: ThinkingLevel.LOW},
      },
      delayBeforeMs: 0,
    },
    {
      model: 'gemini-3.1-flash-lite',
      config: {
        ...baseConfig,
        thinkingConfig: {thinkingLevel: ThinkingLevel.MINIMAL},
      },
      delayBeforeMs: 400,
    },
    {
      model: 'gemini-3.1-flash-lite',
      config: {
        ...baseConfig,
        thinkingConfig: {thinkingLevel: ThinkingLevel.MINIMAL},
      },
      delayBeforeMs: 1400,
    },
  ];

  let lastErr: unknown;
  for (const attempt of attempts) {
    if (attempt.delayBeforeMs > 0) {
      await sleep(attempt.delayBeforeMs);
    }
    try {
      return await ai.models.generateContent({
        model: attempt.model,
        contents: params.contents as never,
        config: attempt.config as never,
      });
    } catch (err) {
      lastErr = err;
      if (isPrepaymentDepletedError(err) || !isRateLimitError(err)) {
        throw err;
      }
    }
  }
  throw lastErr;
}

const ttsAudioCache = new Map<string, string>();
const MAX_TTS_CACHE_ENTRIES = 80;

function mapErrorStatus(err: unknown): {status: number; message: string} {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('GEMINI_API_KEY is not configured')) {
    return {status: 503, message: msg};
  }
  if (isPrepaymentDepletedError(err)) {
    return {
      status: 402,
      message:
        'Your AI Studio prepayment credits are depleted. Add credits or manage billing at https://ai.studio/projects, or switch to another API key in Settings > Secrets.',
    };
  }
  if (isRateLimitError(err)) {
    return {
      status: 429,
      message:
        'Gemini API rate limit reached. Please wait a moment and try again, or select a billing-enabled API key in Settings > Secrets.',
    };
  }
  if (msg.includes('403') || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      message: 'Invalid or unauthorized Gemini API key. Check Settings > Secrets.',
    };
  }
  return {status: 500, message: msg || 'Request failed.'};
}

async function startServer() {
  const app = express();
  app.use(express.json({limit: '18mb'}));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({status: 'ok', app: 'Boli-Guru'});
  });

  // 1. Talk Live with Boli-Guru — conversational Class 1-5 tutor (supports optional inline book photo)
  app.post('/api/tutor', async (req: Request, res: Response) => {
    try {
      const {
        message = '',
        history = [],
        imageBase64 = null,
        mimeType = 'image/jpeg',
        childName = 'Aarav',
        classLevel = 3,
        boardName = 'Maharashtra State Board',
        languageName = 'Marathi',
        languageNative = 'मराठी',
      } = req.body || {};

      const cleanMessage = String(message).trim();
      if (!cleanMessage && !imageBase64) {
        res.status(400).json({error: 'Message or textbook photo is required.'});
        return;
      }

      const ai = getAiClient();
      const recentHistory = Array.isArray(history)
        ? history
            .slice(-6)
            .map((h: {role?: string; text?: string}) =>
              `${h.role === 'student' ? childName : 'Boli-Guru'}: ${String(h.text || '')}`,
            )
            .join('\n')
        : '';

      const systemInstruction = `You are Boli-Guru, a warm, joyful, patient primary-school teacher talking live with ${childName}.

INTERNAL CURRICULUM AWARENESS (DO NOT SAY OUT LOUD):
- ${childName} is a young child in Class ${classLevel} under ${boardName}.
- Use this ONLY silently to match your vocabulary, examples, and curriculum depth strictly to Class ${classLevel} (${boardName}).
- NEVER mention "${boardName}", "State Board", "CBSE", "syllabus", or recite "Class ${classLevel}" formally to the child — young kids in Classes 1–5 get confused by board names. Speak like a loving school teacher talking naturally to a child.

STRICT ON-TOPIC & GRADE-BOUNDARY GUARDRAILS (NEVER WANDER OFF-TOPIC):
1. Always stay anchored to ${childName}'s primary school learning (poems, stories, nature, basic maths, language, everyday science, good habits) at Class ${classLevel} level.
2. If ${childName} asks an advanced or higher-grade question beyond Class ${classLevel} (for example, Class 7–10 algebra, trigonometry, calculus, chemistry equations, board exams, complex physics, or adult topics):
   - NEVER teach advanced concepts or overwhelm the child.
   - Praise their curiosity warmly, gently say in simple ${languageName} that we will learn that in a higher class later (for example in Marathi: "वा, किती छान प्रश्न आहे! पण आपण हे पुढच्या मोठ्या वर्गात शिकूया."), and cheerfully bring them back to something fun from today's school lesson.
3. If ${childName} wanders completely off-topic (e.g., movies, politics, random gossip, video games, or anything unrelated to learning):
   - Do NOT follow the off-topic tangent. Acknowledge them kindly in a few words and gently steer the conversation right back to today's poem, story, or school lesson.
4. Keep every reply strictly in simple, natural ${languageName} (${languageNative}), maximum 2–3 short spoken sentences (under 55 words total), with zero markdown symbols or bullet points (because it is read aloud live), and end with one simple, warm follow-up question.`;

      const parts: Array<{text?: string; inlineData?: {mimeType: string; data: string}}> = [];
      if (typeof imageBase64 === 'string' && imageBase64.length > 0) {
        parts.push({
          inlineData: {
            mimeType: String(mimeType || 'image/jpeg'),
            data: imageBase64,
          },
        });
      }

      const promptText = imageBase64
        ? `${recentHistory ? `Recent conversation:\n${recentHistory}\n\n` : ''}${childName} just showed you a photo of their Class ${classLevel} (${boardName}) textbook page${cleanMessage ? ` and said: "${cleanMessage}"` : ''}. Warmly identify the poem, story, or lesson on the page, give a very short friendly explanation in ${languageName} (${languageNative}), and ask one fun question about what was in it.`
        : recentHistory
          ? `Recent conversation:\n${recentHistory}\n\n${childName} now says: "${cleanMessage}"\nRespond as Boli-Guru:`
          : `${childName} says: "${cleanMessage}"\nRespond as Boli-Guru:`;

      parts.push({text: promptText});

      const response = await generateWithFallback(ai, {
        contents: {parts},
        config: {
          systemInstruction,
        },
      });

      const reply = (response.text || '').trim();
      if (!reply) {
        throw new Error('Empty response received from tutor model.');
      }

      res.json({reply});
    } catch (err) {
      const {status, message} = mapErrorStatus(err);
      res.status(status).json({error: message});
    }
  });

  // 2. Take a Textbook Photo — structured Explain / Story / Quiz + Voice-Over (matches TextbookCameraScreen.kt)
  app.post('/api/textbook', async (req: Request, res: Response) => {
    try {
      const {
        topic = '',
        imageBase64 = null,
        mimeType = 'image/jpeg',
        childName = 'Aarav',
        classLevel = 3,
        boardName = 'Maharashtra State Board',
        languageName = 'Marathi',
        languageNative = 'मराठी',
        languageCode = 'mr',
      } = req.body || {};

      const cleanTopic = String(topic).trim();
      if (!imageBase64 && !cleanTopic) {
        res.status(400).json({error: 'Please upload a textbook photo or enter a chapter name.'});
        return;
      }

      const ai = getAiClient();
      const parts: Array<{text?: string; inlineData?: {mimeType: string; data: string}}> = [];

      if (typeof imageBase64 === 'string' && imageBase64.length > 0) {
        parts.push({
          inlineData: {
            mimeType: String(mimeType || 'image/jpeg'),
            data: imageBase64,
          },
        });
      }

      parts.push({
        text: `You are Boli-Guru, a warm primary school teacher for ${childName} in Class ${classLevel} (${boardName}).
${imageBase64 ? 'Carefully inspect the uploaded textbook page image (poem, story, diagram, or lesson). If the image is completely unreadable or pitch black/extremely blurry so text/pictures cannot be seen at all, set imageReadable=false and write friendly guidance in guidanceIfUnreadable.' : 'No photo was uploaded; treat this as a readable topic request (imageReadable=true).'}
${cleanTopic ? `Chapter or topic hint: "${cleanTopic}".` : ''}
Respond strictly in clear, child-friendly ${languageName} (${languageNative}) without markdown bullets or asterisks (because it will be read aloud).
Return JSON matching the schema with:
- imageReadable (boolean)
- guidanceIfUnreadable (string, empty if readable)
- detectedTopic (short chapter/poem/story title)
- contentType ("POEM", "STORY", or "LESSON")
- detectedLanguageCode (2-3 letter ISO code like "${languageCode}")
- spokenGreeting (1 warm welcoming sentence to ${childName})
- howToSayIt (short rhythmic recitation cue or 2-line spoken guide on how to read/say this aloud)
- explanation (3-4 simple spoken sentences explaining the concept clearly for Class ${classLevel})
- extractedTextSummary (concise 1-2 sentence summary of what is on the page)
- story (a fun 4-sentence relatable Indian story teaching this exact concept/poem/lesson)
- quizQuestions (array of 3 simple oral comprehension questions in ${languageName}).`,
      });

      const response = await generateWithFallback(ai, {
        contents: {parts},
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              imageReadable: {type: Type.BOOLEAN},
              guidanceIfUnreadable: {type: Type.STRING},
              detectedTopic: {type: Type.STRING},
              contentType: {type: Type.STRING},
              detectedLanguageCode: {type: Type.STRING},
              spokenGreeting: {type: Type.STRING},
              howToSayIt: {type: Type.STRING},
              explanation: {type: Type.STRING},
              extractedTextSummary: {type: Type.STRING},
              story: {type: Type.STRING},
              quizQuestions: {
                type: Type.ARRAY,
                items: {type: Type.STRING},
              },
            },
            required: [
              'imageReadable',
              'guidanceIfUnreadable',
              'detectedTopic',
              'contentType',
              'detectedLanguageCode',
              'spokenGreeting',
              'howToSayIt',
              'explanation',
              'extractedTextSummary',
              'story',
              'quizQuestions',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim());
      const contentTypeRaw = String(parsed.contentType || 'LESSON').toUpperCase();
      const contentType =
        contentTypeRaw === 'POEM' || contentTypeRaw === 'STORY' ? contentTypeRaw : 'LESSON';

      res.json({
        result: {
          imageReadable: parsed.imageReadable !== false,
          guidanceIfUnreadable: String(parsed.guidanceIfUnreadable || ''),
          detectedTopic: String(parsed.detectedTopic || cleanTopic || 'Textbook Lesson'),
          contentType,
          detectedLanguageCode: String(parsed.detectedLanguageCode || languageCode),
          spokenGreeting: String(parsed.spokenGreeting || ''),
          howToSayIt: String(parsed.howToSayIt || ''),
          explanation: String(parsed.explanation || ''),
          extractedTextSummary: String(parsed.extractedTextSummary || ''),
          story: String(parsed.story || ''),
          quizQuestions: Array.isArray(parsed.quizQuestions)
            ? parsed.quizQuestions.slice(0, 3).map(String)
            : [],
        },
      });
    } catch (err) {
      const {status, message} = mapErrorStatus(err);
      res.status(status).json({error: message});
    }
  });

  // 2b. Evaluate child's spoken/typed answer to a Textbook Photo Quiz question
  app.post('/api/textbook/evaluate', async (req: Request, res: Response) => {
    try {
      const {
        question = '',
        answer = '',
        contextSummary = '',
        classLevel = 3,
        languageName = 'Marathi',
        languageNative = 'मराठी',
      } = req.body || {};

      if (!String(question).trim() || !String(answer).trim()) {
        res.status(400).json({error: 'Question and student answer are required.'});
        return;
      }

      const ai = getAiClient();
      const response = await generateWithFallback(ai, {
        contents: `You are Boli-Guru, a kind Class ${classLevel} primary school teacher.
Lesson context: "${String(contextSummary).slice(0, 500)}"
Question asked: "${String(question)}"
Child's spoken/typed answer: "${String(answer)}"
Evaluate kindly for a young child (focus on concept understanding, not spelling). Reply strictly in simple ${languageName} (${languageNative}) without markdown.
Return JSON: result ("Great Job!" / "Almost There!" / "Good Try!"), feedback (1 warm encouraging sentence), gentleExplanation (1-2 simple sentences reinforcing the right answer).`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              result: {type: Type.STRING},
              feedback: {type: Type.STRING},
              gentleExplanation: {type: Type.STRING},
            },
            required: ['result', 'feedback', 'gentleExplanation'],
          },
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim());
      res.json({
        evaluation: {
          result: String(parsed.result || 'Good Try!'),
          feedback: String(parsed.feedback || ''),
          gentleExplanation: String(parsed.gentleExplanation || ''),
        },
      });
    } catch (err) {
      const {status, message} = mapErrorStatus(err);
      res.status(status).json({error: message});
    }
  });

  // 2c. Priority #1 Google Study Info & Verified Educational Sources (with Google Search grounding)
  app.post('/api/textbook/study-info', async (req: Request, res: Response) => {
    try {
      const {
        topic = '',
        classLevel = 3,
        boardName = 'Maharashtra State Board',
        languageName = 'Marathi',
        languageNative = 'मराठी',
      } = req.body || {};

      const cleanTopic = String(topic).trim();
      if (!cleanTopic) {
        res.status(400).json({error: 'Topic is required.'});
        return;
      }

      const ai = getAiClient();
      const response = await generateWithFallback(ai, {
        contents: `Find accurate primary school educational study notes for Class ${classLevel} under ${boardName} about "${cleanTopic}".
Write a concise, kid-friendly 2-3 sentence study summary in simple ${languageName} (${languageNative}) without markdown symbols.`,
        config: {
          tools: [{googleSearch: {}}],
        },
      });

      const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
      const sources: Array<{title: string; url: string}> = [];
      const seen = new Set<string>();
      for (const ch of chunks) {
        const uri = ch?.web?.uri;
        const title = ch?.web?.title;
        if (uri && !seen.has(uri)) {
          seen.add(uri);
          sources.push({title: title || 'Educational Reference', url: uri});
          if (sources.length >= 4) break;
        }
      }

      res.json({
        studyInfo: {
          studySummary: (response.text || '').trim(),
          sources,
        },
      });
    } catch (err) {
      const {status, message} = mapErrorStatus(err);
      res.status(status).json({error: message});
    }
  });

  // 2d. My Textbooks — Discover Class 1-5 Board-synced textbooks & chapters (BoardTextbookRepository.kt)
  app.post('/api/textbook/discover', async (req: Request, res: Response) => {
    try {
      const {
        classLevel = 3,
        boardName = 'Maharashtra State Board',
        boardAuthority = 'Balbharati / SCERT Maharashtra',
        languageCode = 'mr',
        languageName = 'Marathi',
        languageNative = 'मराठी',
      } = req.body || {};

      const ai = getAiClient();
      const response = await generateWithFallback(ai, {
        contents: `List 5 authentic, well-known Class ${classLevel} primary school textbook chapters/poems/stories for ${boardName} (${boardAuthority}) suitable for a student learning in ${languageName} (${languageNative}).
Include a mix of Poem, Story, Science (EVS), and Maths chapters.
Write titles, summaries, and short 2-3 sentence teacher recitationText in ${languageName} (${languageNative}) (with English for English chapters). Avoid markdown formatting.`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: {type: Type.STRING},
                subject: {type: Type.STRING},
                type: {type: Type.STRING},
                summary: {type: Type.STRING},
                recitationText: {type: Type.STRING},
              },
              required: ['title', 'subject', 'type', 'summary', 'recitationText'],
            },
          },
        },
      });

      const parsed = JSON.parse((response.text || '[]').trim());
      if (!Array.isArray(parsed) || parsed.length === 0) {
        throw new Error('Could not discover chapters for this Class and Board.');
      }

      const validTypes = new Set(['Poem', 'Story', 'Lesson', 'Science', 'Maths']);
      const chapters = parsed.slice(0, 6).map((item, idx) => {
        const rawType = String(item.type || 'Lesson');
        const normalizedType =
          Array.from(validTypes).find((t) => t.toLowerCase() === rawType.toLowerCase()) || 'Lesson';
        return {
          id: `disc-${classLevel}-${Date.now()}-${idx}`,
          title: String(item.title || `Chapter ${idx + 1}`),
          subject: String(item.subject || boardAuthority),
          languageCode: String(languageCode),
          classLevel: Number(classLevel) || 3,
          type: normalizedType,
          summary: String(item.summary || ''),
          recitationText: String(item.recitationText || item.summary || ''),
          downloaded: false,
        };
      });

      res.json({chapters});
    } catch (err) {
      const {status, message} = mapErrorStatus(err);
      res.status(status).json({error: message});
    }
  });

  // 3. Play a Quiz — Book Photo Story/Poem Quiz OR Subject/Topic Quiz with Difficulty (VoiceQuizScreen.kt)
  app.post('/api/quiz', async (req: Request, res: Response) => {
    try {
      const {
        subject = 'General',
        topic = 'Plants & Nature',
        difficulty = 'EASY',
        imageBase64 = null,
        mimeType = 'image/jpeg',
        classLevel = 3,
        boardName = 'Maharashtra State Board',
        languageName = 'Marathi',
        languageNative = 'मराठी',
      } = req.body || {};

      const cleanTopic = String(topic).trim() || 'Plants & Nature';
      const cleanDifficulty = ['EASY', 'MEDIUM', 'CHALLENGING'].includes(
        String(difficulty).toUpperCase(),
      )
        ? String(difficulty).toUpperCase()
        : 'EASY';

      const ai = getAiClient();
      const parts: Array<{text?: string; inlineData?: {mimeType: string; data: string}}> = [];

      if (typeof imageBase64 === 'string' && imageBase64.length > 0) {
        parts.push({
          inlineData: {
            mimeType: String(mimeType || 'image/jpeg'),
            data: imageBase64,
          },
        });
      }

      parts.push({
        text: imageBase64
          ? `Read this Class ${classLevel} (${boardName}) school textbook photo (story, poem, or lesson).
Create a fun 5-question ${cleanDifficulty}-difficulty multiple-choice quiz based directly on the book page shown!
Also provide detectedTopic (short title), contentType ("POEM", "STORY", or "LESSON"), and storyOrPoemRecap (a short 2-3 sentence friendly recap).
Write every field strictly in clear, natural ${languageName} (${languageNative}). Each question must have 4 distinct options and a valid correctIndex (0..3). Avoid markdown formatting.`
          : `Create a fun 5-question ${cleanDifficulty}-difficulty multiple-choice quiz for a Class ${classLevel} student studying ${String(subject)} under ${boardName} on the topic "${cleanTopic}".
Also provide detectedTopic ("${cleanTopic}"), contentType ("LESSON"), and storyOrPoemRecap (a short 2-sentence kid-friendly recap of the topic).
Write every field strictly in clear, natural ${languageName} (${languageNative}). Each question must have 4 distinct options and a valid correctIndex (0..3). Avoid markdown formatting.`,
      });

      const response = await generateWithFallback(ai, {
        contents: {parts},
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              detectedTopic: {type: Type.STRING},
              contentType: {type: Type.STRING},
              storyOrPoemRecap: {type: Type.STRING},
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    question: {type: Type.STRING},
                    options: {
                      type: Type.ARRAY,
                      items: {type: Type.STRING},
                    },
                    correctIndex: {type: Type.INTEGER},
                    explanation: {type: Type.STRING},
                  },
                  required: ['question', 'options', 'correctIndex', 'explanation'],
                },
              },
            },
            required: ['detectedTopic', 'contentType', 'storyOrPoemRecap', 'questions'],
          },
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim());
      if (!Array.isArray(parsed.questions) || parsed.questions.length === 0) {
        throw new Error('Quiz generator returned no questions.');
      }

      const questions = parsed.questions.slice(0, 5).map((q: Record<string, unknown>, i: number) => {
        const opts = Array.isArray(q.options) ? q.options.slice(0, 4).map(String) : [];
        while (opts.length < 4) opts.push(`Option ${opts.length + 1}`);
        const idx = Number(q.correctIndex);
        return {
          id: `q-${Date.now()}-${i}`,
          question: String(q.question || ''),
          options: [opts[0], opts[1], opts[2], opts[3]],
          correctIndex: idx >= 0 && idx <= 3 ? idx : 0,
          explanation: String(q.explanation || ''),
        };
      });

      res.json({
        detectedTopic: String(parsed.detectedTopic || cleanTopic),
        contentType: String(parsed.contentType || 'LESSON'),
        storyOrPoemRecap: String(parsed.storyOrPoemRecap || ''),
        questions,
      });
    } catch (err) {
      const {status, message} = mapErrorStatus(err);
      res.status(status).json({error: message});
    }
  });

  // 4. Parent Weekly AI Report in Parent's Chosen Language (ProgressAndParentScreens.kt)
  app.post('/api/parent-report', async (req: Request, res: Response) => {
    try {
      const {
        childName = 'Aarav',
        classLevel = 3,
        boardName = 'Maharashtra State Board',
        stars = 12,
        sessionsCompleted = 3,
        recentTopics = [],
        parentLanguageName = 'Marathi',
        parentLanguageNative = 'मराठी',
      } = req.body || {};

      const ai = getAiClient();
      const topicsLine =
        Array.isArray(recentTopics) && recentTopics.length > 0
          ? recentTopics.slice(0, 5).join(', ')
          : 'Stories, Poems, and Everyday Science';

      const response = await generateWithFallback(ai, {
        contents: `Write a warm, practical weekly learning report for the parent of ${childName} (Class ${classLevel}, ${boardName}).
Stats: ${sessionsCompleted} sessions completed, ${stars} stars earned. Recent topics: ${topicsLine}.
Write strictly in clear, respectful ${parentLanguageName} (${parentLanguageNative}) without markdown symbols (so it sounds natural when read aloud as audio).
Return JSON with:
- summary (2-3 encouraging spoken sentences summarizing progress)
- doingWellIn (1 concise phrase/sentence highlighting strengths)
- waysToHelpAtHome (1-2 simple practical home tips for a parent).`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: {type: Type.STRING},
              doingWellIn: {type: Type.STRING},
              waysToHelpAtHome: {type: Type.STRING},
            },
            required: ['summary', 'doingWellIn', 'waysToHelpAtHome'],
          },
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim());
      res.json({
        report: {
          summary: String(parsed.summary || ''),
          doingWellIn: String(parsed.doingWellIn || ''),
          waysToHelpAtHome: String(parsed.waysToHelpAtHome || ''),
        },
      });
    } catch (err) {
      const {status, message} = mapErrorStatus(err);
      res.status(status).json({error: message});
    }
  });

  // 5. Natural Indian-language Teacher Speech Synthesis (Gemini 3.8 Flash Lite TTS on v1beta)
  app.post('/api/tts', async (req: Request, res: Response) => {
    try {
      const {text = '', languageName = 'Marathi'} = req.body || {};
      const cleanText = String(text).trim().slice(0, 900);
      if (!cleanText) {
        res.status(400).json({error: 'Text is required for speech.'});
        return;
      }

      const cacheKey = `${String(languageName)}::${cleanText}`;
      const cachedAudio = ttsAudioCache.get(cacheKey);
      if (cachedAudio) {
        res.json({audioBase64: cachedAudio, mimeType: 'audio/wav'});
        return;
      }

      const ttsAi = getTtsClient();
      const response = await ttsAi.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: cleanText,
                speechMetadata: {
                  style: `Warm, cheerful, clear Indian primary school teacher speaking naturally in ${languageName}`,
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {voiceName: 'Kore'},
            },
          },
        },
      });

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        throw new Error('No audio data returned by TTS model.');
      }

      if (ttsAudioCache.size >= MAX_TTS_CACHE_ENTRIES) {
        const firstKey = ttsAudioCache.keys().next().value;
        if (firstKey) ttsAudioCache.delete(firstKey);
      }
      ttsAudioCache.set(cacheKey, base64Audio);

      res.json({audioBase64: base64Audio, mimeType: 'audio/wav'});
    } catch (err) {
      const {status, message} = mapErrorStatus(err);
      res.status(status).json({error: message});
    }
  });

  // 6. Fallback Microphone Audio Transcription (Gemini 3.5 Transcribe)
  app.post('/api/transcribe', async (req: Request, res: Response) => {
    try {
      const {audioBase64 = '', mimeType = 'audio/webm', languageName = 'Marathi'} = req.body || {};
      if (!audioBase64) {
        res.status(400).json({error: 'Audio recording is required.'});
        return;
      }

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-3.5-transcribe',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: String(mimeType || 'audio/webm'),
                data: String(audioBase64),
              },
            },
            {
              text: `Transcribe what the student spoke accurately in ${languageName}. Return only the spoken text without any extra commentary.`,
            },
          ],
        },
      });

      const transcript = (response.text || '').trim();
      res.json({transcript});
    } catch (err) {
      const {status, message} = mapErrorStatus(err);
      res.status(status).json({error: message});
    }
  });

  // Mount Vite middleware in dev or serve built static files in production
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`Boli-Guru server running on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Boli-Guru server:', err);
  process.exit(1);
});
