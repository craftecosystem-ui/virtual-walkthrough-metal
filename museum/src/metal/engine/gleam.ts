import * as THREE from 'three'

/** How strongly and in what colour a work mirrors, told by pictures (KHR_materials_specular). `white` is the reflection before the pictures: it may be above 1, and only what comes out of all of them is held at 1. */
export interface Gleam { hue: THREE.Texture | null; force: THREE.Texture | null; white: THREE.Vector3 }
export function gleamOf(m: THREE.Material): Gleam | null {
  const { specularColorMap: hue = null, specularIntensityMap: force = null, specularColor: c } = m as THREE.MeshPhysicalMaterial; if (!hue && !force) return null
  return { hue, force, white: new THREE.Vector3(0.04 * c.r, 0.04 * c.g, 0.04 * c.b) }
}
/** Files may keep the colour and the strength in one picture. It is then read once. */
export const oneOf = (g: Gleam) => !!g.hue && !!g.force && g.hue.source === g.force.source
export const gleamDefines = (g: Gleam): Record<string, string> => ({ GLEAM: '', ...(g.hue && { HUE: '' }), ...(g.force && (oneOf(g) ? { ONE: '' } : { FORCE: '' })) })
export const gleamUniforms = (g: Gleam): Record<string, THREE.IUniform> => ({ uWhite: { value: g.white }, ...(g.hue && { uHue: { value: g.hue } }), ...(g.force && !oneOf(g) && { uForce: { value: g.force } }) })

const PARTS: readonly (readonly [string, string])[] = [
  ['uniform vec4 uShine;', 'uniform vec4 uShine;uniform vec3 uWhite;\n#ifdef HUE\nuniform sampler2D uHue;\n#endif\n#ifdef FORCE\nuniform sampler2D uForce;\n#endif\n'],
  ['vec3 f0=mix(uShine.rgb,base,metal)', `
#ifdef HUE
  vec4 hue=texture(uHue,vUv);hue.rgb=hue.rgb*hue.rgb*(hue.rgb*.305306+.682171)+hue.rgb*.012523;
#else
  vec4 hue=vec4(1.);
#endif
#ifdef FORCE
  hue.a=texture(uForce,vUv).a;
#elif !defined(ONE)
  hue.a=1.;
#endif
  float force=uShine.w*hue.a;vec3 white=min(uWhite*hue.rgb,vec3(1.))*force;vec3 f0=mix(white,base,metal)`],
  ['f9=1.-(1.-uShine.w)*(1.-metal)', 'f9=1.-(1.-force)*(1.-metal),matt=1.-min(lum((white*ab.x+force*ab.y)*(1.+white*(1./max(ess,.2)-1.))),1.)'],
  ['(1.-metal)*base*amb*open;', '(1.-metal)*base*amb*open*matt;'],
]
/** The program of such a work, made from that of all others, which stays as it is. What is mirrored is taken from the matt part. */
export const gleaming = (fs: string) => PARTS.reduce((s, [from, to]) => { if (s.split(from).length !== 2) throw new Error(`the program of the works has changed: "${from}"`); return s.replace(from, () => to) }, fs)
