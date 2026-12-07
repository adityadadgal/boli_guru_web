/**
 * Cross-browser media, audio, and photo compatibility utilities
 * for Safari (iOS/macOS), Chrome (Desktop/Android/iOS), Firefox, Edge, and WebViews.
 */

/** Minimal 44-byte silent PCM WAV data URI used to unlock iOS/Safari HTMLAudioElement on first gesture. */
export const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

/**
 * Languages reliably supported by Chromium's native Web SpeechRecognition engine.
 * All other Indian languages route directly to server-side Gemini transcription so Chrome never
 * silently returns English gibberish or throws language-not-supported.
 */
const CHROME_RELIABLE_STT_PREFIXES = new Set([
  'en',
  'hi',
  'mr',
  'bn',
  'ta',
  'te',
  'gu',
  'kn',
  'ml',
  'pa',
  'ur',
  'ne',
]);

/**
 * Detects Safari (macOS/iOS/iPadOS) and all iOS WebKit browsers (including Chrome/Firefox/Edge on iOS).
 * On WebKit/iOS, Apple's webkitSpeechRecognition is unreliable for Indian languages and hands-free turns,
 * so we route voice capture directly through our universal MediaRecorder/WAV + Gemini transcription pipeline.
 */
export function isSafariOrIosWebKit(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIOS =
    /iP(ad|hone|od)/i.test(ua) ||
    (navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1);
  const isSafari =
    /Safari/i.test(ua) && !/Chrome|Chromium|CriOS|FxiOS|Edg|OPR|Android/i.test(ua);
  return isIOS || isSafari;
}

/**
 * Returns true if the current browser + language combination should try native SpeechRecognition first.
 * Otherwise, we go directly to our universal MediaRecorder/WebAudio -> /api/transcribe pipeline.
 */
export function shouldPreferNativeSpeechRecognition(languageCode: string): boolean {
  if (typeof window === 'undefined') return false;
  if (isSafariOrIosWebKit()) return false;
  const prefix = (languageCode || 'en-IN').replace(/_/g, '-').toLowerCase().split('-')[0];
  return CHROME_RELIABLE_STT_PREFIXES.has(prefix);
}

/** Returns a browser-compatible AudioContext constructor (standard or Safari webkitAudioContext). */
export function getAudioContextCtor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  return win.AudioContext || win.webkitAudioContext || null;
}

/**
 * Encodes captured mono Float32 PCM chunks into a compact 16kHz 16-bit RIFF WAV Blob.
 * Used as a universal fallback on older Safari/WebViews where MediaRecorder is missing or fails.
 */
export function encodePcmToWavBlob(chunks: Float32Array[], inputSampleRate: number): Blob {
  const totalInputSamples = chunks.reduce((sum, c) => sum + c.length, 0);
  const targetRate = 16000;
  const ratio = inputSampleRate > targetRate ? inputSampleRate / targetRate : 1;
  const outputRate = ratio > 1 ? targetRate : inputSampleRate;
  const outputLength = Math.max(1, Math.floor(totalInputSamples / ratio));

  // Merge Float32 chunks
  const merged = new Float32Array(totalInputSamples);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.length;
  }

  // Downsample to mono 16-bit PCM
  const pcmDataLength = outputLength * 2;
  const buffer = new ArrayBuffer(44 + pcmDataLength);
  const view = new DataView(buffer);

  const writeStr = (pos: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(pos + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + pcmDataLength, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, Math.round(outputRate), true);
  view.setUint32(28, Math.round(outputRate) * 2, true); // byte rate
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  writeStr(36, 'data');
  view.setUint32(40, pcmDataLength, true);

  let writeOffset = 44;
  for (let i = 0; i < outputLength; i++) {
    const srcIdx = Math.min(totalInputSamples - 1, Math.floor(i * ratio));
    const sample = Math.max(-1, Math.min(1, merged[srcIdx] || 0));
    view.setInt16(writeOffset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
    writeOffset += 2;
  }

  return new Blob([buffer], {type: 'audio/wav'});
}

/**
 * Normalizes and downscales phone camera photos (12MP–48MP iPhone Safari / Android Chrome)
 * to a crisp JPEG <= 1600px so uploads never hit mobile memory or server payload limits.
 * Falls back cleanly to raw FileReader output if canvas decoding is unavailable.
 */
export async function prepareImageForUpload(
  file: File,
  maxDimension = 1600,
): Promise<{base64: string; mimeType: string; previewUrl: string}> {
  const readRaw = () =>
    new Promise<{base64: string; mimeType: string; previewUrl: string}>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          const comma = reader.result.indexOf(',');
          const base64 = comma >= 0 ? reader.result.slice(comma + 1) : '';
          resolve({
            base64,
            mimeType: file.type || 'image/jpeg',
            previewUrl: reader.result,
          });
        } else {
          reject(new Error('Could not read image file.'));
        }
      };
      reader.onerror = () => reject(new Error('Failed to read image file.'));
      reader.readAsDataURL(file);
    });

  if (typeof document === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
    return readRaw();
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image decode failed'));
      el.src = objectUrl;
    });

    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    if (!width || !height) {
      return readRaw();
    }

    const scale = Math.min(1, maxDimension / Math.max(width, height));
    const targetW = Math.max(1, Math.round(width * scale));
    const targetH = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return readRaw();
    }

    // Fill white background before drawing so transparent PNGs become clean textbook JPEGs
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    const comma = dataUrl.indexOf(',');
    const base64 = comma >= 0 ? dataUrl.slice(comma + 1) : '';
    if (!base64) {
      return readRaw();
    }
    return {
      base64,
      mimeType: 'image/jpeg',
      previewUrl: dataUrl,
    };
  } catch {
    return readRaw();
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
