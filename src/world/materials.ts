import * as THREE from 'three';

/**
 * Shared material library.
 *
 * Every `<meshStandardMaterial>` element in JSX creates a brand new material
 * instance. With ~970 meshes in the town that meant ~950 distinct materials
 * and ~950 draw calls, because three.js cannot batch anything that does not
 * share a material.
 *
 * Materials here are created once and reused by every object that needs the
 * same look, which lets the renderer keep the program cache small and lets
 * many props share a single material.
 */

const cache = new Map<string, THREE.MeshStandardMaterial>();

function std(
  key: string,
  color: string,
  opts: Partial<THREE.MeshStandardMaterialParameters> = {}
): THREE.MeshStandardMaterial {
  const hit = cache.get(key);
  if (hit) return hit;
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...opts });
  cache.set(key, m);
  return m;
}

const basicCache = new Map<string, THREE.MeshBasicMaterial>();
function basic(
  key: string,
  color: string,
  opts: Partial<THREE.MeshBasicMaterialParameters> = {}
): THREE.MeshBasicMaterial {
  const hit = basicCache.get(key);
  if (hit) return hit;
  const m = new THREE.MeshBasicMaterial({ color, ...opts });
  basicCache.set(key, m);
  return m;
}

export const MAT = {
  // --- ground / paths ---
  grass: () => std('grass', '#93DC8A', { roughness: 0.98 }),
  plazaStone: () => std('plaza', '#EFE0C6', { roughness: 0.92 }),
  plazaRing: () => std('ring', '#FFD86B', { roughness: 0.8 }),
  path: () => std('path', '#F6D9BE', { roughness: 0.9 }),

  // --- trees ---
  trunk: () => std('trunk', '#B4866A', { roughness: 0.9 }),
  leafA: () => std('leafA', '#7ED07E', { flatShading: true }),
  leafB: () => std('leafB', '#8EDC8E', { flatShading: true }),
  leafC: () => std('leafC', '#6EC97A', { flatShading: true }),
  leafD: () => std('leafD', '#9BE39B', { flatShading: true }),
  leafE: () => std('leafE', '#A5E8A5', { flatShading: true }),
  bushA: () => std('bushA', '#8EDC8E', { flatShading: true }),
  bushB: () => std('bushB', '#A5E8A5', { flatShading: true }),
  bushC: () => std('bushC', '#9BE39B', { flatShading: true }),
  bushD: () => std('bushD', '#7ED07E', { flatShading: true }),

  // --- benches / lamps ---
  wood: () => std('wood', '#E8A96B', { roughness: 0.7 }),
  metal: () => std('metal', '#7C8BA5', { roughness: 0.5, metalness: 0.3 }),

  // --- flowers ---
  stem: () => std('stem', '#6BC47A', { roughness: 0.9 }),

  // --- clouds ---
  cloud: () =>
    std('cloud', '#FFFFFF', {
      roughness: 1,
      transparent: true,
      opacity: 0.95,
      flatShading: true,
    }),

  // --- misc ---
  white: () => std('white', '#FFFFFF'),
  shadowDisc: () => basic('shadowDisc', '#000000', { transparent: true, opacity: 0.13 }),
};

export function leafFor(hue: number) {
  const arr = [MAT.leafA, MAT.leafB, MAT.leafC, MAT.leafD];
  return arr[hue % arr.length]();
}

/**
 * Creates (or reuses) a shared MeshStandardMaterial for a given colour and
 * property set. Two calls with the same colour and properties return the very
 * same material instance, so the renderer can batch the meshes that use it.
 */
export function stdM(
  color: string,
  props: Partial<THREE.MeshStandardMaterialParameters> = {}
): THREE.MeshStandardMaterial {
  const key = `std|${color}|${JSON.stringify(props)}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...props });
  cache.set(key, m);
  return m;
}

/** Same idea as {@link stdM} but for unlit materials. */
export function basicM(
  color: string,
  props: Partial<THREE.MeshBasicMaterialParameters> = {}
): THREE.MeshBasicMaterial {
  const key = `basic|${color}|${JSON.stringify(props)}`;
  const hit = basicCache.get(key);
  if (hit) return hit;
  const m = new THREE.MeshBasicMaterial({ color, ...props });
  basicCache.set(key, m);
  return m;
}
