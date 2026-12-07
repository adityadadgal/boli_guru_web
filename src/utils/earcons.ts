export type EarconType = 'focus' | 'activate' | 'listenStart' | 'listenStop' | 'success';

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedAudioCtx) {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

/**
 * Generates subtle Android TalkBack-inspired acoustic earcons using Web Audio API.
 */
export function playEarcon(type: EarconType, enabled = true): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;

  const playTone = (
    freq: number,
    startOffset: number,
    duration: number,
    peakGain: number,
    wave: OscillatorType = 'sine',
  ) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, now + startOffset);
    gain.gain.setValueAtTime(0.0001, now + startOffset);
    gain.gain.exponentialRampToValueAtTime(peakGain, now + startOffset + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + startOffset);
    osc.stop(now + startOffset + duration + 0.01);
  };

  switch (type) {
    case 'focus':
      // Soft tactile tick similar to TalkBack focus movement
      playTone(540, 0, 0.045, 0.06, 'triangle');
      break;
    case 'activate':
      // Crisp double-step confirmation chime
      playTone(620, 0, 0.055, 0.08, 'sine');
      playTone(880, 0.045, 0.08, 0.07, 'sine');
      break;
    case 'listenStart':
      // Rising dual chime when microphone begins listening
      playTone(523.25, 0, 0.08, 0.09, 'sine');
      playTone(783.99, 0.075, 0.12, 0.09, 'sine');
      break;
    case 'listenStop':
      // Gentle falling chime when microphone stops
      playTone(659.25, 0, 0.07, 0.08, 'sine');
      playTone(440, 0.065, 0.1, 0.08, 'sine');
      break;
    case 'success':
      // Pleasant triad for completed pronunciation match
      playTone(523.25, 0, 0.09, 0.07, 'sine');
      playTone(659.25, 0.06, 0.09, 0.07, 'sine');
      playTone(783.99, 0.12, 0.14, 0.08, 'sine');
      break;
  }
  } catch {
    // Ignore restricted Web Audio errors on Safari/WebViews
  }
}
