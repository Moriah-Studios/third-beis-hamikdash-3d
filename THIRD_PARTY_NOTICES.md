# Third-Party Notices

This repository incorporates shader algorithms and constants adapted from the following MIT-licensed open-source projects:

---

## mote (`3merillon/mote`)

Used in `src/materials/tslShaders.ts` (12-band spectral atmospheric transmittance tables, finite-top Chapman column density, 4-point Gauss-Legendre ozone shell, luminance-preserving gamut projection, and HG+Draine Mie phase) and `src/engine/webgpuRuntime.ts` (RCAS sharpening adaptation and 8-bit dither).

- Repository: <https://github.com/3merillon/mote>
- License: MIT License

```text
MIT License

Copyright (c) 2026 Cyril Monkewitz (3merillon) and contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

---

## AMD FidelityFX Super Resolution 1 — RCAS (`ffx_fsr1.h`)

Robust Contrast-Adaptive Sharpening (RCAS) adapted in `src/engine/webgpuRuntime.ts`.

- Copyright (c) 2021-2023 Advanced Micro Devices, Inc. All rights reserved.
- Adapted via `@pmndrs/upscaler` (Copyright (c) 2026 Dennis Smolek) and `3merillon/mote`.
- License: MIT License

```text
Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
```
