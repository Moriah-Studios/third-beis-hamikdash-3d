import assert from 'node:assert/strict';

// The Soreg/Chel Shittah variants add the same level Chel (CHEL.height above the Outer Court) to WalkGround (flythrough.ts `chelGround`)
// and to the declarative spec (src/specs/shittos.ts). Both are built from `chelStrips` in dimensions.ts.
// This module compares what a walker can stand on in each, so the two cannot drift apart again.
// Each case is the runtime state in which the listed spec ids apply together. The rear run augments either east fence.
export const CHEL_CASES = [
  { name: 'soreg_chel', ids: ['soreg_chel'], when: { outerCourt: 'soreg_chel', ezrasNashim: 'omitted' }, without: { ezrasNashim: 'omitted' } },
  { name: 'soreg_chel_nashim', ids: ['soreg_chel_nashim'], when: { outerCourt: 'soreg_chel', ezrasNashim: 'included' }, without: { ezrasNashim: 'included' } },
  { name: 'soreg_chel + rear', ids: ['soreg_chel', 'soreg_chel_rear'], when: { outerCourt: 'soreg_chel', ezrasNashim: 'omitted', westernBuilding: 'open_yard' }, without: { ezrasNashim: 'omitted', westernBuilding: 'open_yard' } },
  { name: 'soreg_chel_nashim + rear', ids: ['soreg_chel_nashim', 'soreg_chel_rear'], when: { outerCourt: 'soreg_chel', ezrasNashim: 'included', westernBuilding: 'open_yard' }, without: { ezrasNashim: 'included', westernBuilding: 'open_yard' } },
];

// The viewer rebuilds the Kevesh and removable walls on every reading, so match by value (bounds, base and a few
// heights) with multiplicity rather than by object identity.
const keyOf = ({ x: [x0, x1], z: [z0, z1], base, top }) =>
  JSON.stringify([x0, x1, z0, z1, base, [0.1, 0.5, 0.9].flatMap((u) => [0.2, 0.8].map((v) => top(x0 + u * (x1 - x0), z0 + v * (z1 - z0))))]);

/** WalkGround solids that appear when `options` is applied on top of `without`. */
function walkAdded(walk, defaults, options, without) {
  walk.setShittah({ ...defaults, ...without });
  const before = new Map();
  for (const solid of walk.solids) before.set(keyOf(solid), (before.get(keyOf(solid)) ?? 0) + 1);
  walk.setShittah({ ...defaults, ...options });
  return walk.solids.filter((solid) => {
    const key = keyOf(solid), left = before.get(key) ?? 0;
    if (left > 0) before.set(key, left - 1);
    return left === 0;
  });
}

const SAMPLES = 24;
function reach(solids, x, z, topOf, baseOf) {
  let top = -Infinity, base = Infinity;
  for (const s of solids) {
    if (x < s.x0 || x >= s.x1 || z < s.z0 || z >= s.z1) continue;
    const y = topOf(s, x, z);
    if (!Number.isFinite(y)) continue;
    top = Math.max(top, y);
    base = Math.min(base, baseOf(s));
  }
  return { top, base };
}

/**
 * Assert that every Chel case has the same standing surface (top and base) in the compiled specs and in WalkGround,
 * sampled across every solid on either side. Needs a WalkGround already set to `bayis_shlishi`.
 */
export function assertChelParity({ walk, defaults, specs, compileToSolids, solidTop }) {
  for (const { name, ids, when, without } of CHEL_CASES) {
    const ref = walkAdded(walk, defaults, when, without).map((s) => ({ x0: s.x[0], x1: s.x[1], z0: s.z[0], z1: s.z[1], base: s.base, top: s.top }));
    const compiled = ids.flatMap((id) => compileToSolids(specs[id], when));
    assert.ok(ref.length > 0, `${name}: WalkGround adds no Chel`);
    assert.ok(compiled.length > 0, `${name}: spec compiles no Chel colliders (WalkGround adds ${ref.length})`);
    const all = [...ref, ...compiled];
    for (const b of all) {
      for (let i = 0; i < SAMPLES; i++) for (let j = 0; j < SAMPLES; j++) {
        const x = b.x0 + ((i + 0.37) / SAMPLES) * (b.x1 - b.x0), z = b.z0 + ((j + 0.61) / SAMPLES) * (b.z1 - b.z0);
        const a = reach(ref, x, z, (s) => s.top(x, z), (s) => s.base);
        const c = reach(compiled, x, z, (s) => solidTop(s, x, z), (s) => s.y0);
        assert.ok(Math.abs(a.top - c.top) < 1e-9 && (a.base === c.base || Math.abs(a.base - c.base) < 1e-9),
          `${name}: spec and WalkGround disagree at x=${x.toFixed(3)} z=${z.toFixed(3)}: WalkGround top ${a.top} base ${a.base}, spec top ${c.top} base ${c.base}`);
      }
    }
  }
}
