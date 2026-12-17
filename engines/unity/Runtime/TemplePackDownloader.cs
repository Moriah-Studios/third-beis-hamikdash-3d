// SPDX-License-Identifier: GPL-3.0-or-later
// Async on-demand Engine Pack downloader with mandatory SHA-256 verification,
// Zip-Slip protection, and crash-recoverable directory swap.

using System;
using System.IO;
using System.IO.Compression;
using System.Security.Cryptography;
using System.Threading;
using System.Threading.Tasks;
using UnityEngine;
using UnityEngine.Networking;

namespace ThirdBeisHaMikdash.EnginePack
{
    public static class TemplePackDownloader
    {
        public const string DefaultReleaseTag = "v1.1.0";
        public const string DefaultRepository = "shliachtx/third-beis-hamikdash-3d";

        public static string DefaultCacheDirectory =>
            Path.Combine(Application.persistentDataPath, "engine-pack");

        public static string GetReleaseZipUrl(string releaseTag = DefaultReleaseTag, string variant = "meshopt")
        {
            string tag = string.IsNullOrWhiteSpace(releaseTag) ? DefaultReleaseTag : releaseTag.Trim();
            string v = string.IsNullOrWhiteSpace(variant) ? "meshopt" : variant.Trim();
            return $"https://github.com/{DefaultRepository}/releases/download/{tag}/third-beis-hamikdash-engine-pack-{tag}-{v}.zip";
        }

        public static string GetReleaseChecksumUrl(string releaseTag = DefaultReleaseTag, string variant = "meshopt")
        {
            return GetReleaseZipUrl(releaseTag, variant) + ".sha256";
        }

        private const string BackupDirSuffix = ".temple-pack-backup";
        private const string BackupMarkerFile = ".temple-pack-downloader-backup";

        /// <summary>
        /// If a prior install crashed between moving the previous pack to our owned backup folder
        /// and moving the new pack into place, restore it automatically. Only touches backups
        /// explicitly marked by this downloader.
        /// </summary>
        public static void RecoverInterruptedInstall(string packDirectory)
        {
            if (string.IsNullOrEmpty(packDirectory)) return;
            string fullTarget = Path.GetFullPath(packDirectory).TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar);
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
            return Directory.Exists(backupDir)
                && File.Exists(Path.Combine(backupDir, BackupMarkerFile));
        }

        public static bool HasValidPack(string packDirectory)
        {
            if (string.IsNullOrEmpty(packDirectory)) return false;
            RecoverInterruptedInstall(packDirectory);
            return IsDirectoryValidPack(packDirectory);
        }

        private static bool IsDirectoryValidPack(string packDirectory)
        {
            return !string.IsNullOrEmpty(packDirectory)
                && File.Exists(Path.Combine(packDirectory, "manifest.json"))
                && File.Exists(Path.Combine(packDirectory, "LICENSE"));
        }

        /// <summary>
        /// Downloads the Engine Pack zip + mandatory .sha256 sidecar from GitHub Releases,
        /// verifies the SHA-256 digest, extracts safely into a staging directory, and swaps
        /// into <paramref name="destinationDirectory"/> with crash-recoverable backup handling.
        /// </summary>
        public static async Task<string> DownloadAndExtractAsync(
            string releaseTag = DefaultReleaseTag,
            string destinationDirectory = null,
            string variant = "meshopt",
            Action<float, string> onProgress = null,
            CancellationToken cancellationToken = default)
        {
            string targetDir = Path.GetFullPath(
                string.IsNullOrEmpty(destinationDirectory) ? DefaultCacheDirectory : destinationDirectory)
                .TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar);

            RecoverInterruptedInstall(targetDir);

            string zipUrl = GetReleaseZipUrl(releaseTag, variant);
            string shaUrl = GetReleaseChecksumUrl(releaseTag, variant);

            string parentDir = Path.GetDirectoryName(targetDir);
            if (!string.IsNullOrEmpty(parentDir))
            {
                Directory.CreateDirectory(parentDir);
            }

            string tempToken = Guid.NewGuid().ToString("N").Substring(0, 8);
            string tempZipPath = Path.Combine(parentDir ?? Application.temporaryCachePath, $"engine-pack-{tempToken}.zip");
            string stagingDir = Path.Combine(parentDir ?? Application.temporaryCachePath, $"engine-pack-stage-{tempToken}");
            string backupDir = targetDir + BackupDirSuffix;

            try
            {
                onProgress?.Invoke(0.02f, $"Fetching SHA-256 checksum ({releaseTag})...");
                string expectedHash = await FetchRequiredSha256Async(shaUrl, cancellationToken);

                onProgress?.Invoke(0.05f, $"Downloading Engine Pack ({releaseTag}-{variant})...");
                await DownloadFileAsync(zipUrl, tempZipPath, p =>
                {
                    onProgress?.Invoke(0.05f + p * 0.70f, $"Downloading Engine Pack ({Mathf.RoundToInt(p * 100f)}%)...");
                }, cancellationToken);

                onProgress?.Invoke(0.77f, "Verifying SHA-256 integrity...");
                string actualHash = await Task.Run(() => ComputeFileSha256Hex(tempZipPath), cancellationToken);
                if (!string.Equals(actualHash, expectedHash, StringComparison.OrdinalIgnoreCase))
                {
                    throw new InvalidDataException(
                        $"Engine Pack SHA-256 mismatch: expected {expectedHash}, got {actualHash}.");
                }

                onProgress?.Invoke(0.82f, "Extracting Engine Pack...");
                await Task.Run(() => ExtractZipSafely(tempZipPath, stagingDir, cancellationToken), cancellationToken);

                if (!IsDirectoryValidPack(stagingDir))
                {
                    throw new InvalidDataException("Downloaded Engine Pack archive is missing manifest.json or LICENSE.");
                }

                onProgress?.Invoke(0.96f, "Finalizing local Engine Pack...");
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
                    File.WriteAllText(Path.Combine(targetDir, BackupMarkerFile), tempToken);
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

        private static async Task<string> FetchRequiredSha256Async(string shaUrl, CancellationToken cancellationToken)
        {
            using var req = UnityWebRequest.Get(shaUrl);
            req.timeout = 30;
            UnityWebRequestAsyncOperation op = req.SendWebRequest();
            while (!op.isDone)
            {
                if (cancellationToken.IsCancellationRequested)
                {
                    req.Abort();
                    cancellationToken.ThrowIfCancellationRequested();
                }
                await Task.Yield();
            }

            if (req.result != UnityWebRequest.Result.Success)
            {
                throw new IOException(
                    $"Failed to download required SHA-256 checksum '{shaUrl}' ({req.responseCode}): {req.error}");
            }

            string raw = req.downloadHandler.text?.Trim();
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

        private static async Task DownloadFileAsync(
            string url,
            string outputPath,
            Action<float> onDownloadProgress,
            CancellationToken cancellationToken)
        {
            using var req = new UnityWebRequest(url, UnityWebRequest.kHttpVerbGET);
            req.downloadHandler = new DownloadHandlerFile(outputPath) { removeFileOnAbort = true };
            UnityWebRequestAsyncOperation op = req.SendWebRequest();

            while (!op.isDone)
            {
                if (cancellationToken.IsCancellationRequested)
                {
                    req.Abort();
                    cancellationToken.ThrowIfCancellationRequested();
                }

                onDownloadProgress?.Invoke(Mathf.Clamp01(req.downloadProgress));
                await Task.Yield();
            }

            if (req.result != UnityWebRequest.Result.Success)
            {
                throw new IOException($"Download failed ({req.responseCode}): {req.error} [{url}]");
            }

            onDownloadProgress?.Invoke(1f);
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
            Directory.CreateDirectory(destinationDir);
            string fullDestRoot = Path.GetFullPath(destinationDir);
            if (!fullDestRoot.EndsWith(Path.DirectorySeparatorChar.ToString(), StringComparison.Ordinal))
            {
                fullDestRoot += Path.DirectorySeparatorChar;
            }

            using ZipArchive archive = ZipFile.OpenRead(zipPath);
            foreach (ZipArchiveEntry entry in archive.Entries)
            {
                cancellationToken.ThrowIfCancellationRequested();
                if (string.IsNullOrEmpty(entry.FullName)) continue;

                string normalized = entry.FullName.Replace('\\', '/');
                string outPath = Path.GetFullPath(Path.Combine(destinationDir, normalized));

                // Guard against Zip-Slip directory traversal
                if (!outPath.StartsWith(fullDestRoot, StringComparison.Ordinal))
                {
                    throw new InvalidDataException($"Blocked unsafe archive entry path: '{entry.FullName}'");
                }

                if (normalized.EndsWith("/", StringComparison.Ordinal))
                {
                    Directory.CreateDirectory(outPath);
                    continue;
                }

                string dir = Path.GetDirectoryName(outPath);
                if (!string.IsNullOrEmpty(dir))
                {
                    Directory.CreateDirectory(dir);
                }

                entry.ExtractToFile(outPath, overwrite: true);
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
