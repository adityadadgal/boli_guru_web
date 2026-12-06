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

let cachedAiClient: {key: string; client: GoogleGenAI} | null = null;
let cachedTtsClient: {key: string; client: GoogleGenAI} | null = null;

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured in Settings > Secrets.');
  }
  if (!cachedAiClient || cachedAiClient.key !== apiKey) {
    cachedAiClient = {
      key: apiKey,
      client: new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      }),
    };
  }
  return cachedAiClient.client;
}

function getTtsClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured in Settings > Secrets.');
  }
  if (!cachedTtsClient || cachedTtsClient.key !== apiKey) {
    cachedTtsClient = {
      key: apiKey,
      client: new GoogleGenAI({
        apiKey,
        apiVersion: 'v1beta',
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      }),
    };
  }
  return cachedTtsClient.client;
}

interface CurriculumFilter {
  classLevel: number;
  boardCode: string;
  boardShort: string;
  boardName: string;
  boardAuthority: string;
  boardState: string;
}

function normalizeCurriculumFilter(body: Record<string, unknown>): CurriculumFilter {
  const parsedClass = Number(body.classLevel);
  const classLevel = Number.isFinite(parsedClass)
    ? Math.min(5, Math.max(1, Math.round(parsedClass)))
    : 3;
  const boardCode = String(body.boardCode || 'MSBSHSE').trim().slice(0, 24) || 'MSBSHSE';
  const boardName =
    String(body.boardName || 'Maharashtra State Board (MSBSHSE / Balbharati)').trim().slice(0, 120) ||
    'Maharashtra State Board';
  const boardShort =
    String(body.boardShort || boardName.split('(')[0] || boardName).trim().slice(0, 60) || boardName;
  const boardAuthority = String(body.boardAuthority || boardShort).trim().slice(0, 80) || boardShort;
  const boardState = String(body.boardState || 'India').trim().slice(0, 60) || 'India';
  return {classLevel, boardCode, boardShort, boardName, boardAuthority, boardState};
}

function describeClassLevelScope(classLevel: number): string {
  switch (classLevel) {
    case 1:
      return 'Class 1 (ages 6–7): simple phonics, alphabet/matras, short nursery rhymes, counting 1–100, basic 1-digit add/sub, shapes, family, animals, and daily habits.';
    case 2:
      return 'Class 2 (ages 7–8): short sentences & simple stories, 2-digit addition/subtraction, tens & ones, plants/food/seasons around us, and everyday manners.';
    case 3:
      return 'Class 3 (ages 8–9): primary poems & short stories, multiplication tables up to 10, basic halves/quarters, parts of plants, water/air, and local surroundings.';
    case 4:
      return 'Class 4 (ages 9–10): multi-digit multiplication & simple division, perimeter, basic grammar (nouns/verbs/adjectives), rivers/habitats/adaptations, and state/national stories.';
    default:
      return 'Class 5 (ages 10–11): fractions & decimals, area & basic angles, water cycle/solar system/body systems, reading comprehension, and Indian heritage/geography.';
  }
}

function buildCurriculumFilterBlock(filter: CurriculumFilter): string {
  return `MANDATORY CLASS & BOARD CURRICULUM FILTER (ALWAYS ENFORCE):
- Active Class Filter: Class ${filter.classLevel} — ${describeClassLevelScope(filter.classLevel)}
- Active Education Board Filter: ${filter.boardName} (Authority/Textbooks: ${filter.boardAuthority}; Region: ${filter.boardState}).
- Every explanation, example, vocabulary choice, chapter reference, and question MUST strictly match Class ${filter.classLevel} under ${filter.boardName} (${filter.boardAuthority}).
- NEVER drift into higher-grade concepts (Class ${filter.classLevel + 1}–12 or college) or use chapters/terminology from a different education board.`;
}

function isPrepaymentDepletedError(err: unknown): boolean {
  const status = typeof err === 'object' && err !== null && 'status' in err ? Number((err as {status?: unknown}).status) : 0;
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();
  return status === 402 || /"code"\s*:\s*402\b/.test(msg) || lower.includes('prepayment credits');
}

function isSpendingCapError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();
  return (
    lower.includes('monthly spending cap') ||
    lower.includes('spend cap') ||
    lower.includes('ai.studio/spend') ||
    lower.includes('project-spend-caps')
  );
}

function isRateLimitError(err: unknown): boolean {
  if (isPrepaymentDepletedError(err) || isSpendingCapError(err)) return false;
  const status = typeof err === 'object' && err !== null && 'status' in err ? Number((err as {status?: unknown}).status) : 0;
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();
  return (
    status === 429 ||
    /"code"\s*:\s*429\b/.test(msg) ||
    /\b(?:http|status)\s*[:=]?\s*429\b/i.test(msg) ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    lower.includes('too many requests') ||
    lower.includes('rate limit')
  );
}

function extractRetryDelayMs(err: unknown, fallbackMs: number): number {
  const msg = err instanceof Error ? err.message : String(err);
  const match = msg.match(/retryDelay["']?\s*[:=]\s*["']?(\d+(?:\.\d+)?)s/i) ||
    msg.match(/retry in\s+(\d+(?:\.\d+)?)\s*s/i);
  if (match) {
    const parsedMs = Math.ceil(Number(match[1]) * 1000);
    if (Number.isFinite(parsedMs) && parsedMs > 0) {
      return Math.min(6000, Math.max(800, parsedMs));
    }
  }
  const jitter = Math.floor(Math.random() * 350);
  return fallbackMs + jitter;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Gentle upstream concurrency & burst-pacing gate so parallel UI actions
// (e.g. textbook + TTS + study-info) don't slam Gemini RPM limits simultaneously.
const MAX_CONCURRENT_GEMINI = 2;
const MIN_REQUEST_GAP_MS = 220;
let activeGeminiCalls = 0;
let lastGeminiStartTs = 0;
const geminiWaitQueue: Array<() => void> = [];

async function withGeminiSlot<T>(fn: () => Promise<T>): Promise<T> {
  if (activeGeminiCalls >= MAX_CONCURRENT_GEMINI) {
    await new Promise<void>((resolve) => geminiWaitQueue.push(resolve));
  }
  activeGeminiCalls += 1;
  try {
    const now = Date.now();
    const waitMs = Math.max(0, lastGeminiStartTs + MIN_REQUEST_GAP_MS - now);
    lastGeminiStartTs = now + waitMs;
    if (waitMs > 0) {
      await sleep(waitMs);
    }
    return await fn();
  } finally {
    activeGeminiCalls -= 1;
    const next = geminiWaitQueue.shift();
    if (next) next();
  }
}

// Per-model short cooldown circuit-breaker: if gemini-4-hydrogen hits 429,
// route straight to gemini-3.1-flash-lite for 60s instead of burning an extra 429 attempt.
const modelCooldownUntil = new Map<string, number>();
const PRIMARY_MODEL_COOLDOWN_MS = 60_000;

function isModelCoolingDown(model: string): boolean {
  const until = modelCooldownUntil.get(model) || 0;
  return Date.now() < until;
}

function markModelRateLimited(model: string): void {
  modelCooldownUntil.set(model, Date.now() + PRIMARY_MODEL_COOLDOWN_MS);
}

// Generic TTL cache + in-flight request coalescing to eliminate duplicate Gemini calls
interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

function createTtlCache<T>(maxEntries: number, ttlMs: number) {
  const store = new Map<string, CacheEntry<T>>();
  const inflight = new Map<string, Promise<T>>();

  async function getOrCompute(key: string, compute: () => Promise<T>): Promise<T> {
    const existing = store.get(key);
    if (existing && existing.expiresAt > Date.now()) {
      return existing.value;
    }
    if (existing) {
      store.delete(key);
    }
    const pending = inflight.get(key);
    if (pending) {
      return pending;
    }
    const promise = compute()
      .then((value) => {
        if (store.size >= maxEntries) {
          const oldestKey = store.keys().next().value;
          if (oldestKey !== undefined) store.delete(oldestKey);
        }
        store.set(key, {value, expiresAt: Date.now() + ttlMs});
        return value;
      })
      .finally(() => {
        inflight.delete(key);
      });
    inflight.set(key, promise);
    return promise;
  }

  return {getOrCompute};
}

const ttsAudioCache = createTtlCache<string>(120, 60 * 60 * 1000); // 1 hour
const studyInfoCache = createTtlCache<{studySummary: string; sources: Array<{title: string; url: string}>}>(
  80,
  15 * 60 * 1000,
);
const discoverCache = createTtlCache<Array<Record<string, unknown>>>(40, 15 * 60 * 1000);
const parentReportCache = createTtlCache<{summary: string; doingWellIn: string; waysToHelpAtHome: string}>(
  60,
  5 * 60 * 1000,
);

// Resilient text/multimodal helper: retries transient 429s with exponential backoff,
// cools down rate-limited primary model, and falls back to gemini-3.1-flash-lite.
// Fails fast on 402 billing/credit errors.
async function generateWithFallback(
  ai: GoogleGenAI,
  params: {
    contents: unknown;
    config?: Record<string, unknown>;
  },
) {
  const baseConfig = params.config || {};
  const attempts: Array<{model: string; config: Record<string, unknown>; baseDelayMs: number}> = [];

  if (!isModelCoolingDown('gemini-4-hydrogen')) {
    attempts.push({
      model: 'gemini-4-hydrogen',
      config: {
        ...baseConfig,
        thinkingConfig: {thinkingLevel: ThinkingLevel.LOW},
      },
      baseDelayMs: 0,
    });
  }

  attempts.push(
    {
      model: 'gemini-3.1-flash-lite',
      config: {
        ...baseConfig,
        thinkingConfig: {thinkingLevel: ThinkingLevel.MINIMAL},
      },
      baseDelayMs: attempts.length > 0 ? 900 : 0,
    },
    {
      model: 'gemini-3.1-flash-lite',
      config: {
        ...baseConfig,
        thinkingConfig: {thinkingLevel: ThinkingLevel.MINIMAL},
      },
      baseDelayMs: 2400,
    },
    {
      model: 'gemini-3.1-flash-lite',
      config: {
        ...baseConfig,
        thinkingConfig: {thinkingLevel: ThinkingLevel.MINIMAL},
      },
      baseDelayMs: 4200,
    },
  );

  let lastErr: unknown;
  for (let i = 0; i < attempts.length; i++) {
    const attempt = attempts[i];
    if (i > 0) {
      const waitMs = extractRetryDelayMs(lastErr, attempt.baseDelayMs);
      await sleep(waitMs);
    }
    try {
      return await withGeminiSlot(() =>
        ai.models.generateContent({
          model: attempt.model,
          contents: params.contents as never,
          config: attempt.config as never,
        }),
      );
    } catch (err) {
      lastErr = err;
      if (isPrepaymentDepletedError(err) || !isRateLimitError(err)) {
        throw err;
      }
      if (attempt.model === 'gemini-4-hydrogen') {
        markModelRateLimited('gemini-4-hydrogen');
      }
    }
  }
  throw lastErr;
}

async function retryOnRateLimit<T>(fn: () => Promise<T>, delaysMs = [0, 1200, 2800]): Promise<T> {
  let lastErr: unknown;
  for (let i = 0; i < delaysMs.length; i++) {
    if (i > 0) {
      const waitMs = extractRetryDelayMs(lastErr, delaysMs[i]);
      await sleep(waitMs);
    }
    try {
      return await withGeminiSlot(fn);
    } catch (err) {
      lastErr = err;
      if (isPrepaymentDepletedError(err) || !isRateLimitError(err)) {
        throw err;
      }
    }
  }
  throw lastErr;
}

function parseGeminiApiMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  try {
    const jsonStart = raw.indexOf('{');
    if (jsonStart >= 0) {
      const parsed = JSON.parse(raw.slice(jsonStart)) as {error?: {message?: string}};
      if (parsed?.error?.message) return String(parsed.error.message);
    }
  } catch {
    // ignore JSON parse failure
  }
  return raw;
}

function mapErrorStatus(err: unknown): {status: number; message: string} {
  const rawMsg = err instanceof Error ? err.message : String(err);
  const apiMsg = parseGeminiApiMessage(err);
  if (rawMsg.includes('GEMINI_API_KEY is not configured')) {
    return {status: 503, message: rawMsg};
  }
  if (isPrepaymentDepletedError(err)) {
    return {
      status: 402,
      message:
        'Your AI Studio prepayment credits are depleted. Add credits or manage billing at https://ai.studio/projects, or switch to another API key in Settings > Secrets.',
    };
  }
  if (isSpendingCapError(err)) {
    return {
      status: 429,
      message:
        'Your Google Cloud / AI Studio project has reached its monthly spending cap (even if you have available credits). Increase or remove the spend cap at https://ai.studio/spend, or select another key in Settings > Secrets.',
    };
  }
  if (isRateLimitError(err)) {
    const lower = `${rawMsg} ${apiMsg}`.toLowerCase();
    const isQuotaOrFreeTier =
      lower.includes('free_tier') ||
      lower.includes('freetier') ||
      lower.includes('perday') ||
      lower.includes('per_day') ||
      lower.includes('limit: 0') ||
      lower.includes('plan and billing') ||
      lower.includes('quota exceeded');
    console.warn('[Gemini 429]', apiMsg.slice(0, 260));
    return {
      status: 429,
      message: isQuotaOrFreeTier
        ? 'The API key currently attached to this app has hit its quota limit (often a free-tier or unlinked project key). Open Settings > Secrets and select the API key from your billing-enabled Google Cloud project.'
        : 'Boli-Guru is receiving too many requests right now. Please wait a few seconds and try again — or verify your billing-enabled API key in Settings > Secrets.',
    };
  }
  if (rawMsg.includes('403') || rawMsg.includes('PERMISSION_DENIED') || rawMsg.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      message: 'Invalid or unauthorized Gemini API key. Check Settings > Secrets.',
    };
  }
  return {status: 500, message: apiMsg || 'Request failed.'};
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
      const body = (req.body || {}) as Record<string, unknown>;
      const {
        message = '',
        history = [],
        imageBase64 = null,
        mimeType = 'image/jpeg',
        childName = 'Aarav',
        languageName = 'Marathi',
        languageNative = 'मराठी',
      } = body;

      const filter = normalizeCurriculumFilter(body);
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
              `${h.role === 'student' ? String(childName) : 'Boli-Guru'}: ${String(h.text || '')}`,
            )
            .join('\n')
        : '';

      const systemInstruction = `You are Boli-Guru, a warm, joyful, patient primary-school teacher talking live with ${String(childName)}.

${buildCurriculumFilterBlock(filter)}

SPEAKING STYLE (DO NOT RECITE BOARD JARGON OUT LOUD):
- Apply the Class ${filter.classLevel} and ${filter.boardName} (${filter.boardAuthority}) filter silently on EVERY single turn to match textbook vocabulary, regional examples (${filter.boardState}), and syllabus depth.
- Avoid sounding formal or reciting board acronyms unnecessarily unless the student asks — speak like a loving Class ${filter.classLevel} school teacher talking naturally to a child.

STRICT ON-TOPIC & GRADE-BOUNDARY GUARDRAILS (NEVER WANDER OFF-TOPIC):
1. Always stay anchored to ${String(childName)}'s Class ${filter.classLevel} (${filter.boardAuthority}) primary school learning (poems, stories, nature, maths, language, EVS/science, good habits).
2. If ${String(childName)} asks an advanced or higher-grade question beyond Class ${filter.classLevel} (for example, Class 6–12 algebra, trigonometry, calculus, chemistry equations, board exams, complex physics, or adult topics):
   - NEVER teach advanced concepts or overwhelm the child.
   - Praise their curiosity warmly, gently say in simple ${String(languageName)} that we will learn that in a higher class later, and cheerfully bring them back to something fun from their Class ${filter.classLevel} lesson.
3. If ${String(childName)} wanders completely off-topic (e.g., movies, politics, random gossip, video games, or anything unrelated to school learning):
   - Do NOT follow the off-topic tangent. Acknowledge them kindly in a few words and gently steer the conversation right back to their Class ${filter.classLevel} poem, story, or school lesson.
4. Keep every reply strictly in simple, natural ${String(languageName)} (${String(languageNative)}), maximum 2–3 short spoken sentences (under 55 words total), with zero markdown symbols or bullet points (because it is read aloud live), and end with one simple, warm follow-up question.`;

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
        ? `${recentHistory ? `Recent conversation:\n${recentHistory}\n\n` : ''}${String(childName)} just showed you a photo of their Class ${filter.classLevel} (${filter.boardName} / ${filter.boardAuthority}) textbook page${cleanMessage ? ` and said: "${cleanMessage}"` : ''}. Warmly identify the poem, story, or lesson on the page, give a very short friendly explanation at Class ${filter.classLevel} level in ${String(languageName)} (${String(languageNative)}), and ask one fun question about what was in it.`
        : recentHistory
          ? `Recent conversation:\n${recentHistory}\n\n${String(childName)} (Class ${filter.classLevel}, ${filter.boardShort}) now says: "${cleanMessage}"\nRespond as Boli-Guru:`
          : `${String(childName)} (Class ${filter.classLevel}, ${filter.boardShort}) says: "${cleanMessage}"\nRespond as Boli-Guru:`;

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

      res.json({
        reply,
        appliedFilter: {
          classLevel: filter.classLevel,
          boardCode: filter.boardCode,
          boardShort: filter.boardShort,
        },
      });
    } catch (err) {
      const {status, message} = mapErrorStatus(err);
      res.status(status).json({error: message});
    }
  });

  // 2. Take a Textbook Photo — structured Explain / Story / Quiz + Voice-Over (matches TextbookCameraScreen.kt)
  app.post('/api/textbook', async (req: Request, res: Response) => {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const {
        topic = '',
        imageBase64 = null,
        mimeType = 'image/jpeg',
        childName = 'Aarav',
        languageName = 'Marathi',
        languageNative = 'मराठी',
        languageCode = 'mr',
      } = body;

      const filter = normalizeCurriculumFilter(body);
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
        text: `You are Boli-Guru, a warm primary school teacher for ${String(childName)}.
${buildCurriculumFilterBlock(filter)}
${imageBase64 ? 'Carefully inspect the uploaded textbook page image (poem, story, diagram, or lesson). If the image is completely unreadable or pitch black/extremely blurry so text/pictures cannot be seen at all, set imageReadable=false and write friendly guidance in guidanceIfUnreadable.' : 'No photo was uploaded; treat this as a readable topic request (imageReadable=true).'}
${cleanTopic ? `Chapter or topic hint: "${cleanTopic}".` : ''}
Respond strictly in clear, child-friendly ${String(languageName)} (${String(languageNative)}) without markdown bullets or asterisks (because it will be read aloud).
Return JSON matching the schema with:
- imageReadable (boolean)
- guidanceIfUnreadable (string, empty if readable)
- detectedTopic (short chapter/poem/story title)
- contentType ("POEM", "STORY", or "LESSON")
- detectedLanguageCode (2-3 letter ISO code like "${String(languageCode)}")
- spokenGreeting (1 warm welcoming sentence to ${String(childName)})
- howToSayIt (short rhythmic recitation cue or 2-line spoken guide on how to read/say this aloud)
- explanation (3-4 simple spoken sentences explaining the concept clearly for Class ${filter.classLevel} under ${filter.boardName})
- extractedTextSummary (concise 1-2 sentence summary of what is on the page)
- story (a fun 4-sentence relatable Indian story suitable for Class ${filter.classLevel} in ${filter.boardState} teaching this exact concept/poem/lesson)
- quizQuestions (array of 3 simple oral comprehension questions at Class ${filter.classLevel} level in ${String(languageName)}).`,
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
      const body = (req.body || {}) as Record<string, unknown>;
      const {
        question = '',
        answer = '',
        contextSummary = '',
        languageName = 'Marathi',
        languageNative = 'मराठी',
      } = body;

      const filter = normalizeCurriculumFilter(body);

      if (!String(question).trim() || !String(answer).trim()) {
        res.status(400).json({error: 'Question and student answer are required.'});
        return;
      }

      const ai = getAiClient();
      const response = await generateWithFallback(ai, {
        contents: `You are Boli-Guru, a kind primary school teacher.
${buildCurriculumFilterBlock(filter)}
Lesson context: "${String(contextSummary).slice(0, 500)}"
Question asked: "${String(question)}"
Child's spoken/typed answer: "${String(answer)}"
Evaluate kindly for a Class ${filter.classLevel} child under ${filter.boardName} (focus on concept understanding, not spelling). Reply strictly in simple ${String(languageName)} (${String(languageNative)}) without markdown.
Return JSON: result ("Great Job!" / "Almost There!" / "Good Try!"), feedback (1 warm encouraging sentence), gentleExplanation (1-2 simple Class ${filter.classLevel} sentences reinforcing the right answer).`,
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
      const body = (req.body || {}) as Record<string, unknown>;
      const {
        topic = '',
        languageName = 'Marathi',
        languageNative = 'मराठी',
      } = body;

      const filter = normalizeCurriculumFilter(body);
      const cleanTopic = String(topic).trim();
      if (!cleanTopic) {
        res.status(400).json({error: 'Topic is required.'});
        return;
      }

      const cacheKey = `${filter.classLevel}::${filter.boardCode}::${String(languageName)}::${cleanTopic.toLowerCase()}`;
      const studyInfo = await studyInfoCache.getOrCompute(cacheKey, async () => {
        const ai = getAiClient();
        const prompt = `${buildCurriculumFilterBlock(filter)}
Find accurate primary school educational study notes specifically for Class ${filter.classLevel} under ${filter.boardName} (${filter.boardAuthority}, ${filter.boardState}) about "${cleanTopic}".
Only include concepts and resources appropriate for Class ${filter.classLevel} and ${filter.boardAuthority} — do NOT pull high-school or different-board syllabus material.
Write a concise, kid-friendly 2-3 sentence study summary in simple ${String(languageName)} (${String(languageNative)}) without markdown symbols.`;

        let response;
        try {
          response = await generateWithFallback(ai, {
            contents: prompt,
            config: {
              tools: [{googleSearch: {}}],
            },
          });
        } catch (err) {
          // If Google Search grounding tool specifically hits a rate limit, fall back cleanly
          // to standard Gemini generation so study notes still load reliably.
          if (isRateLimitError(err)) {
            response = await generateWithFallback(ai, {
              contents: prompt,
            });
          } else {
            throw err;
          }
        }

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

        return {
          studySummary: (response.text || '').trim(),
          sources,
        };
      });

      res.json({studyInfo});
    } catch (err) {
      const {status, message} = mapErrorStatus(err);
      res.status(status).json({error: message});
    }
  });

  // 2d. My Textbooks — Discover Class 1-5 Board-synced textbooks & chapters (BoardTextbookRepository.kt)
  app.post('/api/textbook/discover', async (req: Request, res: Response) => {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const {
        languageCode = 'mr',
        languageName = 'Marathi',
        languageNative = 'मराठी',
      } = body;

      const filter = normalizeCurriculumFilter(body);
      const cacheKey = `${filter.classLevel}::${filter.boardCode}::${String(languageCode)}`;
      const chapters = await discoverCache.getOrCompute(cacheKey, async () => {
        const ai = getAiClient();
        const response = await generateWithFallback(ai, {
          contents: `${buildCurriculumFilterBlock(filter)}
List 5 authentic, well-known Class ${filter.classLevel} primary school textbook chapters/poems/stories strictly from ${filter.boardName} (${filter.boardAuthority}, ${filter.boardState}) suitable for a Class ${filter.classLevel} student learning in ${String(languageName)} (${String(languageNative)}).
Do NOT include chapters from other classes or other education boards.
Include a mix of Poem, Story, Science (EVS), and Maths chapters matching Class ${filter.classLevel}.
Write titles, summaries, and short 2-3 sentence teacher recitationText in ${String(languageName)} (${String(languageNative)}) (with English for English chapters). Avoid markdown formatting.`,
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
        return parsed.slice(0, 6).map((item, idx) => {
          const rawType = String(item.type || 'Lesson');
          const normalizedType =
            Array.from(validTypes).find((t) => t.toLowerCase() === rawType.toLowerCase()) || 'Lesson';
          return {
            id: `disc-${filter.boardCode}-${filter.classLevel}-${Date.now()}-${idx}`,
            title: String(item.title || `Chapter ${idx + 1}`),
            subject: String(item.subject || filter.boardAuthority),
            languageCode: String(languageCode),
            classLevel: filter.classLevel,
            boardCode: filter.boardCode,
            boardShort: filter.boardShort,
            type: normalizedType,
            summary: String(item.summary || ''),
            recitationText: String(item.recitationText || item.summary || ''),
            downloaded: false,
          };
        });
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
      const body = (req.body || {}) as Record<string, unknown>;
      const {
        subject = 'General',
        topic = 'Plants & Nature',
        difficulty = 'EASY',
        imageBase64 = null,
        mimeType = 'image/jpeg',
        languageName = 'Marathi',
        languageNative = 'मराठी',
      } = body;

      const filter = normalizeCurriculumFilter(body);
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
          ? `${buildCurriculumFilterBlock(filter)}
Read this Class ${filter.classLevel} (${filter.boardName} / ${filter.boardAuthority}) school textbook photo (story, poem, or lesson).
Create a fun 5-question ${cleanDifficulty}-difficulty multiple-choice quiz strictly at Class ${filter.classLevel} level based directly on the book page shown!
Also provide detectedTopic (short title), contentType ("POEM", "STORY", or "LESSON"), and storyOrPoemRecap (a short 2-3 sentence friendly recap).
Write every field strictly in clear, natural ${String(languageName)} (${String(languageNative)}). Each question must have 4 distinct options and a valid correctIndex (0..3). Avoid markdown formatting.`
          : `${buildCurriculumFilterBlock(filter)}
Create a fun 5-question ${cleanDifficulty}-difficulty multiple-choice quiz strictly for a Class ${filter.classLevel} student studying ${String(subject)} under ${filter.boardName} (${filter.boardAuthority}) on the topic "${cleanTopic}".
Keep all questions, vocabulary, and answers strictly within Class ${filter.classLevel} ${filter.boardAuthority} syllabus scope.
Also provide detectedTopic ("${cleanTopic}"), contentType ("LESSON"), and storyOrPoemRecap (a short 2-sentence kid-friendly recap of the topic).
Write every field strictly in clear, natural ${String(languageName)} (${String(languageNative)}). Each question must have 4 distinct options and a valid correctIndex (0..3). Avoid markdown formatting.`,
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
      const body = (req.body || {}) as Record<string, unknown>;
      const {
        childName = 'Aarav',
        stars = 12,
        sessionsCompleted = 3,
        recentTopics = [],
        parentLanguageName = 'Marathi',
        parentLanguageNative = 'मराठी',
      } = body;

      const filter = normalizeCurriculumFilter(body);
      const topicsLine =
        Array.isArray(recentTopics) && recentTopics.length > 0
          ? recentTopics.slice(0, 5).join(', ')
          : 'Stories, Poems, and Everyday Science';

      const cacheKey = `${String(childName)}::${filter.classLevel}::${filter.boardCode}::${String(stars)}::${String(sessionsCompleted)}::${String(parentLanguageName)}::${topicsLine}`;
      const report = await parentReportCache.getOrCompute(cacheKey, async () => {
        const ai = getAiClient();
        const response = await generateWithFallback(ai, {
          contents: `Write a warm, practical weekly learning report for the parent of ${String(childName)} (Class ${filter.classLevel}, ${filter.boardName} / ${filter.boardAuthority}).
Stats: ${String(sessionsCompleted)} sessions completed, ${String(stars)} stars earned. Recent topics: ${topicsLine}.
Write strictly in clear, respectful ${String(parentLanguageName)} (${String(parentLanguageNative)}) without markdown symbols (so it sounds natural when read aloud as audio).
Return JSON with:
- summary (2-3 encouraging spoken sentences summarizing Class ${filter.classLevel} progress under ${filter.boardShort})
- doingWellIn (1 concise phrase/sentence highlighting strengths)
- waysToHelpAtHome (1-2 simple practical home tips for a Class ${filter.classLevel} parent).`,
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
        return {
          summary: String(parsed.summary || ''),
          doingWellIn: String(parsed.doingWellIn || ''),
          waysToHelpAtHome: String(parsed.waysToHelpAtHome || ''),
        };
      });

      res.json({report});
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
      const base64Audio = await ttsAudioCache.getOrCompute(cacheKey, async () => {
        const ttsAi = getTtsClient();
        const response = await retryOnRateLimit(
          () =>
            ttsAi.models.generateContent({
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
            }),
          [0, 1200, 2600],
        );

        const audioData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        if (!audioData) {
          throw new Error('No audio data returned by TTS model.');
        }
        return audioData;
      });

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
      const response = await retryOnRateLimit(
        () =>
          ai.models.generateContent({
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
          }),
        [0, 1200, 2600],
      );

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
