# GPU-compressed photographs

On the website, WebP remains the default. Use `?ktx2=1` to trade a larger download for lower texture memory on medium, high or ultra. `?ktx2=0` forces WebP even if the application registers extra textures. Offline packs of the website contain the WebP copies.

In the Android app, KTX2 is the default on medium, high and ultra, because every file is already in the package. `?ktx2=0` turns it off. The app also uses these files without a network, where the website goes back to WebP. A file that cannot be read, or a phone without a fitting GPU format, gets the WebP copy, as on the website.

On both, low and ultra-low retain their WebP variants (512 px for PBR and 1024 px for aerials). A phone on low therefore uses the same texture memory as before.

The 48 KTX2 files total **46,274,533 bytes**, 3.21 times the 14,415,746 bytes for the same WebPs. On a cold deterministic medium load, the browser requested 47 of these maps plus 16 unrelated WebPs. Texture and decoder responses grew from 15,797,768 to 48,122,057 bytes (+32,324,289), including 686,585 bytes for the loader and Basis JS/WASM. These are file sizes before HTTP content encoding. Gzip reduces the three decoder files to 302,658 bytes. The 42 new files add 44,771,738 bytes to the checkout.

The two city aerials alone cost an extra 14,494,974 bytes. ETC1S at maximum quality yielded only 25.16 and 28.32 dB, so both use UASTC. The present-day Mount overlay still needs the WebP pixels to retouch the photograph and plant groves on a canvas. Its KTX2 is available to direct texture consumers.

## Texture memory

All figures are bytes. GPU columns count one copy of the full mip chain per map at original resolution, excluding driver overhead, staging buffers and duplicate instances. RGBA8 uses four bytes per texel. BC7 and ASTC 4×4 use 16 bytes per block. ETC2 uses eight bytes for RGB and 16 with alpha. Each mip rounds up to whole blocks. The mixed column uses ASTC for UASTC and ETC2 for ETC1S, as observed on WebGPU.

| Maps | WebP | KTX2 | RGBA8 | BC7 / ASTC | ETC2 | Mixed |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 15 albedos | 5,598,864 | 11,346,947 | 230,686,700 | 57,672,080 | 28,836,040 | 31,807,072 |
| 15 normals | 2,214,086 | 10,449,895 | 75,497,452 | 18,874,768 | 9,437,384 | 18,874,768 |
| 15 ORMH | 2,689,094 | 5,847,932 | 75,497,452 | 18,874,768 | 12,932,704 | 14,330,832 |
| 3 aerials | 3,913,702 | 18,629,759 | 95,070,880 | 23,767,824 | 11,883,912 | 20,971,608 |
| **All 48** | **14,415,746** | **46,274,533** | **476,752,484** | **119,189,440** | **63,090,040** | **85,984,280** |
| 42 additions | 13,118,062 | 44,771,738 | 409,643,628 | 102,412,064 | 53,303,224 | 74,799,336 |

Full-resolution savings are 357,563,044 bytes for BC7 / ASTC, 413,662,444 for ETC2 and 390,768,204 for mixed formats. Medium drops PBR levels above 1024 px. High and medium cap aerials at 2048 px except for deterministic captures. Mip selection happens after download, so the wire cost remains the same.

## Encoding and verification

```sh
npm install --no-save --ignore-scripts ktx2-encoder@0.6.0
node scripts/optimize-textures.mjs --ktx2
npm test
npm run build
node scripts/test-ktx2-export.mjs
node scripts/test-ktx2-export.mjs --webgpu
```

The encoder reverses PBR rows once, leaves aerials top-first and preserves tangent-space green. It uses UASTC with Zstd for all normals, five ORMH maps that exceeded 3/255 per-channel RMSE with ETC1S, five detailed albedos and both city aerials. The remaining 21 maps use ETC1S. The tests transcode all 48 at full size and compare each channel against its WebP. Measured PSNR spans 33.43–52.46 dB.

Three.js detects compression using `detectSupport` after renderer initialization. An unavailable format, a failed request or a worker that stalls for 15 seconds falls back to WebP. GLB export temporarily decodes the matching WebP once per shared source at the export size, then restores each material and releases the temporary images. This export step can request both formats.

Deterministic 640×360 medium captures on Chromium SwiftShader compared with `npm run visual:diff` produced these PSNR values in dB, with no console errors. These runs verify renderer compatibility. Physical GPU timings and mobile transcode latency remain unmeasured.

| Renderer | Mount | Azarah | Heichal | Devir |
| --- | ---: | ---: | ---: | ---: |
| WebGL2 (BC7) | 46.86 | 43.86 | 44.75 | 47.73 |
| WebGPU (ASTC / ETC2) | 46.96 | 44.11 | 44.93 | 47.37 |
