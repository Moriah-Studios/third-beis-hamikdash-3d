# SPDX-License-Identifier: GPL-3.0-or-later
"""
The Blender side of `bake-mantaflow-blood-fluid.mjs`: it runs one Mantaflow FLIP simulation of blood and writes its surface, frame by frame.

    blender -b --factory-startup -P scripts/baku/mantaflow-blood-fluid.py -- job.json

`job.json` holds the scene of one rite (see `RITES` in the .mjs). All lengths are metres and all times are seconds. The frame of the simulation has +X along
the throw, +Z up, and its origin where the blood strikes. The result is `<out>/frames.json` with one `<out>/frame-NNN.bin` for each kept frame:
float32 positions, float32 velocities, float32 thickness and uint32 triangles of a closed surface.

What is solved is the Navier-Stokes equation of a free liquid: FLIP particles (ratio 0.97), pressure projection, diffusion with the viscosity of blood,
and the pressure jump of its surface tension. Nothing here draws a tube or a curve: every triangle comes out of the solver.
"""
import json
import math
import os
import sys
import time

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

JOB = json.load(open(sys.argv[sys.argv.index('--') + 1]))
OUT = JOB['out']
VOXEL = JOB['voxel']
FPS = JOB['fps']
FRAMES = JOB['frames']

# Blood: density (kg/m^3), dynamic viscosity (Pa s) and surface tension (N/m) at the warmth of the body.
RHO, MU, SIGMA = JOB['density'], JOB['viscosity'], JOB['surfaceTension']
# Mantaflow counts 2.5 of its units of time in a second (`frameLengthRaw = 0.1 * 25` in the script that Blender exports), and cells instead of metres.
UNITS_PER_SECOND = 2.5
NU_SOLVER = MU / RHO / UNITS_PER_SECOND
SIGMA_SOLVER = SIGMA / RHO / VOXEL**3 / UNITS_PER_SECOND**2


def real_forces():
    """
    Two forces of real blood that Blender 5.3 does not hand to Mantaflow.

    Surface tension: Blender offers it for liquids, but its script asks for the pressure without the level set of the liquid, and then Mantaflow leaves the
    tension out: a thread of water at rest never draws itself together. This gives the solver what it needs: the level set, so that the pressure at the
    surface itself is known (the ghost fluid method), and the jump of the pressure there, which is tension times curvature.

    Drag of the stone: a wall is smooth to the solver, so what lies on it would fall as fast as a stone. Real blood sticks to the wall, and a film of the
    thickness h that runs down it loses 3 nu / h^2 of its speed in each second. No cell is as thin as such a film, so the drag acts on the cells that touch
    the stone. A stream that is thicker does not feel it, so it begins (`from`) when the throw has spread, and is whole at `to`.
    """
    # Blender must have started its solver before Python may touch it: a liquid of a few cells does that.
    bpy.ops.wm.read_factory_settings(use_empty=True)
    d = fluid(box('start', (0, 0, 0), (1, 1, 1)), 'DOMAIN')
    d.domain_type, d.resolution_max, d.cache_type = 'LIQUID', 8, 'ALL'
    d.cache_directory, d.cache_frame_start, d.cache_frame_end = os.path.join(OUT, 'start'), 1, 1
    bpy.context.view_layer.objects.active = bpy.data.objects['start']
    bpy.ops.fluid.bake_all()
    import manta
    solve = manta.solvePressure
    film = JOB.get('film')
    clock = {'s': 0.0}

    def drag(scope, end, vel):
        solver = scope['s' + end]
        share, place, keep = [f'{name}_s{end}' for name in ('dragShare', 'dragPlace', 'dragKeep')]
        now, dt = clock['s'], solver.timestep / UNITS_PER_SECOND
        clock['s'] += dt
        whole = 3 * MU / RHO / film['thick']**2
        rate = whole * (1 if film['to'] <= 0 else smooth(now, film['from'], film['to']))
        if rate * dt < 1e-5:
            return
        if share not in scope:
            # They live in the script of Blender, under names that it clears away when it is done.
            scope[share], scope[place], scope[keep] = solver.create(manta.RealGrid), solver.create(manta.RealGrid), solver.create(manta.MACGrid)
            # Only the stone in this box is wet. The bowl is not in it.
            # In the grooves of the dressed stone a film is thicker, and there it runs ahead of the rest in rivulets (`runs`: from and to, along y).
            lo, hi = film['box']
            for (y0, y1), value in [((lo[1], hi[1]), 1.0)] + [(run, film['slip']) for run in film.get('runs', [])]:
                a, b = [[(x - o) / VOXEL for x, o in zip(corner, JOB['domain'][0])] for corner in ((lo[0], y0, lo[2]), (hi[0], y1, hi[2]))]
                solver.create(manta.Box, p0=manta.vec3(*a), p1=manta.vec3(*b)).applyToGrid(grid=scope[place], value=value)
        # 1 in the cells up to `reach` before the stone, 0 from one cell farther on.
        share, place, keep = scope[share], scope[place], scope[keep]
        share.copyFrom(scope['phiObs_s' + end])
        share.multConst(-1.0)
        share.addConst(film['reach'] / VOXEL + 1.0)
        share.clamp(0.0, 1.0)
        share.mult(place)
        share.multConst(math.exp(-rate * dt) - 1.0)
        share.addConst(1.0)
        manta.copyRealToVec3(sourceX=share, sourceY=share, sourceZ=share, target=keep)
        vel.mult(keep)

    def solve_pressure(**call):
        scope = sys._getframe(1).f_globals
        end = next(name[5:] for name in scope if name.startswith('phi_s') and name[5:].isdigit())
        phi, curvature, solver = scope['phi_s' + end], scope['curvature_s' + end], scope['s' + end]
        if film:
            drag(scope, end, call['vel'])
        manta.getCurvature(curv=curvature, grid=phi, h=1.0)
        # Nothing smaller than a cell has a curvature that the grid could know.
        curvature.clamp(-1.0, 1.0)
        # The pressure of the solver holds the length of the step already.
        call.update(phi=phi, curv=curvature, surfTens=SIGMA_SOLVER * solver.timestep)
        return solve(**call)
    manta.solvePressure = solve_pressure


def mesh_object(name, verts, faces):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([tuple(v) for v in verts], [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def outward(obj):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(obj.data)
    bm.free()
    return obj


def box(name, lo, hi):
    v = [(x, y, z) for x in (lo[0], hi[0]) for y in (lo[1], hi[1]) for z in (lo[2], hi[2])]
    return outward(mesh_object(name, v, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]))


def lathe(name, profile, segments=48):
    """A closed solid of revolution about Z. The profile runs from the axis to the axis."""
    verts, faces, rows = [], [], []
    for r, z in profile:
        if r < 1e-9:
            rows.append([len(verts)])
            verts.append((0, 0, z))
        else:
            rows.append(list(range(len(verts), len(verts) + segments)))
            verts += [(r * math.cos(2 * math.pi * k / segments), r * math.sin(2 * math.pi * k / segments), z) for k in range(segments)]
    for a, b in zip(rows, rows[1:]):
        for k in range(segments):
            n = (k + 1) % segments
            if len(a) == 1 and len(b) == 1:
                continue
            if len(a) == 1:
                faces.append((a[0], b[k], b[n]))
            elif len(b) == 1:
                faces.append((a[k], b[0], a[n]))
            else:
                faces.append((a[k], b[k], b[n], a[n]))
    return outward(mesh_object(name, verts, faces))


def cut(obj, point, normal):
    """Keep the part of a closed body that lies on the side to which `normal` does not point, and close it again."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
    done = bmesh.ops.bisect_plane(bm, geom=geom, plane_co=point, plane_no=normal, clear_outer=True)
    edges = [e for e in done['geom_cut'] if isinstance(e, bmesh.types.BMEdge)]
    if edges:
        bmesh.ops.holes_fill(bm, edges=edges, sides=0)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    volume = abs(bm.calc_volume()) if bm.faces else 0
    bm.to_mesh(obj.data)
    bm.free()
    return volume


# The Mizrak of `korbanosStage.ts` (`makeGeos().bowl`), in metres: the inside as it is drawn, and the outside made 2 cm thicker so that no particle
# tunnels through a wall that is thinner than a cell.
BOWL_INSIDE = [(0, 0.014), (0.045, 0.018), (0.088, 0.05), (0.11, 0.092), (0.119, 0.097)]
BOWL_BACK = [(0.126, 0.094), (0.137, 0.08), (0.12, 0.03), (0.075, -0.008), (0, -0.012)]
LIP_FORWARD, LIP_UP = 0.1215, 0.0954


def smooth(x, a, b):
    t = min(1, max(0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def bowl_matrix(lip, tilt):
    """The bowl with its forward lip at `lip`, tilted forward by `tilt`: `lipOf` in korbanosStage.ts, with +X forward and +Z up."""
    turn = Matrix.Rotation(tilt, 4, 'Y')
    return Matrix.Translation(Vector(lip) - turn @ Vector((LIP_FORWARD, 0, LIP_UP))) @ turn


def fluid(obj, kind):
    mod = obj.modifiers.new('Fluid', 'FLUID')
    mod.fluid_type = kind
    return {'DOMAIN': lambda: mod.domain_settings, 'FLOW': lambda: mod.flow_settings, 'EFFECTOR': lambda: mod.effector_settings}[kind]()


def effector(obj, moving=False):
    s = fluid(obj, 'EFFECTOR')
    s.effector_type = 'COLLISION'
    s.surface_distance = 0
    s.subframes = 3 if moving else 0
    return obj


def liquid(obj, behavior, velocity):
    s = fluid(obj, 'FLOW')
    s.flow_type = 'LIQUID'
    s.flow_behavior = behavior
    s.surface_distance = 0
    s.use_initial_velocity = True
    s.velocity_factor = 0
    s.velocity_coord = [v * VELOCITY_GAIN for v in velocity]
    return s


# Blender hands an initial velocity to the solver in a unit of its own. The gain is measured by `--calibrate` in the .mjs: with it the blood leaves at the
# speed that is asked for.
VELOCITY_GAIN = JOB['velocityGain']


def ballistic(start, end, flight):
    """The speed with which a thing leaves `start` to come down on `end` after `flight` seconds. The solver lets weight act for one frame before anything moves."""
    out = [(b - a) / flight for a, b in zip(start, end)]
    out[2] += 9.81 * flight / 2 + 9.81 / FPS
    return out


# ---------------------------------------------------------------------------
# The three rites
# ---------------------------------------------------------------------------

def scene_zerikah(p):
    """
    The throw: blood lies in the Mizrak and leaves it with the speed of the swing. It flies by its own weight to the edge of the altar, whose two walls go
    back from the origin at 45 degrees to either side.
    """
    far = 1.2
    wedge = [(0, 0), (far, far), (far, -far)]
    effector(outward(mesh_object('altar', [(x, y, z) for z in (-3, 3) for x, y in wedge], [(0, 1, 2), (3, 4, 5), (0, 1, 4, 3), (1, 2, 5, 4), (2, 0, 3, 5)])))
    bowl = effector(lathe('mizrak', BOWL_INSIDE + BOWL_BACK), moving=True)
    lip = p['lip']
    for f in range(FRAMES + 1):
        # `tick` of `buildZerikah`: while the blood goes out the lip stays in its place and the bowl tilts on.
        s = f / FPS
        forth = 1 - smooth(s, p['lasts'], p['lasts'] + 0.55)
        bowl.matrix_world = bowl_matrix(lip, forth * (0.45 + 0.5 * smooth(s, 0, p['lasts'])))
        bowl.keyframe_insert('location', frame=f + 1)
        bowl.keyframe_insert('rotation_euler', frame=f + 1)
    # The swing has pressed the blood up to the forward lip, and there it leaves the bowl as a thin sheet. The lip is round and the bowl is tilted, so the
    # sheet is bent as the lip is: its sides leave farther back and higher than its middle (`cup`). It begins narrow, where the lip is lowest, is broad when
    # the most blood goes over the lip (`broad`), and ends in a tail as the bowl runs empty (`open`, `close`: its breadth then, against the broadest). What
    # comes first is a little faster than what comes last, so the sheet is drawn out on its way. The round lip throws it apart to both sides (`fan`), its
    # middle goes ahead of its sides (`lag`), and no hand throws evenly (`rough`): so it opens in the air as a fan, thin and ragged.
    width, thick, back, emit = p['width'], p['thick'], p['back'], p['emit']
    launch = ballistic(lip, p['aim'], p['flights'][0])
    slope = math.atan2(launch[2], launch[0])
    turn = Matrix.Rotation(-slope, 4, 'Y')
    # It lies along the way of the throw, just over the lip.
    lift = Matrix.Translation(Vector(lip) + turn @ Vector((0, 0, thick / 2 + p['over']))) @ turn @ Matrix.Translation((-LIP_FORWARD, 0, 0))
    strips, rows = p['strips'], 3
    for n in range(strips):
        bow = []
        for k in range(rows + 1):
            place = 2 * (n + k / rows) / strips - 1
            angle = place * width / 0.119
            # The sheet is thinner to its sides, as what runs over a round lip is.
            half = thick / 2 * math.sqrt(max(0.16, 1 - place**2))
            rise = p['cup'] * place**2
            for r, z in ((LIP_FORWARD - back, rise - half), (LIP_FORWARD, rise - half), (LIP_FORWARD, rise + half), (LIP_FORWARD - back, rise + half)):
                bow.append((r * math.cos(angle), r * math.sin(angle), z))
        faces = [(0, 1, 2, 3), tuple(4 * rows + i for i in (3, 2, 1, 0))]
        faces += [(4 * k + i, 4 * k + 4 + i, 4 * k + 4 + (i + 1) % 4, 4 * k + (i + 1) % 4) for k in range(rows) for i in range(4)]
        strip = outward(mesh_object(f'blood-{n}', bow, faces))
        source = liquid(strip, 'INFLOW', launch)
        # The breadth changes while the blood flows, and not only once in each frame.
        source.subframes = 4
        side = (2 * n + 1) / strips - 1
        for f in range(FRAMES + 1):
            s = f / FPS
            u = min(1, s / emit)
            broad = p['open'] + (1 - p['open']) * smooth(u, 0, p['broad']) - (1 - p['close']) * smooth(u, p['broad'], 1)
            strip.matrix_world = lift @ Matrix.Diagonal((1, broad, 1, 1))
            strip.keyframe_insert('location', frame=f + 1)
            strip.keyframe_insert('rotation_euler', frame=f + 1)
            strip.keyframe_insert('scale', frame=f + 1)
            flight = p['flights'][0] + (p['flights'][1] - p['flights'][0]) * u + p['lag'] * side**2
            uneven = math.sin(n * 2.4 + u * 5.1 + 0.6) * 0.6 + math.sin(n * 4.1 - u * 9.3) * 0.4
            x, y, z = ballistic(lip, p['aim'], flight)
            source.velocity_coord = [v * VELOCITY_GAIN for v in (x * (1 + p['rough'] * uneven), y + p['fan'] * broad * (side + 0.35 * uneven), z * (1 + p['rough'] * uneven))]
            source.keyframe_insert('velocity_coord', frame=f + 1)
            source.use_inflow = s < emit - 1e-6
            source.keyframe_insert('use_inflow', frame=f + 1)
    for side in (1, -1):
        cling((0, 0, 0), Vector((-1, side, 0)).normalized(), p['cling'], p['skin'])


# What a field of Blender does to a liquid at rest: strength 1 gives about this many m/s^2, and a tenth less with each m/s. `--calibrate` measures it.
FIELD = 12.4


def cling(at, normal, pull, reach):
    """A wall that is wet: it draws the blood that is within `reach` metres before it to itself, with `pull` m/s^2. The solver knows no wetting of its own."""
    field = bpy.data.objects.new('wet', None)
    bpy.context.scene.collection.objects.link(field)
    field.matrix_world = Matrix.Translation(at) @ normal.to_track_quat('Z', 'Y').to_matrix().to_4x4()
    # Only the operator gives an object a field.
    with bpy.context.temp_override(object=field, active_object=field, selected_objects=[field]):
        bpy.context.view_layer.objects.active = field
        bpy.ops.object.forcefield_toggle()
    f = field.field
    f.type, f.shape, f.falloff_type, f.falloff_power = 'FORCE', 'PLANE', 'SPHERE', 0
    f.use_max_distance, f.distance_max = True, reach
    f.strength = -pull / FIELD


def drain(centre, near, far, low, high, segments=48):
    """A ring that takes away the blood that has run off, so that a pour can go on for ever."""
    verts = [(centre + r * math.cos(2 * math.pi * k / segments), r * math.sin(2 * math.pi * k / segments), z) for k in range(segments) for r, z in ((near, low), (far, low), (far, high), (near, high))]
    faces = [(4 * k + i, (4 * k + 4 + i) % len(verts), (4 * k + 4 + (i + 1) % 4) % len(verts), 4 * k + (i + 1) % 4) for k in range(segments) for i in range(4)]
    s = fluid(outward(mesh_object('drain', verts, faces)), 'FLOW')
    s.flow_type, s.flow_behavior = 'LIQUID', 'OUTFLOW'
    s.surface_distance = 0


def scene_shefichah(p):
    """A steady pour over the lip of a tilted Mizrak, onto a wall or onto the top of the Yesod."""
    floor, wall = p['floor'], p['wall']
    effector(box('yesod', (-2, -2, floor - 1), (2, 2, floor)))
    if wall is not None:
        effector(box('altar', (wall, -2, -2), (wall + 1, 2, 2)))
    # The blood spreads on the stone as far as this about the place that it strikes, and what runs on is not followed.
    drain(wall or 0, p['basin'], p['basin'] + 0.06, floor - 0.02, floor + 0.03)
    bowl = effector(lathe('mizrak', BOWL_INSIDE + BOWL_BACK))
    bowl.matrix_world = bowl_matrix(p['lip'], p['tilt'])
    # The blood wells up behind the lip, a little broader than it is thick, and runs over it.
    (w, h, long), lip = p['source'], p['lip']
    slope = math.atan2(p['launch'][2], p['launch'][0])
    source = box('source', (-long, -w / 2, 0), (0, w / 2, h))
    turn = Matrix.Rotation(-slope, 4, 'Y')
    source.data.transform(Matrix.Translation(Vector(lip) + turn @ Vector((0, 0, p['over']))) @ turn)
    flow = liquid(source, 'INFLOW', p['launch'])
    # No hand holds a bowl quite still. It wavers so that after `round` frames it does the same again, and then the pour can go round without a jump.
    x, y, z = p['launch']
    for f in range(FRAMES + 1):
        turn = 2 * math.pi * f / p['round']
        more = 1 + p['waver'] * (0.6 * math.sin(turn) + 0.4 * math.sin(3 * turn + 1))
        flow.velocity_coord = [v * VELOCITY_GAIN for v in (x * more, y + p['sway'] * (0.6 * math.sin(turn + 2) + 0.4 * math.sin(2 * turn)), z * more)]
        flow.keyframe_insert('velocity_coord', frame=f + 1)


def scene_hazaah(p):
    """
    Blood that is flicked off a finger. The frame falls and flies with its head, so there is no weight in it. What leaves the finger last is the slowest, so
    the blood is drawn out into a thread, and its surface tension pinches the thread into drops, as Plateau and Rayleigh describe.
    """
    long, head, neck, slices = p['long'], p['head'], p['neck'], p['slices']

    def radius(u):
        """Half the breadth of the thread at `u`, from its head (0) to its tail (1). No finger lets go of blood evenly."""
        bulb = math.sqrt(max(0, 1 - ((u - 0.09) / 0.09) ** 2)) if u < 0.18 else 0
        thread = neck * (1 - 0.35 * u) * (1 + 0.26 * math.sin(u * 23 + 0.7) + 0.1 * math.sin(u * 41 + 2))
        return max(head * bulb, thread * math.sqrt(max(0, min(1, (1 - u) / 0.06, u / 0.06))))
    for k in range(slices):
        a, b = k / slices, (k + 1) / slices
        ring = [(radius(a + (b - a) * i / 6), (a + (b - a) * i / 6) * long) for i in range(7)]
        part = lathe(f'thread-{k}', [(0, ring[0][1])] + [q for q in ring if q[0] > 1e-5] + [(0, ring[-1][1])], 20)
        part.data.transform(Matrix.Rotation(-math.pi / 2, 4, 'Y'))
        u = (a + b) / 2
        for v in part.data.vertices:
            v.co.y += p['sway'] * math.sin(-v.co.x / long * 5)
            v.co.z += p['sway'] * math.sin(-v.co.x / long * 3.4 + 1)
        outward(part)
        liquid(part, 'GEOMETRY', (-p['slower'] * u, p['swing'] * math.sin(u * 9), p['swing'] * math.cos(u * 7)))
    bpy.context.scene.use_gravity = False


def scene_fall(p):
    """Calibration: a block of liquid that is thrown and falls, or is drawn aside by a wet wall, or lies on a wall and runs down it."""
    half = p.get('half', [0.03, 0.03, 0.03])
    source = box('block', [-h for h in half], half)
    source.data.transform(Matrix.Translation(p['at']))
    liquid(source, 'GEOMETRY', p['launch'])
    if 'cling' in p:
        cling((p['at'][0] - 0.1, 0, 0), Vector((1, 0, 0)), p['cling'], 5)
    if 'wall' in p:
        effector(box('altar', (p['wall'], -2, -2), (p['wall'] + 1, 2, 2)))


# ---------------------------------------------------------------------------
# The simulation
# ---------------------------------------------------------------------------

def simulate():
    real_forces()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.fps = FPS
    sc.frame_start, sc.frame_end = 1, FRAMES
    sc.gravity = (0, 0, -9.81)
    lo, hi = JOB['domain']
    # Whole cells in each direction, so that a cell is a cube of just this size.
    cells = [max(8, round((b - a) / VOXEL)) for a, b in zip(lo, hi)]
    hi = [a + n * VOXEL for a, n in zip(lo, cells)]
    domain = box('domain', lo, hi)
    d = fluid(domain, 'DOMAIN')
    d.domain_type = 'LIQUID'
    d.resolution_max = max(cells)
    d.simulation_method = 'FLIP'
    d.flip_ratio = 0.97
    d.time_scale = 1
    d.use_adaptive_timesteps = True
    d.cfl_condition = JOB['cfl']
    d.timesteps_min, d.timesteps_max = JOB['substeps']
    d.particle_number, d.particle_min, d.particle_max = 2, JOB['particleMin'], 16
    d.particle_randomness = 0.1
    d.particle_radius = JOB['particleRadius']
    d.particle_band_width = 3
    d.use_fractions = True
    d.fractions_distance = 0.5
    d.use_diffusion = True
    d.viscosity_exponent = 6
    d.viscosity_base = NU_SOLVER * 1e6
    d.surface_tension = min(100, SIGMA_SOLVER)
    # The surface: twice as fine as the solver, from the particles, with the drops that leave it.
    d.use_mesh = True
    d.mesh_generator = 'IMPROVED'
    d.mesh_scale = JOB['meshScale']
    d.mesh_particle_radius = JOB['meshRadius']
    d.mesh_smoothen_pos, d.mesh_smoothen_neg = JOB['meshSmooth']
    d.mesh_concave_upper, d.mesh_concave_lower = 3.5, 0.4
    for side in ('front', 'back', 'right', 'left', 'top', 'bottom'):
        setattr(d, 'use_collision_border_' + side, False)
    d.cache_directory = os.path.join(OUT, 'cache')
    d.cache_type = 'ALL'
    d.cache_frame_start, d.cache_frame_end = 1, FRAMES
    {'zerikah': scene_zerikah, 'shefichah': scene_shefichah, 'hazaah': scene_hazaah, 'fall': scene_fall}[JOB['scene']](JOB['params'])
    if not sc.use_gravity:
        d.gravity = (0, 0, 0)
    bpy.context.view_layer.objects.active = domain
    domain.select_set(True)
    print(f"{JOB['name']}: {cells[0]} x {cells[1]} x {cells[2]} cells of {VOXEL * 1000:.1f} mm ({math.prod(cells) / 1e6:.1f} M), surface tension {SIGMA_SOLVER:.1f}, viscosity {NU_SOLVER * 1e6:.2f}e-6", flush=True)
    start = time.time()
    if bpy.ops.fluid.bake_all() != {'FINISHED'}:
        raise RuntimeError('Mantaflow did not finish')
    print(f'solved in {time.time() - start:.0f} s', flush=True)
    return domain, np.array(lo)


# ---------------------------------------------------------------------------
# From the surface of the solver to a small closed mesh
# ---------------------------------------------------------------------------

def velocity_field(frame, origin):
    """The velocity of the liquid in metres per second, at any place."""
    import openvdb
    path = os.path.join(OUT, 'cache', 'data', f'fluid_data_{frame:04d}.vdb')
    grid = openvdb.read(path, 'velocity')
    lo, hi = grid.evalActiveVoxelBoundingBox()
    shape = [b - a + 1 for a, b in zip(lo, hi)]
    if min(shape) < 1:
        return lambda p: np.zeros_like(p)
    field = np.zeros((*shape, 3), np.float32)
    grid.copyToArray(field, ijk=lo)
    known = (np.abs(field).sum(axis=3) > 1e-9).astype(np.float32)
    scale = VOXEL * UNITS_PER_SECOND

    def at(p):
        q = (p - origin) / VOXEL - 0.5 - np.array(lo)
        base = np.floor(q).astype(int)
        t = q - base
        total, weight = np.zeros_like(p), np.zeros(len(p))
        for c in range(8):
            o = np.array([c & 1, c >> 1 & 1, c >> 2 & 1])
            w = np.prod(np.where(o, t, 1 - t), axis=1)
            i = np.clip(base + o, 0, np.array(shape) - 1)
            seen = known[i[:, 0], i[:, 1], i[:, 2]] * w
            total += field[i[:, 0], i[:, 1], i[:, 2]] * seen[:, None]
            weight += seen
        return total / np.maximum(weight, 1e-6)[:, None] * scale
    return at


def islands(bm):
    seen, out = set(), []
    for v in bm.verts:
        if v.index in seen:
            continue
        stack, part = [v], []
        seen.add(v.index)
        while stack:
            a = stack.pop()
            part.append(a)
            for e in a.link_edges:
                b = e.other_vert(a)
                if b.index not in seen:
                    seen.add(b.index)
                    stack.append(b)
        out.append(part)
    return out


def island_volume(part):
    faces = {f for v in part for f in v.link_faces}
    return sum(f.verts[0].co.dot(f.verts[1].co.cross(f.verts[2].co)) for f in faces) / 6


def is_closed(bm):
    return all(len(e.link_faces) == 2 for e in bm.edges)


def reduce(bm, target):
    """Collapse edges until about `target` triangles are left. The surface stays closed."""
    count = len(bm.faces)
    if count <= target:
        return bm
    mesh = bpy.data.meshes.new('reduce')
    bm.to_mesh(mesh)
    obj = bpy.data.objects.new('reduce', mesh)
    bpy.context.scene.collection.objects.link(obj)
    mod = obj.modifiers.new('Decimate', 'DECIMATE')
    mod.ratio = target / count
    mod.use_collapse_triangulate = True
    got = obj.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    out = bmesh.new()
    out.from_mesh(got)
    bpy.data.objects.remove(obj)
    bpy.data.meshes.remove(mesh)
    bm.free()
    return out


def tidy(bm):
    """
    Make sure that every edge belongs to just two faces. Where a part of the blood does not, it is made anew from small cubes, which are always closed, so
    that no blood is lost.
    """
    bmesh.ops.triangulate(bm, faces=bm.faces)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    bm.verts.index_update()
    bad = {v.index for e in bm.edges if len(e.link_faces) != 2 for v in e.verts} | {v.index for v in bm.verts if not v.is_manifold}
    if bad:
        sick = [part for part in islands(bm) if any(v.index in bad for v in part)]
        for part in sick:
            keep = {v.index: k for k, v in enumerate(part)}
            faces = list({f for v in part for f in v.link_faces})
            mesh = bpy.data.meshes.new('sick')
            mesh.from_pydata([v.co[:] for v in part], [], [[keep[v.index] for v in f.verts] for f in faces])
            obj = bpy.data.objects.new('sick', mesh)
            bpy.context.scene.collection.objects.link(obj)
            mod = obj.modifiers.new('Remesh', 'REMESH')
            mod.mode, mod.voxel_size, mod.adaptivity = 'VOXEL', VOXEL * 0.6, 0
            count = len(faces)
            got = obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
            whole = bmesh.new()
            whole.from_mesh(got.to_mesh())
            bmesh.ops.triangulate(whole, faces=whole.faces)
            whole = reduce(whole, max(20, count))
            bmesh.ops.triangulate(whole, faces=whole.faces)
            if is_closed(whole) and len(whole.faces):
                healed = bpy.data.meshes.new('healed')
                whole.to_mesh(healed)
                bm.from_mesh(healed)
                bpy.data.meshes.remove(healed)
            else:
                print(f'  a part of {count} triangles could not be closed and is left out', flush=True)
            whole.free()
            bpy.data.objects.remove(obj)
            bpy.data.meshes.remove(mesh)
        bmesh.ops.delete(bm, geom=[v for part in sick for v in part], context='VERTS')
    bm.normal_update()
    bm.verts.index_update()


def keep_out(bm, solid):
    """
    Move what lies in the stone to just before it. For the corner of the altar (`wedge`: x > |y|) a triangle that goes round the edge must also stay
    before the edge itself.
    """
    gap = 0.0006
    if solid == 'wedge':
        for v in bm.verts:
            depth = (v.co.x - abs(v.co.y)) / math.sqrt(2) + gap
            if depth > 0:
                side = 1 if v.co.y >= 0 else -1
                v.co.x -= depth / math.sqrt(2)
                v.co.y += side * depth / math.sqrt(2)
        for _ in range(40):
            moved = 0
            for e in bm.edges:
                a, b = e.verts[0].co, e.verts[1].co
                if a.y * b.y >= 0:
                    continue
                t = a.y / (a.y - b.y)
                x = min(a.x + (b.x - a.x) * t + gap, VOXEL)
                if x > 1e-7:
                    a.x -= x
                    b.x -= x
                    moved += 1
            if not moved:
                break
        return
    for axis, at in solid:
        for v in bm.verts:
            # The stone lies behind `at` on the wall and below it on the floor.
            if axis == 'x' and v.co.x > at - gap:
                v.co.x = at - gap
            elif axis == 'z' and v.co.z < at + gap:
                v.co.z = at + gap


def thickness(bm):
    """How much blood lies behind each corner, seen from outside, in metres."""
    tree = BVHTree.FromBMesh(bm)
    out = []
    for v in bm.verts:
        n = v.normal
        at = v.co - n * 1e-4
        hit = tree.ray_cast(at, -n, 0.06)
        out.append(hit[3] if hit[0] is not None else 0.002)
    out = np.array(out, np.float32)
    # A ray that slips past an edge says nothing about its neighbours.
    for _ in range(2):
        out = np.array([0.5 * out[v.index] + 0.5 * np.mean([out[e.other_vert(v).index] for e in v.link_edges]) for v in bm.verts], np.float32)
    return out


def surface(domain, frame):
    bpy.context.scene.frame_set(frame)
    got = domain.evaluated_get(bpy.context.evaluated_depsgraph_get())
    mesh = got.to_mesh()
    bm = bmesh.new()
    bm.from_mesh(mesh)
    got.to_mesh_clear()
    bm.transform(domain.matrix_world)
    return bm


def meniscus(bm, wall, floor):
    """
    Blood wets the stone: what runs down a wall goes over into the pool below it in a hollow curve. The solver knows no wetting, and all along the corner
    between the wall and the floor it leaves the lowest film of the wall hanging one or two cells above the pool. Here that corner is filled: a bead of the
    height that the film leaves open, hollow to the outside and lower at both ends, is joined with the blood into one skin. It goes on beside the film as long
    as blood lies both at the foot of the wall and a little before it, so that no dry place is left between the two.
    """
    step, deep = VOXEL * 0.7, VOXEL * 0.7
    at = np.array([(wall - v.co.x, v.co.y, v.co.z - floor, v.normal.z) for v in bm.verts])
    beads, bead = [], []
    for k in range(math.floor(at[:, 1].min() / step), math.ceil(at[:, 1].max() / step) + 1):
        here = at[abs(at[:, 1] - k * step) < step]
        near = here[here[:, 0] < 2.5 * VOXEL]
        under = near[(near[:, 3] < -0.3) & (near[:, 2] > 1.2 * VOXEL) & (near[:, 2] < 6 * VOXEL)]
        # From here up the film lies on the wall, and from there on the pool lies on the floor.
        high = (under[:, 2].min() if len(under) else 2.5 * VOXEL) + 1.5 * VOXEL
        film = near[abs(near[:, 2] - high) < VOXEL]
        pool = here[(here[:, 2] < 3 * VOXEL) & (here[:, 3] > 0.3) & (here[:, 0] > 2.5 * VOXEL) & (here[:, 0] < 7 * VOXEL)]
        if len(film):
            # The bead goes out until it is well inside the pool. Where there is no pool, the film still comes down to the floor, on a small foot.
            thick = film[:, 0].max()
            foot = (np.median(pool[:, 2]), max(3 * VOXEL, pool[:, 0].min() + 2.5 * VOXEL - thick)) if len(pool) else (0.5 * VOXEL, VOXEL)
            bead.append((k * step, thick, high, *foot))
            continue
        # Beside the film blood may lie along the foot of the wall, and the pool a little before it. Blood fills that furrow too.
        ridge = near[(near[:, 2] < 3 * VOXEL) & (near[:, 3] > 0.3)]
        if len(ridge) and len(pool):
            thick = np.median(ridge[:, 0])
            bead.append((k * step, thick, ridge[:, 2].max() - VOXEL, np.median(pool[:, 2]), pool[:, 0].min() + 2.5 * VOXEL - thick))
        elif bead:
            beads.append(bead)
            bead = []
    beads += [bead] if bead else []
    parts = []
    for bead in beads:
        if len(bead) < 6:
            continue
        # The numbers go from one place to the next without steps.
        size = np.array(bead)
        for _ in range(3):
            size[1:-1, 1:] = 0.25 * size[:-2, 1:] + 0.5 * size[1:-1, 1:] + 0.25 * size[2:, 1:]
        rounds, verts = 7, []
        for n, (y, thick, high, tall, wide) in enumerate(size):
            full = smooth(min(n, len(size) - 1 - n), -2, 2)
            x0, z0, x1, z1 = 0.96 * thick, 0.9 * tall, thick + wide, high + VOXEL
            ring = [(-deep, -deep), (-deep, z1)]
            for i in range(rounds + 1):
                t = i / rounds
                ring.append(((1 - t) ** 2 * x0 + 2 * t * (1 - t) * x0 + t * t * x1, (1 - t) ** 2 * z1 + 2 * t * (1 - t) * z0 + t * t * z0))
            ring.append((x1, -deep))
            verts += [(wall - x * (full if x > 0 else 1), y, floor + z * (full if z > 0 else 1)) for x, z in ring]
        m = rounds + 4
        faces = [tuple(range(m)), tuple(range(len(verts) - 1, len(verts) - 1 - m, -1))]
        faces += [(n * m + i, n * m + (i + 1) % m, n * m + m + (i + 1) % m, n * m + m + i) for n in range(len(size) - 1) for i in range(m)]
        parts.append(outward(mesh_object('meniscus', verts, faces)))
    if not parts:
        return bm
    for part in parts:
        bm.from_mesh(part.data)
        bpy.data.objects.remove(part)
    whole = remeshed(bm, VOXEL * 0.35)
    bm.free()
    return whole


def remeshed(bm, size):
    """The same blood in one skin that is always closed, made anew from cubes of `size` metres."""
    mesh = bpy.data.meshes.new('whole')
    bmesh.ops.triangulate(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    obj = bpy.data.objects.new('whole', mesh)
    bpy.context.scene.collection.objects.link(obj)
    mod = obj.modifiers.new('Remesh', 'REMESH')
    mod.mode, mod.voxel_size, mod.adaptivity = 'VOXEL', size, 0
    out = bmesh.new()
    out.from_mesh(obj.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh())
    bpy.data.objects.remove(obj)
    bpy.data.meshes.remove(mesh)
    bmesh.ops.triangulate(out, faces=out.faces)
    return out


def closed_body(bm, frame_no):
    """The surface of one frame: smoothed, small, closed, and before the stone. Returns None when no blood is there."""
    raw = len(bm.faces)
    # Without any blood Blender gives back the box of the domain.
    if raw <= 6:
        return None
    bmesh.ops.triangulate(bm, faces=bm.faces)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=VOXEL * 0.02)
    clip = JOB['clip']
    gone = [part for part in islands(bm) if clip and all(any(v.co[k] < clip[0][k] or v.co[k] > clip[1][k] for k in range(3)) for v in part)]
    bmesh.ops.delete(bm, geom=[v for part in gone for v in part], context='VERTS')
    bm.verts.index_update()
    parts = [(island_volume(p), p) for p in islands(bm)]
    # A bubble inside the blood is a part that looks inward, and nobody sees it. Drops too small to be seen go as well.
    small = [v for volume, p in parts if volume < JOB['smallest'] for v in p]
    drops = sorted((x for x in parts if x[0] >= JOB['smallest']), key=lambda x: -x[0])
    small += [v for _, p in drops[JOB['mostParts']:] for v in p]
    bmesh.ops.delete(bm, geom=small, context='VERTS')
    if not bm.faces:
        return None
    for _ in range(JOB['laplacian']):
        bmesh.ops.smooth_vert(bm, verts=bm.verts, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    if JOB.get('crease'):
        bm.normal_update()
        bm = meniscus(bm, *JOB['crease'])
    bm.verts.index_update()
    # The budget grows with the surface, up to its limit.
    area = sum(f.calc_area() for f in bm.faces)
    target = int(min(JOB['triangles'], max(60, area / JOB['areaPerTriangle'])))
    bm = reduce(bm, target)
    tidy(bm)
    keep_out(bm, JOB['solid'])
    bm.normal_update()
    if not bm.faces:
        return None
    print(f'  frame {frame_no}: {raw} -> {len(bm.faces)} triangles, {len(islands(bm))} parts, {bm.calc_volume() * 1e6:.0f} ml', flush=True)
    return bm


def export(domain, origin):
    record = []
    for frame in range(JOB['first'], FRAMES + 1):
        body = closed_body(surface(domain, frame), frame)
        if body is None:
            if record:
                break
            continue
        field = velocity_field(frame, origin)
        place = np.array([v.co[:] for v in body.verts], np.float32)
        moves = field(place.astype(np.float64)).astype(np.float32)
        deep = thickness(body)
        faces = np.array([[v.index for v in f.verts] for f in body.faces], np.uint32)
        name = f'frame-{frame:03d}.bin'
        with open(os.path.join(OUT, name), 'wb') as file:
            for part in (place, moves, deep, faces):
                file.write(part.tobytes())
        record.append({'file': name, 'time': (frame - 1) / FPS, 'verts': len(place), 'tris': len(faces), 'parts': len(islands(body)), 'volume': body.calc_volume(),
                       'centre': [float(x) for x in place.mean(axis=0)]})
        body.free()
    json.dump({'frames': record, 'blender': bpy.app.version_string, 'hash': bpy.app.build_hash.decode()}, open(os.path.join(OUT, 'frames.json'), 'w'))


def calibrate(domain):
    """For each frame: the centre of mass, the volume and the ends of the blood along x."""
    out = []
    for frame in range(1, FRAMES + 1):
        bm = surface(domain, frame)
        bmesh.ops.triangulate(bm, faces=bm.faces)
        total, centre = 0, Vector()
        for f in bm.faces:
            a, b, c = [v.co for v in f.verts]
            volume = a.dot(b.cross(c)) / 6
            total += volume
            centre += (a + b + c) / 4 * volume
        xs = [v.co.x for v in bm.verts]
        out.append([*(centre / total), total, min(xs), max(xs)] if total else None)
        bm.free()
    json.dump(out, open(os.path.join(OUT, 'fall.json'), 'w'))


os.makedirs(OUT, exist_ok=True)
DOMAIN, ORIGIN = simulate()
if JOB.get('calibrate'):
    calibrate(DOMAIN)
else:
    export(DOMAIN, ORIGIN)
if JOB.get('blend'):
    bpy.ops.wm.save_as_mainfile(filepath=JOB['blend'])
print('done', flush=True)
