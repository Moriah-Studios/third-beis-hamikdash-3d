// SPDX-License-Identifier: GPL-3.0-or-later
// The guided study content of the engine pack: data/stories.json, playthroughs.json, events.json,
// sequences.json and shittos.json, plus the commentaries and Korban notes that ship with this package.
//
// Every kind of guide becomes one GuidedProgram with a list of GuidedSteps, so a single player and a single
// playback card serve them all. Nothing here calls the Unity engine, so it can be parsed on any thread.
// A member that a pack does not have reads as empty text, because older and newer packs differ.

using System;
using System.Collections.Generic;

namespace ThirdBeisHaMikdash.EnginePack
{
    public enum GuidedKind { Sequence, Story, Playthrough, Festival }

    /// <summary>A camera pose in amos. <see cref="Time"/> is in seconds from the start of the step.</summary>
    public sealed class GuidedCamera
    {
        public float Time;
        public float[] Pos;
        public float[] Target;
        public float Fov;
    }

    /// <summary>One answer to the question of a playthrough step.</summary>
    public sealed class GuidedChoice
    {
        public string Id = "";
        public BilingualTextData Label;
        public BilingualTextData Feedback;
        public BilingualTextData Citation;
        public bool Correct;
    }

    public sealed class GuidedStep
    {
        public string Id = "";
        public string Era = "";
        /// <summary>tamid_morning, midday, tamid_afternoon or twilight.</summary>
        public string Lighting = "";
        public float DurationSec;
        /// <summary>The scene shows the place without the Temple, for example after the Churban.</summary>
        public bool HideTemple;
        public BilingualTextData Title;
        public BilingualTextData Subtitle;
        /// <summary>Garments, location or another short label.</summary>
        public BilingualTextData Badge;
        public BilingualTextData Narration;
        public BilingualTextData Prompt;
        public BilingualTextData[] Citations = Array.Empty<BilingualTextData>();
        /// <summary>What the classroom view and the realistic view of a Korban show. Null for other steps.</summary>
        public BilingualTextData ClassroomNote;
        public BilingualTextData RealisticNote;
        public GuidedCamera[] Cameras = Array.Empty<GuidedCamera>();
        public GuidedChoice[] Choices = Array.Empty<GuidedChoice>();
    }

    public sealed class StoryCommentaryData
    {
        public BilingualTextData Commentator;
        public BilingualTextData Work;
        public BilingualTextData Explanation;
    }

    public sealed class GuidedProgram
    {
        public GuidedKind Kind;
        public string Id = "";
        /// <summary>The era that the program opens in.</summary>
        public string Era = "";
        /// <summary>Eras that a playthrough can be walked in. Empty for the other kinds.</summary>
        public string[] AvailableEras = Array.Empty<string>();
        public string GroupId = "";
        public BilingualTextData Title;
        public BilingualTextData Subtitle;
        public BilingualTextData Badge;
        public BilingualTextData Overview;
        public BilingualTextData EraNote;
        /// <summary>Whether the sources record a festival practice for this era.</summary>
        public BilingualTextData Practice;
        public BilingualTextData CompletionTitle;
        public BilingualTextData CompletionSummary;
        public BilingualTextData[] Citations = Array.Empty<BilingualTextData>();
        public StoryCommentaryData[] Commentaries = Array.Empty<StoryCommentaryData>();
        public GuidedStep[] Steps = Array.Empty<GuidedStep>();
    }

    public sealed class StoryGroupData
    {
        public string Id;
        public BilingualTextData Title;
    }

    /// <summary>One opinion in a question of data/shittos.json.</summary>
    public sealed class ShittahOptionData
    {
        public string Value;
        public BilingualTextData Label;
        public BilingualTextData Description;
        public BilingualTextData Citation;
    }

    /// <summary>One bundled preset of Shittah options in data/shittos.json.</summary>
    public sealed class ShittahPresetData
    {
        public string Id = "";
        public BilingualTextData Name;
        public BilingualTextData Summary;
        public BilingualTextData[] Citations = Array.Empty<BilingualTextData>();
        public Dictionary<string, string> Options = new Dictionary<string, string>(StringComparer.Ordinal);

        public bool Matches(IReadOnlyDictionary<string, string> current, string currentAmahStandard = null)
        {
            if (current == null || Options == null || Options.Count == 0) return false;
            int compared = 0;
            foreach (KeyValuePair<string, string> pair in Options)
            {
                if (pair.Key == "amahStandard" && !string.IsNullOrEmpty(currentAmahStandard))
                {
                    compared++;
                    if (currentAmahStandard != pair.Value) return false;
                    continue;
                }
                if (!current.TryGetValue(pair.Key, out string active)) continue;
                compared++;
                if (active != pair.Value) return false;
            }
            return compared > 0;
        }
    }

    public sealed class ShittahControlData
    {
        public string Key;
        public BilingualTextData Title;
        public ShittahOptionData[] Options = Array.Empty<ShittahOptionData>();
        public GuidedCamera Focus;

        public ShittahOptionData FindOption(string value) => Array.Find(Options, option => option.Value == value);
    }

    /// <summary>One layer of the 100 amos of the Heichal, counted from the top (Middos 4:6).</summary>
    public sealed class SanctuaryLayerData
    {
        public int Amos;
        public string Color;
        public bool IsHollowDrain;
        public BilingualTextData Label;
    }

    /// <summary>Reads the guided content. All methods are safe on a background thread.</summary>
    public static class TempleStudyData
    {
        public const string StoryGroupFastDays = "arba_tzomos";

        private static BilingualTextData Say(string en, string he) => new BilingualTextData { en = en, he = he };

        // src/data/grandeur.ts, STORY_GROUPS
        public static readonly StoryGroupData[] StoryGroups =
        {
            new StoryGroupData { Id = "mishkan_shiloh", Title = Say("Mishkan & Shiloh", "המשכן ושילה") },
            new StoryGroupData { Id = "bayis_rishon", Title = Say("First Temple", "בית ראשון") },
            new StoryGroupData { Id = "bayis_sheni_ezra", Title = Say("Ezra", "ימי עזרא") },
            new StoryGroupData { Id = "bayis_sheni", Title = Say("Herodian Temple", "ימי הורדוס") },
            new StoryGroupData { Id = "third_temple", Title = Say("Third Temple", "בית שלישי") },
            new StoryGroupData { Id = StoryGroupFastDays, Title = Say("The Four Fast Days", "ארבעת הצומות") },
        };

        private static readonly HashSet<string> FastDayStories = new HashSet<string>(StringComparer.Ordinal)
        {
            "asarah_beteves", "shivah_asar_betammuz", "tishah_beav", "tzom_gedalyah"
        };

        // src/builders/sanctuaryCutaway.ts: the thirteen layers from the roof down. They add up to 100 amos.
        public static readonly SanctuaryLayerData[] SanctuaryLayers =
        {
            Layer(1, "#aab4c1", "Koleh Orev · iron blade sharp as a sword", "כלה עורב · להב ברזל חד כחרב"),
            Layer(3, "#dbc9a8", "Ma’akeh · parapet", "מעקה · גדר הגג"),
            Layer(1, "#fff3d8", "Ma’azivah · plaster and stone roof", "מעזיבה · גג של טיח ואבן"),
            Layer(1, "#bc7855", "Tikrah · cedar beams", "תקרה · קורות ארז"),
            Layer(2, "#72d9fa", "Beis Dilfa · hollow drainage space", "בית דלפה · חלל לניקוז מים", true),
            Layer(1, "#eeb957", "Kiyor · carved cornice", "כיור · כרכוב מגולף"),
            Layer(40, "#927f68", "Aliyah · upper chamber", "עלייה · החדר העליון"),
            Layer(1, "#fff3d8", "Ma’azivah · upper floor plaster", "מעזיבה · טיח רצפת העלייה"),
            Layer(1, "#bc7855", "Tikrah · cedar beams", "תקרה · קורות ארז"),
            Layer(2, "#72d9fa", "Beis Dilfa · hollow drainage space", "בית דלפה · חלל לניקוז מים", true),
            Layer(1, "#eeb957", "Kiyor · frieze above the gilded ceiling", "כיור · עיטור מגולף מעל תקרת הזהב"),
            Layer(40, "#b48939", "Heichal · Sanctuary hall", "היכל · הקודש"),
            Layer(6, "#d1be9a", "Otem · solid stone podium", "אוטם · מסד אבן מלא"),
        };

        private static SanctuaryLayerData Layer(int amos, string color, string en, string he, bool hollow = false) =>
            new SanctuaryLayerData { Amos = amos, Color = color, IsHollowDrain = hollow, Label = Say(en, he) };

        // ------------------------------------------------------------------
        // data/sequences.json
        // ------------------------------------------------------------------

        public static SequencesData ReadSequences(string json)
        {
            PackJson root = PackJson.Parse(json);
            PackJson eras = root["byEra"];
            return new SequencesData
            {
                AVODAH_SEQUENCES = ReadCatalog(root["AVODAH_SEQUENCES"]),
                byEra = new SequencesData.EraCatalogs
                {
                    mishkan = ReadCatalog(eras["mishkan"]),
                    shiloh = ReadCatalog(eras["shiloh"]),
                    bayis_rishon = ReadCatalog(eras["bayis_rishon"]),
                    bayis_sheni_ezra = ReadCatalog(eras["bayis_sheni_ezra"]),
                    bayis_sheni = ReadCatalog(eras["bayis_sheni"]),
                    bayis_shlishi = ReadCatalog(eras["bayis_shlishi"])
                }
            };
        }

        private static SequenceCatalogData ReadCatalog(PackJson json) => !json.Exists ? null : new SequenceCatalogData
        {
            yom_kippur = ReadSequence(json["yom_kippur"]),
            tamid = ReadSequence(json["tamid"]),
            korbanos = ReadSequence(json["korbanos"])
        };

        private static AvodahSequenceData ReadSequence(PackJson json) => !json.Exists ? null : new AvodahSequenceData
        {
            id = json["id"].TextOr(""),
            en = ReadProse(json["en"]),
            he = ReadProse(json["he"]),
            stages = json["stages"].Array(ReadStage)
        };

        private static SequenceStageData ReadStage(PackJson json)
        {
            GuidedCamera camera = ReadCamera(json["cameraAmos"]);
            return new SequenceStageData
            {
                id = json["id"].TextOr(""),
                durationSec = json["durationSec"].NumberOr(0f),
                cameraAmos = camera == null ? null : new EraCameraData { pos = camera.Pos, target = camera.Target, fov = camera.Fov },
                sceneState = new SequenceSceneStateData
                {
                    lighting = json["sceneState"]["lighting"].TextOr(""),
                    kohenGadolGarments = json["sceneState"]["kohenGadolGarments"].TextOr(""),
                    korbanStage = json["sceneState"]["korbanStage"].TextOr("")
                },
                en = ReadProse(json["en"]),
                he = ReadProse(json["he"])
            };
        }

        private static SequenceStageData.Prose ReadProse(PackJson json) => !json.Exists ? null : new SequenceStageData.Prose
        {
            title = json["title"].TextOr(""),
            subtitle = json["subtitle"].TextOr(""),
            overview = json["overview"].TextOr(""),
            garmentBadge = json["garmentBadge"].TextOr(""),
            narration = json["narration"].TextOr(""),
            citations = json["citations"].Array(c => new TorahCitationData
            {
                work = c["work"].TextOr(""),
                @ref = c["ref"].TextOr(""),
                note = c["note"].TextOr("")
            })
        };

        /// <summary>The three orders of the Avodah, as they are in <paramref name="eraId"/>.</summary>
        public static List<GuidedProgram> SequencePrograms(SequencesData data, string eraId, TempleStudyNotes notes)
        {
            var programs = new List<GuidedProgram>();
            SequenceCatalogData catalog = data?.ForEra(eraId);
            if (catalog == null) return programs;
            foreach (AvodahSequenceData sequence in new[] { catalog.tamid, catalog.yom_kippur, catalog.korbanos })
            {
                if (sequence?.stages == null || sequence.stages.Length == 0) continue;
                programs.Add(new GuidedProgram
                {
                    Kind = GuidedKind.Sequence,
                    Id = sequence.id,
                    Era = eraId,
                    Title = Pair(sequence.en, sequence.he, p => p.title),
                    Subtitle = Pair(sequence.en, sequence.he, p => p.subtitle),
                    Overview = Pair(sequence.en, sequence.he, p => p.overview),
                    Steps = Array.ConvertAll(sequence.stages, stage => SequenceStep(stage, eraId, notes))
                });
            }
            return programs;
        }

        private static GuidedStep SequenceStep(SequenceStageData stage, string eraId, TempleStudyNotes notes)
        {
            var step = new GuidedStep
            {
                Id = stage.id,
                Era = eraId,
                Lighting = stage.sceneState?.lighting ?? "",
                DurationSec = stage.durationSec,
                Title = Pair(stage.en, stage.he, p => p.title),
                Subtitle = Pair(stage.en, stage.he, p => p.subtitle),
                Badge = Pair(stage.en, stage.he, p => p.garmentBadge),
                Narration = Pair(stage.en, stage.he, p => p.narration),
                Citations = PairCitations(stage.en?.citations, stage.he?.citations)
            };
            if (stage.cameraAmos?.pos != null && stage.cameraAmos.target != null)
            {
                step.Cameras = new[] { new GuidedCamera { Pos = stage.cameraAmos.pos, Target = stage.cameraAmos.target, Fov = stage.cameraAmos.fov } };
            }
            string korban = stage.sceneState?.korbanStage;
            if (!string.IsNullOrEmpty(korban) && notes != null && notes.KorbanNotes.TryGetValue(korban, out var pair))
            {
                step.ClassroomNote = pair.Classroom;
                step.RealisticNote = pair.Realistic;
            }
            return step;
        }

        private static BilingualTextData Pair(SequenceStageData.Prose en, SequenceStageData.Prose he, Func<SequenceStageData.Prose, string> read) =>
            Say(en == null ? "" : read(en) ?? "", he == null ? "" : read(he) ?? "");

        private static BilingualTextData[] PairCitations(TorahCitationData[] en, TorahCitationData[] he)
        {
            int count = Math.Max(en?.Length ?? 0, he?.Length ?? 0);
            var pairs = new BilingualTextData[count];
            for (int i = 0; i < count; i++)
            {
                pairs[i] = Say(i < (en?.Length ?? 0) ? CitationLine(en[i]) : "", i < (he?.Length ?? 0) ? CitationLine(he[i]) : "");
            }
            return pairs;
        }

        internal static string CitationLine(TorahCitationData citation)
        {
            if (citation == null) return "";
            string source = string.IsNullOrEmpty(citation.@ref) ? citation.work ?? "" : $"{citation.work} {citation.@ref}";
            return string.IsNullOrEmpty(citation.note) ? source : $"{source} — {citation.note}";
        }

        // ------------------------------------------------------------------
        // data/stories.json
        // ------------------------------------------------------------------

        public static List<GuidedProgram> ReadStories(string json, TempleStudyNotes notes)
        {
            var stories = new List<GuidedProgram>();
            foreach (KeyValuePair<string, PackJson> entry in PackJson.Parse(json)["TANACH_STORIES"].Members)
            {
                PackJson story = entry.Value;
                GuidedStep[] scenes = story["scenes"].Array(ReadScene);
                if (scenes.Length == 0) continue;
                string id = story["id"].TextOr(entry.Key);
                stories.Add(new GuidedProgram
                {
                    Kind = GuidedKind.Story,
                    Id = id,
                    Era = scenes[0].Era,
                    GroupId = story["group"].TextOr(StoryGroup(id, scenes)),
                    Title = ReadText(story["title"]),
                    Badge = ReadText(story["sourceBadge"]),
                    Commentaries = notes != null && notes.Commentaries.TryGetValue(id, out StoryCommentaryData[] comments)
                        ? comments : Array.Empty<StoryCommentaryData>(),
                    Steps = scenes
                });
            }
            return stories;
        }

        private static string StoryGroup(string id, GuidedStep[] scenes)
        {
            if (FastDayStories.Contains(id)) return StoryGroupFastDays;
            switch (scenes[0].Era)
            {
                case "mishkan":
                case "shiloh": return "mishkan_shiloh";
                case "bayis_shlishi": return "third_temple";
                default: return scenes[0].Era;
            }
        }

        private static GuidedStep ReadScene(PackJson scene)
        {
            BilingualTextData citation = ReadText(scene["citation"]);
            return new GuidedStep
            {
                Id = scene["id"].TextOr(""),
                Era = scene["era"].TextOr(""),
                Lighting = scene["lighting"].TextOr(""),
                DurationSec = scene["durationSec"].NumberOr(0f),
                HideTemple = scene["hideTemple"].Exists && scene["hideTemple"].Flag,
                Title = ReadText(scene["title"]),
                Narration = ReadText(scene["narration"]),
                Citations = citation == null ? Array.Empty<BilingualTextData>() : new[] { citation },
                Cameras = ReadCameras(scene["glide"])
            };
        }

        // ------------------------------------------------------------------
        // data/events.json
        // ------------------------------------------------------------------

        public static List<GuidedProgram> ReadFestivals(string json)
        {
            var festivals = new List<GuidedProgram>();
            PackJson root = PackJson.Parse(json);
            foreach (PackJson item in root["FESTIVAL_EVENTS"].Items)
            {
                string era = item["era"].TextOr("bayis_shlishi");
                SequenceStageData.Prose en = ReadProse(item["en"]), he = ReadProse(item["he"]);
                PackJson practice = root["FESTIVAL_PRACTICE_LABELS"][item["practice"].TextOr("")];
                festivals.Add(new GuidedProgram
                {
                    Kind = GuidedKind.Festival,
                    Id = item["id"].TextOr(""),
                    Era = era,
                    Title = Pair(en, he, p => p.title),
                    Subtitle = Pair(en, he, p => p.subtitle),
                    Badge = ReadPair(item, "badge"),
                    Overview = Pair(en, he, p => p.overview),
                    EraNote = ReadPair(item, "eraNote"),
                    Practice = ReadText(practice),
                    Citations = PairCitations(en?.citations, he?.citations),
                    Steps = item["stages"].Array(stage => SequenceStep(ReadStage(stage), era, null))
                });
            }
            return festivals;
        }

        private static BilingualTextData ReadPair(PackJson parent, string key) =>
            Say(parent["en"][key].TextOr(""), parent["he"][key].TextOr(""));

        // ------------------------------------------------------------------
        // data/playthroughs.json
        // ------------------------------------------------------------------

        internal sealed class PlaythroughEra
        {
            public GuidedCamera[] Cameras;
            public BilingualTextData[] Contexts;
        }

        /// <summary>The playthroughs of a pack. A walk looks different in each era, so <see cref="ForEra"/> builds it.</summary>
        public sealed class PlaythroughCatalog
        {
            internal readonly Dictionary<string, Dictionary<string, PlaythroughEra>> Eras =
                new Dictionary<string, Dictionary<string, PlaythroughEra>>(StringComparer.Ordinal);
            public readonly List<GuidedProgram> Programs = new List<GuidedProgram>();

            /// <summary>The playthrough with the cameras and the opening words of an era. Null for an unknown ID.</summary>
            public GuidedProgram ForEra(string id, string eraId)
            {
                GuidedProgram source = Programs.Find(program => program.Id == id);
                if (source == null) return null;
                if (Array.IndexOf(source.AvailableEras, eraId) < 0) eraId = source.Era;
                PlaythroughEra era = null;
                if (Eras.TryGetValue(id, out Dictionary<string, PlaythroughEra> eras)) eras.TryGetValue(eraId, out era);

                var steps = new GuidedStep[source.Steps.Length];
                for (int i = 0; i < steps.Length; i++)
                {
                    GuidedStep step = source.Steps[i];
                    GuidedCamera camera = i < (era?.Cameras.Length ?? 0) ? era.Cameras[i] : null;
                    steps[i] = new GuidedStep
                    {
                        Id = step.Id,
                        Era = eraId,
                        Lighting = step.Lighting,
                        Title = step.Title,
                        Badge = step.Badge,
                        Subtitle = i < (era?.Contexts.Length ?? 0) ? era.Contexts[i] : null,
                        Narration = step.Narration,
                        Prompt = step.Prompt,
                        Choices = step.Choices,
                        // The camera in the step itself belongs to the era that the playthrough was written for.
                        Cameras = camera != null ? new[] { camera } : eraId == source.Era ? step.Cameras : Array.Empty<GuidedCamera>()
                    };
                }
                return new GuidedProgram
                {
                    Kind = source.Kind,
                    Id = source.Id,
                    Era = eraId,
                    AvailableEras = source.AvailableEras,
                    Title = source.Title,
                    Subtitle = source.Subtitle,
                    Badge = source.Badge,
                    CompletionTitle = source.CompletionTitle,
                    CompletionSummary = source.CompletionSummary,
                    Steps = steps
                };
            }
        }

        public static PlaythroughCatalog ReadPlaythroughs(string json)
        {
            var catalog = new PlaythroughCatalog();
            PackJson root = PackJson.Parse(json);
            foreach (KeyValuePair<string, PackJson> entry in root["PLAYTHROUGHS"].Members)
            {
                PackJson walk = entry.Value;
                string id = walk["id"].TextOr(entry.Key);
                string era = walk["era"].TextOr("bayis_shlishi");
                string[] available = root["PLAYTHROUGH_META"][id]["availableEras"].Array(v => v.Text);
                catalog.Programs.Add(new GuidedProgram
                {
                    Kind = GuidedKind.Playthrough,
                    Id = id,
                    Era = era,
                    AvailableEras = available.Length > 0 ? available : new[] { era },
                    Title = ReadText(walk["title"]),
                    Subtitle = ReadText(walk["subtitle"]),
                    Badge = ReadText(walk["roleBadge"]),
                    CompletionTitle = ReadText(walk["completionTitle"]),
                    CompletionSummary = ReadText(walk["completionSummary"]),
                    Steps = walk["steps"].Array(ReadPlaythroughStep)
                });

                var eras = new Dictionary<string, PlaythroughEra>(StringComparer.Ordinal);
                foreach (string availableEra in available)
                {
                    eras[availableEra] = new PlaythroughEra
                    {
                        Cameras = root["stepLayoutsByEra"][id][availableEra].Array(layout => ReadCamera(layout["storyCamera"])),
                        Contexts = root["eraStepContexts"][id][availableEra].Array(ReadText)
                    };
                }
                catalog.Eras[id] = eras;
            }
            return catalog;
        }

        private static GuidedStep ReadPlaythroughStep(PackJson step)
        {
            GuidedCamera camera = ReadCamera(step["camera"]);
            return new GuidedStep
            {
                Id = step["id"].TextOr(""),
                Lighting = step["lighting"].TextOr(""),
                Title = ReadText(step["title"]),
                Badge = ReadText(step["location"]),
                Narration = ReadText(step["narrative"]),
                Prompt = ReadText(step["prompt"]),
                Cameras = camera == null ? Array.Empty<GuidedCamera>() : new[] { camera },
                Choices = step["choices"].Array(choice => new GuidedChoice
                {
                    Id = choice["id"].TextOr(""),
                    Label = ReadText(choice["label"]),
                    Correct = choice["correct"].Exists && choice["correct"].Flag,
                    Feedback = ReadText(choice["feedback"]),
                    Citation = ReadText(choice["citation"])
                })
            };
        }

        // ------------------------------------------------------------------
        // data/shittos.json
        // ------------------------------------------------------------------

        /// <summary>Most recently parsed SHITTAH_PRESETS from data/shittos.json.</summary>
        public static IReadOnlyList<ShittahPresetData> LastReadPresets { get; private set; } = Array.Empty<ShittahPresetData>();

        public static List<ShittahPresetData> ReadShittahPresets(string json)
        {
            var presets = new List<ShittahPresetData>();
            PackJson root = PackJson.Parse(json);
            foreach (PackJson item in root["SHITTAH_PRESETS"].Items)
            {
                var options = new Dictionary<string, string>(StringComparer.Ordinal);
                foreach (KeyValuePair<string, PackJson> member in item["options"].Members)
                {
                    if (member.Value.Exists) options[member.Key] = member.Value.TextOr("");
                }
                string[] enCites = item["en"]["citations"].Array(v => v.TextOr(""));
                string[] heCites = item["he"]["citations"].Array(v => v.TextOr(""));
                int citeCount = Math.Max(enCites.Length, heCites.Length);
                var citations = new BilingualTextData[citeCount];
                for (int i = 0; i < citeCount; i++)
                {
                    citations[i] = Say(i < enCites.Length ? enCites[i] : "", i < heCites.Length ? heCites[i] : "");
                }
                presets.Add(new ShittahPresetData
                {
                    Id = item["id"].TextOr(""),
                    Name = Say(item["en"]["name"].TextOr(""), item["he"]["name"].TextOr("")),
                    Summary = Say(item["en"]["summary"].TextOr(""), item["he"]["summary"].TextOr("")),
                    Citations = citations,
                    Options = options
                });
            }
            return presets;
        }

        public static List<ShittahControlData> ReadShittos(string json)
        {
            var controls = new List<ShittahControlData>();
            PackJson root = PackJson.Parse(json);
            foreach (PackJson item in root["SHITTAH_CONTROLS"].Items)
            {
                string[] values = item["values"].Array(v => v.Text);
                var options = new List<ShittahOptionData>();
                for (int i = 0; i < values.Length; i++)
                {
                    string member = "option" + (char)('A' + i);
                    options.Add(new ShittahOptionData
                    {
                        Value = values[i],
                        Label = Say(item["en"][member]["label"].TextOr(values[i]), item["he"][member]["label"].TextOr("")),
                        Description = Say(item["en"][member]["description"].TextOr(""), item["he"][member]["description"].TextOr("")),
                        Citation = Say(item["en"][member]["citation"].TextOr(""), item["he"][member]["citation"].TextOr(""))
                    });
                }
                controls.Add(new ShittahControlData
                {
                    Key = item["key"].Text,
                    Title = ReadPair(item, "title"),
                    Options = options.ToArray(),
                    Focus = ReadCamera(item["focusAmos"])
                });
            }
            LastReadPresets = ReadShittahPresets(json);
            return controls;
        }

        // ------------------------------------------------------------------
        // Shared readers
        // ------------------------------------------------------------------

        private static BilingualTextData ReadText(PackJson json) =>
            json.Exists ? Say(json["en"].TextOr(""), json["he"].TextOr("")) : null;

        private static GuidedCamera ReadCamera(PackJson json)
        {
            if (!json.Exists) return null;
            float[] pos = json["pos"].Array(v => v.Number);
            float[] target = json["target"].Array(v => v.Number);
            if (pos.Length < 3 || target.Length < 3) return null;
            return new GuidedCamera { Time = json["t"].NumberOr(0f), Pos = pos, Target = target, Fov = json["fov"].NumberOr(0f) };
        }

        private static GuidedCamera[] ReadCameras(PackJson list)
        {
            var cameras = new List<GuidedCamera>();
            foreach (PackJson item in list.Items)
            {
                GuidedCamera camera = ReadCamera(item);
                if (camera != null) cameras.Add(camera);
            }
            cameras.Sort((a, b) => a.Time.CompareTo(b.Time));
            return cameras.ToArray();
        }
    }

    /// <summary>
    /// Resources/ThirdBeisHaMikdash/StudyNotes.json: the commentaries on the stories and the notes on the Korbanos.
    /// The pack export does not have them, so they ship with this package.
    /// </summary>
    public sealed class TempleStudyNotes
    {
        public const string ResourcePath = "ThirdBeisHaMikdash/StudyNotes";

        public readonly Dictionary<string, StoryCommentaryData[]> Commentaries =
            new Dictionary<string, StoryCommentaryData[]>(StringComparer.Ordinal);
        public readonly Dictionary<string, (BilingualTextData Classroom, BilingualTextData Realistic)> KorbanNotes =
            new Dictionary<string, (BilingualTextData Classroom, BilingualTextData Realistic)>(StringComparer.Ordinal);

        public static TempleStudyNotes FromJson(string json)
        {
            var notes = new TempleStudyNotes();
            if (string.IsNullOrEmpty(json)) return notes;
            BilingualTextData Read(PackJson text) =>
                new BilingualTextData { en = text["en"].TextOr(""), he = text["he"].TextOr("") };

            PackJson root = PackJson.Parse(json);
            foreach (KeyValuePair<string, PackJson> entry in root["korbanNotes"].Members)
            {
                notes.KorbanNotes[entry.Key] = (Read(entry.Value["classroom"]), Read(entry.Value["realistic"]));
            }
            foreach (KeyValuePair<string, PackJson> entry in root["commentaries"].Members)
            {
                notes.Commentaries[entry.Key] = entry.Value.Array(item => new StoryCommentaryData
                {
                    Commentator = Read(item["commentator"]),
                    Work = Read(item["work"]),
                    Explanation = Read(item["explanation"])
                });
            }
            return notes;
        }
    }
}
