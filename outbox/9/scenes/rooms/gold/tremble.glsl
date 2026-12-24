uniform float uTime;
uniform vec3 uAxis;
uniform vec4 uVisitor;

vec3 tremble(vec3 p) {
  float deep = max(3.90 - p.y, 0.0);
  vec2 from = p.xz - uAxis.xz;
  float turn = atan(from.x, -from.y);
  vec2 out_ = normalize(from);
  vec2 along = vec2(-out_.y, out_.x);
  float near = 1.0 - smoothstep(0.8, 3.4, distance(p.xz, uVisitor.xz));
  float air = 0.0025 + 0.020 * near * uVisitor.w;
  float a = sin(uTime * 4.6 + turn * 41.0);
  float b = sin(uTime * 6.1 + turn * 67.0 + 1.7);
  p.xz += (out_ * a + along * b * 0.6) * air * deep;
  return p;
}
