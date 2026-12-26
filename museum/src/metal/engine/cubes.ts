import * as THREE from 'three'

/**
 * Chrome on a Mac loses all its graphics as soon as a cube is handed over in a packed form (BC6H and BC7 alike, at every size and with any number of steps), while the same
 * forms are taken as plain pictures. Safari and everything on iPhones and iPads draw by the same way. There a panorama is handed over as six plain packed pictures, and the graphics
 * chip itself unpacks each point of them into a cube of half floats: the same numbers, eight times the memory, and never a packed cube.
 */
export const noPackedCubes = (chip: string) => /apple|metal/i.test(chip)
export function chipOf(gl: WebGL2RenderingContext | WebGLRenderingContext): string { const x = gl.getExtension('WEBGL_debug_renderer_info'); return String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER)) }

interface Face { mipmaps: { data: Uint8Array; width: number; height: number }[]; width: number; height: number }
const facesOf = (t: THREE.Texture): Face[] | null => { const c = t as THREE.CompressedCubeTexture; return c.isCompressedTexture && c.isCubeTexture && t.format !== THREE.RGBAFormat ? (t.image as unknown as Face[]) : null }
export const packedCube = (t: THREE.Texture) => facesOf(t) !== null

const VS = 'in vec3 position;void main(){gl_Position=vec4(position.xy,0.,1.);}', FS = 'precision highp float;precision highp sampler2D;uniform sampler2D uFace;uniform int uLevel;out vec4 o;void main(){o=texelFetch(uFace,ivec2(gl_FragCoord.xy),uLevel);}'

export class Unpacker {
  private material = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: FS, uniforms: { uFace: { value: null }, uLevel: { value: 0 } }, depthTest: false, depthWrite: false, blending: THREE.NoBlending })
  private mesh: THREE.Mesh
  private scene = new THREE.Scene()
  private eye = new THREE.Camera()
  constructor(private gl: THREE.WebGLRenderer) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); this.mesh = new THREE.Mesh(g, this.material); this.mesh.frustumCulled = false; this.scene.add(this.mesh)
  }
  /** The cube unpacked. The packed one is not touched and never reaches the graphics chip. */
  cube(from: THREE.Texture): THREE.Texture {
    const faces = facesOf(from); if (faces?.length !== 6) throw new Error('not a packed cube')
    const side = faces[0].width, steps = faces[0].mipmaps.length, to = new THREE.WebGLCubeRenderTarget(side, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, colorSpace: THREE.NoColorSpace, generateMipmaps: false, depthBuffer: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter }), t = to.texture
    t.mipmaps = faces[0].mipmaps.map((m) => ({ width: m.width, height: m.height })) as unknown as THREE.Texture['mipmaps']
    const gl = this.gl, was = gl.getRenderTarget(), face = gl.getActiveCubeFace(), level = gl.getActiveMipmapLevel(), xr = gl.xr.enabled, clear = gl.autoClear, shadow = gl.shadowMap.autoUpdate; gl.xr.enabled = false; gl.autoClear = false; gl.shadowMap.autoUpdate = false
    try {
      for (let f = 0; f < 6; f++) {
        const p = new THREE.CompressedTexture(faces[f].mipmaps as unknown as ImageData[], side, side, from.format as THREE.CompressedPixelFormat, from.type); p.minFilter = THREE.NearestMipmapNearestFilter; p.magFilter = THREE.NearestFilter; p.colorSpace = THREE.NoColorSpace; p.needsUpdate = true; this.material.uniforms.uFace.value = p
        for (let k = 0; k < steps; k++) { const s = Math.max(1, side >> k); to.viewport.set(0, 0, s, s); to.scissor.set(0, 0, s, s); this.material.uniforms.uLevel.value = k; gl.setRenderTarget(to, f, k); gl.render(this.scene, this.eye) }
        p.dispose()
      }
    } catch (x) { to.dispose(); throw x } finally { this.material.uniforms.uFace.value = null; gl.setRenderTarget(was, face, level); gl.xr.enabled = xr; gl.autoClear = clear; gl.shadowMap.autoUpdate = shadow }
    t.dispose = () => to.dispose(); return t
  }
  dispose() { this.mesh.geometry.dispose(); this.material.dispose() }
}
