export const MAX_SCREENSHOT_BYTES = 350 * 1024;

/** Browser uploads and Worker ingress/egress must agree on the raster format. */
export function matchesScreenshot(mime: string, bytes: Uint8Array): boolean {
  switch (mime) {
    case 'image/png':
      return bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
    case 'image/jpeg':
      return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    case 'image/webp':
      return String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF'
        && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP';
    default: return false;
  }
}
