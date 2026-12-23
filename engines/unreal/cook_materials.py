# SPDX-License-Identifier: MIT
"""Create the runtime GLB and water parents in the generated UE host before cooking.

The Shipping bridge only sets parameters. It never compiles shader permutations.
Run with UnrealEditor-Cmd -ExecutePythonScript after building the editor target.
"""
import unreal as ue

MEL = ue.MaterialEditingLibrary
LIB = ue.EditorAssetLibrary
ROOT = "/Game/TempleMaterials"


class Graph:
    def __init__(self, name, blend="OPAQUE", double=False):
        path = ROOT + "/" + name
        if LIB.does_asset_exist(path):
            self.mat = LIB.load_asset(path)
            MEL.delete_all_material_expressions(self.mat)
        else:
            self.mat = ue.AssetToolsHelpers.get_asset_tools().create_asset(
                name, ROOT, ue.Material, ue.MaterialFactoryNew())
        self.mat.set_editor_property("two_sided", double)
        self.mat.set_editor_property("used_with_instanced_static_meshes", True)
        self.mat.set_editor_property("blend_mode", getattr(ue.BlendMode, "BLEND_" + blend))
        if blend == "TRANSLUCENT":
            self.mat.set_editor_property("translucency_lighting_mode",
                                         ue.TranslucencyLightingMode.TLM_SURFACE_PER_PIXEL_LIGHTING)
        self.row = 0

    def node(self, kind, **properties):
        self.row += 1
        node = MEL.create_material_expression(self.mat, getattr(ue, "MaterialExpression" + kind),
                                              -1400, self.row * 200)
        for key, value in properties.items():
            node.set_editor_property(key, value)
        return node

    def scalar(self, name, value=0.0):
        return self.node("ScalarParameter", parameter_name=name, default_value=float(value))

    def vector(self, name, rgb):
        return self.node("VectorParameter", parameter_name=name, default_value=ue.LinearColor(*rgb, 1.0))

    @staticmethod
    def connect(src, dst, pin=""):
        src, output = src if isinstance(src, tuple) else (src, "")
        if not MEL.connect_material_expressions(src, output, dst, pin):
            raise RuntimeError(f"Material connection failed {src}.{output} -> {dst}.{pin}")

    def shader(self, size, code, **sources):
        pins = []
        for name in sources:
            pin = ue.CustomInput()
            pin.set_editor_property("input_name", name)
            pins.append(pin)
        node = self.node("Custom", code=code, inputs=pins,
                         output_type=getattr(ue.CustomMaterialOutputType, f"CMOT_FLOAT{size}"))
        for key, src in sources.items():
            self.connect(src, node, key)
        return node

    def output(self, prop, src):
        if not MEL.connect_material_property(src, "", getattr(ue.MaterialProperty, "MP_" + prop)):
            raise RuntimeError(f"Cannot connect {prop} on {self.mat}")

    def save(self):
        MEL.layout_material_expressions(self.mat)
        MEL.recompile_material(self.mat)
        if not LIB.save_loaded_asset(self.mat, only_if_is_dirty=False):
            raise RuntimeError(f"Cannot save {self.mat}")


def pbr(blend, double):
    g = Graph("M_Temple_" + blend + ("_DS" if double else ""), blend, double)
    uv0 = g.node("TextureCoordinate", coordinate_index=0)
    uv1 = g.node("TextureCoordinate", coordinate_index=1)
    default = ue.load_asset("/Engine/EngineResources/DefaultTexture")

    def sample(name):
        # All runtime textures are raw BGRA8. The resource's SRGB flag decodes
        # colour only. Leave data textures uncompressed and unpack normals once.
        uv = g.shader(2, """
            float3 st = float3(lerp(Tex0, Tex1, UseSecond), 1.0);
            return float2(dot(st, Urow), dot(st, Vrow));""",
            Tex0=uv0, Tex1=uv1, UseSecond=g.scalar(name + "UVIndex"),
            Urow=g.vector(name + "U", (1, 0, 0)), Vrow=g.vector(name + "V", (0, 1, 0)))
        texture = g.node("TextureSampleParameter2D", parameter_name=name + "Texture", texture=default)
        g.connect(uv, texture)
        return texture

    base = sample("BaseColor")
    normal = sample("Normal")
    mr = sample("MetallicRoughness")
    ao = sample("Occlusion")
    glow = sample("Emissive")
    color = g.node("VertexColor")
    data = [g.node("PerInstanceCustomData", data_index=i, const_default_value=1.0) for i in range(3)]
    tint = g.node("VertexInterpolator")
    g.connect(g.shader(3, "return float3(Red, Green, Blue);", Red=data[0], Green=data[1], Blue=data[2]), tint)
    g.output("BASE_COLOR", g.shader(3, """
        float3 linen = lerp(float3(1,1,1), Vtx.rgb, HasColor);
        float3 dye = lerp(float3(1,1,1), InstanceTint, HasTint * lerp(1.0, DyeMask, UseMask));
        float3 albedo = Texel.rgb * Factor.rgb * linen * dye;
        float luma = dot(albedo, float3(0.2126, 0.7152, 0.0722));
        albedo += Cloth * 0.033 * (1.0 - smoothstep(0.0, 0.12, luma));
        albedo *= lerp(float3(1,1,1), float3(1.06,1.01,0.96), Skin);
        albedo *= 1.0 + Paving * 0.26 * (luma - 0.45);
        float variation = sin(World.x * 0.0031 + sin(World.y * 0.002)) * cos(World.y * 0.0047);
        return saturate(albedo * (1.0 + Roof * variation * float3(0.08,0.13,0.19)));""",
        Texel=base, Factor=g.vector("BaseColorFactor", (1, 1, 1)), Vtx=color, DyeMask=(color, "A"),
        HasColor=g.scalar("HasVertexColor"), HasTint=g.scalar("HasInstanceTint"),
        UseMask=g.scalar("UseDyeMask"), InstanceTint=tint, Cloth=g.scalar("Cloth"),
        Skin=g.scalar("Skin"), Paving=g.scalar("Paving"), Roof=g.scalar("Roof"), World=g.node("WorldPosition")))
    g.output("NORMAL", g.shader(3, """
        float3 n = Encoded.rgb * 2.0 - 1.0;
        return normalize(float3(n.xy * Strength, max(n.z, 0.001)));""",
        Encoded=normal, Strength=g.scalar("NormalScale", 1)))
    g.output("METALLIC", g.shader(1, "return Packed.b * Amount;", Packed=mr, Amount=g.scalar("MetallicFactor")))
    g.output("ROUGHNESS", g.shader(1, "return max(Minimum, Packed.g * Amount);",
                                   Packed=mr, Amount=g.scalar("RoughnessFactor", .85),
                                   Minimum=g.scalar("RoughnessFloor", .08)))
    g.output("AMBIENT_OCCLUSION", g.shader(1, "return lerp(1.0, MapAO.r, Strength);",
                                           MapAO=ao, Strength=g.scalar("OcclusionStrength", 1)))
    g.output("SPECULAR", g.scalar("Specular", .4))
    g.output("EMISSIVE_COLOR", g.shader(3, "return Glow.rgb * Factor.rgb;",
                                        Glow=glow, Factor=g.vector("EmissiveFactor", (0, 0, 0))))
    if blend != "OPAQUE":
        alpha = g.shader(1, "return Alpha * Factor * lerp(1.0, VertexAlpha, HasAlpha);",
                         Alpha=(base, "A"), Factor=g.scalar("Opacity", 1),
                         VertexAlpha=(color, "A"), HasAlpha=g.scalar("HasVertexAlpha"))
        if blend == "MASKED":
            g.output("OPACITY_MASK", g.shader(1, "return step(Cutoff, Alpha);",
                                              Cutoff=g.scalar("AlphaCutoff", .5), Alpha=alpha))
        else:
            g.output("OPACITY", alpha)
    g.save()


def water():
    g = Graph("M_FlowingWater", "TRANSLUCENT", True)
    waves = g.shader(3, """
        float3 p = World.xyz * 0.01;
        float along = lerp(dot(p, Direction.xyz), PathUV.y, UsePath);
        float crossStream = dot(p.xy, float2(-Direction.y, Direction.x)) + abs(Direction.z) * p.x;
        float phase = along - Elapsed * Speed;
        float a = phase*13.1 + 2.6*crossStream + 0.8*sin(phase*5.1 - crossStream*9.2);
        float b = phase*22.7 - 13.6*crossStream + Elapsed*0.9;
        float c = phase*38.3 + 18.9*crossStream - Elapsed*1.2;
        float2 slope = float2(0.082*cos(a) + 0.05*cos(b), 0.057*sin(c) - 0.039*cos(b));
        float crest = smoothstep(0.55, 0.99, 0.46*sin(a) + 0.31*sin(b) + 0.23*sin(c));
        return float3(slope, crest);""",
        World=g.node("WorldPosition"), PathUV=g.node("TextureCoordinate"), UsePath=g.scalar("UsePath"),
        Direction=g.vector("FlowDirection", (1, 0, 0)), Speed=g.scalar("FlowSpeed", .16),
        Elapsed=g.scalar("FlowTime"))
    g.output("NORMAL", g.shader(3, "return normalize(float3(Wave.xy, 1.0));", Wave=waves))
    g.output("BASE_COLOR", g.shader(3, """
        float caustic = smoothstep(0.065,0.11,length(Wave.xy));
        return lerp(float3(.026,.25,.29) + caustic*float3(.04,.12,.10),
                    float3(.68,.88,.90), Wave.z*0.65);""", Wave=waves))
    g.output("OPACITY", g.shader(1, "return 0.43 + 0.32 * Wave.z;", Wave=waves))
    g.output("ROUGHNESS", g.scalar("Roughness", .06))
    g.output("SPECULAR", g.scalar("Specular", .26))
    g.save()


for mode in ("OPAQUE", "MASKED", "TRANSLUCENT"):
    for two_sided in (False, True):
        pbr(mode, two_sided)
water()
