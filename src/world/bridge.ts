import * as THREE from 'three';

/**
 * Tiny bridge that lets a plain-DOM overlay read the live R3F camera and canvas
 * size without living inside the <Canvas> (R3F can't render HTML elements).
 */
export const screenBridge = {
  camera: null as THREE.Camera | null,
  size: { width: 0, height: 0 },
  ready: false,
};
