// Sparks and heat of The Fire. One instanced quad for all sparks, all movement in the vertex program:
// no work per frame except one uniform. `sources` come from motion.json: at, up, spread, rate, life, size.
// The engine passes its own THREE in, so that there is one copy. Not yet tried in the engine.
export function sparks(THREE, sources, { calm = false } = {}) {
  const n = sources.reduce((a, s) => a + s.count, 0)
  const from = new Float32Array(n * 3), go = new Float32Array(n * 4), born = new Float32Array(n * 3)
  let seed = 7
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  let i = 0
  for (const s of sources) for (let k = 0; k < s.count; k++, i++) {
    const a = rnd() * 6.2832, r = Math.sqrt(rnd())
    from.set([s.at[0] + Math.cos(a) * r * s.wide, s.at[1], s.at[2] + Math.sin(a) * r * s.wide], i * 3)
    const b = rnd() * 6.2832, v = s.spread * rnd()
    go.set([Math.cos(b) * v, s.up * (0.6 + 0.8 * rnd()), Math.sin(b) * v, s.fall], i * 4)
    born.set([rnd(), s.life * (0.6 + 0.8 * rnd()), s.size * (0.6 + 0.8 * rnd())], i * 3)
  }
  const g = new THREE.InstancedBufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3))
  g.setIndex([0, 1, 2, 0, 2, 3])
  g.setAttribute('from', new THREE.InstancedBufferAttribute(from, 3))
  g.setAttribute('go', new THREE.InstancedBufferAttribute(go, 4))
  g.setAttribute('born', new THREE.InstancedBufferAttribute(born, 3))
  g.instanceCount = calm ? 0 : n
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { time: { value: 0 } },
    vertexShader: `
      attribute vec3 from; attribute vec4 go; attribute vec3 born;
      uniform float time; varying vec2 at; varying float heat;
      void main() {
        float t = fract(time / born.y + born.x), s = t * born.y;
        vec3 p = from + go.xyz * s;
        p.y -= .5 * go.w * s * s;
        p.xz += .06 * s * vec2(sin(s * 5. + born.x * 40.), cos(s * 4. + born.x * 60.));
        vec3 v = go.xyz - vec3(0., go.w * s, 0.);
        vec4 a = modelViewMatrix * vec4(p, 1.);
        vec2 d = normalize((modelViewMatrix * vec4(v, 0.)).xy + 1e-5);
        float w = max(born.z, -a.z * .0011);
        a.xy += d * position.y * (w + .012 * length(v)) + vec2(-d.y, d.x) * position.x * w;
        at = position.xy; heat = (1. - t) * (1. - t) * (born.z / w);
        gl_Position = projectionMatrix * a;
      }`,
    fragmentShader: `
      varying vec2 at; varying float heat;
      void main() {
        float k = smoothstep(1., 0., length(at)) * heat;
        gl_FragColor = vec4(mix(vec3(1., .22, .03), vec3(1., .74, .36), heat) * 9. * k, k);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const o = new THREE.Mesh(g, m)
  o.frustumCulled = false
  return { object: o, tick: t => { m.uniforms.time.value = t }, dispose: () => { g.dispose(); m.dispose() } }
}
