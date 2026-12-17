import * as THREE from 'three';

export function opusSectileTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  const size = 256;
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#403d39';
  ctx.fillRect(0, 0, size, size);

  const stone = (color: string, points: readonly (readonly [number, number])[]): void => {
    ctx.beginPath();
    for (const [x, y] of points) ctx.lineTo(x, y);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = '#514339';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  };

  stone('#d9c6a3', [[64, 0], [192, 0], [256, 64], [256, 192],
    [192, 256], [64, 256], [0, 192], [0, 64]]);
  stone('#60394a', [[128, 23], [233, 128], [128, 233], [23, 128]]);
  stone('#cca25d', [[128, 60], [196, 128], [128, 196], [60, 128]]);
  stone('#8e5149', [[128, 89], [167, 128], [128, 167], [89, 128]]);
  for (const x of [0, size]) {
    for (const y of [0, size]) {
      const dx = x === 0 ? 1 : -1;
      const dy = y === 0 ? 1 : -1;
      stone('#3e4247', [[x, y], [x + 64 * dx, y], [x, y + 64 * dy]]);
      stone('#b89154', [[x, y], [x + 29 * dx, y], [x, y + 29 * dy]]);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

export function trumpetingInscriptionTextures(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const relief = canvas.cloneNode() as HTMLCanvasElement;
  const draw = (target: HTMLCanvasElement, stone: string, incision: string): void => {
    const ctx = target.getContext('2d')!;
    ctx.fillStyle = stone;
    ctx.fillRect(0, 0, target.width, target.height);
    ctx.fillStyle = incision;
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '126px serif';
    ctx.fillText('לבית התקיעה להכ...', target.width / 2, target.height / 2, target.width - 100);
  };
  draw(canvas, '#d2bf9e', '#7b6a52');
  draw(relief, '#dedede', '#252525');
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return { map, bumpMap: new THREE.CanvasTexture(relief) };
}
