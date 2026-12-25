/**
 * Everything that main.ts uses after the scene has been built: the HUD and its drawer, the map, the film and the walking, the
 * table of sources, the eras with their words, and the account. main.ts loads this with one `import()` while the browser
 * builds the scene, so the page starts without it. Import a name from here in main.ts only as part of that one call. A static
 * import of any of these modules in main.ts puts its code, and all that it imports, back into the first download.
 */
export { CinematicFlythrough, lightingAt, resetStuckOrbitControls, topDialog } from '../cinematic/flythrough';
export {
  completeNativeAuthCallback,
  deleteMyTour,
  disposeGoogleSignIn,
  getAccountSnapshot,
  getMyTour,
  getSharedTour,
  initAccountSession,
  lastAccountError,
  saveBookmark,
  saveMyTour,
  saveShittahPreset,
  setRemotePrefsHandler,
  shareMyTour,
  subscribeAccount,
  verifyEmailToken,
} from '../data/accountClient';
export { TEMPLE_ERA_MAP, cameraForEraZone, classifyEraZone, remapCameraAcrossEras, walkSpotForEraZone } from '../data/eras';
export { AWE_MOMENTS, STORY_ID_ALIASES, STORY_MENU } from '../data/grandeur';
export {
  PASSPORT_KEILIM_IDS, recordEraVisited, recordKeliInspected, recordShiurCompleted, recordShittahExplored, recordStoryWatched,
} from '../data/progressStore';
export { SOURCE_INDEX_MAP, ensureFullSources, getLoadedSources } from '../data/sourcesIndex';
export { SourcePicker } from '../engine/sourcePicker';
export { TempleHUD } from './hud';
export { getKedushahZone, setMinimapAmahScale, setMinimapTempleHidden } from './minimap';
export { WALKTHROUGH_KEY, Walkthrough, offersWalkthrough } from './onboarding';
export { SceneInspector } from './sceneInspector';
export { encodeShittah } from './shareLink';
export { readingHome, readingShownIn } from './sourcesView';
