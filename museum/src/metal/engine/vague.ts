import type * as THREE from 'three'

/**
 * A panorama knows its room from one point. What stands free in the room is seen in it as if it lay on the wall, so that far from that point a polished floor mirrors things where nothing stands, or cuts them off.
 * Here the floor of such a room trusts its panorama less the further it is from it: the picture grows soft, as in a stone that is polished less. Close to the panorama nothing changes. In every other room the number is 0 and not one point differs.
 */
export const VAGUE: Record<string, number> = { body: 0.1, bidri: 0.01 }
/** Kept in the last number of the first piece of the hull, which is free. */
export const vaguely = (id: string, hull: THREE.IUniform) => { (hull.value as THREE.Vector4[])[0].w = VAGUE[id] ?? 0 }
export const VAGUE_GLSL = `float vaguer(float h,vec3 p,vec3 r,vec3 at,vec3 q){if(uHull[0].w<=0.||r.y<=0.||p.y>uAxis.z+.06)return h;vec2 d=p.xz-at.xz;return min(sqrt(h*h+uHull[0].w*dot(d,d)/max(dot(q,q),1.)),1.);}`
