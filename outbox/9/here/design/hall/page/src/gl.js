export let gl, aniso;

export function open(canvas) {
  gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
  if (!gl) throw new Error('no WebGL2');
  for (const e of ['EXT_color_buffer_float', 'OES_texture_float_linear', 'EXT_float_blend']) gl.getExtension(e);
  aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.pixelStorei(gl.PACK_ALIGNMENT, 1);
  return gl;
}

export function program(vs, fs, defs = {}) {
  const head = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;precision highp samplerCube;precision highp sampler3D;precision highp sampler2DShadow;\n' + Object.entries(defs).map(([k, v]) => `#define ${k} ${v}\n`).join('');
  const p = gl.createProgram();
  const make = (kind, src) => { const s = gl.createShader(kind); gl.shaderSource(s, head + src); gl.compileShader(s); gl.attachShader(p, s); return s; };
  const a = make(gl.VERTEX_SHADER, vs), b = make(gl.FRAGMENT_SHADER, fs);
  ['P', 'N', 'U', 'T', 'E', 'Q'].forEach((n, i) => gl.bindAttribLocation(p, i, n));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    const log = gl.getShaderInfoLog(a) || gl.getShaderInfoLog(b) || gl.getProgramInfoLog(p);
    const line = +(/ERROR: 0:(\d+)/.exec(log)?.[1] ?? 0), src = (head + (gl.getShaderInfoLog(a) ? vs : fs)).split('\n');
    throw new Error('shader ' + JSON.stringify(defs) + '\n' + log + '\n' + src.slice(Math.max(0, line - 3), line + 2).join('\n'));
  }
  const u = {}, units = {};
  let n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS), t = 0;
  gl.useProgram(p);
  for (let i = 0; i < n; i++) {
    const q = gl.getActiveUniform(p, i), name = q.name.replace('[0]', ''), at = gl.getUniformLocation(p, q.name);
    if ([gl.SAMPLER_2D, gl.SAMPLER_CUBE, gl.SAMPLER_3D, gl.SAMPLER_2D_SHADOW].includes(q.type)) {
      units[name] = [t, q.type === gl.SAMPLER_CUBE ? gl.TEXTURE_CUBE_MAP : q.type === gl.SAMPLER_3D ? gl.TEXTURE_3D : gl.TEXTURE_2D];
      gl.uniform1i(at, t++);
    } else u[name] = [at, q.type, q.size];
  }
  const set = (vals) => {
    for (const k in vals) {
      const v = vals[k];
      if (units[k]) { gl.activeTexture(gl.TEXTURE0 + units[k][0]); gl.bindTexture(units[k][1], v); continue; }
      const q = u[k];
      if (!q) continue;
      if (q[1] === gl.FLOAT) v.length ? gl.uniform1fv(q[0], v) : gl.uniform1f(q[0], v);
      else if (q[1] === gl.FLOAT_VEC2) gl.uniform2fv(q[0], v);
      else if (q[1] === gl.FLOAT_VEC3) gl.uniform3fv(q[0], v);
      else if (q[1] === gl.FLOAT_VEC4) gl.uniform4fv(q[0], v);
      else if (q[1] === gl.INT || q[1] === gl.BOOL) gl.uniform1i(q[0], v);
      else if (q[1] === gl.FLOAT_MAT4) gl.uniformMatrix4fv(q[0], false, v);
      else if (q[1] === gl.FLOAT_MAT3) gl.uniformMatrix3fv(q[0], false, v);
    }
  };
  return { p, u, units, use() { gl.useProgram(p); return this; }, set(v) { set(v); return this; } };
}

export function geometry(part, bin) {
  const T = { float32: Float32Array, uint32: Uint32Array };
  const view = (k) => new T[part.at[k][2]](bin, part.at[k][0], part.at[k][1]);
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const n = part.at.P[1] / 3;
  ['P', 'N', 'U', 'T', 'E'].forEach((k, i) => {
    if (!part.at[k]) return;
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, view(k), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, part.at[k][1] / n, gl.FLOAT, false, 0, 0);
  });
  const e = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e);
  const I = view('I');
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  return { vao, count: I.length, n };
}

export function instances(g, data) {
  gl.bindVertexArray(g.vao);
  const b = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, b);
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(5);
  gl.vertexAttribPointer(5, 4, gl.FLOAT, false, 0, 0);
  gl.vertexAttribDivisor(5, 1);
  gl.bindVertexArray(null);
  g.many = data.length / 4;
  return g;
}

const par = (t, o) => {
  gl.texParameteri(t, gl.TEXTURE_MIN_FILTER, o.min ?? gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(t, gl.TEXTURE_MAG_FILTER, o.mag ?? gl.LINEAR);
  gl.texParameteri(t, gl.TEXTURE_WRAP_S, o.wrap ?? gl.REPEAT);
  gl.texParameteri(t, gl.TEXTURE_WRAP_T, o.wrapT ?? o.wrap ?? gl.REPEAT);
  if (o.aniso && aniso) gl.texParameterf(t, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(o.aniso, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
};

export function picture(im, o = {}) {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, !!o.flip);
  const w = im.width, h = im.height;
  gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(w, h))) + 1, o.srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, w, h);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, im);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.generateMipmap(gl.TEXTURE_2D);
  par(gl.TEXTURE_2D, o);
  return t;
}

export function halfLevels(buf, dims, o = {}) {
  const t = gl.createTexture(), a = new Uint16Array(buf);
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texStorage2D(gl.TEXTURE_2D, dims.length, gl.RGBA16F, dims[0][1], dims[0][0]);
  let at = 0;
  dims.forEach(([h, w], i) => { gl.texSubImage2D(gl.TEXTURE_2D, i, 0, 0, w, h, gl.RGBA, gl.HALF_FLOAT, a.subarray(at, at + w * h * 4)); at += w * h * 4; });
  par(gl.TEXTURE_2D, o);
  return t;
}

export function half(buf, w, h, o = {}) {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texStorage2D(gl.TEXTURE_2D, o.mips ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, gl.RGBA16F, w, h);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.HALF_FLOAT, new Uint16Array(buf));
  if (o.mips) gl.generateMipmap(gl.TEXTURE_2D);
  par(gl.TEXTURE_2D, { min: o.mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR, wrap: gl.CLAMP_TO_EDGE, ...o });
  return t;
}

export function target(w, h, o = {}) {
  const f = gl.createFramebuffer(), t = gl.createTexture(), kind = o.kind ?? gl.RGBA16F;
  gl.bindTexture(gl.TEXTURE_2D, t);
  const levels = o.mips ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1;
  gl.texStorage2D(gl.TEXTURE_2D, levels, kind, w, h);
  par(gl.TEXTURE_2D, { min: o.mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR, wrap: gl.CLAMP_TO_EDGE });
  gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
  let ms = null, rb = null;
  const db = gl.createRenderbuffer();
  gl.bindRenderbuffer(gl.RENDERBUFFER, db);
  if (o.samples) {
    ms = gl.createFramebuffer();
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, o.samples, gl.DEPTH_COMPONENT32F, w, h);
    rb = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, o.samples, kind, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, ms);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rb);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, db);
  } else if (o.depth) {
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT32F, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, db);
  }
  const s = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
  if (s !== gl.FRAMEBUFFER_COMPLETE) throw new Error('target ' + s.toString(16));
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return {
    w, h, f, t, ms,
    bind() { gl.bindFramebuffer(gl.FRAMEBUFFER, ms ?? f); gl.viewport(0, 0, w, h); },
    done() {
      if (ms) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, f); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); }
      if (o.mips) { gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); }
    },
    free() { gl.deleteFramebuffer(f); if (ms) gl.deleteFramebuffer(ms); gl.deleteTexture(t); gl.deleteRenderbuffer(db); if (rb) gl.deleteRenderbuffer(rb); },
  };
}

export const V = {
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: (a) => Math.hypot(...a), norm: (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
};

export function view(eye, at, up = [0, 1, 0]) {
  const z = V.norm(V.sub(eye, at)), x = V.norm(V.cross(up, z)), y = V.cross(z, x);
  return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -V.dot(x, eye), -V.dot(y, eye), -V.dot(z, eye), 1];
}
export function lens(fov, aspect, near, far) {
  const f = 1 / Math.tan(fov * Math.PI / 360);
  return [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0];
}
export function times(a, b) {
  const o = new Array(16).fill(0);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return o;
}
