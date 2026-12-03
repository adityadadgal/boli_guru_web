import 'dotenv/config';
import express, {Request, Response} from 'express';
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

function mapErrorStatus(err: unknown): {status: number; message: string} {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('GEMINI_API_KEY is not configured')) {
    return {status: 503, message: msg};
  }
  if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'API rate limit reached. Please wait a moment and try again.',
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
  app.use(express.json({limit: '15mb'}));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({status: 'ok', app: 'Boli-Guru'});
  });

  // 1. Talk Live with Boli-Guru — conversational Class 1-5 tutor
  app.post('/api/tutor', async (req: Request, res: Response) => {
    try {
      const {
        message = '',
        history = [],
        childName = 'Aarav',
        classLevel = 3,
        boardName = 'Maharashtra State Board',
        languageName = 'Marathi',
        languageNative = 'मराठी',
      } = req.body || {};

      const cleanMessage = String(message).trim();
      if (!cleanMessage) {
        res.status(400).json({error: 'Message is required.'});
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

      const systemInstruction = `You are Boli-Guru, a warm, joyful, patient primary-school teacher for ${childName} in Class ${classLevel} (${boardName}).
Always reply strictly in simple, child-friendly ${languageName} (${languageNative}) appropriate for a Class ${classLevel} student.
Keep your reply to 3 short, easy-to-speak sentences (under 65 words total), use everyday Indian examples, avoid markdown formatting or bullet symbols (because your reply will be read aloud as speech), and end with one gentle, encouraging follow-up question.`;

      const prompt = recentHistory
        ? `Recent conversation:\n${recentHistory}\n\n${childName} now says: "${cleanMessage}"\nRespond as Boli-Guru:`
        : `${childName} says: "${cleanMessage}"\nRespond as Boli-Guru:`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction,
          thinkingConfig: {thinkingLevel: ThinkingLevel.LOW},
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

  // 2. Take a Textbook Photo — multimodal vision explanation & voice-over script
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
${imageBase64 ? 'Carefully read the uploaded textbook page image (poem, story, diagram, or lesson).' : ''}
${cleanTopic ? `Chapter or topic hint: "${cleanTopic}".` : ''}
Explain this lesson clearly in simple ${languageName} (${languageNative}) in 4 short spoken sentences suitable for a Class ${classLevel} student. Do not use markdown asterisks or bullet points since it will be read aloud as a teacher voice-over. End with one fun check-in question for ${childName}.`,
      });

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {parts},
        config: {
          thinkingConfig: {thinkingLevel: ThinkingLevel.LOW},
        },
      });

      const explanation = (response.text || '').trim();
      if (!explanation) {
        throw new Error('Unable to generate textbook explanation.');
      }

      res.json({explanation});
    } catch (err) {
      const {status, message} = mapErrorStatus(err);
      res.status(status).json({error: message});
    }
  });

  // 3. Play a Quiz — Class, Board & Topic-synced structured JSON audio-visual quiz
  app.post('/api/quiz', async (req: Request, res: Response) => {
    try {
      const {
        topic = 'Plants & Nature',
        classLevel = 3,
        boardName = 'Maharashtra State Board',
        languageName = 'Marathi',
        languageNative = 'मराठी',
      } = req.body || {};

      const cleanTopic = String(topic).trim() || 'Plants & Nature';
      const ai = getAiClient();

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Create 4 fun, age-appropriate multiple-choice quiz questions for a Class ${classLevel} student studying under ${boardName} on the topic "${cleanTopic}".
Write every question, all 4 options, and the short 1-sentence explanation strictly in clear, natural ${languageName} (${languageNative}).
Each question must have exactly 4 distinct options and a valid correctIndex (0, 1, 2, or 3). Avoid markdown formatting.`,
        config: {
          thinkingConfig: {thinkingLevel: ThinkingLevel.LOW},
          responseMimeType: 'application/json',
          responseSchema: {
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
      });

      const raw = (response.text || '[]').trim();
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed) || parsed.length === 0) {
        throw new Error('Quiz generator returned no questions.');
      }

      const questions = parsed.slice(0, 4).map((q, i) => {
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

      res.json({questions});
    } catch (err) {
      const {status, message} = mapErrorStatus(err);
      res.status(status).json({error: message});
    }
  });

  // 4. Natural Indian-language Teacher Speech Synthesis (Gemini 3.8 Flash Lite TTS)
  app.post('/api/tts', async (req: Request, res: Response) => {
    try {
      const {text = '', languageName = 'Marathi'} = req.body || {};
      const cleanText = String(text).trim().slice(0, 900);
      if (!cleanText) {
        res.status(400).json({error: 'Text is required for speech.'});
        return;
      }

      const ai = getAiClient();
      const response = await ai.models.generateContent({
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

      res.json({audioBase64: base64Audio, mimeType: 'audio/wav'});
    } catch (err) {
      const {status, message} = mapErrorStatus(err);
      res.status(status).json({error: message});
    }
  });

  // 5. Fallback Microphone Audio Transcription (Gemini 3.5 Transcribe)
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
