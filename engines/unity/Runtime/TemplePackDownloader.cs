// SPDX-License-Identifier: GPL-3.0-or-later
// Async on-demand Engine Pack downloader with mandatory SHA-256 verification,
// Zip-Slip protection, and crash-recoverable directory swap.

using System;
using System.Collections.Generic;
using System.IO;
using System.IO.Compression;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using UnityEngine;
using UnityEngine.Networking;
using Stopwatch = System.Diagnostics.Stopwatch;

namespace ThirdBeisHaMikdash.EnginePack
{
    public static class TemplePackDownloader
    {
        public const string DefaultReleaseTag = "v1.4.0";
        public const string DefaultRepository = "Moriah-Studios/third-beis-hamikdash-3d";

        /// <summary>The pack that every release has. As a variant it also means "the best pack for this device".</summary>
        public const string StandardVariant = "meshopt";
        /// <summary>Textures up to 1024 px, for phones, tablets and standalone headsets.</summary>
        public const string QuestVrProfile = "quest-vr";
        /// <summary>Textures up to 2048 px, for desktop computers and the headsets they drive.</summary>
        public const string DesktopHdProfile = "desktop-hd";

        /// <summary>
        /// The user's own choice of profile, or null to choose by device. Set it to
        /// <see cref="StandardVariant"/> to download the standard pack and nothing else.
        /// </summary>
        public static string ProfileOverride { get; set; }

        /// <summary>The profile that DownloadAndExtractAsync tries first when it is asked for the standard variant.</summary>
        public static string RecommendedProfile
        {
            get
            {
                if (!string.IsNullOrEmpty(ProfileOverride)) return ProfileOverride;
#if UNITY_ANDROID || UNITY_IOS
                return QuestVrProfile; // also in the editor, where the pack is for the app being built
#else
                return Application.isMobilePlatform ? QuestVrProfile : DesktopHdProfile;
#endif
            }
        }

        private const long MaxDownloadBytes = 512L * 1024 * 1024;
        private const long MaxFileBytes = 256L * 1024 * 1024;
        private const long MaxTotalBytes = 1024L * 1024 * 1024;
        private const int MaxEntries = 512;
        private const int MaxCompressionRatio = 100;

        public static string DefaultCacheDirectory =>
            Path.Combine(Application.persistentDataPath, "engine-pack");

        public static string GetReleaseZipUrl(string releaseTag = DefaultReleaseTag, string variant = StandardVariant)
        {
            foreach (string segment in new[] { releaseTag, variant })
            {
                if (segment == "." || segment == ".." || !Regex.IsMatch(segment ?? "", @"\A[A-Za-z0-9._-]+\z"))
                    throw new ArgumentException("Invalid Engine Pack release tag or variant.");
            }
            // Releases publish the quest-vr pack under the older name, so that installed apps still find it.
            if (variant == QuestVrProfile) variant = StandardVariant;
            return $"https://github.com/{DefaultRepository}/releases/download/{releaseTag}/third-beis-hamikdash-engine-pack-{releaseTag}-{variant}.zip";
        }

        public static string GetReleaseChecksumUrl(string releaseTag = DefaultReleaseTag, string variant = StandardVariant)
        {
            return GetReleaseZipUrl(releaseTag, variant) + ".sha256";
        }

        internal const string VerifiedFile = ".pack-verified.json";

        [Serializable]
        private sealed class Verification
        {
            public string version;
            public string manifestSha256;
        }

        private enum PackCheck { Installed, Exported, Verify, Install }

        private const string BackupDirSuffix = ".temple-pack-backup";
        private const string BackupMarkerFile = ".temple-pack-downloader-backup";

        // Runtime downloads and the editor's "Download to StreamingAssets" button
        // are the only callers allowed to swap or remove directories.
        private static bool IsManagedTarget(string path)
        {
            if (path == Path.GetFullPath(DefaultCacheDirectory)) return true;
#if UNITY_EDITOR
            if (path == Path.GetFullPath(Path.Combine(Application.streamingAssetsPath, "engine-pack"))) return true;
#endif
            return false;
        }

        private static bool IsLink(string path)
        {
            return (Directory.Exists(path) || File.Exists(path))
                && (File.GetAttributes(path) & FileAttributes.ReparsePoint) != 0;
        }

        /// <summary>
        /// If a prior install crashed between moving the previous pack to our owned backup folder
        /// and moving the new pack into place, restore it automatically. Only touches backups
        /// explicitly marked by this downloader.
        /// </summary>
        public static void RecoverInterruptedInstall(string packDirectory)
        {
            if (string.IsNullOrEmpty(packDirectory)) return;
            string fullTarget = Path.GetFullPath(packDirectory).TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar);
            if (!IsManagedTarget(fullTarget) || IsLink(fullTarget)) return;
            string backupDir = fullTarget + BackupDirSuffix;

            try
            {
                if (!IsOwnedBackup(backupDir)) return;

                if (!Directory.Exists(fullTarget) && IsDirectoryValidPack(backupDir))
                {
                    SafeDeleteFile(Path.Combine(backupDir, BackupMarkerFile));
                    Directory.Move(backupDir, fullTarget);
                    Debug.LogWarning($"[TemplePackDownloader] Recovered Engine Pack from interrupted update backup '{backupDir}'.");
                }
                else if (IsDirectoryValidPack(fullTarget))
                {
                    Directory.Delete(backupDir, true);
                }
            }
            catch (Exception ex)
            {
                Debug.LogWarning($"[TemplePackDownloader] Backup recovery check failed for '{fullTarget}': {ex.Message}");
            }
        }

        private static bool IsOwnedBackup(string backupDir)
        {
            string marker = Path.Combine(backupDir, BackupMarkerFile);
            return Directory.Exists(backupDir) && !IsLink(backupDir) && File.Exists(marker) && !IsLink(marker);
        }

        public static bool HasValidPack(string packDirectory)
        {
            if (string.IsNullOrEmpty(packDirectory)) return false;
            RecoverInterruptedInstall(packDirectory);
            // Exported packs in StreamingAssets and user-supplied roots are read-only
            // and may have no installer receipt. Only the persistent cache requires one.
            bool cached = Path.GetFullPath(packDirectory).TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar)
                == Path.GetFullPath(DefaultCacheDirectory);
            return IsDirectoryValidPack(packDirectory, cached ? PackCheck.Installed : PackCheck.Exported);
        }

        public static Task<bool> VerifyPackAsync(string packDirectory, CancellationToken cancellationToken = default)
        {
            return Task.Run(() => IsDirectoryValidPack(packDirectory, PackCheck.Verify, cancellationToken), cancellationToken);
        }

        private static bool IsDirectoryValidPack(string packDirectory, PackCheck check = PackCheck.Installed,
            CancellationToken cancellationToken = default)
        {
            try
            {
                if (!Directory.Exists(packDirectory) || IsLink(packDirectory)) return false;
                string manifestPath = TemplePackLoader.LocalPackFile(packDirectory, "manifest.json", "manifest.json");
                if (!File.Exists(manifestPath) || new FileInfo(manifestPath).Length > 4 * 1024 * 1024) return false;
                var manifest = JsonUtility.FromJson<TemplePackManifest>(File.ReadAllText(manifestPath));
                if (manifest?.schemaVersion != "1.0.0" || manifest.mode != "full" || manifest.license?.file != "LICENSE"
                    || manifest.data == null || manifest.models?.eras == null || manifest.models.keilim == null
                    || manifest.models.eras.Length == 0 || manifest.models.eras.Length + manifest.models.keilim.Length > MaxEntries)
                    return false;
                if (new FileInfo(TemplePackLoader.LocalPackFile(packDirectory, "LICENSE", "LICENSE")).Length == 0)
                    return false;

                // The exporter currently identifies snapshots by generatedAt. Bind the
                // receipt to the complete manifest, including every expected digest.
                string version = string.IsNullOrEmpty(manifest.version) ? manifest.generatedAt : manifest.version;
                string receipt = Path.Combine(packDirectory, VerifiedFile);
                if (IsLink(receipt)) return false;
                if (check == PackCheck.Installed || (check != PackCheck.Install && File.Exists(receipt)))
                {
                    if (string.IsNullOrEmpty(version) || !File.Exists(receipt) || new FileInfo(receipt).Length > 4096)
                        return false;
                    var verified = JsonUtility.FromJson<Verification>(File.ReadAllText(receipt));
                    if (verified?.version != version || verified.manifestSha256 != ComputeFileSha256Hex(manifestPath))
                        return false;
                }

                var files = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
                long total = 0;
                bool ValidFile(string path, string prefix, long bytes, string hash)
                {
                    cancellationToken.ThrowIfCancellationRequested();
                    if (bytes <= 0 || bytes > MaxFileBytes || (total += bytes) > MaxTotalBytes ||
                        !IsHexSha256(hash) || !files.Add(path)) return false;
                    string file = TemplePackLoader.LocalPackFile(packDirectory, path, prefix);
                    return new FileInfo(file).Length == bytes &&
                        (check == PackCheck.Installed || check == PackCheck.Exported ||
                         string.Equals(ComputeFileSha256Hex(file), hash, StringComparison.OrdinalIgnoreCase));
                }

                ManifestDataSection data = manifest.data;
                foreach (var item in new[] { data.eras, data.sources, data.dimensions, data.keilim, data.herodianMount,
                    data.shittos, data.sequences, data.events, data.stories, data.playthroughs })
                {
                    if (item == null || !ValidFile(item.path, "data/", item.bytes, item.sha256)) return false;
                }
                bool ValidModels(ManifestModelEntry[] models, string prefix)
                {
                    foreach (var model in models)
                    {
                        if (model == null || string.IsNullOrEmpty(model.id)
                            || (!string.IsNullOrEmpty(model.glb) && model.glb != model.path)
                            || !ValidFile(model.path, prefix, model.bytes, model.sha256)) return false;
                    }
                    return true;
                }
                if (!ValidModels(manifest.models.eras, "models/eras/") ||
                    !ValidModels(manifest.models.keilim, "models/keilim/")) return false;

                // Modular packs list more files. JsonUtility may give an empty entry for one that is missing.
                if (manifest.modular && (string.IsNullOrEmpty(data.assemblies?.path) || string.IsNullOrEmpty(data.colliders?.path)))
                    return false;
                foreach (var item in new[] { data.assemblies, data.colliders, data.kedushah })
                {
                    if (!string.IsNullOrEmpty(item?.path) && !ValidFile(item.path, "data/", item.bytes, item.sha256)) return false;
                }
                if (!ValidModels(manifest.models.shared ?? Array.Empty<ManifestModelEntry>(), "models/shared/") ||
                    !ValidModels(manifest.models.shittos ?? Array.Empty<ManifestModelEntry>(), "models/shittos/")) return false;
                if (check == PackCheck.Install)
                {
                    if (string.IsNullOrEmpty(version)) return false;
                    var verified = new Verification { version = version, manifestSha256 = ComputeFileSha256Hex(manifestPath) };
                    using var stream = new FileStream(receipt, FileMode.CreateNew, FileAccess.Write);
                    using var writer = new StreamWriter(stream);
                    writer.Write(JsonUtility.ToJson(verified));
                }
                return true;
            }
            catch (Exception ex) when (ex is IOException || ex is InvalidDataException ||
                ex is UnauthorizedAccessException || ex is ArgumentException || ex is NotSupportedException)
            {
                return false;
            }
        }

        /// <summary>
        /// Downloads the Engine Pack zip + mandatory .sha256 sidecar from GitHub Releases,
        /// verifies the SHA-256 digest, extracts safely into a staging directory, and swaps
        /// into <paramref name="destinationDirectory"/> with crash-recoverable backup handling.
        /// For the standard variant this first looks for a pack of <see cref="RecommendedProfile"/>, and takes
        /// the standard pack only if the release has none. Any other variant is downloaded as named.
        /// </summary>
        public static async Task<string> DownloadAndExtractAsync(
            string releaseTag = DefaultReleaseTag,
            string destinationDirectory = null,
            string variant = StandardVariant,
            Action<float, string> onProgress = null,
            CancellationToken cancellationToken = default)
        {
            string targetDir = Path.GetFullPath(
                string.IsNullOrEmpty(destinationDirectory) ? DefaultCacheDirectory : destinationDirectory)
                .TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar);

            string profile = variant == StandardVariant ? RecommendedProfile : variant;
            GetReleaseZipUrl(releaseTag, variant); // reject bad names before touching the disk
            GetReleaseZipUrl(releaseTag, profile);

            if (!IsManagedTarget(targetDir) || IsLink(targetDir))
                throw new IOException("Refusing to install outside a managed engine-pack directory.");
            RecoverInterruptedInstall(targetDir);
            string parentDir = Path.GetDirectoryName(targetDir);
            if (!string.IsNullOrEmpty(parentDir))
            {
                Directory.CreateDirectory(parentDir);
            }

            string tempToken = Guid.NewGuid().ToString("N");
            string tempZipPath = Path.Combine(parentDir ?? Application.temporaryCachePath, $"engine-pack-{tempToken}.zip");
            string stagingDir = Path.Combine(parentDir ?? Application.temporaryCachePath, $"engine-pack-stage-{tempToken}");
            string backupDir = targetDir + BackupDirSuffix;

            try
            {
                onProgress?.Invoke(0.02f, $"Fetching SHA-256 checksum ({releaseTag})...");
                string expectedHash;
                try
                {
                    expectedHash = await FetchRequiredSha256Async(GetReleaseChecksumUrl(releaseTag, profile), cancellationToken);
                    variant = profile;
                }
                catch (ReleaseAssetMissingException) when (profile != variant)
                {
                    // Releases up to v1.1.0 have no packs by profile. Any other failure, such as a lost
                    // connection or a wrong digest, must not quietly lead to a different pack.
                    expectedHash = await FetchRequiredSha256Async(GetReleaseChecksumUrl(releaseTag, variant), cancellationToken);
                }
                string zipUrl = GetReleaseZipUrl(releaseTag, variant);

                onProgress?.Invoke(0.05f, $"Downloading Engine Pack ({releaseTag}-{variant})...");
                using (var zip = new FileStream(tempZipPath, FileMode.CreateNew, FileAccess.Write, FileShare.None))
                {
                    await DownloadAsync(zipUrl, zip, MaxDownloadBytes, 1800, (p, received, total) =>
                    {
                        string size = total > 0
                            ? $"{received / 1048576f:F1} / {total / 1048576f:F1} MiB ({Mathf.RoundToInt(p * 100f)}%)"
                            : $"{received / 1048576f:F1} MiB";
                        onProgress?.Invoke(0.05f + p * 0.70f, $"Downloading Engine Pack ({size})...");
                    }, cancellationToken);
                }

                onProgress?.Invoke(0.77f, "Verifying SHA-256 integrity...");
                string actualHash = await Task.Run(() => ComputeFileSha256Hex(tempZipPath), cancellationToken);
                if (!string.Equals(actualHash, expectedHash, StringComparison.OrdinalIgnoreCase))
                {
                    throw new InvalidDataException(
                        $"Engine Pack SHA-256 mismatch: expected {expectedHash}, got {actualHash}.");
                }

                onProgress?.Invoke(0.82f, "Extracting Engine Pack...");
                await Task.Run(() =>
                {
                    ExtractZipSafely(tempZipPath, stagingDir, cancellationToken);
                    cancellationToken.ThrowIfCancellationRequested();
                    if (!IsDirectoryValidPack(stagingDir, PackCheck.Install, cancellationToken))
                        throw new InvalidDataException("Invalid Engine Pack manifest, schema, or file digest.");
                }, cancellationToken);

                onProgress?.Invoke(0.96f, "Finalizing local Engine Pack...");
                cancellationToken.ThrowIfCancellationRequested();
                if (IsLink(targetDir)) throw new IOException("Refusing to replace a linked pack.");
                if (IsOwnedBackup(backupDir))
                {
                    Directory.Delete(backupDir, true);
                }
                else if (Directory.Exists(backupDir))
                {
                    throw new IOException($"Refusing to overwrite unrecognized backup directory '{backupDir}'.");
                }

                if (Directory.Exists(targetDir))
                {
                    string marker = Path.Combine(targetDir, BackupMarkerFile);
                    SafeDeleteFile(marker);
                    using (var file = new FileStream(marker, FileMode.CreateNew, FileAccess.Write))
                        file.WriteByte(1);
                    Directory.Move(targetDir, backupDir);
                }

                try
                {
                    Directory.Move(stagingDir, targetDir);
                }
                catch
                {
                    if (!Directory.Exists(targetDir) && IsOwnedBackup(backupDir))
                    {
                        SafeDeleteFile(Path.Combine(backupDir, BackupMarkerFile));
                        Directory.Move(backupDir, targetDir);
                    }
                    throw;
                }

                if (IsOwnedBackup(backupDir))
                {
                    SafeDeleteDirectory(backupDir);
                }
                onProgress?.Invoke(1.0f, "Engine Pack ready.");
                return targetDir;
            }
            finally
            {
                SafeDeleteFile(tempZipPath);
                SafeDeleteDirectory(stagingDir);
            }
        }

        /// <summary>GitHub answered that the release has no file of this name.</summary>
        private sealed class ReleaseAssetMissingException : IOException
        {
            public ReleaseAssetMissingException(string message) : base(message) { }
        }

        private static async Task<string> FetchRequiredSha256Async(string shaUrl, CancellationToken cancellationToken)
        {
            using var checksum = new MemoryStream();
            await DownloadAsync(shaUrl, checksum, 4096, 30, null, cancellationToken);
            string raw = Encoding.ASCII.GetString(checksum.ToArray()).Trim();
            if (string.IsNullOrEmpty(raw))
            {
                throw new InvalidDataException($"SHA-256 checksum file '{shaUrl}' was empty.");
            }

            string token = raw.Split(new[] { ' ', '\t', '\r', '\n' }, StringSplitOptions.RemoveEmptyEntries)[0];
            if (!IsHexSha256(token))
            {
                throw new InvalidDataException($"Invalid SHA-256 checksum format in '{shaUrl}': '{token}'.");
            }

            return token.ToLowerInvariant();
        }

        private static bool IsHexSha256(string value)
        {
            if (string.IsNullOrEmpty(value) || value.Length != 64) return false;
            for (int i = 0; i < value.Length; i++)
            {
                char c = value[i];
                bool isHex = (c >= '0' && c <= '9') || (c >= 'a' && c <= 'f') || (c >= 'A' && c <= 'F');
                if (!isHex) return false;
            }
            return true;
        }

        private sealed class BoundedDownload : DownloadHandlerScript
        {
            private readonly Stream _stream;
            private readonly long _limit;
            private readonly Action<float, long, long> _progress;
            private long _total;
            public readonly Stopwatch Idle = Stopwatch.StartNew();
            public Exception Failure { get; private set; }

            public BoundedDownload(Stream stream, long limit, Action<float, long, long> progress) : base(new byte[128 * 1024])
            {
                _stream = stream;
                _limit = limit;
                _progress = progress;
            }

            protected override void ReceiveContentLengthHeader(ulong contentLength)
            {
                if (contentLength > (ulong)_limit)
                    Failure = new InvalidDataException("Engine Pack download exceeds byte limit.");
                else
                    _total = (long)contentLength;
            }

            // Chunked responses may omit Content-Length. Use the hard cap as
            // a conservative denominator until the transfer completes.
            protected override float GetProgress() =>
                Mathf.Clamp01((float)_stream.Position / (_total > 0 ? _total : _limit));

            protected override bool ReceiveData(byte[] data, int length)
            {
                if (Failure != null) return false;
                if (length == 0) return true;
                if (length > _limit - _stream.Position)
                {
                    Failure = new InvalidDataException("Engine Pack download exceeds byte limit.");
                    return false;
                }
                try
                {
                    _stream.Write(data, 0, length);
                    Idle.Restart();
                    _progress?.Invoke(GetProgress(), _stream.Position, _total);
                    return true;
                }
                catch (IOException ex)
                {
                    Failure = ex;
                    return false;
                }
            }
        }

        private static bool IsReleaseUrl(Uri uri)
        {
            if (uri.Scheme != Uri.UriSchemeHttps || !uri.IsDefaultPort || uri.UserInfo.Length != 0 ||
                uri.Fragment.Length != 0) return false;
            return (uri.Host == "github.com" && uri.AbsolutePath.StartsWith(
                $"/{DefaultRepository}/releases/download/", StringComparison.Ordinal))
                || uri.Host == "release-assets.githubusercontent.com"
                || uri.Host == "objects.githubusercontent.com"
                || uri.Host == "github-releases.githubusercontent.com";
        }

        private static async Task DownloadAsync(string url, Stream output, long limit, int timeoutSeconds,
            Action<float, long, long> progress, CancellationToken cancellationToken)
        {
            var elapsed = Stopwatch.StartNew();
            var uri = new Uri(url);
            for (int redirects = 0; redirects <= 3; redirects++)
            {
                cancellationToken.ThrowIfCancellationRequested();
                if (!IsReleaseUrl(uri)) throw new InvalidDataException("Untrusted Engine Pack URL.");
                output.SetLength(0);
                output.Position = 0;
                using var req = new UnityWebRequest(uri.AbsoluteUri, UnityWebRequest.kHttpVerbGET);
                var handler = new BoundedDownload(output, limit, (p, bytes, total) =>
                {
                    // Some backends expose the HTTP status only after the transfer.
                    if (req.responseCode == 0 || req.responseCode == 200) progress?.Invoke(p, bytes, total);
                });
                req.downloadHandler = handler;
                req.timeout = timeoutSeconds;
                req.redirectLimit = 0; // Check Location before issuing the next request.
                var op = req.SendWebRequest();
                while (!op.isDone)
                {
                    if (cancellationToken.IsCancellationRequested) req.Abort();
                    cancellationToken.ThrowIfCancellationRequested();
                    if (handler.Failure != null || handler.Idle.Elapsed.TotalSeconds >= 45 ||
                        elapsed.Elapsed.TotalSeconds >= timeoutSeconds)
                    {
                        req.Abort();
                        if (handler.Failure != null) throw handler.Failure;
                        throw new TimeoutException(handler.Idle.Elapsed.TotalSeconds >= 45
                            ? "Engine Pack download stalled for 45 seconds."
                            : "Engine Pack download exceeded the total time limit.");
                    }
                    await Task.Yield();
                }
                cancellationToken.ThrowIfCancellationRequested();
                if (req.responseCode == 404)
                    throw new ReleaseAssetMissingException($"Engine Pack download failed (404): {req.error}");
                if (handler.Failure != null) throw handler.Failure;
                if (req.responseCode >= 300 && req.responseCode < 400)
                {
                    string location = req.GetResponseHeader("Location");
                    if (string.IsNullOrEmpty(location) || !Uri.TryCreate(uri, location, out Uri next))
                        throw new InvalidDataException("Invalid GitHub release redirect.");
                    uri = next;
                    continue;
                }
                if (req.result != UnityWebRequest.Result.Success || req.responseCode != 200)
                    throw new IOException($"Engine Pack download failed ({req.responseCode}): {req.error}");
                progress?.Invoke(1f, output.Position, output.Position);
                return;
            }
            throw new IOException("Too many GitHub release redirects.");
        }

        private static string ComputeFileSha256Hex(string filePath)
        {
            using var sha = SHA256.Create();
            using var stream = File.OpenRead(filePath);
            byte[] hash = sha.ComputeHash(stream);
            return BitConverter.ToString(hash).Replace("-", string.Empty).ToLowerInvariant();
        }

        private static void ExtractZipSafely(string zipPath, string destinationDir, CancellationToken cancellationToken)
        {
            if (Directory.Exists(destinationDir)) throw new IOException("Staging directory already exists.");
            Directory.CreateDirectory(destinationDir);
            using var archive = ZipFile.OpenRead(zipPath);
            if (archive.Entries.Count > MaxEntries) throw new InvalidDataException("Too many pack entries.");
            var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            var buffer = new byte[81920];
            long total = 0;
            foreach (ZipArchiveEntry entry in archive.Entries)
            {
                cancellationToken.ThrowIfCancellationRequested();
                string name = entry.FullName;
                if (!seen.Add(name)) throw new InvalidDataException("Duplicate pack entry.");
                if (entry.Length < 0 || entry.Length > MaxFileBytes || entry.Length > MaxTotalBytes - total ||
                    entry.CompressedLength < 0 || entry.CompressedLength > MaxDownloadBytes ||
                    entry.Length > MaxCompressionRatio * entry.CompressedLength)
                    throw new InvalidDataException("Unsafe pack entry size or compression ratio.");

                if (name == "data/" || name == "models/" || name == "models/eras/" || name == "models/keilim/" ||
                    name == "models/shared/" || name == "models/shittos/" ||
                    name == "models/assets/" || name == "models/assets/lite/" || name == "models/assets/hd/")
                {
                    if (entry.Length != 0) throw new InvalidDataException("Nonempty pack directory entry.");
                    continue;
                }
                string file = TemplePackLoader.LocalPackFile(destinationDir, name, "");
                Directory.CreateDirectory(Path.GetDirectoryName(file));
                using var input = entry.Open();
                using var output = new FileStream(file, FileMode.CreateNew, FileAccess.Write, FileShare.None);
                long copied = 0;
                while (true)
                {
                    cancellationToken.ThrowIfCancellationRequested();
                    int read = input.Read(buffer, 0, buffer.Length);
                    if (read == 0) break;
                    copied += read;
                    total += read;
                    if (copied > entry.Length || total > MaxTotalBytes)
                        throw new InvalidDataException("Pack entry exceeds declared size.");
                    output.Write(buffer, 0, read);
                }
                if (copied != entry.Length) throw new InvalidDataException("Truncated pack entry.");
            }
        }

        private static void SafeDeleteFile(string path)
        {
            try
            {
                if (!string.IsNullOrEmpty(path) && File.Exists(path)) File.Delete(path);
            }
            catch
            {
                // Best-effort cleanup
            }
        }

        private static void SafeDeleteDirectory(string path)
        {
            try
            {
                if (!string.IsNullOrEmpty(path) && Directory.Exists(path)) Directory.Delete(path, true);
            }
            catch
            {
                // Best-effort cleanup
            }
        }
    }
}
