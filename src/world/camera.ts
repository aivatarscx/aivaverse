import * as THREE from 'three';

/** Shared camera command bus — kept separate from the scene module so the
 *  simulation store can drive the camera without a circular import. */

const zoomState = { v: 1 };

export const camState = {
  theta: Math.PI * 0.22,
  phi: Math.PI * 0.33,
  radius: 178,
  focus: new THREE.Vector3(0, 1.5, 0),
  autoFocus: null as null | { x: number; z: number; radius: number; theta?: number; phi?: number; y?: number },
};

export const zoomApi = {
  zoomIn: () => { zoomState.v = Math.max(0.45, zoomState.v * 0.8); },
  zoomOut: () => { zoomState.v = Math.min(2.2, zoomState.v * 1.22); },
  reset: () => { zoomState.v = 1; },
  focusOn: (x: number, z: number, radius: number, opts?: { theta?: number; phi?: number; y?: number }) => {
    camState.autoFocus = { x, z, radius, ...opts };
  },
  resetView: () => {
    camState.autoFocus = { x: 0, z: 0, radius: 178 };
    camState.theta = Math.PI * 0.22;
    camState.phi = Math.PI * 0.33;
  },
  getZoom: () => zoomState.v,
  setZoom: (v: number) => { zoomState.v = v; },
};
