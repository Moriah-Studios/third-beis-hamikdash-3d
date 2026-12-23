/**
 * The settings that every smoke plume of `volumePlume.ts` shares. The quality of the picture and a headset can change before
 * anything has made a plume, so the settings do not bring the shaders of the plumes with them.
 */
import type { QualityPreset } from '../engine/scene';

export const plumeSettings: { quality: QualityPreset; vr: boolean } = { quality: 'medium', vr: false };

let apply: () => void = () => {};
/** `volumePlume.ts` gives here what brings the plumes that exist in step with the settings. */
export const onPlumeSettings = (next: () => void): void => { apply = next; };

/** Set the samples along each ray for every plume, now and later. */
export function setVolumePlumeQuality(quality: QualityPreset): void {
  plumeSettings.quality = quality;
  apply();
}

/** Cap ray-march samples during stereo WebXR sessions to protect mobile headset fragment bandwidth. */
export function setVolumePlumeVr(active: boolean): void {
  if (plumeSettings.vr === active) return;
  plumeSettings.vr = active;
  apply();
}
