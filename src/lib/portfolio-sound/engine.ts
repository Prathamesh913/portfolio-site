import { tryPlayBloodSound } from "./bloodFolio";
import { createWoodRoomImpulse } from "./room";
import {
  PF_CORE_SOUNDS,
  type Handle,
  type MaterialProfile,
  type PfCoreSound,
  type PfMaterial,
  type PfSound,
  type PlayOptions,
} from "./types";

const MATERIALS: Record<string, MaterialProfile> = {
  atelier: {
    name: "atelier",
    brightness: 1.0,
    warmth: 0.96,
    clickiness: 0.88,
  },
  bench: {
    name: "bench",
    brightness: 1.08,
    warmth: 0.98,
    clickiness: 1.2,
    revealSound: "reveal",
    revealVariant: "bench",
  },
};

const MIN_INTERVAL_MS: Partial<Record<PfCoreSound, number>> = {
  press: 45,
  pick: 32,
};

/** Master fader ceiling — protected by the output limiter in `ensureContext`. */
export const MASTER_VOLUME_MAX = 2.5;
export const ROOM_WET_MAX = 0.35;

let ctx: AudioContext | null = null;
let voiceBus: GainNode | null = null;
let dryGain: GainNode | null = null;
let wetGain: GainNode | null = null;
let master: GainNode | null = null;
let outputLimiter: DynamicsCompressorNode | null = null;
let enabled = true;
let masterVolume = 1.15;
let roomWet = 0.09;
let materialName: PfMaterial = "atelier";
let lastPlay = new Map<string, number>();

function getMaterial(override?: string): MaterialProfile {
  if (!override) return MATERIALS[materialName] ?? MATERIALS.atelier;
  return MATERIALS[override] ?? MATERIALS.atelier;
}

async function ensureContext(): Promise<AudioContext | null> {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    ctx = new AudioContext();
    voiceBus = ctx.createGain();
    voiceBus.gain.value = 1;

    dryGain = ctx.createGain();
    dryGain.gain.value = 1;

    wetGain = ctx.createGain();
    wetGain.gain.value = roomWet;

    const convolver = ctx.createConvolver();
    convolver.buffer = createWoodRoomImpulse(ctx);

    master = ctx.createGain();
    master.gain.value = masterVolume;

    outputLimiter = ctx.createDynamicsCompressor();
    outputLimiter.threshold.value = -3;
    outputLimiter.knee.value = 6;
    outputLimiter.ratio.value = 12;
    outputLimiter.attack.value = 0.002;
    outputLimiter.release.value = 0.1;

    voiceBus.connect(dryGain);
    dryGain.connect(master);

    voiceBus.connect(convolver);
    convolver.connect(wetGain);
    wetGain.connect(master);

    master.connect(outputLimiter);
    outputLimiter.connect(ctx.destination);
  }
  if (ctx.state === "suspended") {
    try {
      await ctx.resume();
    } catch {
      return null;
    }
  }
  return ctx;
}

function resolveCall(
  rawName: string,
  options: PlayOptions,
  material: MaterialProfile
): { sound: PfCoreSound | "hold"; variant: string; volume: number } {
  const effect = options.effect;
  let sound: PfCoreSound | "hold" = "press";
  let variant = options.variant ?? "base";
  let volume = options.volume ?? 1;

  // Map legacy sound names & variations into the 7 core sounds (+ `hold`).
  switch (rawName) {
    case "scribe":
    case "type":
      sound = "pick";
      if (!options.variant) variant = "scribe";
      break;
    case "latch":
    case "toggle":
      sound = "pick";
      if (!options.variant) variant = "latch";
      break;
    case "select":
      sound = "pick";
      break;
    case "folio":
    case "folio-enter":
      sound = "reveal";
      if (!options.variant) variant = "folio";
      break;
    case "open":
      sound = "reveal";
      break;
    case "close":
      sound = "dismiss";
      break;
    case "success":
      sound = "confirm";
      break;
    case "caution":
    case "warning":
      sound = "deny";
      if (!options.variant) variant = "caution";
      break;
    case "error":
      sound = "deny";
      break;
    case "notify":
      sound = "signal";
      break;
    case "loading":
    case "hold":
      sound = "hold";
      break;
    case "tap":
      sound = "press";
      break;
    default:
      if ((PF_CORE_SOUNDS as readonly string[]).includes(rawName)) {
        sound = rawName as PfCoreSound;
      } else {
        sound = "press";
      }
      break;
  }

  // Apply environment defaults when no explicit variant was requested.
  if (!options.variant) {
    if (sound === "reveal" && material.revealVariant) {
      variant = material.revealVariant;
    } else if (sound === "press" && material.name === "bench" && effect !== "whisper") {
      variant = "crisp";
    }
  }

  // Map legacy `effect` hints onto curated variations and gentle level trim.
  if (!options.variant && effect) {
    if (effect === "whisper") {
      if (sound === "press" || sound === "dismiss" || sound === "signal") {
        variant = "soft";
      } else {
        volume *= 0.7;
      }
    } else if (effect === "accent") {
      if (sound === "press") variant = "crisp";
      else if (sound === "confirm") variant = "bloom";
      else if (sound === "signal") variant = "wide";
      else if (sound === "reveal") variant = "folio";
      else volume *= 1.1;
    }
  } else if (effect === "whisper") {
    volume *= 0.72;
  }

  return { sound, variant, volume };
}

function playHoldTone(
  audio: AudioContext,
  dest: AudioNode,
  material: MaterialProfile,
  volume: number,
  pitchSt: number
): () => void {
  const at = audio.currentTime;
  const scale = 2 ** (pitchSt / 12) * material.brightness;
  const osc1 = audio.createOscillator();
  const osc2 = audio.createOscillator();
  const g2 = audio.createGain();
  const env = audio.createGain();

  // Steady warm G3 / soft G4 octave — consonant with `signal.wide` (C5/G5) and `confirm` (G major).
  osc1.type = "sine";
  osc2.type = "sine";
  osc1.frequency.value = Math.max(40, 196 * scale);
  osc2.frequency.value = Math.max(80, 392 * scale);
  g2.gain.value = 0.24;

  osc1.connect(env);
  osc2.connect(g2);
  g2.connect(env);
  env.connect(dest);

  const target = Math.max(0.0002, 0.085 * volume);
  env.gain.setValueAtTime(0, at);
  env.gain.setTargetAtTime(target, at, 0.05);

  osc1.start(at);
  osc2.start(at);

  let released = false;
  return () => {
    if (released) return;
    released = true;
    const now = audio.currentTime;
    // Crisp, natural fade-out (~180 ms) so it clears the way before any landing cue.
    env.gain.cancelScheduledValues(now);
    env.gain.setTargetAtTime(0, now, 0.045);
    osc1.stop(now + 0.35);
    osc2.stop(now + 0.35);
  };
}

export function isEnabled(): boolean {
  return enabled;
}

export function setEnabled(value: boolean): void {
  enabled = value;
}

export function setVolume(value: number): void {
  masterVolume = Math.min(MASTER_VOLUME_MAX, Math.max(0, value));
  if (master && ctx) master.gain.setValueAtTime(masterVolume, ctx.currentTime);
}

export function getVolume(): number {
  return masterVolume;
}

export function setRoomWet(value: number): void {
  roomWet = Math.min(ROOM_WET_MAX, Math.max(0, value));
  if (wetGain && ctx) wetGain.gain.setValueAtTime(roomWet, ctx.currentTime);
}

export function getRoomWet(): number {
  return roomWet;
}

export function setMaterial(name: PfMaterial): void {
  materialName = name;
}

/** @deprecated use setMaterial */
export function setTheme(name: string | MaterialProfile): void {
  materialName = typeof name === "string" ? name : name.name;
}

export function registerMaterial(profile: MaterialProfile): void {
  MATERIALS[profile.name] = profile;
}

/** @deprecated use registerMaterial */
export const registerTheme = registerMaterial;

export function listMaterials(): string[] {
  return Object.keys(MATERIALS);
}

/** @deprecated use listMaterials */
export const listThemes = listMaterials;

export async function unlock(): Promise<boolean> {
  const audio = await ensureContext();
  return audio !== null && audio.state === "running";
}

export function play(soundName: string | PfSound, options: PlayOptions = {}): void {
  if (!enabled) return;
  if (ctx && ctx.state === "running" && voiceBus) {
    dispatchPlay(ctx, voiceBus, soundName, options);
    return;
  }
  void playAsync(soundName, options);
}

function createDestination(audio: AudioContext, bus: AudioNode, pan?: number): AudioNode {
  if (!pan || Math.abs(pan) < 0.01 || typeof audio.createStereoPanner !== "function") {
    return bus;
  }
  const panner = audio.createStereoPanner();
  panner.pan.value = Math.max(-1, Math.min(1, pan));
  panner.connect(bus);
  window.setTimeout(() => {
    try {
      panner.disconnect();
    } catch {
      // ignore already-disconnected node
    }
  }, 750);
  return panner;
}

function dispatchPlay(
  audio: AudioContext,
  bus: AudioNode,
  soundName: string | PfSound,
  options: PlayOptions
): void {
  const material = getMaterial(options.material);
  const { sound, variant, volume } = resolveCall(String(soundName), options, material);
  if (sound === "hold") return;

  const now = performance.now();
  const guardKey = variant === "scribe" ? "scribe" : sound;
  const minGap = MIN_INTERVAL_MS[sound] ?? (guardKey === "scribe" ? 30 : undefined);
  if (minGap) {
    const last = lastPlay.get(guardKey) ?? 0;
    if (now - last < minGap) return;
    lastPlay.set(guardKey, now);
  }

  // Subtle organic pitch wander (tighter than before so rapid presses feel keyed-in).
  const jitter =
    variant === "scribe"
      ? (Math.random() - 0.5) * 1.4
      : sound === "press"
        ? (Math.random() - 0.5) * 0.9
        : 0;

  const dest = createDestination(audio, bus, options.pan);
  tryPlayBloodSound(audio, dest, sound, variant, material, volume, (options.pitch ?? 0) + jitter);
}

async function playAsync(soundName: string | PfSound, options: PlayOptions): Promise<void> {
  const audio = await ensureContext();
  if (!audio || !voiceBus) return;
  dispatchPlay(audio, voiceBus, soundName, options);
}

export function start(_soundName: string | PfSound = "hold", options: PlayOptions = {}): Handle {
  let releaseFn: (() => void) | undefined;
  let playing = true;

  if (!enabled) {
    return {
      playing: false,
      release() {
        playing = false;
      },
      stop() {
        playing = false;
      },
    };
  }

  void (async () => {
    const audio = await ensureContext();
    if (!audio || !voiceBus) {
      playing = false;
      return;
    }
    const material = getMaterial(options.material);
    const volume = options.volume ?? (options.effect === "whisper" ? 0.72 : 1);
    releaseFn = playHoldTone(audio, voiceBus, material, volume, options.pitch ?? 0);
    if (!playing) releaseFn();
  })();

  return {
    get playing() {
      return playing;
    },
    release() {
      playing = false;
      releaseFn?.();
    },
    stop() {
      playing = false;
      releaseFn?.();
    },
  };
}

export function stopAll(): void {
  if (ctx) void ctx.suspend();
}
