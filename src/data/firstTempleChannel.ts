// The walker's collision plan needs this at the start. The builder of the channel, firstTempleArchaeology.ts, loads with its era.

/**
 * Shared survey geometry for the First Temple Givati Royal Water Channel (Channel 4473)
 * and adjacent elite courtyard house along the Tyropoeon Valley floor (world metres).
 * Spans the full 156 m documented length outside the Givati moat carve (`x <= -74 m`)
 * and west of the City of David western wall.
 */
export const FIRST_TEMPLE_GIVATI_CHANNEL = {
  xCenterM: -80.0,
  zStartM: 300.0,
  zEndM: 456.0, // exact 156.0 m documented length
  cutStartM: 384.0,
  cutEndM: 394.0,
  inletZM: 389.0,
  houseBoundsM: [-92.0, -83.5, 382.0, 396.0] as const, // [x0, x1, z0, z1]
  southDoorXM: [-86.8, -85.2] as const,
  innerHalfWidthM: 0.60, // 1.20 m clear internal width
  wallThickM: 0.42, // outer width 2.04 m
  innerHeightM: 1.10, // 1.10 m clear internal height
} as const;
