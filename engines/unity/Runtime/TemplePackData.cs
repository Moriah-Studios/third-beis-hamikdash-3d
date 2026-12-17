// SPDX-License-Identifier: GPL-3.0-or-later
// Serializable data contracts for the Third Beis HaMikdash `engine-pack` JSON files.
// Compatible with both UnityEngine.JsonUtility and Newtonsoft.Json.

using System;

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
        public ManifestDataEntry events;
        public ManifestDataEntry stories;
        public ManifestDataEntry playthroughs;
        public ManifestDataEntry keilim;
    }

    [Serializable]
    public class ManifestModelsSection
    {
        public ManifestModelEntry[] eras;
        public ManifestModelEntry[] keilim;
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
