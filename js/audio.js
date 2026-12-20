// Thermal printer sound effects (Web Audio): stepper-motor feed and paper rip.

// Layered Web Audio API: stepper-motor feed + realistic serrated thermal paper-rip
let sharedAudioCtx = null;

function getAudioCtx() {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) sharedAudioCtx = new AudioCtx();
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function playThermalStepPulse(stepDurationSec = 0.048) {
  if (!settings.sound) return;
  try {
    const ctx = getAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    const motorOsc = ctx.createOscillator();
    const motorGain = ctx.createGain();
    const motorFilter = ctx.createBiquadFilter();
    motorOsc.type = 'sawtooth';
    const jitter = (Math.random() - 0.5) * 14;
    motorOsc.frequency.setValueAtTime(118 + jitter, now);
    motorOsc.frequency.exponentialRampToValueAtTime(84, now + stepDurationSec);
    motorFilter.type = 'lowpass';
    motorFilter.frequency.setValueAtTime(340, now);

    motorGain.gain.setValueAtTime(0.001, now);
    motorGain.gain.linearRampToValueAtTime(0.048, now + 0.004);
    motorGain.gain.exponentialRampToValueAtTime(0.001, now + stepDurationSec);

    motorOsc.connect(motorFilter);
    motorFilter.connect(motorGain);
    motorGain.connect(ctx.destination);
    motorOsc.start(now);
    motorOsc.stop(now + stepDurationSec + 0.008);

    const noiseLen = Math.max(1, Math.floor(ctx.sampleRate * stepDurationSec));
    const noiseBuf = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < noiseLen; i++) {
      const env = Math.sin((i / noiseLen) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2200 + Math.random() * 450, now);
    bp.Q.setValueAtTime(1.8, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.032, now);

    noise.connect(bp);
    bp.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);
  } catch (e) {}
}

/**
 * Realistic 0.28s thermal paper-rip sound effect:
 * Smooth high-passed pink/white noise sweep (1400 Hz -> 2900 Hz)
 * with subtle micro-serration fluttering and NO low-end thump or harsh slap.
 */

function playPaperRipSound() {
  if (!settings.sound) return;
  try {
    const ctx = getAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const duration = 0.28;
    const sampleCount = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const output = buffer.getChannelData(0);

    // Blend gentle pink-ish noise with fine white grit + subtle serration flutter
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < sampleCount; i++) {
      const t = i / sampleCount;
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      const pink = (b0 + b1 + b2 + white * 0.18) * 0.85;

      // Smooth fade-in (no harsh initial slap) and crisp airy decay
      const attack = Math.min(1, t / 0.14);
      const release = Math.pow(1 - t, 1.35);
      // Micro-serration flutter as the receipt glides across the metal tear bar
      const flutter = 0.78 + 0.22 * Math.sin(t * Math.PI * 26) * (0.6 + 0.4 * Math.sin(t * Math.PI * 7));
      output[i] = (pink * 0.65 + white * 0.35) * attack * release * flutter;
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;

    // High-pass sweep from 1400 Hz -> 2900 Hz removes any low-end thump
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(1400, now);
    hp.frequency.exponentialRampToValueAtTime(2900, now + duration);
    hp.Q.setValueAtTime(0.7, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.038);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    source.connect(hp);
    hp.connect(gain);
    gain.connect(ctx.destination);
    source.start(now);
  } catch (e) {}
}
