declare module 'three/addons/lighting/LightProbeGridWebGL.js' {
  import type * as THREE from 'three';

  export class LightProbeGridWebGL extends THREE.Light {
    readonly isLightProbeGrid: true;
    width: number;
    height: number;
    depth: number;
    resolution: THREE.Vector3;
    boundingBox: THREE.Box3;
    priority: number;
    texture: THREE.Data3DTexture | null;
    constructor(
      width?: number,
      height?: number,
      depth?: number,
      widthProbes?: number,
      heightProbes?: number,
      depthProbes?: number,
    );
    updateBoundingBox(): void;
    dispose(): void;
  }
}

declare module 'three/addons/lighting/LightProbeGrid.js' {
  import type * as THREE from 'three';

  export class LightProbeGrid extends THREE.Light {
    readonly isLightProbeGrid: true;
    width: number;
    height: number;
    depth: number;
    resolution: THREE.Vector3;
    boundingBox: THREE.Box3;
    priority: number;
    texture: THREE.Data3DTexture | null;
    constructor(
      width?: number,
      height?: number,
      depth?: number,
      widthProbes?: number,
      heightProbes?: number,
      depthProbes?: number,
    );
    updateBoundingBox(): void;
    dispose(): void;
  }
}
