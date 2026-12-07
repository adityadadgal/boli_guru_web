import 'dotenv/config';
import express from 'express';
import type {Request, Response} from 'express';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';
import {GoogleGenAI, ThinkingLevel, Type} from '@google/genai';
import {dispatchErrorReportEmail, isReportRateLimited} from './src/server/errorMailer.ts';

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

interface CanonicalBoardMeta {
  code: string;
  shortName: string;
  fullName: string;
  state: string;
  authority: string;
  portalHint: string;
}

const CANONICAL_INDIAN_BOARDS: Record<string, CanonicalBoardMeta> = {
  CBSE: {code: 'CBSE', shortName: 'CBSE', fullName: 'Central Board of Secondary Education (CBSE)', state: 'National (All India)', authority: 'NCERT', portalHint: 'ncert.nic.in / epathshala.nic.in / diksha.gov.in'},
  CISCE: {code: 'CISCE', shortName: 'ICSE / CISCE', fullName: 'Council for the Indian School Certificate Examinations (ICSE)', state: 'National (All India)', authority: 'CISCE Primary Curriculum', portalHint: 'cisce.org'},
  NIOS: {code: 'NIOS', shortName: 'NIOS', fullName: 'National Institute of Open Schooling (NIOS / OBE)', state: 'National (All India)', authority: 'NIOS Open Basic Education', portalHint: 'nios.ac.in'},
  IB: {code: 'IB', shortName: 'IB (PYP)', fullName: 'International Baccalaureate Primary Years Programme (IB PYP)', state: 'International (India)', authority: 'IB PYP', portalHint: 'ibo.org'},
  CAMBRIDGE: {code: 'CAMBRIDGE', shortName: 'Cambridge Primary', fullName: 'Cambridge Assessment International Education (IGCSE / Primary)', state: 'International (India)', authority: 'Cambridge Primary', portalHint: 'cambridgeinternational.org'},
  MSBSHSE: {code: 'MSBSHSE', shortName: 'Maharashtra State Board', fullName: 'Maharashtra State Board (MSBSHSE / Balbharati)', state: 'Maharashtra', authority: 'Balbharati / SCERT Maharashtra', portalHint: 'ebalbharati.in / cart.ebalbharati.in / diksha.gov.in'},
  BSEAP: {code: 'BSEAP', shortName: 'Andhra Pradesh Board', fullName: 'Andhra Pradesh State Board (BSEAP / SCERT AP)', state: 'Andhra Pradesh', authority: 'SCERT Andhra Pradesh', portalHint: 'scert.ap.gov.in / cse.ap.gov.in'},
  ARUNACHAL_SCERT: {code: 'ARUNACHAL_SCERT', shortName: 'Arunachal Pradesh Board', fullName: 'Directorate of School Education / SCERT Arunachal Pradesh', state: 'Arunachal Pradesh', authority: 'SCERT Arunachal Pradesh / NCERT', portalHint: 'ncert.nic.in / scertarunachal.org'},
  SEBA: {code: 'SEBA', shortName: 'Assam State Board (SEBA)', fullName: 'Board of Secondary Education, Assam (SEBA / SCERT Assam)', state: 'Assam', authority: 'SCERT Assam', portalHint: 'scert.assam.gov.in / diksha.gov.in'},
  BSEB: {code: 'BSEB', shortName: 'Bihar Board (BSEB)', fullName: 'Bihar School Examination Board (BSEB / BSTBPC)', state: 'Bihar', authority: 'SCERT Bihar / BSTBPC', portalHint: 'bstbpc.gov.in / scert.bihar.gov.in'},
  CGBSE: {code: 'CGBSE', shortName: 'Chhattisgarh Board (CGBSE)', fullName: 'Chhattisgarh Board of Secondary Education (CGBSE)', state: 'Chhattisgarh', authority: 'SCERT Chhattisgarh', portalHint: 'scert.cg.gov.in / tbc.cg.nic.in'},
  DBSE: {code: 'DBSE', shortName: 'Delhi Board (DBSE)', fullName: 'Delhi Board of School Education (DBSE)', state: 'Delhi (NCT)', authority: 'SCERT Delhi / NCERT', portalHint: 'scert.delhi.gov.in / ncert.nic.in'},
  GBSHSE: {code: 'GBSHSE', shortName: 'Goa Board (GBSHSE)', fullName: 'Goa Board of Secondary and Higher Secondary Education', state: 'Goa', authority: 'SCERT Goa', portalHint: 'scert.goa.gov.in'},
  GSEB: {code: 'GSEB', shortName: 'Gujarat Board (GSEB)', fullName: 'Gujarat Secondary and Higher Secondary Education Board (GSEB / GCERT)', state: 'Gujarat', authority: 'GCERT Gujarat', portalHint: 'gseb.org / gcert.gujarat.gov.in / gsstb.gujarat.gov.in'},
  HBSE: {code: 'HBSE', shortName: 'Haryana Board (HBSE)', fullName: 'Board of School Education Haryana (HBSE / BSEH)', state: 'Haryana', authority: 'SCERT Haryana', portalHint: 'scertharyana.gov.in / bseh.org.in'},
  HPBOSE: {code: 'HPBOSE', shortName: 'Himachal Board (HPBOSE)', fullName: 'Himachal Pradesh Board of School Education (HPBOSE)', state: 'Himachal Pradesh', authority: 'HPBOSE / SCERT Himachal', portalHint: 'hpbose.org / ncert.nic.in'},
  JKBOSE: {code: 'JKBOSE', shortName: 'Jammu & Kashmir (JKBOSE)', fullName: 'Jammu and Kashmir State Board of School Education (JKBOSE)', state: 'Jammu & Kashmir / Ladakh', authority: 'JKBOSE / SCERT J&K', portalHint: 'jkbose.nic.in / scertjk.online'},
  JAC: {code: 'JAC', shortName: 'Jharkhand Board (JAC)', fullName: 'Jharkhand Academic Council (JAC / JCERT)', state: 'Jharkhand', authority: 'JCERT Jharkhand', portalHint: 'jcert.jharkhand.gov.in'},
  KSEAB: {code: 'KSEAB', shortName: 'Karnataka Board (KSEAB)', fullName: 'Karnataka School Examination and Assessment Board (KSEAB / KTBS)', state: 'Karnataka', authority: 'KTBS / DSERT Karnataka', portalHint: 'ktbs.kar.nic.in / dsert.karnataka.gov.in'},
  KBPE: {code: 'KBPE', shortName: 'Kerala State Board (SCERT)', fullName: 'Kerala Board of Public Examinations (KBPE / SCERT Kerala)', state: 'Kerala', authority: 'SCERT Kerala', portalHint: 'scert.kerala.gov.in / samagra.kite.kerala.gov.in'},
  MPBSE: {code: 'MPBSE', shortName: 'Madhya Pradesh (MPBSE)', fullName: 'Madhya Pradesh Board of Secondary Education (MPBSE)', state: 'Madhya Pradesh', authority: 'SCERT Madhya Pradesh / Rajya Shiksha Kendra', portalHint: 'rskmp.in / mptbc.mp.gov.in'},
  BOSEM: {code: 'BOSEM', shortName: 'Manipur Board (BOSEM)', fullName: 'Board of Secondary Education, Manipur (BOSEM)', state: 'Manipur', authority: 'BOSEM / SCERT Manipur', portalHint: 'bosem.in / scertmanipur.nic.in'},
  MBOSE: {code: 'MBOSE', shortName: 'Meghalaya Board (MBOSE)', fullName: 'Meghalaya Board of School Education (MBOSE)', state: 'Meghalaya', authority: 'MBOSE / DERT Meghalaya', portalHint: 'mbose.in / megeducation.gov.in'},
  MBSE: {code: 'MBSE', shortName: 'Mizoram Board (MBSE)', fullName: 'Mizoram Board of School Education (MBSE)', state: 'Mizoram', authority: 'SCERT Mizoram', portalHint: 'mbse.edu.in / scert.mizoram.gov.in'},
  NBSE: {code: 'NBSE', shortName: 'Nagaland Board (NBSE)', fullName: 'Nagaland Board of School Education (NBSE)', state: 'Nagaland', authority: 'SCERT Nagaland', portalHint: 'nbsenl.edu.in / scert.nagaland.gov.in'},
  BSE_ODISHA: {code: 'BSE_ODISHA', shortName: 'Odisha Board (BSE Odisha)', fullName: 'Board of Secondary Education, Odisha (BSE Odisha / TE & SCERT)', state: 'Odisha', authority: 'SCERT Odisha', portalHint: 'scertodisha.nic.in / bseodisha.ac.in'},
  PSEB: {code: 'PSEB', shortName: 'Punjab Board (PSEB)', fullName: 'Punjab School Education Board (PSEB)', state: 'Punjab', authority: 'PSEB / SCERT Punjab', portalHint: 'pseb.ac.in / epunjabschool.gov.in'},
  RBSE: {code: 'RBSE', shortName: 'Rajasthan Board (RBSE)', fullName: 'Board of Secondary Education, Rajasthan (RBSE / BSER)', state: 'Rajasthan', authority: 'RSCERT Rajasthan', portalHint: 'rajeduboard.rajasthan.gov.in / rstb.rajasthan.gov.in'},
  SIKKIM_SCERT: {code: 'SIKKIM_SCERT', shortName: 'Sikkim State Board', fullName: 'Sikkim Board of School Education / SCERT Sikkim', state: 'Sikkim', authority: 'SCERT Sikkim / NCERT', portalHint: 'scertsikkim.nic.in / ncert.nic.in'},
  TNSCERT: {code: 'TNSCERT', shortName: 'Tamil Nadu Board (Samacheer)', fullName: 'Tamil Nadu State Board (TNSCERT / Samacheer Kalvi)', state: 'Tamil Nadu / Puducherry', authority: 'TNSCERT Samacheer Kalvi', portalHint: 'textbookcorp.tn.gov.in / tnschools.gov.in'},
  TSBSE: {code: 'TSBSE', shortName: 'Telangana Board (TSBSE)', fullName: 'Telangana State Board of Secondary Education (TSBSE / SCERT)', state: 'Telangana', authority: 'SCERT Telangana', portalHint: 'scert.telangana.gov.in'},
  TBSE: {code: 'TBSE', shortName: 'Tripura Board (TBSE)', fullName: 'Tripura Board of Secondary Education (TBSE / SCERT Tripura)', state: 'Tripura', authority: 'SCERT Tripura', portalHint: 'scerttripura.org / ncert.nic.in'},
  UPMSP: {code: 'UPMSP', shortName: 'UP Board (UPMSP)', fullName: 'Uttar Pradesh Madhyamik Shiksha Parishad (UPMSP / Basic Shiksha)', state: 'Uttar Pradesh', authority: 'SCERT Uttar Pradesh / Basic Shiksha Parishad', portalHint: 'basiceducation.up.gov.in / scertup.org / diksha.gov.in'},
  UBSE: {code: 'UBSE', shortName: 'Uttarakhand Board (UBSE)', fullName: 'Uttarakhand Board of School Education (UBSE)', state: 'Uttarakhand', authority: 'SCERT Uttarakhand', portalHint: 'scert.uk.gov.in / ubse.uk.gov.in'},
  WBBSE: {code: 'WBBSE', shortName: 'West Bengal Board (WBBSE)', fullName: 'West Bengal Board of Primary & Secondary Education (WBBPE / WBBSE)', state: 'West Bengal', authority: 'WBBPE / SCERT West Bengal', portalHint: 'banglarshiksha.gov.in / wbbpeonline.com'},
  UT_CBSE_SCERT: {code: 'UT_CBSE_SCERT', shortName: 'Union Territory Board (UT)', fullName: 'UT Education Board (Chandigarh / Andaman & Nicobar / Lakshadweep / DNH & DD)', state: 'Union Territories', authority: 'NCERT / UT SCERT', portalHint: 'ncert.nic.in / diksha.gov.in'},
};

interface CurriculumFilter {
  classLevel: number;
  boardCode: string;
  boardShort: string;
  boardName: string;
  boardAuthority: string;
  boardState: string;
  portalHint: string;
}

function normalizeCurriculumFilter(body: Record<string, unknown>): CurriculumFilter {
  const parsedClass = Number(body.classLevel);
  const classLevel = Number.isFinite(parsedClass)
    ? Math.min(5, Math.max(1, Math.round(parsedClass)))
    : 3;
  const rawCode = String(body.boardCode || '').trim().toUpperCase().slice(0, 24);
  const canonical = CANONICAL_INDIAN_BOARDS[rawCode];
  if (canonical) {
    return {
      classLevel,
      boardCode: canonical.code,
      boardShort: canonical.shortName,
      boardName: canonical.fullName,
      boardAuthority: canonical.authority,
      boardState: canonical.state,
      portalHint: canonical.portalHint,
    };
  }
  // Fallback if custom/unlisted board metadata was sent
  const fallback = CANONICAL_INDIAN_BOARDS.CBSE;
  const boardCode = rawCode || fallback.code;
  const boardName = String(body.boardName || fallback.fullName).trim().slice(0, 120) || fallback.fullName;
  const boardShort =
    String(body.boardShort || boardName.split('(')[0] || boardName).trim().slice(0, 60) || fallback.shortName;
  const boardAuthority = String(body.boardAuthority || fallback.authority).trim().slice(0, 80) || boardShort;
  const boardState = String(body.boardState || fallback.state).trim().slice(0, 60) || fallback.state;
  return {
    classLevel,
    boardCode,
    boardShort,
    boardName,
    boardAuthority,
    boardState,
    portalHint: fallback.portalHint,
  };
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
const discoverCache = createTtlCache<{
  chapters: Array<Record<string, unknown>>;
  sources: Array<{title: string; url: string}>;
  syncedFromGoogle: boolean;
}>(60, 20 * 60 * 1000);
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

function mapErrorStatus(err: unknown): {
  status: number;
  technicalMessage: string;
  friendlyMessage: string;
} {
  const rawMsg = err instanceof Error ? err.message : String(err);
  const apiMsg = parseGeminiApiMessage(err);
  const technicalMessage = apiMsg && apiMsg !== rawMsg ? `${apiMsg} | raw: ${rawMsg}` : rawMsg;

  if (rawMsg.includes('GEMINI_API_KEY is not configured')) {
    return {
      status: 503,
      technicalMessage,
      friendlyMessage: 'Boli-Guru is getting ready right now. Please try again in a moment.',
    };
  }
  if (isPrepaymentDepletedError(err)) {
    return {
      status: 402,
      technicalMessage,
      friendlyMessage: 'Boli-Guru is taking a short break right now. Please try again shortly.',
    };
  }
  if (isSpendingCapError(err)) {
    return {
      status: 429,
      technicalMessage,
      friendlyMessage: 'Boli-Guru is busy helping students right now. Please try again in a little while.',
    };
  }
  if (isRateLimitError(err)) {
    return {
      status: 429,
      technicalMessage,
      friendlyMessage: 'Boli-Guru is receiving many questions right now. Please wait a few seconds and try again.',
    };
  }
  if (rawMsg.includes('403') || rawMsg.includes('PERMISSION_DENIED') || rawMsg.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      technicalMessage,
      friendlyMessage: 'Boli-Guru could not connect right now. Please try again in a moment.',
    };
  }
  return {
    status: 500,
    technicalMessage: technicalMessage || 'Internal server error',
    friendlyMessage: 'Something did not work right now. Please try again in a moment.',
  };
}

function handleRouteError(
  req: Request,
  res: Response,
  err: unknown,
  routeName: string,
  defaultFriendlyMessage?: string,
) {
  const {status, technicalMessage, friendlyMessage} = mapErrorStatus(err);
  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const clientIp =
    String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '')
      .split(',')[0]
      .trim();

  void dispatchErrorReportEmail({
    source: `server:${routeName}`,
    endpoint: req.originalUrl || routeName,
    httpStatus: status,
    technicalMessage,
    stack: err instanceof Error ? err.stack : undefined,
    username: String(body.childName || body.studentName || body.username || 'Unknown Student'),
    userEmail: String(body.userEmail || ''),
    userId: String(body.userId || ''),
    classLevel: body.classLevel !== undefined ? String(body.classLevel) : undefined,
    boardCode: String(body.boardCode || ''),
    boardName: String(body.boardName || body.boardShort || ''),
    languageName: String(body.languageName || body.parentLanguageName || ''),
    languageCode: String(body.languageCode || ''),
    userAgent: String(req.headers['user-agent'] || ''),
    clientIp,
  });

  // Never send raw technical details to the student — return only a clean default message
  res.status(status).json({error: defaultFriendlyMessage || friendlyMessage});
}

async function startServer() {
  const app = express();
  app.use(express.json({limit: '18mb'}));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({status: 'ok', app: 'Boli-Guru'});
  });

  // Client-side error telemetry -> emailed to developer (adityadadgal71@gmail.com)
  app.post('/api/report-error', (req: Request, res: Response) => {
    try {
      const clientIp =
        String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '')
          .split(',')[0]
          .trim();
      if (isReportRateLimited(clientIp)) {
        res.status(202).json({received: true});
        return;
      }
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
        string,
        unknown
      >;
      const technicalMessage = String(body.technicalMessage || '').trim();
      if (!technicalMessage) {
        res.status(200).json({received: false});
        return;
      }
      void dispatchErrorReportEmail({
        source: String(body.source || 'client'),
        technicalMessage,
        stack: typeof body.stack === 'string' ? body.stack : undefined,
        username: typeof body.username === 'string' ? body.username : undefined,
        userEmail: typeof body.userEmail === 'string' ? body.userEmail : undefined,
        userId: typeof body.userId === 'string' ? body.userId : undefined,
        classLevel:
          typeof body.classLevel === 'number' || typeof body.classLevel === 'string'
            ? body.classLevel
            : undefined,
        boardCode: typeof body.boardCode === 'string' ? body.boardCode : undefined,
        boardName: typeof body.boardName === 'string' ? body.boardName : undefined,
        languageName: typeof body.languageName === 'string' ? body.languageName : undefined,
        languageCode: typeof body.languageCode === 'string' ? body.languageCode : undefined,
        screen: typeof body.screen === 'string' ? body.screen : undefined,
        url: typeof body.url === 'string' ? body.url : undefined,
        userAgent:
          typeof body.userAgent === 'string'
            ? body.userAgent
            : String(req.headers['user-agent'] || ''),
        clientIp,
        extra:
          body.extra && typeof body.extra === 'object' && !Array.isArray(body.extra)
            ? (body.extra as Record<string, unknown>)
            : undefined,
      });
      res.status(200).json({received: true});
    } catch {
      res.status(200).json({received: false});
    }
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
      handleRouteError(
        req,
        res,
        err,
        '/api/tutor',
        'Boli-Guru could not reply right now. Please try speaking or sending again.',
      );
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
- quizQuestions (array of 3 simple oral comprehension questions at Class ${filter.classLevel} level in ${String(languageName)})
- curriculumMatchNote (1 short friendly sentence confirming how this aligns with Class ${filter.classLevel} ${filter.boardShort} / ${filter.boardAuthority}, or gently noting if the uploaded page appears to be from a different grade while still explaining it clearly at Class ${filter.classLevel} level).`,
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
              curriculumMatchNote: {type: Type.STRING},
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
              'curriculumMatchNote',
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
          curriculumMatchNote: String(parsed.curriculumMatchNote || ''),
          appliedFilter: {
            classLevel: filter.classLevel,
            boardCode: filter.boardCode,
            boardShort: filter.boardShort,
            boardAuthority: filter.boardAuthority,
            languageCode: String(languageCode),
          },
        },
      });
    } catch (err) {
      handleRouteError(
        req,
        res,
        err,
        '/api/textbook',
        'We could not read this textbook page right now. Please try again in a moment.',
      );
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
      handleRouteError(
        req,
        res,
        err,
        '/api/textbook/evaluate',
        'We could not check your answer right now. Please try again.',
      );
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
      handleRouteError(
        req,
        res,
        err,
        '/api/textbook/study-info',
        'Extra study notes are unavailable right now. Please try again later.',
      );
    }
  });

  // 2d. My Textbooks — Discover & auto-download Class 1-5 Board + Language textbooks via Google Search grounding
  app.post('/api/textbook/discover', async (req: Request, res: Response) => {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const {
        languageCode = 'mr',
        languageName = 'Marathi',
        languageNative = 'मराठी',
      } = body;

      const filter = normalizeCurriculumFilter(body);
      const cleanLangCode = String(languageCode).trim().toLowerCase().slice(0, 12) || 'mr';
      const cacheKey = `${filter.classLevel}::${filter.boardCode}::${cleanLangCode}`;

      const discovered = await discoverCache.getOrCompute(cacheKey, async () => {
        const ai = getAiClient();
        const searchPrompt = `${buildCurriculumFilterBlock(filter)}

Use Google Search to find the REAL, official required school textbooks and key chapters/poems/stories for:
- Class: Class ${filter.classLevel}
- Education Board: ${filter.boardName} (${filter.boardAuthority}, ${filter.boardState})
- Medium / Learning Language: ${String(languageName)} (${String(languageNative)})
- Official portals to check if available: ${filter.portalHint}

Find 6 authentic required textbooks/chapters covering the core Class ${filter.classLevel} subjects for ${filter.boardShort} in ${String(languageName)} medium (e.g., ${String(languageName)} Language textbook poem/story, Mathematics textbook chapter, EVS / Science textbook chapter, English reader chapter if part of syllabus, and Moral/Heritage story).
Do NOT include chapters from other classes or other education boards.

Return ONLY a valid JSON array (no extra prose before or after) where each item has:
- "bookTitle": official Class ${filter.classLevel} ${filter.boardShort} textbook name (e.g. "Balbharati Class 3", "NCERT Rimjhim Class 3", "Samacheer Kalvi Term 1", etc.)
- "title": chapter, poem, or lesson title in ${String(languageName)} (${String(languageNative)})
- "subject": subject name
- "type": one of "Poem", "Story", "Lesson", "Science", "Maths"
- "summary": 2-sentence kid-friendly Class ${filter.classLevel} summary in ${String(languageName)} (${String(languageNative)})
- "recitationText": 3-4 warm spoken teacher sentences teaching this chapter aloud in ${String(languageName)} (${String(languageNative)}) without markdown symbols.`;

        let groundedResponse;
        let syncedFromGoogle = true;
        try {
          groundedResponse = await generateWithFallback(ai, {
            contents: searchPrompt,
            config: {
              tools: [{googleSearch: {}}],
            },
          });
        } catch (err) {
          // If Google Search grounding tool hits a transient rate limit, fall back cleanly so books still download
          if (isRateLimitError(err)) {
            syncedFromGoogle = false;
            groundedResponse = await generateWithFallback(ai, {
              contents: searchPrompt,
              config: {
                responseMimeType: 'application/json',
              },
            });
          } else {
            throw err;
          }
        }

        const chunks = groundedResponse.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
        const sources: Array<{title: string; url: string}> = [];
        const seenUrls = new Set<string>();
        for (const ch of chunks) {
          const uri = ch?.web?.uri;
          const title = ch?.web?.title;
          if (uri && !seenUrls.has(uri)) {
            seenUrls.add(uri);
            sources.push({title: title || `${filter.boardShort} Class ${filter.classLevel} Textbook`, url: uri});
            if (sources.length >= 6) break;
          }
        }

        const rawText = (groundedResponse.text || '').trim();
        let parsed: unknown = null;

        const tryParseJsonArray = (input: string): Array<Record<string, unknown>> | null => {
          const cleaned = input.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim();
          const start = cleaned.indexOf('[');
          const end = cleaned.lastIndexOf(']');
          if (start === -1 || end === -1 || end <= start) return null;
          try {
            const candidate = JSON.parse(cleaned.slice(start, end + 1));
            return Array.isArray(candidate) && candidate.length > 0 ? candidate : null;
          } catch {
            return null;
          }
        };

        parsed = tryParseJsonArray(rawText);

        // If Google Search returned grounded prose instead of raw JSON, structure it cleanly with schema enforcement
        if (!parsed) {
          const structuredResp = await generateWithFallback(ai, {
            contents: `Convert the following Google-verified Class ${filter.classLevel} ${filter.boardName} (${filter.boardAuthority}) ${String(languageName)} textbook information into a JSON array of 6 chapters strictly matching Class ${filter.classLevel}, ${filter.boardName}, and ${String(languageName)} (${String(languageNative)}). Avoid markdown formatting.\n\nSource notes:\n${rawText.slice(0, 6000)}`,
            config: {
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    bookTitle: {type: Type.STRING},
                    title: {type: Type.STRING},
                    subject: {type: Type.STRING},
                    type: {type: Type.STRING},
                    summary: {type: Type.STRING},
                    recitationText: {type: Type.STRING},
                  },
                  required: ['bookTitle', 'title', 'subject', 'type', 'summary', 'recitationText'],
                },
              },
            },
          });
          parsed = JSON.parse((structuredResp.text || '[]').trim());
        }

        if (!Array.isArray(parsed) || parsed.length === 0) {
          throw new Error('Could not discover textbooks for this Class, Board, and Language.');
        }

        const validTypes = new Set(['Poem', 'Story', 'Lesson', 'Science', 'Maths']);
        const savedAt = Date.now();
        const chapters = parsed.slice(0, 6).map((item: Record<string, unknown>, idx: number) => {
          const rawType = String(item.type || 'Lesson');
          const normalizedType =
            Array.from(validTypes).find((t) => t.toLowerCase() === rawType.toLowerCase()) || 'Lesson';
          const matchedSource = sources[idx % Math.max(1, sources.length)];
          return {
            id: `google-${filter.boardCode}-${filter.classLevel}-${cleanLangCode}-${idx + 1}`,
            bookTitle: String(item.bookTitle || `${filter.boardAuthority} Class ${filter.classLevel}`).slice(0, 120),
            title: String(item.title || `Chapter ${idx + 1}`).slice(0, 140),
            subject: String(item.subject || filter.boardAuthority).slice(0, 80),
            languageCode: cleanLangCode,
            classLevel: filter.classLevel,
            boardCode: filter.boardCode,
            boardShort: filter.boardShort,
            type: normalizedType,
            summary: String(item.summary || ''),
            recitationText: String(item.recitationText || item.summary || ''),
            downloaded: true,
            syncedFromGoogle: syncedFromGoogle,
            sourceUrl: matchedSource?.url,
            sourceTitle: matchedSource?.title,
            savedAt,
          };
        });

        return {chapters, sources, syncedFromGoogle};
      });

      res.json({
        chapters: discovered.chapters,
        sources: discovered.sources,
        syncedFromGoogle: discovered.syncedFromGoogle,
        appliedFilter: {
          classLevel: filter.classLevel,
          boardCode: filter.boardCode,
          boardShort: filter.boardShort,
          boardAuthority: filter.boardAuthority,
          languageCode: cleanLangCode,
        },
      });
    } catch (err) {
      handleRouteError(
        req,
        res,
        err,
        '/api/textbook/discover',
        'Could not update textbooks right now. Your saved chapters are still ready.',
      );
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
      handleRouteError(
        req,
        res,
        err,
        '/api/quiz',
        'Could not start the quiz right now. Please try again in a moment.',
      );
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
      handleRouteError(
        req,
        res,
        err,
        '/api/parent-report',
        'Could not refresh the weekly report right now. Please try again shortly.',
      );
    }
  });

  // 5. Natural Indian-language Teacher Speech Synthesis (Gemini 3.8 Flash Lite TTS on v1beta)
  // Dedicated authentic Indian voice & accent profiles for Indian English (en-IN) and all 22 Scheduled Indian languages
  const resolveIndianTtsVoiceProfile = (rawLangCode: string, rawLangName: string) => {
    const normCode = rawLangCode.trim().toLowerCase().replace(/_/g, '-');
    const prefix = normCode.split('-')[0];
    const lowerName = rawLangName.trim().toLowerCase();
    const key =
      prefix ||
      (lowerName.includes('english')
        ? 'en'
        : lowerName.includes('hindi')
          ? 'hi'
          : lowerName.includes('marathi')
            ? 'mr'
            : lowerName.includes('tamil')
              ? 'ta'
              : lowerName.includes('telugu')
                ? 'te'
                : lowerName.includes('bengali') || lowerName.includes('bangla')
                  ? 'bn'
                  : lowerName.includes('gujarati')
                    ? 'gu'
                    : lowerName.includes('kannada')
                      ? 'kn'
                      : lowerName.includes('malayalam')
                        ? 'ml'
                        : lowerName.includes('punjabi')
                          ? 'pa'
                          : lowerName.includes('odia') || lowerName.includes('oriya')
                            ? 'or'
                            : lowerName.includes('urdu')
                              ? 'ur'
                              : lowerName.includes('assamese')
                                ? 'as'
                                : lowerName.includes('nepali')
                                  ? 'ne'
                                  : lowerName.includes('sanskrit')
                                    ? 'sa'
                                    : 'mr');

    const profiles: Record<
      string,
      {code: string; ttsLanguageCode?: string; voiceName: string; style: string}
    > = {
      en: {
        code: 'en-IN',
        ttsLanguageCode: 'en-IN',
        voiceName: 'Kore',
        style:
          'Warm, cheerful female Indian primary school teacher from India speaking natural, authentic Indian English (en-IN) with clear Indian pronunciation, Indian syllable rhythm, and gentle warmth for young children. Strictly Indian English accent—never American or British accent.',
      },
      mr: {
        code: 'mr-IN',
        ttsLanguageCode: 'mr-IN',
        voiceName: 'Kore',
        style:
          'Warm, affectionate female Marathi primary school teacher from Maharashtra speaking pure, fluent Marathi (मराठी) with authentic Maharashtra pronunciation, clear retroflex consonants, and joyful classroom intonation.',
      },
      hi: {
        code: 'hi-IN',
        ttsLanguageCode: 'hi-IN',
        voiceName: 'Kore',
        style:
          'Warm, loving female Hindi primary school teacher from India speaking clear, natural standard Hindi (हिन्दी) with authentic Indian pronunciation and cheerful storytelling warmth.',
      },
      bn: {
        code: 'bn-IN',
        ttsLanguageCode: 'bn-IN',
        voiceName: 'Kore',
        style:
          'Warm, affectionate female Bengali primary school teacher from West Bengal speaking natural Indian Bengali (বাংলা) with authentic Kolkata pronunciation and gentle pacing.',
      },
      ta: {
        code: 'ta-IN',
        ttsLanguageCode: 'ta-IN',
        voiceName: 'Kore',
        style:
          'Warm, cheerful female Tamil primary school teacher from Tamil Nadu speaking clear, authentic Indian Tamil (தமிழ்) with natural pronunciation and friendly classroom tone.',
      },
      te: {
        code: 'te-IN',
        ttsLanguageCode: 'te-IN',
        voiceName: 'Kore',
        style:
          'Warm, cheerful female Telugu primary school teacher from Andhra Pradesh and Telangana speaking natural, melodic Indian Telugu (తెలుగు) with authentic pronunciation.',
      },
      gu: {
        code: 'gu-IN',
        ttsLanguageCode: 'gu-IN',
        voiceName: 'Kore',
        style:
          'Warm, cheerful female Gujarati primary school teacher from Gujarat speaking fluent, natural Indian Gujarati (ગુજરાતી) with authentic pronunciation.',
      },
      kn: {
        code: 'kn-IN',
        ttsLanguageCode: 'kn-IN',
        voiceName: 'Kore',
        style:
          'Warm, clear female Kannada primary school teacher from Karnataka speaking natural Indian Kannada (ಕನ್ನಡ) with authentic Bengaluru/Karnataka pronunciation.',
      },
      ml: {
        code: 'ml-IN',
        ttsLanguageCode: 'ml-IN',
        voiceName: 'Kore',
        style:
          'Warm, gentle female Malayalam primary school teacher from Kerala speaking clear, natural Indian Malayalam (മലയാളം) with authentic Kerala pronunciation.',
      },
      pa: {
        code: 'pa-IN',
        ttsLanguageCode: 'pa-IN',
        voiceName: 'Kore',
        style:
          'Warm, joyful female Punjabi primary school teacher from Punjab, India speaking natural Gurmukhi Punjabi (ਪੰਜਾਬੀ) with authentic Indian Punjabi pronunciation.',
      },
      or: {
        code: 'or-IN',
        ttsLanguageCode: 'or-IN',
        voiceName: 'Kore',
        style:
          'Warm, clear female Odia primary school teacher from Odisha speaking natural Indian Odia (ଓଡ଼ିଆ) with authentic Odisha pronunciation.',
      },
      ur: {
        code: 'ur-IN',
        ttsLanguageCode: 'ur-IN',
        voiceName: 'Kore',
        style:
          'Warm, polite female Urdu primary school teacher from India speaking clear, natural Indian Urdu (اردو) with authentic Hindustani Indian pronunciation.',
      },
      as: {
        code: 'as-IN',
        ttsLanguageCode: 'as-IN',
        voiceName: 'Kore',
        style:
          'Warm, gentle female Assamese primary school teacher from Assam speaking natural Indian Assamese (অসমীয়া) with authentic Assam pronunciation.',
      },
      ne: {
        code: 'ne-IN',
        ttsLanguageCode: 'ne-IN',
        voiceName: 'Kore',
        style:
          'Warm, clear female Nepali primary school teacher from India speaking natural Nepali (नेपाली) with authentic pronunciation.',
      },
      sa: {
        code: 'sa-IN',
        ttsLanguageCode: 'hi-IN',
        voiceName: 'Kore',
        style:
          'Warm, clear female Indian primary school teacher reciting Sanskrit (संस्कृतम्) with authentic traditional Indian Devanagari pronunciation and crisp vowel clarity.',
      },
      kok: {
        code: 'kok-IN',
        ttsLanguageCode: 'mr-IN',
        voiceName: 'Kore',
        style:
          'Warm, friendly female Konkani primary school teacher from Goa and Konkan speaking natural Konkani (कोंकणी) with authentic Indian pronunciation.',
      },
      mai: {
        code: 'mai-IN',
        ttsLanguageCode: 'hi-IN',
        voiceName: 'Kore',
        style:
          'Warm, affectionate female Maithili primary school teacher from Bihar speaking natural Maithili (मैथिली) with authentic Indian pronunciation.',
      },
      sd: {
        code: 'sd-IN',
        ttsLanguageCode: 'hi-IN',
        voiceName: 'Kore',
        style:
          'Warm, friendly female Sindhi primary school teacher from India speaking natural Indian Sindhi with authentic pronunciation.',
      },
      doi: {
        code: 'doi-IN',
        ttsLanguageCode: 'hi-IN',
        voiceName: 'Kore',
        style:
          'Warm, cheerful female Dogri primary school teacher from Jammu, India speaking natural Dogri (डोगरी) with authentic Indian pronunciation.',
      },
      brx: {
        code: 'brx-IN',
        ttsLanguageCode: 'hi-IN',
        voiceName: 'Kore',
        style:
          'Warm, gentle female Bodo primary school teacher from Assam, India speaking natural Bodo (बड़ो) with authentic Indian pronunciation.',
      },
      ks: {
        code: 'ks-IN',
        ttsLanguageCode: 'hi-IN',
        voiceName: 'Kore',
        style:
          'Warm, gentle female Kashmiri primary school teacher from Kashmir, India speaking natural Kashmiri with authentic Indian pronunciation.',
      },
      mni: {
        code: 'mni-IN',
        ttsLanguageCode: 'bn-IN',
        voiceName: 'Kore',
        style:
          'Warm, gentle female Manipuri primary school teacher from Manipur, India speaking natural Manipuri (Meiteilon) with authentic Indian pronunciation.',
      },
      sat: {
        code: 'sat-IN',
        ttsLanguageCode: 'hi-IN',
        voiceName: 'Kore',
        style:
          'Warm, friendly female Santali primary school teacher from India speaking natural Santali with authentic Indian pronunciation.',
      },
    };

    return (
      profiles[key] || {
        code: normCode || 'en-IN',
        ttsLanguageCode: 'en-IN',
        voiceName: 'Kore',
        style: `Warm, cheerful female Indian primary school teacher from India speaking naturally in authentic Indian ${rawLangName || 'English (en-IN)'} with clear Indian pronunciation.`,
      }
    );
  };

  app.post('/api/tts', async (req: Request, res: Response) => {
    try {
      const {
        text = '',
        languageCode = '',
        languageName = 'Marathi',
      } = (req.body || {}) as {
        text?: string;
        languageCode?: string;
        languageName?: string;
      };
      const cleanText = String(text).trim().slice(0, 900);
      if (!cleanText) {
        res.status(400).json({error: 'Text is required for speech.'});
        return;
      }

      const voiceProfile = resolveIndianTtsVoiceProfile(String(languageCode), String(languageName));
      const cacheKey = `v3-in::${voiceProfile.code}::${cleanText}`;

      const base64Audio = await ttsAudioCache.getOrCompute(cacheKey, async () => {
        const ttsAi = getTtsClient();
        const synthesize = (includeLangCode: boolean) =>
          withGeminiSlot(() =>
            ttsAi.models.generateContent({
              model: 'gemini-3.8-flash-lite-tts',
              contents: [
                {
                  role: 'user',
                  parts: [
                    {
                      text: cleanText,
                      speechMetadata: {
                        style: voiceProfile.style,
                      },
                    },
                  ],
                },
              ],
              config: {
                responseModalities: ['AUDIO'],
                speechConfig: {
                  ...(includeLangCode && voiceProfile.ttsLanguageCode
                    ? {languageCode: voiceProfile.ttsLanguageCode}
                    : {}),
                  voiceConfig: {
                    prebuiltVoiceConfig: {voiceName: voiceProfile.voiceName},
                  },
                },
              },
            }),
          );

        let response;
        try {
          response = await retryOnRateLimit(() => synthesize(true), [0, 1200, 2600]);
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          const isUnsupportedLangArg =
            msg.includes('INVALID_ARGUMENT') || msg.includes('400') || msg.toLowerCase().includes('language');
          if (voiceProfile.ttsLanguageCode && isUnsupportedLangArg) {
            response = await retryOnRateLimit(() => synthesize(false), [0, 1200, 2600]);
          } else {
            throw err;
          }
        }

        const audioData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        if (!audioData) {
          throw new Error('No audio data returned by TTS model.');
        }
        return audioData;
      });

      res.json({
        audioBase64: base64Audio,
        mimeType: 'audio/wav',
        voiceLocale: voiceProfile.code,
      });
    } catch (err) {
      handleRouteError(
        req,
        res,
        err,
        '/api/tts',
        'Voice playback is taking a moment. Please try again.',
      );
    }
  });

  // 6. Fallback Microphone Audio Transcription (Gemini 3.5 Transcribe on v1beta + Multimodal Fallback)
  app.post('/api/transcribe', async (req: Request, res: Response) => {
    try {
      const {
        audioBase64 = '',
        mimeType = 'audio/webm',
        languageName = 'Marathi',
        languageCode = '',
      } = (req.body || {}) as {
        audioBase64?: string;
        mimeType?: string;
        languageName?: string;
        languageCode?: string;
      };
      if (!audioBase64) {
        res.status(400).json({error: 'Audio recording is required.'});
        return;
      }

      // Strip codec parameters (e.g. "audio/mp4;codecs=mp4a.40.2" -> "audio/mp4") and normalize aliases
      const rawMime = String(mimeType || 'audio/webm').split(';')[0].trim().toLowerCase();
      const normalizedMime =
        rawMime === 'audio/m4a' || rawMime === 'audio/x-m4a' || rawMime === 'video/mp4'
          ? 'audio/mp4'
          : rawMime === 'audio/x-wav' || rawMime === 'audio/wave'
            ? 'audio/wav'
            : rawMime === 'audio/mpeg3' || rawMime === 'audio/x-mpeg-3'
              ? 'audio/mp3'
              : rawMime || 'audio/webm';

      const cleanLangName = String(languageName || 'English (India)').trim().slice(0, 80);
      const cleanLangCode = String(languageCode || '').trim().slice(0, 24);
      const langHint = cleanLangCode ? `${cleanLangName} (${cleanLangCode})` : cleanLangName;

      const audioPart = {
        inlineData: {
          mimeType: normalizedMime,
          data: String(audioBase64),
        },
      };
      const promptPart = {
        text: `Transcribe what the Indian student spoke accurately in ${langHint}. Use the natural script for ${cleanLangName} (or English if the student spoke in English). Return ONLY the spoken words without any extra commentary or quotation marks.`,
      };

      let transcript = '';
      try {
        // gemini-3.5-transcribe is served on v1beta (not v1)
        const betaAi = getTtsClient();
        const primaryResponse = await retryOnRateLimit(
          () =>
            withGeminiSlot(() =>
              betaAi.models.generateContent({
                model: 'gemini-3.5-transcribe',
                contents: {
                  parts: [audioPart, promptPart],
                },
              }),
            ),
          [0, 1000, 2200],
        );
        transcript = (primaryResponse.text || '').trim();
      } catch (primaryErr) {
        if (isPrepaymentDepletedError(primaryErr) || isSpendingCapError(primaryErr)) {
          throw primaryErr;
        }
        // Fall back seamlessly to standard multimodal Gemini models on v1
        transcript = '';
      }

      if (!transcript) {
        const ai = getAiClient();
        const fallbackResponse = await generateWithFallback(ai, {
          contents: {
            parts: [audioPart, promptPart],
          },
        });
        transcript = (fallbackResponse.text || '').trim();
      }

      res.json({transcript});
    } catch (err) {
      handleRouteError(
        req,
        res,
        err,
        '/api/transcribe',
        'We could not catch your voice clearly. Tap the mic to try again or type below.',
      );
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
