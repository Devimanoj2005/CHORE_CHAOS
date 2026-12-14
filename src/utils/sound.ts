let audioCtx: AudioContext | null = null;
let soundEnabled = true;

export function setSoundPreference(enabled: boolean) {
  soundEnabled = enabled;
}

function getContext(): AudioContext | null {
  if (!soundEnabled || typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(freq: number, duration: number, type: OscillatorType = 'sine', delay = 0, gainVal = 0.08) {
  const ctx = getContext();
  if (!ctx) return;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime + delay);
    gain.gain.setValueAtTime(0.001, ctx.currentTime + delay);
    gain.gain.exponentialRampToValueAtTime(gainVal, ctx.currentTime + delay + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime + delay);
    osc.stop(ctx.currentTime + delay + duration + 0.02);
  } catch {
    // Ignore audio context errors when autoplay is blocked
  }
}

export function playQuestComplete() {
  playTone(523.25, 0.12, 'triangle', 0, 0.09);
  playTone(659.25, 0.12, 'triangle', 0.08, 0.09);
  playTone(783.99, 0.22, 'triangle', 0.16, 0.1);
}

export function playCoinCollect() {
  playTone(987.77, 0.08, 'sine', 0, 0.07);
  playTone(1318.51, 0.18, 'sine', 0.07, 0.08);
}

export function playBossHit() {
  playTone(180, 0.12, 'sawtooth', 0, 0.09);
  playTone(110, 0.18, 'square', 0.05, 0.07);
}

export function playVictory() {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((n, idx) => playTone(n, 0.24, 'triangle', idx * 0.11, 0.1));
}

export function playLevelUp() {
  const notes = [440, 554.37, 659.25, 880];
  notes.forEach((n, idx) => playTone(n, 0.2, 'sine', idx * 0.09, 0.09));
}

export function playWheelTick() {
  playTone(640, 0.04, 'triangle', 0, 0.04);
}
