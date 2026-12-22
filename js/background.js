/* Фон на GLSL. Всё движение повторяется каждые 30 секунд, как в оригинале. */
const VERTEX = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;

const FRAGMENT = `
precision highp float;
uniform vec2 res;      // размер холста
uniform vec3 ring;     // центр и радиус кольца
uniform float phase;   // 0..1 за 30 секунд

const float TAU = 6.2831853;

float hash(vec2 p){
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1,0)), f.x),
             mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y);
}
float fbm(vec2 p){
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + 17.1; a *= 0.5; }
  return v;
}
// слой снега: cells - густота, fall - число клеток за период
float snow(vec2 p, float cells, float fall, float size, float seed){
  vec2 q = p * cells;
  q.y -= phase * fall;
  q.x += 0.35 * sin(q.y * 0.7 + seed);
  vec2 id = floor(q), f = fract(q) - 0.5;
  id.y = mod(id.y, fall);
  float h = hash(id + seed);
  vec2 off = vec2(hash(id + seed + 3.1), hash(id + seed + 7.7)) - 0.5;
  float d = length((f - off * 0.6) * vec2(1.0, 0.8));
  return smoothstep(size, size * 0.35, d) * step(0.62, h) * (0.4 + 0.6 * hash(id + seed + 1.3));
}
float band(float d, float at, float width){ float x = (d - at) / width; return exp(-x * x); }

void main(){
  vec2 px = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y);
  vec2 p = (px - ring.xy) / ring.z;           // радиус кольца = 1
  float d = length(p), a = atan(p.y, p.x);
  vec2 drift = 0.35 * vec2(cos(phase * TAU), sin(phase * TAU));

  // морозное небо внутри кольца
  float cloud = fbm(p * 1.7 + drift + fbm(p * 2.3 - drift));
  vec3 inner = mix(vec3(0.50,0.51,0.66), vec3(0.79,0.81,0.96), smoothstep(0.28, 0.74, cloud));
  vec2 dir = p / max(d, 0.001);   // направление без шва на окружности
  float frost = fbm(dir * 7.0 + fbm(p * 3.0) * 3.0 + d * 1.6 - drift.x);
  inner += vec3(0.14,0.15,0.17) * smoothstep(0.52, 0.8, frost) * smoothstep(0.15, 0.85, d);

  // бирюзово-зелёная оправа снаружи
  float side = smoothstep(-1.3, 1.3, p.x);
  vec3 outer = mix(vec3(0.34,0.63,0.56), vec3(0.28,0.66,0.80), side);
  float rays = fbm(dir * 9.0 + d * 0.5 + drift);
  outer = mix(outer, vec3(0.72,0.90,0.95), smoothstep(0.48, 0.85, rays) * 0.75);
  outer += vec3(-0.05,0.10,-0.06) * fbm(p * 2.0 + drift);

  vec3 col = mix(inner, outer, smoothstep(0.925, 0.955, d));

  // стеклянное кольцо
  float glass = smoothstep(0.93, 0.95, d) * smoothstep(1.075, 1.055, d);
  col = mix(col, mix(vec3(0.20,0.62,0.66), vec3(0.16,0.66,0.80), side), glass * 0.75);
  float glint = 0.65 + 0.35 * sin(a * 2.0 + phase * TAU);
  col += vec3(0.32,0.40,0.40) * glint * (band(d,0.937,0.006) + 0.7 * band(d,0.972,0.004)
                                        + band(d,1.058,0.007));
  col += vec3(0.10,0.28,0.30) * band(d, 1.13 + 0.015 * sin(a * 3.0), 0.012);
  col -= vec3(0.10,0.12,0.08) * band(d, 1.005, 0.014);

  vec2 s = (px - ring.xy) / ring.z;
  float flakes = snow(s, 7.0, 42.0, 0.08, 1.0) * 0.70
               + snow(s, 13.0, 52.0, 0.09, 11.0) * 0.55
               + snow(s, 24.0, 72.0, 0.13, 23.0) * 0.45;
  col = mix(col, vec3(0.97,0.98,1.0), clamp(flakes, 0.0, 1.0));

  gl_FragColor = vec4(col, 1.0);
}`;

export function startBackground(canvas) {
  const gl = canvas.getContext('webgl', { antialias: false });
  let ring = { x: 0, y: 0, r: 1 }, size = [1, 1], uniforms;
  if (!gl) { canvas.hidden = true; return { resize() {} }; }

  function setup() {
    const program = gl.createProgram();
    for (const [type, code] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, code);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { canvas.hidden = true; return; }
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    uniforms = Object.fromEntries(['res', 'ring', 'phase'].map((n) => [n, gl.getUniformLocation(program, n)]));
  }

  function apply() {
    // ограничиваем разрешение, чтобы телефон не грелся: фон мягкий
    const scale = Math.min(window.devicePixelRatio || 1, 1280 / Math.max(...size));
    canvas.width = Math.round(size[0] * scale);
    canvas.height = Math.round(size[1] * scale);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(uniforms.res, canvas.width, canvas.height);
    gl.uniform3f(uniforms.ring, ring.x * scale, ring.y * scale, ring.r * scale);
  }

  setup();
  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => { setup(); apply(); });

  let last = 0;
  requestAnimationFrame(function frame(time) {
    requestAnimationFrame(frame);
    if (time - last < 32) return; // 30 кадров/с
    last = time;
    gl.uniform1f(uniforms.phase, ((Date.now() / 1000) % 30) / 30);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  });

  return {
    resize(w, h, r) { size = [w, h]; ring = r; apply(); },
  };
}
