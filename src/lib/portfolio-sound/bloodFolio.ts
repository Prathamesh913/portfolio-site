import type { MaterialProfile, PfCoreSound } from "./types";

export type BloodStatus = "idle" | "loading" | "ready" | "error";
/** @deprecated */
export type BloodFolioStatus = BloodStatus;

interface BloodWasmExports {
  memory: WebAssembly.Memory;
  __wasm_call_ctors?: () => void;
  blood_alloc: (size: number, align: number) => number;
  blood_free: (ptr: number, size: number) => void;
  render_sound: (
    ptr: number,
    len: number,
    sampleRate: number,
    soundId: number,
    variantId: number,
    brightness: number,
    warmth: number,
    clickiness: number,
    seed: number
  ) => number;
  render_folio?: (
    ptr: number,
    len: number,
    sampleRate: number,
    brightness: number,
    warmth: number,
    clickiness: number
  ) => number;
}

const SOUND_IDS: Record<PfCoreSound, number> = {
  press: 0,
  pick: 1,
  reveal: 2,
  dismiss: 3,
  confirm: 4,
  signal: 5,
  deny: 6,
};

const VARIANT_IDS: Record<PfCoreSound, Record<string, number>> = {
  press: { base: 0, soft: 1, crisp: 2 },
  pick: { base: 0, latch: 1, scribe: 2 },
  reveal: { base: 0, folio: 1, bench: 2 },
  dismiss: { base: 0, soft: 1 },
  confirm: { base: 0, bloom: 1, spark: 2 },
  signal: { base: 0, soft: 1, wide: 2 },
  deny: { base: 0, caution: 1 },
};

const VARIATION_SEEDS = [2654435761, 1597334677, 2246822519, 3266489917] as const;

const WASM_URL = "/wasm/folio_dsp.wasm";
const DURATION_S = 0.4;
// Keeps Blood and TS catalog levels matched when routed through master gain.
const BLOOD_GAIN_TRIM = 0.72;

let status: BloodStatus = "idle";
let exportsPromise: Promise<BloodWasmExports | null> | null = null;
let wasmExports: BloodWasmExports | null = null;
const bufferCache = new Map<string, AudioBuffer>();
let seedCursor = 0;

function loadWasm(): Promise<BloodWasmExports | null> {
  if (exportsPromise) return exportsPromise;
  if (typeof window === "undefined" || typeof WebAssembly === "undefined") {
    status = "error";
    return Promise.resolve(null);
  }
  status = "loading";
  exportsPromise = (async () => {
    try {
      const res = await fetch(WASM_URL);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const bytes = await res.arrayBuffer();
      const { instance } = await WebAssembly.instantiate(bytes, {});
      const exp = instance.exports as unknown as BloodWasmExports;
      if (
        typeof exp.blood_alloc !== "function" ||
        typeof exp.blood_free !== "function" ||
        typeof exp.render_sound !== "function"
      ) {
        throw new Error("Missing Blood WASM exports");
      }
      exp.__wasm_call_ctors?.();
      wasmExports = exp;
      status = "ready";
      return exp;
    } catch {
      status = "error";
      return null;
    }
  })();
  return exportsPromise;
}

export function getBloodStatus(): BloodStatus {
  return status;
}

export async function preloadBloodSound(): Promise<boolean> {
  const exp = await loadWasm();
  return exp !== null;
}

/** @deprecated use getBloodStatus */
export const getBloodFolioStatus = getBloodStatus;
/** @deprecated use preloadBloodSound */
export const preloadBloodFolio = preloadBloodSound;

function getOrRenderBuffer(
  ctx: AudioContext,
  exp: BloodWasmExports,
  sound: PfCoreSound,
  variant: string,
  material: MaterialProfile,
  seed: number
): AudioBuffer | null {
  const soundId = SOUND_IDS[sound];
  const variantId = VARIANT_IDS[sound]?.[variant] ?? 0;
  const sr = Math.round(ctx.sampleRate);
  const key = `${sr}:${soundId}:${variantId}:${material.brightness.toFixed(2)}:${material.warmth.toFixed(2)}:${material.clickiness.toFixed(2)}:${seed}`;
  const cached = bufferCache.get(key);
  if (cached) return cached;

  const frames = Math.max(1, Math.round(DURATION_S * sr));
  const byteLen = frames * 4;
  const ptr = exp.blood_alloc(byteLen, 16) >>> 0;
  if (ptr === 0) return null;

  try {
    exp.render_sound(
      ptr,
      frames,
      sr,
      soundId,
      variantId,
      material.brightness,
      material.warmth,
      material.clickiness,
      seed >>> 0
    );
    // Rebuild view after WASM call in case memory grew.
    const view = new Float32Array(exp.memory.buffer, ptr, frames);
    const buffer = ctx.createBuffer(1, frames, sr);
    buffer.copyToChannel(new Float32Array(view), 0);
    bufferCache.set(key, buffer);
    return buffer;
  } finally {
    exp.blood_free(ptr, byteLen);
  }
}

/**
 * Plays a Blood WASM-synthesized sound buffer if loaded; returns false when the
 * caller should fall back to the TypeScript synthesizer.
 */
export function tryPlayBloodSound(
  ctx: AudioContext,
  dest: AudioNode,
  sound: PfCoreSound,
  variant: string,
  material: MaterialProfile,
  volume: number,
  pitchSt: number
): boolean {
  if (!wasmExports) {
    void loadWasm();
    return false;
  }
  const useMultiSeed = sound === "press" || variant === "scribe";
  const seed = useMultiSeed
    ? VARIATION_SEEDS[seedCursor++ % VARIATION_SEEDS.length]
    : VARIATION_SEEDS[0];
  const buffer = getOrRenderBuffer(ctx, wasmExports, sound, variant, material, seed);
  if (!buffer) return false;

  const src = ctx.createBufferSource();
  src.buffer = buffer;
  if (pitchSt !== 0) {
    src.playbackRate.value = 2 ** (pitchSt / 12);
  }
  const gain = ctx.createGain();
  gain.gain.value = Math.max(0, volume * BLOOD_GAIN_TRIM);
  src.connect(gain);
  gain.connect(dest);
  src.start(ctx.currentTime);
  return true;
}

/** @deprecated use tryPlayBloodSound */
export function tryPlayBloodFolio(
  ctx: AudioContext,
  dest: AudioNode,
  material: MaterialProfile,
  volume: number,
  pitchSt: number
): boolean {
  return tryPlayBloodSound(ctx, dest, "reveal", "folio", material, volume, pitchSt);
}
