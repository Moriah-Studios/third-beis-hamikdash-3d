// SPDX-License-Identifier: GPL-3.0-or-later
// Serializable data contracts for the Third Beis HaMikdash `engine-pack` JSON files.
// Compatible with both UnityEngine.JsonUtility and Newtonsoft.Json, except for assemblies.json and
// colliders.json. Those two hold maps with free keys, which JsonUtility cannot read, so their classes
// have their own FromJson.

using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Text;

namespace ThirdBeisHaMikdash.EnginePack
{
    [Serializable]
    public class TemplePackManifest
    {
        public string schemaVersion;
        public string name;
        public string version;
        public string mode;
        /// <summary>Pack-level GLB geometry compression mode: "meshopt" (EXT_meshopt_compression) or "none".</summary>
        public string compression;
        /// <summary>Pack-level PBR texture compression mode: "auto" (core JPEG+PNG), "webp", "png", or "none".</summary>
        public string textures;
        /// <summary>Build profile: "web-lite", "quest-vr", "desktop-hd" or "godot". Empty in packs up to v1.1.0.</summary>
        public string profile;
        /// <summary>Longest texture edge of the profile in pixels. 0 in packs up to v1.1.0.</summary>
        public int maxTextureSize;
        /// <summary>True when the terrain and the Shittah variants are separate GLBs, joined by data/assemblies.json.</summary>
        public bool modular;
        public ManifestLicenseData license;
        public string generatedAt;
        public float amahMeters = 0.48f;
        public ManifestCoordinateSystemData coordinateSystem;
        public ManifestDataSection data;
        public ManifestDataPaths files;
        public ManifestModelsSection models;
        public ManifestModelEntry[] eras;
        public ManifestModelEntry[] keilim;
    }

    [Serializable]
    public class ManifestLicenseData
    {
        public string name;
        public string spdx;
        public string url;
        public string file;
    }

    [Serializable]
    public class ManifestCoordinateSystemData
    {
        public string up;
        public string east;
        public string south;
        public string unit;
        public float amahMeters = 0.48f;
        public string handedness;
    }

    [Serializable]
    public class ManifestDataEntry
    {
        public string path;
        public long bytes;
        public string sha256;
    }

    [Serializable]
    public class ManifestDataSection
    {
        public ManifestDataEntry dimensions;
        public ManifestDataEntry herodianMount;
        public ManifestDataEntry eras;
        public ManifestDataEntry sources;
        public ManifestDataEntry shittos;
        public ManifestDataEntry sequences;
        public ManifestDataEntry kedushah;
        public ManifestDataEntry events;
        public ManifestDataEntry stories;
        public ManifestDataEntry playthroughs;
        public ManifestDataEntry keilim;
        /// <summary>Modular packs only.</summary>
        public ManifestDataEntry assemblies;
        /// <summary>Modular packs only.</summary>
        public ManifestDataEntry colliders;
    }

    [Serializable]
    public class ManifestModelsSection
    {
        public ManifestModelEntry[] eras;
        public ManifestModelEntry[] keilim;
        /// <summary>Layers that several eras share, such as the terrain. Modular packs only.</summary>
        public ManifestModelEntry[] shared;
        /// <summary>One GLB for each structure that a Shittah adds. Modular packs only.</summary>
        public ManifestModelEntry[] shittos;
    }

    [Serializable]
    public class ManifestDataPaths
    {
        public string eras;
        public string sources;
        public string dimensions;
        public string keilim;
    }

    [Serializable]
    public class ManifestModelEntry
    {
        public string id;
        public string glb;
        public string path;
        /// <summary>Uncompressed GLB byte length prior to meshopt optimization.</summary>
        public long rawBytes;
        /// <summary>Final on-disk GLB byte length.</summary>
        public long bytes;
        /// <summary>Geometry compression codec: "meshopt" (EXT_meshopt_compression) or "none".</summary>
        public string compression;
        /// <summary>Texture compression mode: "auto", "webp", "png", or "none".</summary>
        public string textures;
        /// <summary>SHA-256 hex digest of the final GLB file.</summary>
        public string sha256;
    }

    [Serializable]
    public class BilingualTextData
    {
        public string en;
        public string he;

        public string Get(string lang)
        {
            return lang == "he" && !string.IsNullOrEmpty(he) ? he : (en ?? string.Empty);
        }
    }

    [Serializable]
    public class TorahCitationData
    {
        public string work;
        public string @ref;
        public string note;
    }

    [Serializable]
    public class EraCameraData
    {
        /// <summary>Camera position in standard amos [x, y, z] (+X East, +Y Up, +Z South).</summary>
        public float[] pos;

        /// <summary>Camera look target in standard amos [x, y, z].</summary>
        public float[] target;

        /// <summary>Vertical field of view in degrees (defaults to 50 when omitted or 0).</summary>
        public float fov;
    }

    [Serializable]
    public class EraHighlightTextData
    {
        public string label;
        public string detail;
        public string citation;
    }

    [Serializable]
    public class EraHighlightData
    {
        public string id;
        public EraHighlightTextData en;
        public EraHighlightTextData he;
        public EraCameraData cameraAmos;
    }

    [Serializable]
    public class EraTextData
    {
        public string name;
        public string subtitle;
        public string period;
        public string footprint;
        public string sanctuarySize;
        public string altarSize;
        public string laver;
        public string aronStatus;
        public string courtyardLayout;
        public string summary;
        public TorahCitationData[] citations;
    }

    [Serializable]
    public class EraSpecData
    {
        public string id;
        public EraTextData en;
        public EraTextData he;
        public EraCameraData overviewCameraAmos;
        public EraHighlightData[] highlights;

        public EraTextData GetText(string lang)
        {
            return lang == "he" && he != null ? he : en;
        }
    }

    [Serializable]
    public class SourceSubDetailData
    {
        public string label;
        public string hebrew;
        public string dimension;
        public TorahCitationData[] citations;
    }

    [Serializable]
    public class SourceHebrewData
    {
        public string dimension;
        public string summary;
        public TorahCitationData[] citations;
        public SourceSubDetailData[] subDetails;
        public string reconciliation;
    }

    [Serializable]
    public class SourceCertaintyData
    {
        public string level;
        public string en;
        public string he;
    }

    [Serializable]
    public class SourceEntryData
    {
        public string id;
        public string era;
        public string category;
        public string titleHe;
        public string titleEn;
        public string dimension;
        public string summary;
        public TorahCitationData[] citations;
        public SourceSubDetailData[] subDetails;
        public string reconciliation;
        public string poiId;
        public EraCameraData focusAmos;
        public SourceHebrewData he;
        public SourceHebrewData hebrew;
        public SourceCertaintyData certainty;
    }

    /// <summary>
    /// Language-resolved view of a SourceEntryData record for UI presentation.
    /// </summary>
    [Serializable]
    public class LocalizedSourceView
    {
        public string id;
        public string era;
        public string category;
        public string language;
        public string title;
        public string titleEn;
        public string titleHe;
        public string dimension;
        public string summary;
        public TorahCitationData[] citations;
        public SourceSubDetailData[] subDetails;
        public string reconciliation;
    }

    /// <summary>
    /// Axis-aligned bounding box in standard amos matching src/data/dimensions.ts Bounds.
    /// </summary>
    [Serializable]
    public class WallColliderData
    {
        public float[] x;
        public float[] y;
        public float[] z;
    }

    [Serializable]
    public class DimensionsData
    {
        public float AMAH = 0.48f;
        public float amahMeters;
        public float TEFACH = 0.08f;
        public float ETZBA = 0.02f;
        public WallColliderData[] WALL_COLLIDERS;
        public WallColliderData[] wallColliders;

        /// <summary>
        /// WATER_PATH: the points of the stream of Yechezkel 47 in amos, from the House to the valley. JsonUtility
        /// cannot read a list of lists, so <see cref="ReadWaterPath"/> fills this in.
        /// </summary>
        [NonSerialized] public float[][] WaterPath = Array.Empty<float[]>();

        internal static float[][] ReadWaterPath(string json)
        {
            var points = new List<float[]>();
            foreach (PackJson point in PackJson.Parse(json)["WATER_PATH"].Items)
            {
                float[] amos = point.Array(v => v.Number);
                if (amos.Length >= 3) points.Add(amos);
            }
            return points.ToArray();
        }

        public float GetAmahMeters()
        {
            if (AMAH > 0f) return AMAH;
            if (amahMeters > 0f) return amahMeters;
            return 0.48f;
        }

        public WallColliderData[] GetWallColliders()
        {
            if (WALL_COLLIDERS != null && WALL_COLLIDERS.Length > 0) return WALL_COLLIDERS;
            return wallColliders ?? Array.Empty<WallColliderData>();
        }
    }

    [Serializable]
    public class KliPartData
    {
        public string id;
        public BilingualTextData name;
        public BilingualTextData measure;
        public BilingualTextData detail;
        public BilingualTextData citation;

        /// <summary>Displacement vector in local meters (right-handed glTF axes) when explode = 1.</summary>
        public float[] explodeOffset;

        /// <summary>True for outer housing shells that turn translucent in X-Ray mode.</summary>
        public bool xrayShell;

        /// <summary>Optional camera focus offset in local meters relative to part center.</summary>
        public float[] focusOffset;
    }

    [Serializable]
    public class KeilimSpecData
    {
        public string id;
        public string sourceId;
        public BilingualTextData title;
        public BilingualTextData shortTitle;
        public BilingualTextData subtitle;
        public BilingualTextData measure;
        public BilingualTextData summary;
        public BilingualTextData citation;
        public KliPartData[] parts;
    }

    /// <summary>One length of the amah, such as that of Rav Chaim Naeh or of the Chazon Ish.</summary>
    [Serializable]
    public class AmahStandardData
    {
        public string id;
        public float meters;
        public BilingualTextData label;
    }

    [Serializable]
    public class KorbanosLawData
    {
        public BilingualTextData badge, slaughter, eating, source;
        public bool tzafon;
    }

    [Serializable]
    public class KedushahAccessData
    {
        public string role, access;
        public BilingualTextData rule;
    }

    [Serializable]
    public class KedushahLabelData : BilingualTextData
    {
        public string id;
    }

    [Serializable]
    public class KedushahZoneData : KedushahLabelData
    {
        public int level;
        public string sourceId;
        public bool camp;
        public BilingualTextData rule;
        public KedushahAccessData[] access;
        public KorbanosLawData korbanosLaw;
    }

    [Serializable]
    public class KedushahData
    {
        [Serializable] public class Point { public float x, z; }
        [Serializable] public class Area
        {
            public int zone;
            public bool unbounded;
            public float x0, x1, z0, z1, floor, inset, slope;
        }
        [Serializable] public class Plan
        {
            public string era;
            public ShittahChoiceData[] when;
            public Area[] areas;
        }
        [Serializable] public class Strip
        {
            public string era, zoneId;
            public float xMin, xMax, zMin, zMaxExclusive;
            public KorbanosLawData korbanosLaw;
        }

        public KedushahLabelData[] roles;
        public int[] levels;
        public KedushahZoneData[] zones;
        public Plan[] plans;
        public Strip[] strips;
        public Point[] cityOutline;
        public ShittahChoiceData[] defaults;
        public int outside, jerusalem;

        private bool Matches(Plan plan, IReadOnlyDictionary<string, string> options)
        {
            foreach (var choice in plan.when)
            {
                if (!options.TryGetValue(choice.key, out string value))
                    foreach (var fallback in defaults)
                        if (fallback.key == choice.key) value = fallback.value;
                if (choice.value != value) return false;
            }
            return true;
        }

        public KedushahZoneData Resolve(string era, IReadOnlyDictionary<string, string> options,
            float x, float z, out KorbanosLawData law)
        {
            law = null;
            foreach (var plan in plans)
            {
                if (plan.era != era || !Matches(plan, options)) continue;
                for (int i = plan.areas.Length - 1; i >= 0; --i)
                {
                    var a = plan.areas[i];
                    if (!a.unbounded && (x < a.x0 || x > a.x1 || z < a.z0 || z > a.z1)) continue;
                    var zone = zones[a.zone];
                    law = zone.korbanosLaw;
                    foreach (var strip in strips)
                        if (strip.era == era && strip.zoneId == zone.id && x >= strip.xMin && x <= strip.xMax
                            && z >= strip.zMin && z < strip.zMaxExclusive) law = strip.korbanosLaw;
                    return zone;
                }

                bool inside = false;
                Point b = cityOutline[cityOutline.Length - 1];
                foreach (Point c in cityOutline)
                {
                    if ((b.z > z) != (c.z > z) && x < b.x + (z - b.z) * (c.x - b.x) / (c.z - b.z))
                        inside = !inside;
                    b = c;
                }
                var fallback = zones[inside ? jerusalem : outside];
                law = fallback.korbanosLaw;
                return fallback;
            }
            return null;
        }
    }

    [Serializable]
    public class SequenceStageData
    {
        [Serializable] public class Prose
        {
            public string title, subtitle, narration;
            /// <summary>Only on a whole sequence.</summary>
            public string overview;
            /// <summary>What the Kohen wears, or the time of day. Only on a stage, and not on all of them.</summary>
            public string garmentBadge;
            public TorahCitationData[] citations;
        }
        public string id;
        public float durationSec;
        public EraCameraData cameraAmos;
        public SequenceSceneStateData sceneState;
        public Prose en, he;
    }

    /// <summary>The part of a stage's scene state that the app uses.</summary>
    [Serializable]
    public class SequenceSceneStateData
    {
        public string lighting;
        public string kohenGadolGarments;
        /// <summary>Only in the order of the Korbanos.</summary>
        public string korbanStage;
    }

    [Serializable]
    public class AvodahSequenceData
    {
        public string id;
        public SequenceStageData.Prose en, he;
        public SequenceStageData[] stages;
    }

    // Fixed schema keys allow JsonUtility to read both legacy and era-specific guides.
    [Serializable]
    public class SequenceCatalogData
    {
        public AvodahSequenceData yom_kippur, tamid, korbanos;
    }

    [Serializable]
    public class SequencesData
    {
        [Serializable] public class EraCatalogs
        {
            public SequenceCatalogData mishkan, shiloh, bayis_rishon, bayis_sheni_ezra, bayis_sheni, bayis_shlishi;
        }
        public SequenceCatalogData AVODAH_SEQUENCES;
        public EraCatalogs byEra;

        public SequenceCatalogData ForEra(string era)
        {
            SequenceCatalogData catalog = null;
            switch (era)
            {
                case "mishkan": catalog = byEra?.mishkan; break;
                case "shiloh": catalog = byEra?.shiloh; break;
                case "bayis_rishon": catalog = byEra?.bayis_rishon; break;
                case "bayis_sheni_ezra": catalog = byEra?.bayis_sheni_ezra; break;
                case "bayis_sheni": catalog = byEra?.bayis_sheni; break;
                case "bayis_shlishi": catalog = byEra?.bayis_shlishi; break;
            }
            return string.IsNullOrEmpty(catalog?.tamid?.id) ? AVODAH_SEQUENCES : catalog;
        }
    }

    /// <summary>One answer to one Shittah question, for example menorahBranches = curved.</summary>
    [Serializable]
    public class ShittahChoiceData
    {
        public string key;
        public string value;
    }

    /// <summary>A GLB that stays loaded while the eras in <see cref="eras"/> come and go.</summary>
    [Serializable]
    public class SharedLayerData
    {
        public string path;
        public string[] eras;
    }

    /// <summary>Where a rule puts an existing node. Either part may be missing.</summary>
    [Serializable]
    public class NodeTransformData
    {
        public string node;
        /// <summary>Position in the node's parent, in right-handed amos [x, y, z], or null to leave it.</summary>
        public float[] position;
        /// <summary>Turn about +Y that is added to the node's own, counterclockwise seen from above in glTF axes.</summary>
        public float rotationYDeltaRadians;
    }

    [Serializable]
    public class AssemblyRuleData
    {
        public string eraId;
        /// <summary>Every choice must match.</summary>
        public ShittahChoiceData[] when;
        public string[] hideNodes;
        public string[] mountGlbs;
        public NodeTransformData[] nodeTransformsAmos;
        /// <summary>Key of a delta of the same era in data/colliders.json.</summary>
        public string colliderDelta;

        public bool Matches(string era, IReadOnlyDictionary<string, string> options)
        {
            if (eraId != era) return false;
            foreach (ShittahChoiceData choice in when)
            {
                if (!options.TryGetValue(choice.key, out string value) || value != choice.value) return false;
            }
            return true;
        }
    }

    /// <summary>data/assemblies.json: how the separate GLBs of a modular pack make up one Temple.</summary>
    [Serializable]
    public class TempleAssembliesManifest
    {
        public float baseAmahMeters;
        /// <summary>The Even HaShtiyah in right-handed meters. A change of the amah scales the Temple about it.</summary>
        public float[] scalePivotMeters;
        public AmahStandardData[] amahStandards;
        public ShittahChoiceData[] defaults;
        public SharedLayerData[] sharedLayers;
        /// <summary>Surveyed structures inside an era GLB, which keep their size in meters.</summary>
        public string[] unscaledNodes;
        public AssemblyRuleData[] rules;

        public static TempleAssembliesManifest FromJson(string json)
        {
            PackJson root = PackJson.Parse(json);
            var standards = new List<AmahStandardData>();
            foreach (KeyValuePair<string, PackJson> entry in root["amahStandards"].Members)
            {
                PackJson label = entry.Value["label"];
                standards.Add(new AmahStandardData
                {
                    id = entry.Key,
                    meters = Positive(entry.Value["meters"]),
                    label = new BilingualTextData { en = label["en"].TextOr(entry.Key), he = label["he"].TextOr(null) }
                });
            }
            float[] pivot = root["scalePivotMeters"].Array(v => v.Number);
            if (pivot.Length != 3) throw new InvalidDataException("scalePivotMeters must have three numbers.");
            return new TempleAssembliesManifest
            {
                baseAmahMeters = Positive(root["baseAmahMeters"]),
                scalePivotMeters = pivot,
                amahStandards = standards.ToArray(),
                defaults = Choices(root["defaults"]),
                sharedLayers = root["sharedLayers"].Array(v => new SharedLayerData
                {
                    path = v["path"].Text,
                    eras = v["eras"].Array(era => era.Text)
                }),
                unscaledNodes = root["unscaledNodes"].Array(v => v.Text),
                rules = root["rules"].Array(ReadRule)
            };
        }

        private static AssemblyRuleData ReadRule(PackJson rule)
        {
            var when = new List<ShittahChoiceData>(Choices(rule["when"]));
            string era = when.Find(choice => choice.key == "eraId")?.value;
            if (string.IsNullOrEmpty(era)) throw new InvalidDataException("An assembly rule names no era.");
            when.RemoveAll(choice => choice.key == "eraId");
            return new AssemblyRuleData
            {
                eraId = era,
                when = when.ToArray(),
                hideNodes = rule["hideNodes"].Array(v => v.Text),
                mountGlbs = rule["mountGlbs"].Array(v => v.Text),
                nodeTransformsAmos = rule["nodeTransformsAmos"].Array(v =>
                {
                    float[] position = v["position"].Exists ? v["position"].Array(n => n.Number) : null;
                    if (position != null && position.Length != 3) throw new InvalidDataException("A node position must have three numbers.");
                    return new NodeTransformData
                    {
                        node = v["node"].Text,
                        position = position,
                        rotationYDeltaRadians = v["rotationYDeltaRadians"].NumberOr(0f)
                    };
                }),
                colliderDelta = rule["colliderDelta"].TextOr(null)
            };
        }

        private static ShittahChoiceData[] Choices(PackJson map)
        {
            var choices = new List<ShittahChoiceData>();
            foreach (KeyValuePair<string, PackJson> entry in map.Members)
            {
                choices.Add(new ShittahChoiceData { key = entry.Key, value = entry.Value.Text });
            }
            return choices.ToArray();
        }

        private static float Positive(PackJson value)
        {
            float number = value.Number;
            return number > 0f ? number : throw new InvalidDataException("The length of an amah must be above zero.");
        }
    }

    /// <summary>Cells [x0, x1) by [z0, z1) of a heightfield. The top of cell x is at y + (x - x0) * step.</summary>
    [Serializable]
    public struct HeightRunData
    {
        public int x0, x1, z0, z1;
        public float y, step;
    }

    /// <summary>One solid in right-handed amos, as the walk mode of the web viewer uses it.</summary>
    [Serializable]
    public class TempleSolidData
    {
        public float x0, x1, y0, y1, z0, z1;
        /// <summary>The viewer does not let a walker stand on this one. It still blocks.</summary>
        public bool noFloor;
        /// <summary>Null for a box, else "slope", "circle", "semicircle" (its half with x above cx) or "heightfield".</summary>
        public string shape;
        // slope: the top runs from fromY to toY along this axis.
        public string axis;
        public float from, to, fromY, toY;
        // circle and semicircle
        public float cx, cz, radius, innerRadius;
        // heightfield
        public int nx, nz;
        public HeightRunData[] runs;

        internal static TempleSolidData Read(PackJson value)
        {
            var solid = new TempleSolidData
            {
                x0 = value["x0"].Number, x1 = value["x1"].Number,
                y0 = value["y0"].Number, y1 = value["y1"].Number,
                z0 = value["z0"].Number, z1 = value["z1"].Number,
                noFloor = value["noFloor"].Exists && value["noFloor"].Flag,
                shape = value["shape"].TextOr(null)
            };
            switch (solid.shape)
            {
                case null:
                    break;
                case "slope":
                    solid.axis = value["axis"].Text;
                    solid.from = value["from"].Number;
                    solid.to = value["to"].Number;
                    solid.fromY = value["fromY"].Number;
                    solid.toY = value["toY"].Number;
                    if ((solid.axis != "x" && solid.axis != "z") || solid.from == solid.to)
                        throw new InvalidDataException("Invalid slope in colliders.json.");
                    break;
                case "circle":
                case "semicircle":
                    solid.cx = value["cx"].Number;
                    solid.cz = value["cz"].Number;
                    solid.radius = value["radius"].Number;
                    solid.innerRadius = value["innerRadius"].NumberOr(0f);
                    break;
                case "heightfield":
                    solid.nx = value["nx"].Integer;
                    solid.nz = value["nz"].Integer;
                    solid.runs = JoinRows(value["rows"], solid.nx, solid.nz);
                    break;
                default:
                    throw new InvalidDataException($"Unknown collider shape '{solid.shape}'.");
            }
            return solid;
        }

        /// <summary>Most rows repeat the one before. Joining them leaves about a sixth of the pieces.</summary>
        private static HeightRunData[] JoinRows(PackJson rows, int nx, int nz)
        {
            if (nx < 1 || nz < 1 || rows.Count != nz) throw new InvalidDataException("Invalid heightfield in colliders.json.");
            var done = new List<HeightRunData>();
            var open = new List<HeightRunData>();
            var next = new List<HeightRunData>();
            int z = 0;
            foreach (PackJson row in rows.Items)
            {
                next.Clear();
                foreach (PackJson item in row.Items)
                {
                    if (item.Count != 4) throw new InvalidDataException("Invalid heightfield run in colliders.json.");
                    var run = new HeightRunData
                    {
                        x0 = item[0].Integer, x1 = item[1].Integer, z0 = z, z1 = z + 1, y = item[2].Number, step = item[3].Number
                    };
                    if (run.x0 < 0 || run.x1 <= run.x0 || run.x1 > nx) throw new InvalidDataException("Invalid heightfield run in colliders.json.");
                    int same = open.FindIndex(o => o.x0 == run.x0 && o.x1 == run.x1 && o.y == run.y && o.step == run.step);
                    if (same >= 0)
                    {
                        run.z0 = open[same].z0;
                        open.RemoveAt(same);
                    }
                    next.Add(run);
                }
                done.AddRange(open);
                (open, next) = (next, open);
                z++;
            }
            done.AddRange(open);
            return done.ToArray();
        }
    }

    /// <summary>What one reading takes from and adds to the base solids of its era.</summary>
    [Serializable]
    public class ColliderDeltaData
    {
        public string id;
        /// <summary>Indices into the base solids.</summary>
        public int[] remove;
        public TempleSolidData[] add;
    }

    [Serializable]
    public class EraCollidersData
    {
        public string eraId;
        public TempleSolidData[] solids;
        public ColliderDeltaData[] deltas;

        public ColliderDeltaData FindDelta(string id)
        {
            return string.IsNullOrEmpty(id) ? null : Array.Find(deltas, delta => delta.id == id);
        }
    }

    /// <summary>data/colliders.json: the solids of each era and what each Shittah changes in them.</summary>
    [Serializable]
    public class TempleCollidersManifest
    {
        public EraCollidersData[] eras;

        public EraCollidersData FindEra(string eraId) => Array.Find(eras, era => era.eraId == eraId);

        public static TempleCollidersManifest FromJson(string json)
        {
            PackJson root = PackJson.Parse(json);
            if (root["unit"].TextOr("amos") != "amos" || root["removeBy"].TextOr("baseIndex") != "baseIndex")
                throw new InvalidDataException("Unsupported colliders.json conventions.");
            var eras = new List<EraCollidersData>();
            foreach (KeyValuePair<string, PackJson> entry in root["eras"].Members)
            {
                TempleSolidData[] solids = entry.Value["base"].Array(TempleSolidData.Read);
                var deltas = new List<ColliderDeltaData>();
                foreach (KeyValuePair<string, PackJson> delta in entry.Value["deltas"].Members)
                {
                    int[] remove = delta.Value["remove"].Array(v => v.Integer);
                    if (Array.Exists(remove, i => i < 0 || i >= solids.Length))
                        throw new InvalidDataException($"Collider delta '{delta.Key}' removes a solid that does not exist.");
                    deltas.Add(new ColliderDeltaData { id = delta.Key, remove = remove, add = delta.Value["add"].Array(TempleSolidData.Read) });
                }
                eras.Add(new EraCollidersData { eraId = entry.Key, solids = solids, deltas = deltas.ToArray() });
            }
            return new TempleCollidersManifest { eras = eras.ToArray() };
        }
    }

    /// <summary>
    /// A small strict JSON reader for the files that JsonUtility cannot map. A missing member reads as a
    /// value with Exists = false and no items. Using it as text or a number throws InvalidDataException.
    /// Safe on any thread.
    /// </summary>
    internal readonly struct PackJson
    {
        private const int MaxDepth = 32;
        private static readonly Dictionary<string, object> NoMembers = new Dictionary<string, object>();
        private static readonly List<object> NoItems = new List<object>();

        private readonly object _value;

        private PackJson(object value) => _value = value;

        public bool Exists => _value != null;
        public int Count => (_value as List<object>)?.Count ?? 0;
        public string Text => _value as string ?? throw Unexpected("text");
        public bool Flag => _value is bool flag ? flag : throw Unexpected("true or false");
        public float Number
        {
            get
            {
                float number = _value is double wide ? (float)wide : throw Unexpected("a number");
                return float.IsInfinity(number) ? throw Unexpected("a number in range") : number;
            }
        }
        public int Integer => _value is double wide && wide == Math.Floor(wide) && Math.Abs(wide) <= int.MaxValue
            ? (int)wide : throw Unexpected("a whole number");
        public string TextOr(string fallback) => Exists ? Text : fallback;
        public float NumberOr(float fallback) => Exists ? Number : fallback;

        public PackJson this[string key] =>
            new PackJson(_value is Dictionary<string, object> map && map.TryGetValue(key, out object value) ? value : null);
        public PackJson this[int index] => new PackJson(((List<object>)_value)[index]);

        public IEnumerable<KeyValuePair<string, PackJson>> Members
        {
            get
            {
                if (Exists && !(_value is Dictionary<string, object>)) throw Unexpected("an object");
                foreach (KeyValuePair<string, object> member in _value as Dictionary<string, object> ?? NoMembers)
                    yield return new KeyValuePair<string, PackJson>(member.Key, new PackJson(member.Value));
            }
        }

        public IEnumerable<PackJson> Items
        {
            get
            {
                if (Exists && !(_value is List<object>)) throw Unexpected("a list");
                foreach (object item in _value as List<object> ?? NoItems) yield return new PackJson(item);
            }
        }

        public T[] Array<T>(Func<PackJson, T> read)
        {
            var items = new List<T>(Count);
            foreach (PackJson item in Items) items.Add(read(item));
            return items.ToArray();
        }

        private static InvalidDataException Unexpected(string wanted) =>
            new InvalidDataException($"Engine Pack JSON has a value that is not {wanted}.");

        public static PackJson Parse(string json)
        {
            var reader = new Reader { Source = json ?? "" };
            object value = reader.Value(0);
            reader.Space();
            if (reader.At != reader.Source.Length) throw reader.Invalid();
            return new PackJson(value);
        }

        private sealed class Reader
        {
            public string Source;
            public int At;

            public InvalidDataException Invalid() => new InvalidDataException($"Invalid Engine Pack JSON at character {At}.");

            public void Space()
            {
                while (At < Source.Length && (Source[At] == ' ' || Source[At] == '\n' || Source[At] == '\r' || Source[At] == '\t')) At++;
            }

            private char Next()
            {
                Space();
                return At < Source.Length ? Source[At] : throw Invalid();
            }

            private bool Take(char c)
            {
                if (Next() != c) return false;
                At++;
                return true;
            }

            private void Expect(char c)
            {
                if (!Take(c)) throw Invalid();
            }

            private object Word(string word, object value)
            {
                if (string.CompareOrdinal(Source, At, word, 0, word.Length) != 0) throw Invalid();
                At += word.Length;
                return value;
            }

            public object Value(int depth)
            {
                if (depth > MaxDepth) throw Invalid();
                switch (Next())
                {
                    case '{':
                        At++;
                        var map = new Dictionary<string, object>(StringComparer.Ordinal);
                        if (Take('}')) return map;
                        do
                        {
                            if (Next() != '"') throw Invalid();
                            string key = Quoted();
                            Expect(':');
                            map[key] = Value(depth + 1);
                        } while (Take(','));
                        Expect('}');
                        return map;
                    case '[':
                        At++;
                        var list = new List<object>();
                        if (Take(']')) return list;
                        do list.Add(Value(depth + 1)); while (Take(','));
                        Expect(']');
                        return list;
                    case '"': return Quoted();
                    case 't': return Word("true", true);
                    case 'f': return Word("false", false);
                    case 'n': return Word("null", null);
                    default:
                        int start = At;
                        while (At < Source.Length && "+-.0123456789eE".IndexOf(Source[At]) >= 0) At++;
                        if (At == start || !double.TryParse(Source.Substring(start, At - start), NumberStyles.Float,
                            CultureInfo.InvariantCulture, out double number)) throw Invalid();
                        return number;
                }
            }

            private string Quoted()
            {
                int start = ++At;
                while (At < Source.Length && Source[At] != '"' && Source[At] != '\\') At++;
                if (At < Source.Length && Source[At] == '"') return Source.Substring(start, At++ - start);

                var text = new StringBuilder(Source, start, At - start, Math.Max(16, (At - start) * 2));
                while (At < Source.Length)
                {
                    char c = Source[At++];
                    if (c == '"') return text.ToString();
                    if (c != '\\')
                    {
                        text.Append(c);
                        continue;
                    }
                    if (At >= Source.Length) break;
                    c = Source[At++];
                    switch (c)
                    {
                        case '"': case '\\': case '/': text.Append(c); break;
                        case 'b': text.Append('\b'); break;
                        case 'f': text.Append('\f'); break;
                        case 'n': text.Append('\n'); break;
                        case 'r': text.Append('\r'); break;
                        case 't': text.Append('\t'); break;
                        case 'u':
                            if (At + 4 > Source.Length || !ushort.TryParse(Source.Substring(At, 4), NumberStyles.AllowHexSpecifier,
                                CultureInfo.InvariantCulture, out ushort code)) throw Invalid();
                            text.Append((char)code);
                            At += 4;
                            break;
                        default: throw Invalid();
                    }
                }
                throw Invalid();
            }
        }
    }

    // Internal wrappers enabling UnityEngine.JsonUtility to parse both bare JSON arrays and wrapped objects.

    [Serializable]
    internal class JsonArrayWrapper<T>
    {
        public T[] items;
    }

    [Serializable]
    internal class ErasFileWrapper
    {
        public EraSpecData[] TEMPLE_ERAS;
        public EraSpecData[] eras;
        public EraSpecData[] items;
    }

    [Serializable]
    internal class SourcesFileWrapper
    {
        public SourceEntryData[] sources;
        public SourceEntryData[] entries;
        public SourceEntryData[] items;
    }

    [Serializable]
    internal class KeilimFileWrapper
    {
        public KeilimSpecData[] keilim;
        public KeilimSpecData[] vessels;
        public KeilimSpecData[] items;
    }
}
