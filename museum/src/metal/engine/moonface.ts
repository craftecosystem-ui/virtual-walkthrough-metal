import * as THREE from 'three'
import { image } from './again'

/** The face of the moon as a spacecraft measured it: NASA's Scientific Visualization Studio, CGI Moon Kit, free of rights (svs.gsfc.nasa.gov/4720). Fetched when it is night for the first time. */
export async function read(fine: boolean): Promise<THREE.Texture> {
  const t = new THREE.Texture(await image(`/world/moon.${fine ? '1k' : '512'}.webp`))
  t.colorSpace = THREE.NoColorSpace; t.flipY = false; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t
}
