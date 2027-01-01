import { bind as bindDom } from "./bind";
import {
  getBloodFolioStatus,
  getBloodStatus,
  preloadBloodFolio,
  preloadBloodSound,
} from "./bloodFolio";
import {
  getRoomWet,
  getVolume,
  isEnabled,
  listMaterials,
  listThemes,
  play,
  registerMaterial,
  registerTheme,
  setEnabled,
  setMaterial,
  setRoomWet,
  setTheme,
  setVolume,
  start,
  stopAll,
  unlock,
} from "./engine";

export type { BloodFolioStatus, BloodStatus } from "./bloodFolio";
export type {
  Handle,
  MaterialProfile,
  PfCoreSound,
  PfEffect,
  PfMaterial,
  PfSound,
  PfSoundSpec,
  PlayOptions,
} from "./types";
export {
  PF_CORE_SOUNDS,
  PF_EFFECTS,
  PF_MATERIALS,
  PF_SOUNDS,
  PF_SOUND_CATALOG,
  PF_SOUND_VARIATIONS,
} from "./types";
export { MASTER_VOLUME_MAX, ROOM_WET_MAX } from "./engine";
export {
  getBloodFolioStatus,
  getBloodStatus,
  getRoomWet,
  getVolume,
  isEnabled,
  listMaterials,
  listThemes,
  play,
  preloadBloodFolio,
  preloadBloodSound,
  registerMaterial,
  registerTheme,
  setEnabled,
  setMaterial,
  setRoomWet,
  setTheme,
  setVolume,
  start,
  stopAll,
  unlock,
};

/** Wire `data-pf-sound` controls on the page. */
export function bind(): () => void {
  return bindDom((sound, opts) => {
    play(sound, {
      variant: opts?.variant,
      effect: opts?.effect as "whisper" | "body" | "accent" | undefined,
      material: opts?.material,
      pan: opts?.pan,
      pitch: opts?.pitch,
    });
  });
}
