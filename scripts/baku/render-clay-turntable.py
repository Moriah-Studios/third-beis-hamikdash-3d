# SPDX-License-Identifier: GPL-3.0-or-later
# Copyright (C) contributors of The Third Beis HaMikdash.
"""
Turntable sheets of a character GLB, in the layout of the Forge v2 reference sheets.

    blender --background --python scripts/baku/render-clay-turntable.py -- <character.glb> <full.png> <bust.png> [options]

Three sheets, 1344 x 756 pixels each, five orthographic views side by side: front, three quarters from in front, left
profile, three quarters from behind, back.

    <full.png>        whole figure: matte #9a9a9a clay above, the same clay with the quads of its mesh below
    <bust.png>        head and shoulders, in the same two rows
    <full>-pbr.png    the materials of the file: whole figure above, head and shoulders below (another place: --pbr=<file>)

Options:
    --pbr=<file>      where the shaded sheet goes
    --bare            clay without the normal and occlusion maps of the file: the plain mesh, as a retopology is judged
    --samples=<n>     light samples for each pixel (default 40)
    --scale=<n>       size of the picture as a multiple of 1344 x 756 (default 1)
    --sheets=<list>   which sheets to make: full,bust,pbr (default all)
    --turn=<degrees>  one more turn of all five views, to look at the other side

It renders with Cycles on the CPU, so it needs neither a screen nor a graphics card. A file that is packed with Meshopt
(public/models) is unpacked here first, because the importer of Blender does not read it.
"""
import json
import math
import os
import shutil
import struct
import sys
import tempfile
import time
import warnings

import bpy
import numpy as np
from mathutils import Matrix, Vector

# Blender 5.3 already warns of names that Blender 6 will drop.
warnings.simplefilter('ignore', DeprecationWarning)

CLAY = 0x9A / 255
BACKGROUND = (0x44 / 255,) * 3
WIDTH, HEIGHT = 1344, 756
# How far each view is turned, in degrees. A positive turn makes him look to the left of the picture, so one sees his left side.
FULL_TURNS = (0, 38, 90, -142, 180)
BUST_TURNS = (0, 38, 90, 142, 180)
SHEETS = ('full', 'bust', 'pbr')


def linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


# ---------------------------------------------------------------------------
# Meshopt: the vertices and the triangles of EXT_meshopt_compression, and two of its filters. What its specification calls invalid is refused here.
# ---------------------------------------------------------------------------

def shape(count, stride, strides, group=1):
    """The numbers in the file that say how much a stream holds. The decoder would fill an array of the wrong size from other ones."""
    if type(count) is not int or count < 1 or count % group:
        raise ValueError(f'a count of {count}' + (f' is not a whole number of groups of {group}' if group > 1 else ' is not possible'))
    if type(stride) is not int or stride not in strides:
        raise ValueError(f'a stride of {stride} bytes is not allowed')


def strict(read):
    """A decoder that runs past the end of its stream says so, instead of failing with an error of the list or the array it was reading."""
    def decode(data, *size):
        try:
            return read(data, *size)
        except (IndexError, ValueError) as error:
            raise ValueError(f'damaged Meshopt stream of {len(data)} bytes: {error}') from error
    return decode


def whole(at, tail, data, what):
    """The blocks have to end exactly where the tail begins. A stream that was cut short puts its tail in another place and would be read as wrong numbers."""
    if at + tail != len(data):
        raise ValueError(f'the {what} data end at byte {at} and the tail has {tail} bytes')


@strict
def decode_vertices(data, count, stride):
    shape(count, stride, range(4, 257, 4))
    if not data or data[0] not in (0xA0, 0xA1):
        raise ValueError('the header of a vertex stream is a0 or a1')
    version = data[0] & 1
    channels = stride // 4 if version else 0
    tail = max(stride + channels, 24 if version else 32)
    if len(data) < 1 + tail:
        raise ValueError('too short for a vertex stream')
    last = np.frombuffer(data, np.uint8, stride, len(data) - stride - channels).copy()
    kinds = data[len(data) - channels:] if channels else b'\0' * (stride // 4)
    # The low four bits of a channel are its mode, and the high four turn the bits of mode 2. All else is reserved.
    for kind in kinds:
        if kind & 15 > 2 or (kind & 15 < 2 and kind >> 4):
            raise ValueError(f'the channel mode {kind:#04x} is reserved')
    if any(data[len(data) - tail:len(data) - stride - channels]):
        raise ValueError('the padding before the tail is not empty')
    out = np.empty((count, stride), np.uint8)
    block = min(256, (8192 // stride) & ~15)
    at = 1
    for start in range(0, count, block):
        size = min(block, count - start)
        groups = (size + 15) // 16
        control = data[at:at + stride // 4] if version else None
        at += stride // 4 if version else 0
        deltas = np.zeros((stride, groups * 16), np.uint8)
        for k in range(stride):
            mode = (control[k // 4] >> ((k % 4) * 2)) & 3 if version else 0
            if mode == 2:
                continue
            if mode == 3:
                deltas[k, :size] = np.frombuffer(data, np.uint8, size, at)
                at += size
                continue
            header = data[at:at + (groups + 3) // 4]
            at += len(header)
            for g in range(groups):
                bits = (header[g // 4] >> ((g % 4) * 2)) & 3
                width = ((0, 1, 2, 4), (1, 2, 4, 8))[mode][bits] if version else (0, 2, 4, 8)[bits]
                if width == 0:
                    continue
                if width == 8:
                    deltas[k, g * 16:g * 16 + 16] = np.frombuffer(data, np.uint8, 16, at)
                    at += 16
                    continue
                packed = np.frombuffer(data, np.uint8, width * 2, at)
                at += width * 2
                values = np.unpackbits(packed).reshape(-1, width) if width > 1 else np.unpackbits(packed, bitorder='little').reshape(-1, 1)
                values = values @ (1 << np.arange(width - 1, -1, -1))
                escape = (1 << width) - 1
                for i, v in enumerate(values):
                    if v == escape:
                        v = data[at]
                        at += 1
                    deltas[k, g * 16 + i] = v
        for c in range(0, stride, 4):
            kind = kinds[c // 4]
            part = deltas[c:c + 4, :size].astype(np.uint32)
            if kind == 0:
                d = np.where(part & 1, ~(part >> 1), part >> 1).astype(np.uint8)
                out[start:start + size, c:c + 4] = (np.cumsum(d, axis=1, dtype=np.uint8) + last[c:c + 4, None]).T
            elif kind == 1:
                v = (part[0::2] | (part[1::2] << 8)).astype(np.uint16)
                d = np.where(v & 1, ~(v >> 1), v >> 1).astype(np.uint16)
                base = last[c:c + 4].view(np.uint16)
                out[start:start + size, c:c + 4] = (np.cumsum(d, axis=1, dtype=np.uint16) + base[:, None]).astype(np.uint16).T.copy().view(np.uint8)
            else:
                v = part[0] | (part[1] << 8) | (part[2] << 16) | (part[3] << 24)
                turn = kind >> 4
                v = ((v >> np.uint32(turn)) | (v << np.uint32(32 - turn))).astype(np.uint32) if turn else v
                base = last[c:c + 4].view(np.uint32)
                out[start:start + size, c:c + 4] = np.bitwise_xor.accumulate(np.concatenate([base, v]))[1:].copy().view(np.uint8).reshape(-1, 4)
        last = out[start + size - 1].copy()
    whole(at, tail, data, 'vertex')
    return out


@strict
def decode_triangles(data, count, stride=4):
    shape(count, stride, (2, 4), 3)
    if not data or data[0] != 0xE1:
        raise ValueError('the header of a triangle stream is e1')
    if len(data) < 1 + count // 3 + 16:
        raise ValueError('too short for an index stream')
    codes = data[1:1 + count // 3]
    at = 1 + count // 3
    table = data[len(data) - 16:]
    if any(table[14:]) or any(aux >> 4 == 15 or aux & 15 == 15 for aux in table):
        raise ValueError('the table at the end holds a reserved code')
    edges, verts = [None] * 16, [None] * 16
    e_at = v_at = following = last = 0
    out = np.empty(count, np.uint32)

    def far():
        """A corner by its distance from the last one that was written so."""
        nonlocal at, last
        value = shift = 0
        while True:
            if shift > 28:
                raise ValueError('a number is longer than 5 bytes')
            b = data[at]
            at += 1
            value |= (b & 127) << shift
            shift += 7
            if b < 128:
                break
        last = (last + ((value >> 1) ^ -(value & 1))) & 0xFFFFFFFF
        return last

    def fresh():
        """The next corner that no triangle had yet."""
        nonlocal following
        following += 1
        return following - 1

    def known(entry):
        if entry is None:
            raise ValueError('a triangle uses an edge or a corner that was not there before')
        return entry

    def edge(a, b):
        nonlocal e_at
        edges[e_at] = (a, b)
        e_at = (e_at + 1) & 15

    def vertex(v):
        nonlocal v_at
        verts[v_at] = v
        v_at = (v_at + 1) & 15

    for t in range(count // 3):
        code = codes[t]
        high, low = code >> 4, code & 15
        if high < 15:
            a, b = known(edges[(e_at - 1 - high) & 15])
            if low == 0:
                c = fresh()
            elif low < 13:
                c = known(verts[(v_at - 1 - low) & 15])
            elif low < 15:
                c = last = (last + (1 if low == 14 else -1)) & 0xFFFFFFFF
            else:
                c = far()
            if low == 0 or low > 12:
                vertex(c)
            edge(c, b)
            edge(a, c)
        else:
            if low < 14:
                aux = table[low]
            else:
                aux = data[at]
                at += 1
                if aux == 0:
                    following = 0
            a = far() if low == 15 else fresh()
            ways = (aux >> 4, aux & 15)
            b, c = [fresh() if way == 0 else far() if way == 15 else known(verts[(v_at - way) & 15]) for way in ways]
            vertex(a)
            for v, way in zip((b, c), ways):
                if way in (0, 15):
                    vertex(v)
            edge(b, a)
            edge(c, b)
            edge(a, c)
        out[t * 3:t * 3 + 3] = (a, b, c)
    whole(at, 16, data, 'index')
    return out


def unfilter(raw, stride, kind):
    if kind == 'OCTAHEDRAL' and stride in (4, 8):
        dtype = np.int8 if stride == 4 else np.int16
        v = raw.view(dtype).reshape(-1, 4).astype(np.float64)
        one, top = v[:, 2:3], np.iinfo(dtype).max
        x, y = v[:, 0:1], v[:, 1:2]
        z = one - np.abs(x) - np.abs(y)
        t = np.minimum(z, 0)
        x, y = x + np.where(x >= 0, t, -t), y + np.where(y >= 0, t, -t)
        n = np.concatenate([x, y, z], 1)
        n = np.round(n * top / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9))
        return np.concatenate([n, v[:, 3:4]], 1).astype(dtype).view(np.uint8).reshape(len(v), stride)
    if kind == 'EXPONENTIAL':
        v = raw.view(np.int32).reshape(-1)
        return ((((v << 8) >> 8).astype(np.float64)) * 2.0 ** (v >> 24)).astype(np.float32).view(np.uint8).reshape(-1, stride)
    raise ValueError(f'filter {kind} with a stride of {stride} bytes is not read here')


def unpacked(path, scratch):
    """The path of a GLB that the importer reads. A packed file is written again without Meshopt, into the folder `scratch`."""
    with open(path, 'rb') as f:
        data = f.read()
    if data[:4] != b'glTF':
        raise ValueError(f'{path} is not a binary glTF')
    size = struct.unpack_from('<I', data, 12)[0]
    gltf = json.loads(data[20:20 + size])
    body = data[28 + size:]
    name = next((e for e in gltf.get('extensionsUsed', []) if e.endswith('meshopt_compression')), None)
    if not name:
        return path
    out, views = bytearray(), []
    for view in gltf['bufferViews']:
        packed = view.get('extensions', {}).get(name)
        if packed:
            start = packed.get('byteOffset', 0)
            source = body[start:start + packed['byteLength']]
            count, stride, sieve = packed['count'], packed['byteStride'], packed.get('filter', 'NONE')
            if packed['mode'] == 'ATTRIBUTES':
                raw = decode_vertices(source, count, stride)
                raw = (raw if sieve == 'NONE' else unfilter(raw.copy(), stride, sieve)).tobytes()
            elif packed['mode'] == 'TRIANGLES' and sieve == 'NONE':
                raw = decode_triangles(source, count, stride).astype({2: np.uint16, 4: np.uint32}[stride]).tobytes()
            else:
                raise ValueError(f"mode {packed['mode']} with filter {sieve} is not read here")
            if len(raw) != view['byteLength']:
                raise ValueError(f"a packed view holds {len(raw)} bytes and not {view['byteLength']}")
        else:
            start = view.get('byteOffset', 0)
            raw = body[start:start + view['byteLength']]
        out += b'\0' * (-len(out) % 4)
        kept = {k: v for k, v in view.items() if k in ('byteStride', 'target', 'name')}
        views.append({**kept, 'buffer': 0, 'byteOffset': len(out), 'byteLength': len(raw)})
        out += raw
    out += b'\0' * (-len(out) % 4)
    gltf['bufferViews'], gltf['buffers'] = views, [{'byteLength': len(out)}]
    for key in ('extensionsUsed', 'extensionsRequired'):
        gltf[key] = [e for e in gltf.get(key, []) if e != name]
    text = json.dumps(gltf).encode()
    text += b' ' * (-len(text) % 4)
    file = os.path.join(scratch, os.path.basename(path))
    with open(file, 'wb') as f:
        f.write(struct.pack('<4sIIII', b'glTF', 2, 28 + len(text) + len(out), len(text), 0x4E4F534A) + text + struct.pack('<II', len(out), 0x004E4942) + out)
    return file


# ---------------------------------------------------------------------------
# The figure
# ---------------------------------------------------------------------------

def load(path):
    """The meshes of the file at rest, as plain objects in the world, and the box round them."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scratch = tempfile.mkdtemp(prefix='turntable-')
    try:
        # Its maps are packed into the scene by the import, so the scratch copy may go afterwards, and also when the import fails.
        bpy.ops.import_scene.gltf(filepath=unpacked(path, scratch), import_shading='NORMALS')
    finally:
        shutil.rmtree(scratch, ignore_errors=True)
    for rig in [o for o in bpy.data.objects if o.type == 'ARMATURE']:
        rig.data.pose_position = 'REST'
    bpy.context.view_layer.update()
    graph = bpy.context.evaluated_depsgraph_get()
    made = []
    # The importer adds small shapes to draw the bones with. They belong to no mesh of the file.
    helpers = {b.custom_shape for o in bpy.data.objects if o.type == 'ARMATURE' for b in o.pose.bones if b.custom_shape}
    for o in [o for o in bpy.context.scene.objects if o.type == 'MESH' and o not in helpers]:
        mesh = bpy.data.meshes.new_from_object(o.evaluated_get(graph), preserve_all_data_layers=True, depsgraph=graph)
        mesh.transform(o.matrix_world)
        made.append(bpy.data.objects.new(o.name, mesh))
    for o in list(bpy.data.objects):
        if o not in made:
            bpy.data.objects.remove(o, do_unlink=True)
    assert made, f'no mesh in {path}'
    all_points = np.concatenate([points(o.data) for o in made])
    return made, all_points


def points(mesh):
    p = np.empty(len(mesh.vertices) * 3, np.float32)
    mesh.vertices.foreach_get('co', p)
    return p.reshape(-1, 3)


def quad_wire(objects, thickness):
    """The edges of all meshes as thin dark bars, after pairs of triangles have become quads again."""
    import bmesh
    whole = bpy.data.meshes.new('wire')
    joined = bmesh.new()
    for o in objects:
        joined.from_mesh(o.data)
    bmesh.ops.remove_doubles(joined, verts=joined.verts, dist=2e-5)
    bmesh.ops.join_triangles(joined, faces=joined.faces, cmp_seam=False, cmp_sharp=False, cmp_uvs=False, cmp_materials=False,
                             angle_face_threshold=math.radians(60), angle_shape_threshold=math.radians(75))
    corners = [len(f.verts) for f in joined.faces]
    joined.to_mesh(whole)
    joined.free()
    o = bpy.data.objects.new('wire', whole)
    whole.materials.clear()
    whole.materials.append(flat_material())
    for f in whole.polygons:
        f.material_index = 0
    bpy.context.scene.collection.objects.link(o)
    bars = o.modifiers.new('bars', 'WIREFRAME')
    bars.thickness, bars.offset, bars.use_even_offset, bars.use_boundary = thickness, 0.3, False, True
    bpy.context.view_layer.update()
    mesh = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(o, do_unlink=True)
    return bpy.data.objects.new('wire', mesh), sum(n == 4 for n in corners) / max(1, len(corners))


# ---------------------------------------------------------------------------
# Materials
# ---------------------------------------------------------------------------

def flat_material():
    m = bpy.data.materials.get('line') or bpy.data.materials.new('line')
    m.use_nodes = True
    tree = m.node_tree
    tree.nodes.clear()
    line = tree.nodes.new('ShaderNodeBsdfDiffuse')
    line.inputs['Color'].default_value = (0.012, 0.012, 0.013, 1)
    tree.links.new(line.outputs[0], tree.nodes.new('ShaderNodeOutputMaterial').inputs['Surface'])
    return m


def image_of(material, wanted):
    """The picture that feeds one input of the shader of an imported material."""
    if not material or not material.use_nodes:
        return None
    shader = next((n for n in material.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    socket = shader and shader.inputs.get(wanted)
    todo = [link.from_node for link in socket.links] if socket else []
    while todo:
        node = todo.pop()
        if node.type == 'TEX_IMAGE' and node.image:
            return node.image
        todo += [link.from_node for s in node.inputs for link in s.links]
    return None


def clay_of(material, bare):
    """Matte grey clay. The relief and the shade of the folds come from the maps of the file, as in the viewer."""
    m = bpy.data.materials.new(f'clay_{material.name if material else "plain"}')
    m.use_nodes = True
    tree = m.node_tree
    tree.nodes.clear()
    shader = tree.nodes.new('ShaderNodeBsdfPrincipled')
    grey = linear(CLAY)
    shader.inputs['Base Color'].default_value = (grey, grey, grey, 1)
    shader.inputs['Roughness'].default_value = 0.62
    shader.inputs['Specular IOR Level'].default_value = 0.35
    tree.links.new(shader.outputs[0], tree.nodes.new('ShaderNodeOutputMaterial').inputs['Surface'])
    relief = None if bare else image_of(material, 'Normal')
    if relief:
        picture, bump = tree.nodes.new('ShaderNodeTexImage'), tree.nodes.new('ShaderNodeNormalMap')
        relief.colorspace_settings.name = 'Non-Color'
        picture.image = relief
        tree.links.new(picture.outputs['Color'], bump.inputs['Color'])
        tree.links.new(bump.outputs['Normal'], shader.inputs['Normal'])
    packed = None if bare else image_of(material, 'Roughness')
    if packed:
        # Red holds the occlusion (glTF). A little of it goes into the clay, as dust in the folds.
        picture, split, dim = tree.nodes.new('ShaderNodeTexImage'), tree.nodes.new('ShaderNodeSeparateColor'), tree.nodes.new('ShaderNodeMapRange')
        packed.colorspace_settings.name = 'Non-Color'
        picture.image = packed
        dim.inputs['To Min'].default_value, dim.inputs['To Max'].default_value = grey * 0.35, grey * 1.06
        joined = tree.nodes.new('ShaderNodeCombineColor')
        tree.links.new(picture.outputs['Color'], split.inputs['Color'])
        tree.links.new(split.outputs['Red'], dim.inputs['Value'])
        for channel in ('Red', 'Green', 'Blue'):
            tree.links.new(dim.outputs[0], joined.inputs[channel])
        tree.links.new(joined.outputs[0], shader.inputs['Base Color'])
    return m


def cut_round(material, low, rise):
    """Leaves out all that lies below a bowl: below `low` at the axis of the body, and `rise` times the square of the distance higher beside it."""
    tree = material.node_tree
    out = next(n for n in tree.nodes if n.type == 'OUTPUT_MATERIAL' and n.is_active_output)
    if not out.inputs['Surface'].links:
        return
    source = out.inputs['Surface'].links[0].from_socket
    place = tree.nodes.new('ShaderNodeTexCoord')
    split = tree.nodes.new('ShaderNodeSeparateXYZ')
    tree.links.new(place.outputs['Object'], split.inputs[0])

    def math_node(operation, a, b):
        n = tree.nodes.new('ShaderNodeMath')
        n.operation = operation
        for socket, value in zip(n.inputs, (a, b)):
            if isinstance(value, (int, float)):
                socket.default_value = value
            else:
                tree.links.new(value, socket)
        return n.outputs[0]

    square = math_node('ADD', math_node('MULTIPLY', split.outputs['X'], split.outputs['X']), math_node('MULTIPLY', math_node('MULTIPLY', split.outputs['Y'], split.outputs['Y']), 0.5))
    edge = math_node('ADD', math_node('MULTIPLY', square, rise), low)
    kept = math_node('GREATER_THAN', split.outputs['Z'], edge)
    blend, nothing = tree.nodes.new('ShaderNodeMixShader'), tree.nodes.new('ShaderNodeBsdfTransparent')
    tree.links.new(kept, blend.inputs[0])
    tree.links.new(nothing.outputs[0], blend.inputs[1])
    tree.links.new(source, blend.inputs[2])
    tree.links.new(blend.outputs[0], out.inputs['Surface'])


# ---------------------------------------------------------------------------
# The sheets
# ---------------------------------------------------------------------------

def set_up(options):
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = options['samples']
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces, scene.cycles.diffuse_bounces, scene.cycles.transparent_max_bounces = 3, 2, 12
    scene.cycles.seed = 7
    scene.render.resolution_x, scene.render.resolution_y = round(WIDTH * options['scale']), round(HEIGHT * options['scale'])
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = True
    scene.render.use_persistent_data = False
    scene.view_settings.view_transform = 'Standard'
    scene.view_settings.look = 'None'
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGB'
    world = scene.world = bpy.data.worlds.new('studio')
    world.use_nodes = True
    air = next(n for n in world.node_tree.nodes if n.type == 'BACKGROUND')
    air.inputs[0].default_value, air.inputs[1].default_value = (0.8, 0.85, 1, 1), 0.36
    # All light comes from far away and from in front or behind, so no figure of a sheet throws its shadow on the next one.
    for name, way, strength, wide in (('key', (-0.55, -0.72, 0.72), 2.5, 12), ('fill', (0.8, -0.75, 0.2), 0.62, 40), ('rim', (0.7, 0.72, 0.5), 1.7, 14), ('rim2', (-0.8, 0.75, 0.35), 0.9, 14)):
        sun = bpy.data.lights.new(name, 'SUN')
        sun.energy, sun.angle = strength, math.radians(wide)
        o = bpy.data.objects.new(name, sun)
        o.rotation_euler = Vector(way).to_track_quat('Z', 'Y').to_euler()
        scene.collection.objects.link(o)
    lens = bpy.data.cameras.new('lens')
    lens.type, lens.clip_start, lens.clip_end = 'ORTHO', 0.1, 60
    scene.camera = bpy.data.objects.new('camera', lens)
    scene.camera.rotation_euler = (math.radians(90), 0, 0)
    scene.collection.objects.link(scene.camera)
    # The dark grey of the studio lies behind the figures, and gives no light.
    group = bpy.data.node_groups.new('studio', 'CompositorNodeTree')
    group.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor')
    layers, over, out = group.nodes.new('CompositorNodeRLayers'), group.nodes.new('CompositorNodeAlphaOver'), group.nodes.new('NodeGroupOutput')
    colours = [s for s in over.inputs if s.type == 'RGBA']
    colours[0].default_value = (*[linear(c) for c in BACKGROUND], 1)
    group.links.new(layers.outputs['Image'], colours[1])
    group.links.new(over.outputs[0], out.inputs[0])
    scene.compositing_node_group = group
    scene.render.use_compositing = True


def sheet(path, rows, tall):
    """`rows`: from above, the objects of a row, the turns of its views, the height of its middle on the body, and its size compared with the first row."""
    started = time.time()
    scene = bpy.context.scene
    stage = bpy.data.collections.new('stage')
    scene.collection.children.link(stage)
    lens = scene.camera.data
    # `ortho_scale` is the width of the picture in metres.
    lens.ortho_scale = tall * WIDTH / HEIGHT * len(rows)
    step = lens.ortho_scale / 5
    scene.camera.location = (0, -20, 0)
    for r, (objects, turns, middle, size) in enumerate(rows):
        for k, turn in enumerate(turns):
            here = Matrix.Translation(((k - 2) * step, 0, ((len(rows) - 1) / 2 - r) * tall)) @ Matrix.Scale(size, 4) @ Matrix.Rotation(-math.radians(turn), 4, 'Z') @ Matrix.Translation((0, 0, -middle))
            for o in objects:
                copy = bpy.data.objects.new(o.name, o.data)
                copy.matrix_world = here
                stage.objects.link(copy)
    scene.render.filepath = os.path.abspath(path)
    bpy.ops.render.render(write_still=True)
    for o in list(stage.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    bpy.data.collections.remove(stage)
    print(f'turntable: {path} ({time.time() - started:.0f} s)')


def dressed(objects, make, bowl=None):
    """Copies of the meshes, each material exchanged by `make`. With `bowl`, the faces that lie wholly below it are left out."""
    import bmesh
    known, list_ = {}, []
    for o in objects:
        mesh = o.data.copy()
        if bowl:
            low, rise = bowl
            p = points(mesh)
            under = p[:, 2] < low + rise * (p[:, 0] ** 2 + 0.5 * p[:, 1] ** 2)
            work = bmesh.new()
            work.from_mesh(mesh)
            bmesh.ops.delete(work, geom=[f for f in work.faces if all(under[v.index] for v in f.verts)], context='FACES')
            work.to_mesh(mesh)
            work.free()
        for i, m in enumerate(mesh.materials):
            key = m.name if m else ''
            if key not in known:
                known[key] = make(m)
            mesh.materials[i] = known[key]
        list_.append(bpy.data.objects.new(o.name, mesh))
    return list_


def main():
    words = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    options = {'samples': 40, 'scale': 1.0, 'bare': False, 'pbr': None, 'sheets': ','.join(SHEETS), 'turn': 0.0}
    places = []
    for word in words:
        if not word.startswith('--'):
            places.append(word)
            continue
        key, _, value = word[2:].partition('=')
        if key not in options:
            raise SystemExit(f'unknown option --{key}\n{__doc__}')
        options[key] = True if key == 'bare' else type(options[key])(value) if options[key] is not None else value
    if len(places) != 3:
        raise SystemExit(__doc__)
    wanted = {sheet.strip() for sheet in options['sheets'].split(',')}
    if not wanted <= set(SHEETS):
        raise SystemExit(f"unknown sheet in --sheets={options['sheets']}: {', '.join(repr(s) for s in sorted(wanted - set(SHEETS)))}. It takes a list of {', '.join(SHEETS)}")
    source, full, bust = places
    shaded = options['pbr'] or f'{os.path.splitext(full)[0]}-pbr.png'
    for path in (full, bust, shaded):
        os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    full_turns, bust_turns = ([t + options['turn'] for t in turns] for turns in (FULL_TURNS, BUST_TURNS))

    figure, cloud = load(source)
    set_up(options)
    top, bottom = float(cloud[:, 2].max()), float(cloud[:, 2].min())
    height = top - bottom
    # The bust reaches from the top of the head to below the collar: a share of the height that holds for a child as well.
    chin = top - 0.2 * height
    low, rise = chin - 0.085 * height, 6.2 / height
    bust_tall, bust_middle = 0.292 * height, top - 0.137 * height
    lines, share = {}, 0
    if wanted & {'full', 'bust'}:
        lines['full'], share = quad_wire(figure, 0.0012 * height / 1.8)
        lines['bust'], _ = quad_wire(figure, 0.00042 * height / 1.8)
    if 'full' in wanted:
        clay = dressed(figure, lambda m: clay_of(m, options['bare']))
        sheet(full, [(clay, full_turns, (top + bottom) / 2, 1), (clay + [lines['full']], full_turns, (top + bottom) / 2, 1)], height * 1.075)

    def cut(material):
        cut_round(material, low, rise)
        return material

    if 'bust' in wanted:
        clay = dressed(figure, lambda m: cut(clay_of(m, options['bare'])), (low, rise))
        wire = dressed([lines['bust']], lambda m: cut(m.copy()), (low, rise))
        sheet(bust, [(clay, bust_turns, bust_middle, 1), (clay + wire, bust_turns, bust_middle, 1)], bust_tall)
    if 'pbr' in wanted:
        heads = dressed(figure, lambda m: cut(m.copy()), (low, rise))
        sheet(shaded, [(figure, full_turns, (top + bottom) / 2, 1), (heads, bust_turns, bust_middle, height * 1.075 / bust_tall)], height * 1.075)
    tris = sum(len(p.vertices) - 2 for o in figure for p in o.data.polygons)
    print(f'turntable: {os.path.basename(source)}, {height:.2f} m, {tris} triangles, {share * 100:.0f} % of the faces are quads')


if __name__ == '__main__':
    try:
        main()
    except SystemExit:
        raise
    except BaseException:
        import traceback
        traceback.print_exc()
        # Blender would end with 0 after an error in a script.
        sys.stderr.flush()
        os._exit(1)
