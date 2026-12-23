/**
 * Where the drawer stands.
 *
 * On a phone the drawer is a sheet that rises from the foot of the screen. On a tablet it stands beside the scene, also
 * when the tablet is held upright or has the wider part of a split screen. `any-pointer`, because a keyboard cover with
 * a trackpad or a mouse may make the first pointer a fine one, and the drawer must not jump when it is attached.
 * main.css has the same query.
 */
export const SIDE_DOCK_QUERY = '(min-width: 768px) and (min-height: 501px) and (any-pointer: coarse)';

/** True when an open drawer leaves too little of the scene to walk in it. */
export function drawerCoversScene(): boolean {
  const { matches: small } = window.matchMedia('(max-width: 899px), (max-height: 500px)');
  return small && !window.matchMedia(SIDE_DOCK_QUERY).matches;
}

/**
 * How far the picture moves to the left, in pixels, to have its middle in the part of the screen beside the drawer.
 * Negative when the drawer stands on the left, as in Hebrew.
 */
export function sceneShiftBeside(drawerLeft: number, drawerWidth: number, screenWidth: number): number {
  const right = drawerLeft + drawerWidth;
  const free = drawerLeft >= screenWidth - right ? [0, drawerLeft] : [right, screenWidth];
  return Math.round((screenWidth - free[0]! - free[1]!) / 2);
}
