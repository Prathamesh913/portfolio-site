// Procedural short wooden-room impulse response for Web Audio ConvolverNode.
// Zero network fetch, ~50 KB RAM, gives dry UI sounds shared desk acoustics.

const ROOM_DURATION_S = 0.145;

// Early reflection taps in seconds (asymmetric L/R for subtle natural width).
const EARLY_TAPS: readonly { t: number; gL: number; gR: number }[] = [
  { t: 0.0042, gL: 0.42, gR: 0.28 },
  { t: 0.0089, gL: 0.24, gR: 0.38 },
  { t: 0.0154, gL: 0.22, gR: 0.18 },
  { t: 0.0226, gL: 0.15, gR: 0.2 },
  { t: 0.0315, gL: 0.12, gR: 0.11 },
];

export function createWoodRoomImpulse(ctx: AudioContext): AudioBuffer {
  const sr = ctx.sampleRate;
  const frames = Math.max(1, Math.round(ROOM_DURATION_S * sr));
  const buffer = ctx.createBuffer(2, frames, sr);
  const left = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);

  // Deterministic PRNG so the room sounds identical every visit.
  let seed = 0x6d2b79f5;
  const nextRand = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2147483648 - 1;
  };

  // Gently lowpass-filtered diffuse tail (warm wood walls absorb high fizz).
  let lpL = 0;
  let lpR = 0;
  for (let i = 0; i < frames; i++) {
    const t = i / sr;
    const progress = i / frames;
    const env = Math.exp(-t / 0.036);
    const fadeIn = i < 48 ? i / 48 : 1;
    // Darker tail as reflections decay.
    const alpha = 0.26 * (1 - progress * 0.55) + 0.07;
    lpL += alpha * (nextRand() - lpL);
    lpR += alpha * (nextRand() - lpR);
    left[i] = lpL * env * fadeIn * 0.34;
    right[i] = lpR * env * fadeIn * 0.34;
  }

  for (const tap of EARLY_TAPS) {
    const idx = Math.round(tap.t * sr);
    if (idx < 0 || idx >= frames) continue;
    // Soft 3-sample kernel avoids spiky metallic comb filtering.
    left[idx] += tap.gL * 0.3;
    right[idx] += tap.gR * 0.3;
    if (idx + 1 < frames) {
      left[idx + 1] += tap.gL * 0.16;
      right[idx + 1] += tap.gR * 0.16;
    }
    if (idx > 0) {
      left[idx - 1] += tap.gL * 0.12;
      right[idx - 1] += tap.gR * 0.12;
    }
  }

  // Soft 10 ms tail fade so the impulse ends cleanly at zero.
  const tail = Math.min(frames, Math.round(0.01 * sr));
  for (let i = 0; i < tail; i++) {
    const w = i / tail;
    left[frames - 1 - i] *= w;
    right[frames - 1 - i] *= w;
  }

  return buffer;
}
