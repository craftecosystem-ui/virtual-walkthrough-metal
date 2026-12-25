import { open, program, V, times } from './gl.js';
const canvas = document.createElement('canvas');
const gl = open(canvas);
const FULL = 'out vec2 q;void main(){q=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(q*2.-1.,0.,1.);}';
const DIR = `in vec2 q;uniform int face;out vec4 o;const float PI=3.14159265;
vec3 dir(vec2 k){float s=k.x*2.-1.,t=k.y*2.-1.;
if(face==0)return vec3(1.,-t,-s);if(face==1)return vec3(-1.,-t,s);if(face==2)return vec3(s,1.,t);if(face==3)return vec3(s,-1.,-t);if(face==4)return vec3(s,-t,1.);return vec3(-s,-t,-1.);}
`;
const FLAT = DIR + `uniform sampler2D src;uniform float size;uniform int ss;
void main(){vec4 a=vec4(0.);float n=float(ss);
for(int i=0;i<ss;i++)for(int j=0;j<ss;j++){vec2 k=(floor(q*size)+(vec2(float(i),float(j))+.5)/n)/size;vec3 d=normalize(dir(k));
vec2 e=vec2(atan(d.x,-d.z)/(2.*PI)+.5,asin(clamp(d.y,-1.,1.))/PI+.5);a+=textureLod(src,e,0.);}
o=a/(n*n);}`;
const LOBE = DIR + `uniform samplerCube src;uniform float alpha,size;uniform int soft;
float rad(uint b){b=(b<<16u)|(b>>16u);b=((b&0x55555555u)<<1u)|((b&0xAAAAAAAAu)>>1u);b=((b&0x33333333u)<<2u)|((b&0xCCCCCCCCu)>>2u);b=((b&0x0F0F0F0Fu)<<4u)|((b&0xF0F0F0F0u)>>4u);b=((b&0x00FF00FFu)<<8u)|((b&0xFF00FF00u)>>8u);return float(b)*2.3283064365386963e-10;}
void main(){vec3 n=normalize(dir(q)),x=normalize(cross(abs(n.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.),n)),y=cross(n,x);
vec3 s=vec3(0.);float w=0.;const int NS=1536;float a2=alpha*alpha;
for(int i=0;i<NS;i++){float u=(float(i)+.5)/float(NS),f=6.2831853*rad(uint(i));
float c2=soft>0?1./(1.-a2*log(1.-u)):(1.-u)/(1.+(a2-1.)*u),c=sqrt(c2),k=sqrt(max(1.-c2,0.));
vec3 h=normalize(x*(k*cos(f))+y*(k*sin(f))+n*c),l=2.*dot(n,h)*h-n;float nl=dot(n,l);
if(nl>0.){float d=c2*(a2-1.)+1.,pdf=soft>0?exp(-(1.-c2)/(c2*a2))/(PI*a2*c2*c2)*.25:a2/(PI*d*d)*.25;float lod=max(.5*log2(1./(float(NS)*pdf)/(4.*PI/(6.*size*size)))+.5,0.);
s+=min(textureLod(src,l,lod).rgb,vec3(2e4))*nl;w+=nl;}}
o=vec4(s/w,1.);}`;

const flat = program(FULL, FLAT), lobe = program(FULL, LOBE);
const vao = gl.createVertexArray();
const f32 = new Float32Array(1), i32 = new Int32Array(f32.buffer);
function pack9(r, g, b) {
  const m = Math.max(r, g, b, 0);
  if (!(m > 1e-9)) return 0;
  r = Math.min(Math.max(r, 0), 65408); g = Math.min(Math.max(g, 0), 65408); b = Math.min(Math.max(b, 0), 65408);
  f32[0] = Math.min(m, 65408);
  let e = Math.max(-16, ((i32[0] >> 23) & 255) - 127) + 16, d = 2 ** (e - 24);
  if (Math.floor(Math.min(m, 65408) / d + .5) === 512) { d *= 2; e++; }
  return ((e << 27) | (Math.floor(b / d + .5) << 18) | (Math.floor(g / d + .5) << 9) | Math.floor(r / d + .5)) >>> 0;
}
const save = (name, data) => fetch('/save/' + name, { method: 'POST', body: data }).then((r) => { if (!r.ok) throw new Error('save ' + name); });

async function source(name, w, h) {
  const buf = await (await fetch('/data/raw/' + name)).arrayBuffer();
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.HALF_FLOAT, new Uint16Array(buf));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}

const fb = gl.createFramebuffer();
export async function capture(c) {
  const { name, w, h, size, farSize } = c;
  const src = await source(name + '.f16', w, h), levels = 7;
  const cube = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_CUBE_MAP, cube);
  const all = Math.log2(size) + 1;
  gl.texStorage2D(gl.TEXTURE_CUBE_MAP, all, gl.RGBA16F, size, size);
  gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.bindVertexArray(vao);
  gl.disable(gl.DEPTH_TEST);
  const parts = [];
  const read = (s) => {
    const a = new Float32Array(s * s * 4), o = new Uint32Array(s * s);
    gl.readPixels(0, 0, s, s, gl.RGBA, gl.FLOAT, a);
    for (let i = 0; i < o.length; i++) o[i] = pack9(a[i * 4], a[i * 4 + 1], a[i * 4 + 2]);
    parts.push(o);
  };
  for (let f = 0; f < 6; f++) {
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + f, cube, 0);
    gl.viewport(0, 0, size, size);
    flat.use().set({ src, face: f, size, ss: 4 });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    read(size);
  }
  gl.bindTexture(gl.TEXTURE_CUBE_MAP, cube);
  gl.generateMipmap(gl.TEXTURE_CUBE_MAP);
  const tmp = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tmp);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, size / 2, size / 2);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tmp, 0);
  for (let l = 1; l < levels; l++) {
    const s = size >> l;
    for (let f = 0; f < 6; f++) {
      gl.viewport(0, 0, s, s);
      lobe.use().set({ src: cube, face: f, size, soft: 0, alpha: .008 * 2.4 ** (l - 1) });
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      read(s);
    }
  }
  for (let l = 0; l < 5; l++) for (let f = 0; f < 6; f++) {
    gl.viewport(0, 0, 128 >> l, 128 >> l);
    lobe.use().set({ src: cube, face: f, size, soft: 1, alpha: .008 * 2.4 ** (l + 1) });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    read(128 >> l);
  }
  const far = await source(name + '.far.f16', c.farW ?? 2048, (c.farW ?? 2048) / 2), fine = (c.farW ?? 2048) > 2048;
  gl.bindTexture(gl.TEXTURE_2D, far);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, fine ? gl.LINEAR : gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, fine ? gl.LINEAR : gl.NEAREST);
  const t2 = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t2);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, farSize, farSize);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t2, 0);
  gl.viewport(0, 0, farSize, farSize);
  for (let f = 0; f < 6; f++) {
    flat.use().set({ src: far, face: f, size: farSize, ss: fine ? 3 : 1 });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const a = new Float32Array(farSize * farSize * 4), o = new Float16Array(farSize * farSize);
    gl.readPixels(0, 0, farSize, farSize, gl.RGBA, gl.FLOAT, a);
    for (let i = 0; i < o.length; i++) o[i] = a[i * 4];
    parts.push(o);
  }
  for (const t of [src, cube, tmp, far, t2]) gl.deleteTexture(t);
  await save(`cap-${name}.bin`, new Blob(parts));
  return gl.getError();
}

const DEEPV = 'in vec3 P;uniform mat4 VP;void main(){gl_Position=VP*vec4(P,1.);}', DEEP = 'out vec4 o;void main(){o=vec4(1.);}';
const deep = program(DEEPV, DEEP);
const SEEN = `in vec2 q;uniform sampler2D pos,nor;uniform sampler2DShadow deepT;uniform mat4 VP;uniform vec3 d;uniform float bias;uniform int part;
layout(location=0) out vec4 a;layout(location=1) out vec4 b;layout(location=2) out vec4 c;
void main(){ivec2 i=ivec2(gl_FragCoord.xy);vec4 p=texelFetch(pos,i,0);if(p.w<.5)discard;vec3 n=texelFetch(nor,i,0).xyz;
vec4 k=VP*vec4(p.xyz+n*bias,1.);vec3 s=k.xyz/k.w*.5+.5;float v=texture(deepT,vec3(s.xy,s.z-bias*.12));
n=normalize(n);float f=dot(n,d);if(f<=0.)discard;vec3 m=d-2.*f*n;
a=v*vec4(.564190,.488603*(d.y+m.y),.488603*(d.z+m.z),.488603*(d.x+m.x));
b=v*vec4(1.092548*(d.x*d.y+m.x*m.y),1.092548*(d.y*d.z+m.y*m.z),.315392*(3.*(d.z*d.z+m.z*m.z)-2.),1.092548*(d.x*d.z+m.x*m.z));
c=vec4(v*.546274*(d.x*d.x-d.y*d.y+m.x*m.x-m.y*m.y),2.,0.,1.);}`;
const seen = program(FULL, SEEN);
const SHADE = `in vec2 q;uniform sampler2D pos,nor;uniform sampler2DShadow deepT;uniform mat4 VP;uniform float bias;out vec4 o;
void main(){ivec2 i=ivec2(gl_FragCoord.xy);vec4 p=texelFetch(pos,i,0);if(p.w<.5)discard;vec3 n=normalize(texelFetch(nor,i,0).xyz);
vec4 k=VP*vec4(p.xyz+n*bias,1.);vec3 s=k.xyz/k.w*.5+.5;float v=0.;vec2 e=1./vec2(textureSize(deepT,0));
for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)v+=texture(deepT,vec3(s.xy+vec2(float(x),float(y))*e*.8,s.z-2e-5));o=vec4(v/9.);}`;
const shade = program(FULL, SHADE);
const UVV = 'in vec3 P,N;in vec2 T;out vec3 p,n;void main(){p=P;n=N;gl_Position=vec4(T*2.-1.,0.,1.);}', UVF = 'in vec3 p,n;layout(location=0) out vec4 a;layout(location=1) out vec4 b;void main(){a=vec4(p,1.);b=vec4(normalize(n),1.);}';
const uvp = program(UVV, UVF);

function tex(w, h, kind, filter = gl.NEAREST, data = null, fmt = gl.RGBA, type = gl.FLOAT) {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texStorage2D(gl.TEXTURE_2D, 1, kind, w, h);
  if (data) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, fmt, type, data);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  return t;
}
const look = (from, to, up) => {
  const z = V.norm(V.sub(from, to)), x = V.norm(V.cross(Math.abs(z[1]) > .95 ? [1, 0, 0] : up, z)), y = V.cross(z, x);
  return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -V.dot(x, from), -V.dot(y, from), -V.dot(z, from), 1];
};

export async function work(c) {
  const { key, spots, size, deepSize = 2048, dirs = 640 } = c;
  const meta = await (await fetch(`/data/work-${key}.json`)).json(), bin = await (await fetch(`/data/work-${key}.bin`)).arrayBuffer();
  const parts = meta.map((m) => {
    const g = (k, T) => new T(bin, m.at[k][0], m.at[k][1]);
    const P = g('P', Float32Array), N = g('N', Float32Array), T = g('T', Float32Array), I = g('I', Uint32Array);
    const va = gl.createVertexArray();
    gl.bindVertexArray(va);
    for (const [i, a, n] of [[0, P, 3], [1, N, 3], [3, T, 2]]) { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 0, 0); }
    const e = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { P, N, va, count: I.length, n: P.length / 3 };
  });
  const low = [1e9, 1e9, 1e9], high = [-1e9, -1e9, -1e9];
  for (const p of parts) for (let i = 0; i < p.P.length; i++) { low[i % 3] = Math.min(low[i % 3], p.P[i]); high[i % 3] = Math.max(high[i % 3], p.P[i]); }
  const mid = V.mul(V.add(low, high), .5), R = V.len(V.sub(high, low)) / 2 * 1.02;
  const slab = gl.createVertexArray();
  gl.bindVertexArray(slab);
  { const s = R * 1.2, b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-s, -.001, -s, s, -.001, -s, s, -.001, s, -s, -.001, -s, s, -.001, s, -s, -.001, s]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); }
  gl.bindVertexArray(null);
  const D = deepSize, dt = gl.createTexture(), df = gl.createFramebuffer();
  gl.bindTexture(gl.TEXTURE_2D, dt);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT32F, D, D);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.bindFramebuffer(gl.FRAMEBUFFER, df);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, dt, 0);
  const depth = (VP, ground = true) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, df);
    gl.viewport(0, 0, D, D);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    deep.use().set({ VP });
    for (const p of parts) { gl.bindVertexArray(p.va); gl.drawElements(gl.TRIANGLES, p.count, gl.UNSIGNED_INT, 0); }
    if (ground) { gl.bindVertexArray(slab); gl.drawArrays(gl.TRIANGLES, 0, 6); }
    gl.disable(gl.DEPTH_TEST);
  };
  const out = [];
  for (const [pi, p] of parts.entries()) {
    const W = 1024, H = Math.ceil(p.n / W), A = new Float32Array(W * H * 4), B = new Float32Array(W * H * 4);
    for (let i = 0; i < p.n; i++) { A.set([p.P[i * 3], p.P[i * 3 + 1], p.P[i * 3 + 2], 1], i * 4); B.set([p.N[i * 3], p.N[i * 3 + 1], p.N[i * 3 + 2], 0], i * 4); }
    const pos = tex(W, H, gl.RGBA32F, gl.NEAREST, A), nor = tex(W, H, gl.RGBA32F, gl.NEAREST, B);
    const ts = [0, 1, 2].map(() => tex(W, H, gl.RGBA32F)), f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    ts.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0));
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1, gl.COLOR_ATTACHMENT2]);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    for (let i = 0; i < dirs; i++) {
      const y = 1 - 2 * (i + .5) / dirs, r = Math.sqrt(1 - y * y), a = i * 2.399963, d = [r * Math.cos(a), y, r * Math.sin(a)];
      const VP = times([1 / R, 0, 0, 0, 0, 1 / R, 0, 0, 0, 0, -1 / R, 0, 0, 0, 0, 1], look(V.add(mid, d), mid, [0, 1, 0]).map((v, k) => k === 14 ? v + 1 : v));
      depth(VP);
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.viewport(0, 0, W, H);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      gl.bindVertexArray(vao);
      seen.use().set({ pos, nor, deepT: dt, VP, d, bias: R * 2 / D * 2.2 });
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.disable(gl.BLEND);
    }
    const res = ts.map((t, i) => { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.readBuffer(gl.COLOR_ATTACHMENT0 + i); const a = new Float32Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.FLOAT, a); return a; });
    const o = new Float16Array(p.n * 12);
    let ao = 0;
    for (let i = 0; i < p.n; i++) { const k = 4 * Math.PI / Math.max(res[2][i * 4 + 1], 1); for (let j = 0; j < 4; j++) { o[i * 12 + j] = res[0][i * 4 + j] * k; o[i * 12 + 4 + j] = res[1][i * 4 + j] * k; } o[i * 12 + 8] = res[2][i * 4] * k; ao += o[i * 12]; }
    await save(`see-${key}-${pi}.f16`, new Blob([o]));
    out.push(+(ao / p.n / 3.5449).toFixed(3));
    const S = size, a2 = tex(S, S, gl.RGBA32F), b2 = tex(S, S, gl.RGBA32F), g = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, g);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, a2, 0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, b2, 0);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    gl.viewport(0, 0, S, S); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    uvp.use(); gl.bindVertexArray(p.va); gl.drawElements(gl.TRIANGLES, p.count, gl.UNSIGNED_INT, 0);
    const st = tex(S, S, gl.R16F), h = gl.createFramebuffer(), masks = [];
    for (const s of spots) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, h);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, st, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      const many = 16, dist = V.len(V.sub(s, mid)), z = V.norm(V.sub(s, mid)), x = V.norm(V.cross([0, 1, 0], z)), y = V.cross(z, x);
      for (let i = 0; i < many; i++) {
        const q = .035 * Math.sqrt((i + .5) / many), a = i * 2.399963, from = V.add(s, V.add(V.mul(x, q * Math.cos(a)), V.mul(y, q * Math.sin(a))));
        const n0 = dist - R * 1.3, f0 = dist + R * 1.3, sc = dist / (R * 1.05);
        const VP = times([sc, 0, 0, 0, 0, sc, 0, 0, 0, 0, (f0 + n0) / (n0 - f0), -1, 0, 0, 2 * f0 * n0 / (n0 - f0), 0], look(from, mid, [0, 1, 0]));
        depth(VP);
        gl.bindFramebuffer(gl.FRAMEBUFFER, h);
        gl.viewport(0, 0, S, S);
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
        gl.bindVertexArray(vao);
        shade.use().set({ pos: a2, nor: b2, deepT: dt, VP, bias: R * 2 / D * 1.6 });
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.disable(gl.BLEND);
      }
      const a = new Float32Array(S * S * 4);
      gl.readPixels(0, 0, S, S, gl.RGBA, gl.FLOAT, a);
      const m = new Float32Array(S * S);
      for (let i = 0; i < m.length; i++) m[i] = a[i * 4] / many;
      masks.push(m);
    }
    const cov = new Float32Array(S * S * 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, g); gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.readPixels(0, 0, S, S, gl.RGBA, gl.FLOAT, cov);
    const has = new Uint8Array(S * S);
    for (let i = 0; i < has.length; i++) has[i] = cov[i * 4 + 3] > .5 ? 1 : 0;
    for (let round = 0; round < 6; round++) {
      const add = [];
      for (let yy = 0; yy < S; yy++) for (let xx = 0; xx < S; xx++) {
        const i = yy * S + xx;
        if (has[i]) continue;
        let n = 0; const sum = masks.map(() => 0);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = xx + dx, Y = yy + dy; if (X < 0 || Y < 0 || X >= S || Y >= S) continue; const j = Y * S + X; if (has[j]) { n++; masks.forEach((m, q) => { sum[q] += m[j]; }); } }
        if (n) add.push([i, sum.map((v) => v / n)]);
      }
      for (const [i, v] of add) { has[i] = 1; masks.forEach((m, q) => { m[i] = v[q]; }); }
    }
    for (let q = 0; q < masks.length; q += 4) {
      const o8 = new Uint8Array(S * S * 4);
      for (let i = 0; i < S * S; i++) for (let j = 0; j < 4; j++) o8[i * 4 + j] = Math.min(255, Math.round((masks[q + j]?.[i] ?? 1) * 255));
      await save(`vis-${key}-${pi}-${q / 4}.${S}.raw`, new Blob([o8]));
    }
    for (const t of [pos, nor, ...ts, a2, b2, st]) gl.deleteTexture(t);
  }
  gl.deleteTexture(dt);
  return { key, open: out, error: gl.getError() };
}
window.bake = { capture, work, ready: true };
