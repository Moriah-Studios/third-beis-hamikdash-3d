// SPDX-License-Identifier: GPL-3.0-or-later
// Fire, smoke and water for the models of the engine pack.
//
// The website draws these with its own shaders, which glTF cannot carry. The export leaves empty nodes where
// each flame stands ("vfx-altar-fire", "vfx-menorah-lamp-N", "vfx-ketores") and the plain water meshes. This
// component puts particle systems on those nodes and gives the water a moving surface.
//
// Every effect is a child of the node it belongs to. When a Shittah answer hides a Menorah, its flames go with
// it, and when the length of the amah changes, the effects scale with the Temple. Nothing here adds a light:
// the flames are additive, and the app keeps to its budget of one directional light.
//
// All textures, meshes and materials are made here at runtime and destroyed in Release().

using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

namespace ThirdBeisHaMikdash.EnginePack
{
    [AddComponentMenu("")]
    [DisallowMultipleComponent]
    public sealed class TemplePackFx : MonoBehaviour
    {
        public const string ParticleShader = "Universal Render Pipeline/Particles/Unlit";
        public const string ParticleLitShader = "Universal Render Pipeline/Particles/Lit";
        public const string WaterShader = "Universal Render Pipeline/Lit";
        private const string FallbackShader = "Universal Render Pipeline/Unlit";

        private const string AltarFireAnchor = "vfx-altar-fire";
        private const string KetoresAnchor = "vfx-ketores";
        private const string LampAnchor = "vfx-menorah-lamp-";
        private const float LampAnchorScale = 0.095f; // the scale that the export gives a lamp node
        private const int RibbonFlecks = 72;

        private static readonly Color WaterColor = new Color(0.13f, 0.50f, 0.58f, 0.66f);
        private static readonly int BaseColorId = Shader.PropertyToID("_BaseColor");
        private static readonly int BaseMapId = Shader.PropertyToID("_BaseMap");

        public enum Blend { Alpha, Additive }

        /// <summary>One water surface and how its ripples move over it.</summary>
        private sealed class WaterSurface
        {
            public Material Material;
            public Vector2 Tiling;
            public Vector2 Speed;
            public float Phase;
            public float Alpha;
        }

        /// <summary>The flames of one Menorah, drawn by one particle system.</summary>
        private sealed class LampGroup
        {
            public ParticleSystem System;
            public ParticleSystemRenderer Renderer;
            public ParticleSystem.Particle[] Particles;
            public Vector3[] Positions;
            public float[] Sizes;
        }

        private readonly List<UnityEngine.Object> _owned = new List<UnityEngine.Object>();
        private readonly List<GameObject> _objects = new List<GameObject>();
        private readonly List<WaterSurface> _water = new List<WaterSurface>();
        private readonly List<LampGroup> _lamps = new List<LampGroup>();

        private Texture2D _softCircle;
        private Texture2D _ripples;
        private Material _glow;
        private Material _smoke;
        private Material _foam;
        private Transform _space; // the Temple, whose scale is the chosen amah over the amah of the models
        private float _amah = TemplePackLoader.DefaultAmahMeters;

        private ParticleSystem _flecks;
        private ParticleSystemRenderer _fleckRenderer;
        private ParticleSystem.Particle[] _fleckParticles;
        private List<Vector3> _fleckPath;
        private float[] _fleckDistance; // running length of the path at each of its points

        public int FireCount { get; private set; }
        public int LampCount { get; private set; }
        public int WaterSurfaceCount => _water.Count;

        /// <summary>
        /// Adds the effects to a model that has just been imported. The model may still be hidden.
        /// <paramref name="eraId"/> is null for a terrain layer or a Shittah variant, which gets effects only on
        /// its own nodes. Returns null when the model has neither flames nor water.
        /// </summary>
        public static TemplePackFx Attach(GameObject root, Transform templeSpace, string eraId, float amahMeters, float[][] waterPath)
        {
            if (root == null) return null;
            var fx = root.AddComponent<TemplePackFx>();
            fx._space = templeSpace;
            fx._amah = amahMeters;
            try
            {
                fx.Build(eraId, waterPath);
            }
            catch
            {
                fx.Release();
                throw;
            }
            if (fx._objects.Count > 0 || fx._water.Count > 0) return fx;
            fx.Release();
            return null;
        }

        private void Build(string eraId, float[][] waterPath)
        {
            var fires = new List<Transform>();
            var incense = new List<Transform>();
            var lamps = new Dictionary<Transform, List<Transform>>();
            foreach (Transform node in GetComponentsInChildren<Transform>(true))
            {
                string nodeName = node.name;
                if (nodeName.StartsWith(AltarFireAnchor, StringComparison.Ordinal)) fires.Add(node);
                else if (nodeName.StartsWith(KetoresAnchor, StringComparison.Ordinal)) incense.Add(node);
                else if (nodeName.StartsWith(LampAnchor, StringComparison.Ordinal) && node.parent != null)
                {
                    if (!lamps.TryGetValue(node.parent, out List<Transform> group)) lamps[node.parent] = group = new List<Transform>();
                    group.Add(node);
                }
            }

            if (fires.Count == 0 && eraId != null) fires.AddRange(FallbackHearths(eraId));
            for (int i = 0; i < fires.Count; i++) BuildAltarFire(fires[i], HearthRadius(eraId, i), i == 0);
            foreach (Transform altar in incense) BuildIncense(altar);
            foreach (KeyValuePair<Transform, List<Transform>> group in lamps) BuildLamps(group.Key, group.Value);

            bool exportedStream = false;
            foreach (Renderer water in GetComponentsInChildren<Renderer>(true))
            {
                if (water is ParticleSystemRenderer || !IsWater(water)) continue;
                ReplaceWater(water);
                exportedStream |= water.name.StartsWith("water", StringComparison.OrdinalIgnoreCase);
            }
            if (eraId == "bayis_shlishi" && waterPath != null && waterPath.Length > 1) BuildStream(waterPath, !exportedStream);
        }

        // ------------------------------------------------------------------
        // Places
        // ------------------------------------------------------------------

        // Centre of each hearth in amos, for a pack whose export has no flame nodes: the altar tops of
        // dimensions.json (MIZBEACH_HAOLAH.maarachos) and of the altar in each era of the website.
        private static float[][] HearthAmos(string eraId)
        {
            switch (eraId)
            {
                case "bayis_shlishi": return new[] { new[] { 7f, 12.84f, 0f }, new[] { -8f, 12.84f, 8f }, new[] { -7f, 12.84f, -7f } };
                case "bayis_sheni": return new[] { new[] { -11f, 25f, 6.6f }, new[] { -21f, 25f, 8f }, new[] { -20f, 25f, -7.4f } };
                case "bayis_sheni_ezra": return new[] { new[] { -11f, 25f, 4.9f } };
                case "bayis_rishon": return new[] { new[] { -13f, 10.1f, 2.2f } };
                case "shiloh":
                case "mishkan": return new[] { new[] { -59f, 3.05f, 0f } };
                default: return Array.Empty<float[]>();
            }
        }

        private IEnumerable<Transform> FallbackHearths(string eraId)
        {
            foreach (float[] amos in HearthAmos(eraId))
            {
                Transform hearth = NewObject("FxHearth", transform).transform;
                hearth.localPosition = AmosToLocal(amos);
                yield return hearth;
            }
        }

        private Vector3 AmosToLocal(float[] amos) => new Vector3(-amos[0], amos[1], amos[2]) * _amah;

        /// <summary>Radius of a pyre in meters. The first one is the great pyre, and the altar of the Mishkan is small.</summary>
        private static float HearthRadius(string eraId, int index)
        {
            if (eraId == "mishkan" || eraId == "shiloh") return 0.55f;
            return index == 0 ? 1.45f : index == 1 ? 0.85f : 0.7f;
        }

        private GameObject NewObject(string objectName, Transform parent)
        {
            var created = new GameObject(objectName);
            created.transform.SetParent(parent, false);
            _objects.Add(created);
            return created;
        }

        /// <summary>
        /// A child of a node that measures in meters of the model and stands upright, whatever scale and turn the
        /// node has itself.
        /// </summary>
        private Transform UprightChild(string objectName, Transform anchor)
        {
            Transform child = NewObject(objectName, anchor).transform;
            Vector3 space = _space != null ? _space.lossyScale : Vector3.one;
            Vector3 scale = anchor.lossyScale;
            child.localScale = new Vector3(Inverse(scale.x, space.x), Inverse(scale.y, space.y), Inverse(scale.z, space.z));
            child.rotation = _space != null ? _space.rotation : Quaternion.identity;
            return child;
        }

        private static float Inverse(float scale, float space) => Mathf.Abs(scale) < 1e-5f ? 1f : space / scale;

        // ------------------------------------------------------------------
        // Fire and smoke
        // ------------------------------------------------------------------

        private void BuildAltarFire(Transform anchor, float radius, bool withSmoke)
        {
            FireCount++;
            Transform fire = UprightChild("FxAltarFire", anchor);

            // The body of the fire: wide flames that narrow and redden as they rise.
            ParticleSystem flames = NewParticles("Flames", fire, GlowMaterial(), 110);
            ParticleSystem.MainModule main = flames.main;
            main.startLifetime = new ParticleSystem.MinMaxCurve(0.65f, 1.25f);
            main.startSpeed = new ParticleSystem.MinMaxCurve(1.1f * Mathf.Sqrt(radius), 2.5f * Mathf.Sqrt(radius));
            main.startSize = new ParticleSystem.MinMaxCurve(0.55f * radius, 1.05f * radius);
            main.startRotation = new ParticleSystem.MinMaxCurve(0f, Mathf.PI * 2f);
            SetEmission(flames, 80f);
            SetCone(flames, radius * 0.62f, 5f);
            SetColor(flames, new[]
            {
                (new Color(1f, 0.86f, 0.48f), 0f), (new Color(1f, 0.56f, 0.14f), 0.35f), (new Color(0.86f, 0.17f, 0.03f), 1f)
            }, new[] { (0f, 0f), (0.62f, 0.14f), (0.42f, 0.55f), (0f, 1f) });
            SetSize(flames, 0.75f, 1f, 0.12f);

            // The bright heart above the wood.
            ParticleSystem core = NewParticles("Core", fire, GlowMaterial(), 36);
            main = core.main;
            main.startLifetime = new ParticleSystem.MinMaxCurve(0.35f, 0.7f);
            main.startSpeed = new ParticleSystem.MinMaxCurve(0.5f, 1.3f);
            main.startSize = new ParticleSystem.MinMaxCurve(0.5f * radius, 0.8f * radius);
            SetEmission(core, 44f);
            SetCone(core, radius * 0.4f, 3f);
            SetColor(core, new[] { (new Color(1f, 0.95f, 0.74f), 0f), (new Color(1f, 0.68f, 0.22f), 1f) },
                new[] { (0f, 0f), (0.6f, 0.2f), (0f, 1f) });
            SetSize(core, 0.8f, 1f, 0.3f);

            ParticleSystem embers = NewParticles("Embers", fire, GlowMaterial(), 44);
            main = embers.main;
            main.startLifetime = new ParticleSystem.MinMaxCurve(1.4f, 3f);
            main.startSpeed = new ParticleSystem.MinMaxCurve(1.3f, 2.9f);
            main.startSize = new ParticleSystem.MinMaxCurve(0.035f, 0.085f);
            SetEmission(embers, 14f);
            SetCone(embers, radius * 0.6f, 9f);
            SetColor(embers, new[] { (new Color(1f, 0.8f, 0.38f), 0f), (new Color(1f, 0.3f, 0.05f), 1f) },
                new[] { (0f, 0f), (1f, 0.08f), (0.8f, 0.6f), (0f, 1f) });
            ParticleSystem.NoiseModule dance = embers.noise;
            dance.enabled = true;
            dance.strength = 0.55f;
            dance.frequency = 0.8f;
            dance.scrollSpeed = 0.5f;
            dance.quality = ParticleSystemNoiseQuality.Low;

            if (withSmoke) BuildSmoke(fire, radius);
        }

        /// <summary>The column of smoke stood straight, and no wind moved it (Avos 5:5), so it has no drift.</summary>
        private void BuildSmoke(Transform fire, float radius)
        {
            ParticleSystem smoke = NewParticles("Smoke", fire, SmokeMaterial(), 90);
            smoke.transform.localPosition = new Vector3(0f, radius * 1.5f, 0f);
            ParticleSystem.MainModule main = smoke.main;
            main.startLifetime = new ParticleSystem.MinMaxCurve(9f, 13f);
            main.startSpeed = new ParticleSystem.MinMaxCurve(1.7f, 2.2f);
            main.startSize = new ParticleSystem.MinMaxCurve(radius * 1.1f, radius * 1.6f);
            main.startRotation = new ParticleSystem.MinMaxCurve(0f, Mathf.PI * 2f);
            SetEmission(smoke, 6.5f);
            SetCone(smoke, radius * 0.35f, 1.2f);
            SetColor(smoke, new[] { (new Color(0.60f, 0.53f, 0.47f), 0f), (new Color(0.80f, 0.79f, 0.78f), 1f) },
                new[] { (0f, 0f), (0.22f, 0.1f), (0.13f, 0.55f), (0f, 1f) });
            SetSize(smoke, 0.7f, 1.8f, 3.2f);
            ParticleSystem.RotationOverLifetimeModule turn = smoke.rotationOverLifetime;
            turn.enabled = true;
            turn.z = new ParticleSystem.MinMaxCurve(-0.18f, 0.18f);
        }

        private void BuildIncense(Transform anchor)
        {
            Transform altar = UprightChild("FxKetores", anchor);
            ParticleSystem smoke = NewParticles("Incense", altar, SmokeMaterial(), 26);
            ParticleSystem.MainModule main = smoke.main;
            main.startLifetime = new ParticleSystem.MinMaxCurve(3.6f, 5.2f);
            main.startSpeed = new ParticleSystem.MinMaxCurve(0.34f, 0.5f);
            main.startSize = new ParticleSystem.MinMaxCurve(0.09f, 0.15f);
            main.startRotation = new ParticleSystem.MinMaxCurve(0f, Mathf.PI * 2f);
            SetEmission(smoke, 4.5f);
            SetCone(smoke, 0.05f, 1f);
            SetColor(smoke, new[] { (new Color(0.88f, 0.85f, 0.80f), 0f), (new Color(0.94f, 0.93f, 0.92f), 1f) },
                new[] { (0f, 0f), (0.17f, 0.15f), (0.09f, 0.6f), (0f, 1f) });
            SetSize(smoke, 0.8f, 2f, 3.4f);
        }

        private void BuildLamps(Transform parent, List<Transform> anchors)
        {
            LampCount += anchors.Count;
            Transform host = UprightChild("FxLamps", parent);
            ParticleSystem system = NewParticles("Lamps", host, GlowMaterial(), anchors.Count * 2, false);
            ParticleSystem.EmissionModule emission = system.emission;
            emission.enabled = false;
            ParticleSystem.ShapeModule shape = system.shape;
            shape.enabled = false;
            var group = new LampGroup
            {
                System = system,
                Renderer = system.GetComponent<ParticleSystemRenderer>(),
                Particles = new ParticleSystem.Particle[anchors.Count * 2],
                Positions = new Vector3[anchors.Count],
                Sizes = new float[anchors.Count]
            };
            for (int i = 0; i < anchors.Count; i++)
            {
                group.Positions[i] = host.InverseTransformPoint(anchors[i].position);
                float own = anchors[i].lossyScale.y / Mathf.Max(1e-5f, _space != null ? _space.lossyScale.y : 1f);
                group.Sizes[i] = Mathf.Clamp(own / LampAnchorScale, 0.5f, 2.5f);
            }
            _lamps.Add(group);
        }

        private static void DrawLamps(LampGroup group, float time)
        {
            for (int i = 0; i < group.Positions.Length; i++)
            {
                // Two slow waves that never line up, so no two lamps move together.
                float flicker = 1f + 0.09f * Mathf.Sin(time * 7.3f + i * 2.1f) + 0.06f * Mathf.Sin(time * 12.7f + i * 4.7f);
                float size = group.Sizes[i];
                Vector3 sway = new Vector3(Mathf.Sin(time * 2.3f + i * 1.7f), 0f, Mathf.Cos(time * 1.9f + i * 2.9f)) * (0.003f * size);
                group.Particles[i * 2] = Still(group.Positions[i] + sway + Vector3.up * (0.035f * size),
                    0.1f * size * flicker, new Color32(255, 214, 128, 240));
                group.Particles[i * 2 + 1] = Still(group.Positions[i] + Vector3.up * (0.035f * size),
                    0.34f * size * flicker, new Color32(255, 140, 40, 70));
            }
            group.System.SetParticles(group.Particles, group.Particles.Length);
        }

        private static ParticleSystem.Particle Still(Vector3 position, float size, Color32 color) => new ParticleSystem.Particle
        {
            position = position,
            startSize = size,
            startColor = color,
            startLifetime = 1000f,
            remainingLifetime = 1000f
        };

        // ------------------------------------------------------------------
        // Particle systems
        // ------------------------------------------------------------------

        private ParticleSystem NewParticles(string objectName, Transform parent, Material material, int max, bool prewarm = true)
        {
            GameObject host = NewObject(objectName, parent);
            host.SetActive(false); // a system must be still while its settings change
            var system = host.AddComponent<ParticleSystem>();
            system.Stop(true, ParticleSystemStopBehavior.StopEmittingAndClear);
            ParticleSystem.MainModule main = system.main;
            main.loop = true;
            main.duration = 14f; // prewarm runs one of these, so it must outlast the smoke
            main.prewarm = prewarm; // a fire that is already burning when the era appears
            main.playOnAwake = true;
            main.maxParticles = max;
            main.startSpeed = 0f;
            main.gravityModifier = 0f;
            main.simulationSpace = ParticleSystemSimulationSpace.Local;
            main.scalingMode = ParticleSystemScalingMode.Hierarchy;
            main.cullingMode = ParticleSystemCullingMode.PauseAndCatchup;

            var draw = host.GetComponent<ParticleSystemRenderer>();
            draw.sharedMaterial = material;
            draw.renderMode = ParticleSystemRenderMode.Billboard;
            draw.alignment = ParticleSystemRenderSpace.Facing; // the same from both eyes in VR
            draw.shadowCastingMode = ShadowCastingMode.Off;
            draw.receiveShadows = false;
            draw.lightProbeUsage = LightProbeUsage.Off;
            draw.reflectionProbeUsage = ReflectionProbeUsage.Off;
            draw.maxParticleSize = 1.5f;
            host.SetActive(true);
            return system;
        }

        private static void SetEmission(ParticleSystem system, float perSecond)
        {
            ParticleSystem.EmissionModule emission = system.emission;
            emission.enabled = true;
            emission.rateOverTime = perSecond;
        }

        /// <summary>Particles start on a disc and rise from it.</summary>
        private static void SetCone(ParticleSystem system, float radius, float angle)
        {
            ParticleSystem.ShapeModule shape = system.shape;
            shape.enabled = true;
            shape.shapeType = ParticleSystemShapeType.Cone;
            shape.radius = radius;
            shape.angle = angle;
            shape.rotation = new Vector3(-90f, 0f, 0f); // the cone of Unity points along +Z
        }

        private static void SetColor(ParticleSystem system, (Color Color, float Time)[] colors, (float Alpha, float Time)[] alphas)
        {
            var gradient = new Gradient();
            gradient.SetKeys(
                Array.ConvertAll(colors, key => new GradientColorKey(key.Color, key.Time)),
                Array.ConvertAll(alphas, key => new GradientAlphaKey(key.Alpha, key.Time)));
            ParticleSystem.ColorOverLifetimeModule module = system.colorOverLifetime;
            module.enabled = true;
            module.color = new ParticleSystem.MinMaxGradient(gradient);
        }

        private static void SetSize(ParticleSystem system, float start, float middle, float end)
        {
            ParticleSystem.SizeOverLifetimeModule module = system.sizeOverLifetime;
            module.enabled = true;
            module.size = new ParticleSystem.MinMaxCurve(1f, new AnimationCurve(
                new Keyframe(0f, start), new Keyframe(0.3f, middle), new Keyframe(1f, end)));
        }

        // ------------------------------------------------------------------
        // Water
        // ------------------------------------------------------------------

        private static readonly string[] WaterWords =
        {
            "water", "stream", "kiyor", "shiloach", "mikveh", "yam", "kano", "muchni", "dadim", "era-surface", "spring-outlet"
        };

        /// <summary>
        /// True for a water surface. The bronze of the Kiyor and the oxen of the Yam have the same words in their
        /// names, but only water is transparent.
        /// </summary>
        private static bool IsWater(Renderer renderer)
        {
            Material material = renderer.sharedMaterial;
            if (material == null || material.renderQueue < (int)RenderQueue.GeometryLast + 1) return false;
            return HasWaterWord(renderer.name) || HasWaterWord(material.name);
        }

        internal static bool HasWaterWord(string text)
        {
            foreach (string word in WaterWords)
            {
                if (text.IndexOf(word, StringComparison.OrdinalIgnoreCase) >= 0) return true;
            }
            return false;
        }

        private void ReplaceWater(Renderer renderer)
        {
            var filter = renderer.GetComponent<MeshFilter>();
            Mesh mesh = filter != null ? filter.sharedMesh : null;
            bool hasUv = mesh != null && mesh.HasVertexAttribute(VertexAttribute.TexCoord0);
            string surface = renderer.name.ToLowerInvariant();
            bool falling = surface.Contains("falling");
            // The stream has texture coordinates in meters along its course. A basin has 0 to 1 over its width.
            bool flowing = falling || surface.StartsWith("water", StringComparison.Ordinal) || surface.Contains("stream")
                || surface.Contains("outlet");

            Material material = WaterMaterial(hasUv);
            var water = new WaterSurface
            {
                Material = material,
                Alpha = falling ? 0.5f : WaterColor.a,
                Phase = _water.Count * 1.7f,
                Tiling = !hasUv ? Vector2.one : flowing ? new Vector2(0.7f, falling ? 0.3f : 0.45f) : new Vector2(1.6f, 1.6f),
                // glTFast turns V upside down, so the stream runs toward smaller V.
                Speed = !hasUv ? Vector2.zero : flowing ? new Vector2(0.012f, falling ? 1.4f : 0.26f) : new Vector2(0.018f, 0.013f)
            };
            if (falling) material.SetFloat("_Smoothness", 0.6f);
            _water.Add(water);

            var materials = new Material[renderer.sharedMaterials.Length];
            for (int i = 0; i < materials.Length; i++) materials[i] = material;
            renderer.sharedMaterials = materials;
            renderer.shadowCastingMode = ShadowCastingMode.Off;
        }

        // Half width of the stream in amos at an eastward position. It grows on the way (Yechezkel 47:3-5).
        private static readonly float[,] StreamWidth =
        {
            { -70f, 0.3f }, { 25f, 0.3f }, { 50f, 0.55f }, { 108f, 0.55f }, { 200f, 1.05f }, { 257f, 1.1f }, { 276f, 1.3f }, { 300f, 2.6f }, { 425f, 6.4f }
        };

        private static float StreamHalfWidth(float x)
        {
            int last = StreamWidth.GetLength(0) - 1;
            for (int i = 1; i <= last; i++)
            {
                if (x > StreamWidth[i, 0]) continue;
                float t = Mathf.InverseLerp(StreamWidth[i - 1, 0], StreamWidth[i, 0], x);
                return Mathf.Lerp(StreamWidth[i - 1, 1], StreamWidth[i, 1], t);
            }
            return StreamWidth[last, 1];
        }

        /// <summary>
        /// A moving ribbon along WATER_PATH, with flecks of foam carried by it and foam where it falls. The points
        /// of the path are exact where the stream runs level. Between them it goes down steps, gates and the
        /// hillside, which the exported water follows more closely, so the ribbon covers those reaches only when
        /// the pack has no exported stream.
        /// </summary>
        private void BuildStream(float[][] path, bool wholeCourse)
        {
            var vertices = new List<Vector3>();
            var uv = new List<Vector2>();
            var triangles = new List<int>();
            _fleckPath = new List<Vector3>();
            float along = 0f;
            for (int i = 0; i + 1 < path.Length; i++)
            {
                Vector3 a = StreamPoint(path[i]), b = StreamPoint(path[i + 1]);
                // The spring comes out from under the threshold, at x = -66.
                if (path[i][0] < -66f && path[i + 1][0] > -66f) a = Vector3.Lerp(a, b, Mathf.InverseLerp(path[i][0], path[i + 1][0], -66f));
                var run = new Vector2(b.x - a.x, b.z - a.z);
                float length = run.magnitude;
                if (length < 0.01f) continue;
                bool level = Mathf.Abs(b.y - a.y) / length < 0.03f;
                if (!level) AddFallFoam(a.y > b.y ? b : a);
                if (!level && !wholeCourse) continue;

                // To the left of the flow. Each reach has its own four corners, which is enough at this width.
                Vector3 side = new Vector3(-run.y, 0f, run.x) / length;
                float halfA = StreamHalfWidth(path[i][0]) * _amah * 0.9f, halfB = StreamHalfWidth(path[i + 1][0]) * _amah * 0.9f;
                int first = vertices.Count;
                vertices.Add(a - side * halfA); vertices.Add(a + side * halfA);
                vertices.Add(b - side * halfB); vertices.Add(b + side * halfB);
                uv.Add(new Vector2(-halfA, -along)); uv.Add(new Vector2(halfA, -along));
                uv.Add(new Vector2(-halfB, -along - length)); uv.Add(new Vector2(halfB, -along - length));
                AddUpwardTriangle(vertices, triangles, first, first + 1, first + 2);
                AddUpwardTriangle(vertices, triangles, first + 1, first + 3, first + 2);
                along += length;
                if (_fleckPath.Count == 0 || (_fleckPath[_fleckPath.Count - 1] - a).sqrMagnitude > 1e-4f) _fleckPath.Add(a);
                _fleckPath.Add(b);
            }
            if (triangles.Count == 0) return;

            var mesh = new Mesh { name = "FxStream" };
            mesh.SetVertices(vertices);
            mesh.SetUVs(0, uv);
            mesh.SetTriangles(triangles, 0);
            mesh.RecalculateNormals();
            mesh.RecalculateBounds();
            _owned.Add(mesh);

            GameObject ribbon = NewObject("FxStreamRibbon", transform);
            ribbon.AddComponent<MeshFilter>().sharedMesh = mesh;
            var draw = ribbon.AddComponent<MeshRenderer>();
            Material material = WaterMaterial(true);
            material.renderQueue = (int)RenderQueue.Transparent + 1; // over the exported water, 15 mm below it
            draw.sharedMaterial = material;
            draw.shadowCastingMode = ShadowCastingMode.Off;
            _water.Add(new WaterSurface
            {
                Material = material,
                Alpha = wholeCourse ? WaterColor.a : 0.38f,
                Phase = 0.9f,
                Tiling = new Vector2(1.3f, 0.6f),
                Speed = new Vector2(-0.02f, 0.42f)
            });
            BuildFlecks();
        }

        private Vector3 StreamPoint(float[] amos)
        {
            float y = amos[1];
            // The channel in the Azarah is cut into the floor, and its water stands at 3.86 amos.
            if (amos[0] >= -31f && amos[0] <= 25f) y = Mathf.Min(y, 3.86f);
            return AmosToLocal(new[] { amos[0], y, amos[2] }) + Vector3.up * 0.015f;
        }

        private static void AddUpwardTriangle(List<Vector3> vertices, List<int> triangles, int a, int b, int c)
        {
            if (Vector3.Cross(vertices[b] - vertices[a], vertices[c] - vertices[a]).y < 0f) (b, c) = (c, b);
            triangles.Add(a); triangles.Add(b); triangles.Add(c);
        }

        private void AddFallFoam(Vector3 foot)
        {
            Transform place = NewObject("FxFallFoam", transform).transform;
            place.localPosition = foot;
            ParticleSystem foam = NewParticles("Foam", place, FoamMaterial(), 26);
            ParticleSystem.MainModule main = foam.main;
            main.startLifetime = new ParticleSystem.MinMaxCurve(0.6f, 1.2f);
            main.startSpeed = new ParticleSystem.MinMaxCurve(0.25f, 0.6f);
            main.startSize = new ParticleSystem.MinMaxCurve(0.1f, 0.24f);
            main.gravityModifier = 0.06f;
            SetEmission(foam, 16f);
            SetCone(foam, 0.22f, 32f);
            SetColor(foam, new[] { (Color.white, 0f), (new Color(0.86f, 0.96f, 1f), 1f) },
                new[] { (0f, 0f), (0.34f, 0.2f), (0f, 1f) });
            SetSize(foam, 0.6f, 1f, 1.5f);
        }

        private void BuildFlecks()
        {
            _fleckDistance = new float[_fleckPath.Count];
            for (int i = 1; i < _fleckPath.Count; i++)
                _fleckDistance[i] = _fleckDistance[i - 1] + Vector3.Distance(_fleckPath[i - 1], _fleckPath[i]);
            _flecks = NewParticles("FxStreamFoam", transform, FoamMaterial(), RibbonFlecks, false);
            ParticleSystem.EmissionModule emission = _flecks.emission;
            emission.enabled = false;
            ParticleSystem.ShapeModule shape = _flecks.shape;
            shape.enabled = false;
            _fleckRenderer = _flecks.GetComponent<ParticleSystemRenderer>();
            _fleckRenderer.renderMode = ParticleSystemRenderMode.HorizontalBillboard;
            _fleckParticles = new ParticleSystem.Particle[RibbonFlecks];
        }

        private void DrawFlecks(float time)
        {
            float total = _fleckDistance[_fleckDistance.Length - 1];
            for (int i = 0; i < _fleckParticles.Length; i++)
            {
                float at = Mathf.Repeat(i * total / _fleckParticles.Length + time * (0.45f + 0.12f * Mathf.Sin(i * 3.1f)), total);
                int next = Array.BinarySearch(_fleckDistance, at);
                next = Mathf.Clamp(next < 0 ? ~next : next, 1, _fleckDistance.Length - 1);
                Vector3 a = _fleckPath[next - 1], b = _fleckPath[next];
                Vector3 point = Vector3.Lerp(a, b, Mathf.InverseLerp(_fleckDistance[next - 1], _fleckDistance[next], at));
                Vector3 side = Vector3.Cross(Vector3.up, (b - a).normalized);
                float half = StreamHalfWidth(-point.x / _amah) * _amah * 0.6f;
                point += side * (half * Mathf.Sin(i * 5.3f + time * 0.21f)) + Vector3.up * 0.01f;
                _fleckParticles[i] = Still(point, 0.09f + 0.05f * Mathf.Sin(i * 2.7f),
                    new Color32(238, 250, 255, (byte)(70 + 34 * Mathf.Sin(time * 0.9f + i))));
            }
            _flecks.SetParticles(_fleckParticles, _fleckParticles.Length);
        }

        // ------------------------------------------------------------------
        // Materials and textures
        // ------------------------------------------------------------------

        private Material GlowMaterial() => _glow != null ? _glow : _glow = NewParticleMaterial("FxGlow", Blend.Additive);
        private Material SmokeMaterial() => _smoke != null ? _smoke : _smoke = NewParticleMaterial("FxSmoke", Blend.Alpha);
        private Material FoamMaterial() => _foam != null ? _foam : _foam = NewParticleMaterial("FxFoam", Blend.Alpha);

        private Material NewParticleMaterial(string materialName, Blend blend)
        {
            Material material = CreateMaterial(ParticleShader, blend);
            material.name = materialName;
            material.SetTexture(BaseMapId, SoftCircle());
            _owned.Add(material);
            return material;
        }

        private Material WaterMaterial(bool ripples)
        {
            Material material = CreateMaterial(WaterShader, Blend.Alpha);
            material.name = "FxWater";
            material.SetColor(BaseColorId, WaterColor);
            if (material.HasProperty("_Smoothness")) material.SetFloat("_Smoothness", 0.93f);
            if (material.HasProperty("_Metallic")) material.SetFloat("_Metallic", 0f);
            if (ripples) material.SetTexture(BaseMapId, Ripples());
            _owned.Add(material);
            return material;
        }

        /// <summary>
        /// A transparent URP material set up in code. The Editor build script makes its shader-keeping materials
        /// with this method too, so that a player always contains the variants that the app asks for.
        /// </summary>
        public static Material CreateMaterial(string shaderName, Blend blend)
        {
            Shader shader = Shader.Find(shaderName);
            if (shader == null) shader = Shader.Find(FallbackShader);
            if (shader == null) throw new InvalidOperationException($"The shader '{shaderName}' is not in this build.");

            var material = new Material(shader);
            void Set(string property, float value)
            {
                if (material.HasProperty(property)) material.SetFloat(property, value);
            }
            BlendMode target = blend == Blend.Additive ? BlendMode.One : BlendMode.OneMinusSrcAlpha;
            Set("_Surface", 1f);
            Set("_Blend", blend == Blend.Additive ? 2f : 0f);
            Set("_BlendModePreserveSpecular", 0f);
            Set("_SrcBlend", (float)BlendMode.SrcAlpha);
            Set("_DstBlend", (float)target);
            Set("_SrcBlendAlpha", (float)BlendMode.One);
            Set("_DstBlendAlpha", (float)target);
            Set("_ZWrite", 0f);
            material.EnableKeyword("_SURFACE_TYPE_TRANSPARENT");
            material.SetOverrideTag("RenderType", "Transparent");
            material.renderQueue = (int)RenderQueue.Transparent;
            return material;
        }

        private Texture2D SoftCircle()
        {
            if (_softCircle != null) return _softCircle;
            const int size = 64;
            var pixels = new Color32[size * size];
            for (int y = 0; y < size; y++)
            {
                for (int x = 0; x < size; x++)
                {
                    float dx = (x + 0.5f) / size * 2f - 1f, dy = (y + 0.5f) / size * 2f - 1f;
                    float falloff = Mathf.Clamp01(1f - Mathf.Sqrt(dx * dx + dy * dy));
                    falloff = falloff * falloff * (3f - 2f * falloff);
                    pixels[y * size + x] = new Color32(255, 255, 255, (byte)Mathf.RoundToInt(falloff * 255f));
                }
            }
            return _softCircle = NewTexture("FxSoftCircle", size, TextureWrapMode.Clamp, pixels);
        }

        /// <summary>Light lines on water. The waves have whole periods over the texture, so it repeats without a seam.</summary>
        private Texture2D Ripples()
        {
            if (_ripples != null) return _ripples;
            const int size = 128;
            var pixels = new Color32[size * size];
            for (int y = 0; y < size; y++)
            {
                for (int x = 0; x < size; x++)
                {
                    float u = x * Mathf.PI * 2f / size, v = y * Mathf.PI * 2f / size;
                    float wave = Mathf.Sin(2f * u + 1.4f * Mathf.Sin(3f * v)) + Mathf.Sin(3f * v + 1.2f * Mathf.Sin(2f * u + v))
                        + 0.7f * Mathf.Sin(4f * u - 2f * v + Mathf.Sin(5f * v));
                    float line = Mathf.Pow(1f - Mathf.Abs(wave) / 2.7f, 5f);
                    byte shade = (byte)Mathf.RoundToInt(Mathf.Lerp(176f, 255f, line));
                    pixels[y * size + x] = new Color32((byte)Mathf.RoundToInt(Mathf.Lerp(150f, 255f, line)), shade, shade,
                        (byte)Mathf.RoundToInt(Mathf.Lerp(206f, 255f, line)));
                }
            }
            return _ripples = NewTexture("FxRipples", size, TextureWrapMode.Repeat, pixels);
        }

        private Texture2D NewTexture(string textureName, int size, TextureWrapMode wrap, Color32[] pixels)
        {
            var texture = new Texture2D(size, size, TextureFormat.RGBA32, true)
            {
                name = textureName,
                wrapMode = wrap,
                filterMode = FilterMode.Trilinear
            };
            texture.SetPixels32(pixels);
            texture.Apply(true, true);
            _owned.Add(texture);
            return texture;
        }

        // ------------------------------------------------------------------
        // Life
        // ------------------------------------------------------------------

        private void Update()
        {
            float time = Time.time;
            foreach (WaterSurface water in _water)
            {
                // Two waves of different length keep the surface from looking like a moving picture.
                float shimmer = Mathf.Sin(time * 0.83f + water.Phase) * 0.6f + Mathf.Sin(time * 1.31f + water.Phase * 2.3f) * 0.4f;
                Color color = WaterColor;
                color.r += 0.03f * shimmer;
                color.g += 0.045f * shimmer;
                color.b += 0.045f * shimmer;
                color.a = water.Alpha + 0.045f * shimmer;
                water.Material.SetColor(BaseColorId, color);
                water.Material.SetTextureScale(BaseMapId, water.Tiling);
                water.Material.SetTextureOffset(BaseMapId, new Vector2(
                    Mathf.Repeat(water.Speed.x * time + 0.02f * shimmer, 1f), Mathf.Repeat(water.Speed.y * time * water.Tiling.y, 1f)));
            }
            foreach (LampGroup lamps in _lamps)
            {
                // Switching a Menorah off and on empties its system, so draw again when it has no particles.
                if (lamps.System != null && lamps.System.gameObject.activeInHierarchy
                    && (lamps.Renderer.isVisible || lamps.System.particleCount == 0)) DrawLamps(lamps, time);
            }
            if (_flecks != null && (_fleckRenderer.isVisible || _flecks.particleCount == 0)) DrawFlecks(time);
        }

        /// <summary>
        /// Destroys everything this component made. The loader calls it, because Unity does not call OnDestroy on
        /// a model that was never shown.
        /// </summary>
        public void Release()
        {
            _water.Clear();
            _lamps.Clear();
            _flecks = null;
            foreach (GameObject created in _objects)
            {
                if (created != null) Destroy(created);
            }
            _objects.Clear();
            foreach (UnityEngine.Object created in _owned)
            {
                if (created != null) Destroy(created);
            }
            _owned.Clear();
            _softCircle = null;
            _ripples = null;
            _glow = _smoke = _foam = null;
            Destroy(this);
        }

        private void OnDestroy()
        {
            foreach (UnityEngine.Object created in _owned)
            {
                if (created != null) Destroy(created);
            }
            _owned.Clear();
        }
    }
}
