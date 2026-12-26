// Graphics-card layer (PixiJS / WebGL). Draws the ground, the canvas-drawn world on top of it,
// the soft darkness and lamplight, and additive glows. The 2D canvas above it keeps the HUD-in-world.
import { Application, Container, Sprite, Texture, Mesh, MeshGeometry, Shader, UniformGroup, Matrix, Filter, Rectangle } from 'pixi.js';
import { AdvancedBloomFilter } from 'pixi-filters';
import { N } from './map';
import { Surface, LIFT } from './surface';
import { makeRockWall, ROCK_W, ROCK_STRIP, ROCK_MAT, ROCK_SHADES } from './art/rockwall';
import { SETTINGS } from './menu';

/** Vertex positions in tile space, each pushed up the SCREEN by its height h (levels). The meshes are turned with the view, so "up the
 *  screen" is the direction (-1,-1) turned back by the view's angle (co, si): lifting h levels slides a vertex LIFT/32*h tiles that way. */
function lift(vx: Float32Array, vy: Float32Array, vh: Float32Array, co: number, si: number) {
  const n = vx.length, pos = new Float32Array(n * 2), k = LIFT / 32, lx = -(co + si), ly = -(co - si);
  for (let i = 0; i < n; i++) { const h = vh[i] * k; pos[i * 2] = vx[i] + lx * h; pos[i * 2 + 1] = vy[i] + ly * h; }
  return pos;
}
/** which winding the ground mesh's front faces have on screen (the turned-over, hidden ones get culled) */
const CW_FRONT = true;
/** which way round the cliff wall quads are wound (set so a wall is seen from its open side and culled from behind) */
const WALL_FLIP = false;
const VERT = `
in vec2 aPosition; in vec2 aUV; out vec2 vUV;
uniform mat3 uProjectionMatrix; uniform mat3 uWorldTransformMatrix; uniform mat3 uTransformMatrix;
void main() { mat3 mvp = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix; gl_Position = vec4((mvp * vec3(aPosition, 1.0)).xy, 0.0, 1.0); vUV = aUV; }`;

const FRAG = `
precision highp float;
in vec2 vUV; out vec4 finalColor;
uniform sampler2D uDark; uniform sampler2D uGlow; uniform float uTime; uniform float uN; uniform vec3 uAmb; uniform float uLift; uniform float uDeep; uniform float uInk;
vec4 cubic(float v) { vec4 n = vec4(1.0, 2.0, 3.0, 4.0) - v; vec4 s = n * n * n; float x = s.x; float y = s.y - 4.0 * s.x; float z = s.z - 4.0 * s.y + 6.0 * s.x; return vec4(x, y, z, 6.0 - x - y - z) * (1.0 / 6.0); }
// smooth B-spline sampling: the light field is stored per tile; this turns it into round, soft pools
vec4 bicubic(sampler2D t, vec2 uv) {
  vec2 tc = uv * uN - 0.5; vec2 f = fract(tc); tc -= f;
  vec4 xc = cubic(f.x), yc = cubic(f.y);
  vec4 c = tc.xxyy + vec2(-0.5, 1.5).xyxy; vec4 s = vec4(xc.xz + xc.yw, yc.xz + yc.yw);
  vec4 o = (c + vec4(xc.yw, yc.yw) / s) / uN;
  vec4 s0 = texture(t, o.xz), s1 = texture(t, o.yz), s2 = texture(t, o.xw), s3 = texture(t, o.yw);
  float sx = s.x / (s.x + s.y), sy = s.z / (s.z + s.w);
  return mix(mix(s3, s2, sx), mix(s1, s0, sx), sy);
}
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + 17.0; a *= 0.5; } return v; }
void main() {
  vec2 tile = vUV * uN;
  // the edge of the light breathes: warp the lookup a little with slow noise
  vec2 warp = vec2(fbm(tile * 0.4 + uTime * 0.06), fbm(tile * 0.4 + vec2(5.2, 1.3) - uTime * 0.05)) - 0.5;
  vec2 uv = vUV + warp * 0.7 / uN;
  vec4 d = bicubic(uDark, uv), g = bicubic(uGlow, uv);
  float a = clamp(d.a, 0.0, 1.0);
  vec3 col = d.rgb / max(a, 0.001);
  // deepen the dark and brighten the lit ground, so light pools read clearly against near-black
  float a2 = mix(a, smoothstep(0.04, 0.92, a), 0.65);
  // slow drifting mist in the dark
  float mist = fbm(tile * 0.16 + vec2(uTime * 0.035, -uTime * 0.025));
  float fogAmt = smoothstep(0.5, 0.95, a2);
  col = mix(col, vec3(0.085, 0.085, 0.13), mist * mist * fogAmt * 0.55);
  vec3 glow = g.rgb * 1.15;
  if (uInk > 0.5) {
    // Ink & Ember: where the light runs out the ground is scribbled over with wobbly ink hatching,
    // single strokes at the edge of the light, cross-hatching further in, solid dark beyond
    vec2 hp = tile * 2.6 + (vec2(fbm(tile * 1.7), fbm(tile * 1.7 + 9.1)) - 0.5) * 1.1;
    float u1 = hp.x + hp.y * 0.45, u2 = hp.x * 0.45 - hp.y + 0.3;
    float l1 = smoothstep(0.72, 0.9, abs(fract(u1) - 0.5) * 2.0) * step(0.42, noise(vec2(floor(u1) * 7.3, (hp.x - hp.y * 2.0) * 0.9)));
    float l2 = smoothstep(0.76, 0.92, abs(fract(u2) - 0.5) * 2.0) * step(0.5, noise(vec2(floor(u2) * 5.1, (hp.y + hp.x * 2.0) * 0.9)));
    float ink = max(l1 * smoothstep(0.12, 0.45, a), l2 * smoothstep(0.38, 0.7, a));
    float a3 = a2 + (1.0 - a2) * ink * 0.7;
    finalColor = vec4(col * a2 + vec3(0.05, 0.04, 0.03) * (a3 - a2) + glow, a3);
    return;
  }
  finalColor = vec4(col * a2 + glow, a2);
}`;

const NOISE = `
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }`;

// water: moving ripples, lamplight reflected and broken up by the waves, a few sparkles; drawn additively under the world
const WATER = `
precision highp float;
in vec2 vUV; out vec4 finalColor;
uniform sampler2D uMask; uniform sampler2D uGlow; uniform sampler2D uDark; uniform float uTime; uniform float uN;
${NOISE}
void main() {
  float m = texture(uMask, vUV).r; if (m < 0.02) discard;
  vec2 p = vUV * uN;
  float lit = 1.0 - texture(uDark, vUV).a;
  float w1 = sin(p.x * 2.1 + p.y * 1.3 + uTime * 1.6 + 2.0 * noise(p * 0.7 + uTime * 0.2));
  float w2 = sin(-p.x * 1.4 + p.y * 2.6 - uTime * 1.1 + 2.0 * noise(p * 0.9 - uTime * 0.15));
  float rip = (w1 + w2) * 0.25 + 0.5;
  vec3 refl = texture(uGlow, vUV + vec2((rip - 0.5) * 0.6, (rip - 0.5) * 1.6) / uN).rgb;
  float spark = pow(noise(p * 3.0 + vec2(uTime * 0.7, -uTime * 0.5)), 7.0);
  vec3 col = refl * (0.15 + 0.75 * rip) * rip + vec3(0.45, 0.6, 0.7) * spark * lit * 0.9 + vec3(0.03, 0.06, 0.09) * rip * lit;
  finalColor = vec4(col * m, 0.0);
}`;

// rolling fog banks in world space; lamplight glows inside them
const FOG = `
precision highp float;
in vec2 vUV; out vec4 finalColor;
uniform sampler2D uGlow; uniform sampler2D uDark; uniform float uTime; uniform float uN; uniform float uFog;
${NOISE}
float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + 17.0; a *= 0.5; } return v; }
void main() {
  vec2 p = vUV * uN;
  vec2 q = vec2(fbm(p * 0.07 + vec2(uTime * 0.03, uTime * 0.012)), fbm(p * 0.07 + vec2(4.1, 2.3) - uTime * 0.02));
  float n = fbm(p * 0.11 + q * 2.2 + vec2(uTime * 0.05, 0.0)), n2 = fbm(p * 0.35 - vec2(uTime * 0.09, uTime * 0.03));
  float d = smoothstep(0.38, 0.75, n * 0.75 + n2 * 0.35);
  vec3 lit = texture(uGlow, vUV).rgb; float dark = texture(uDark, vUV).a;
  vec3 col = vec3(0.3, 0.32, 0.4) * (0.45 + 0.55 * (1.0 - dark)) + lit * 1.1;
  float a = d * uFog * 0.8;
  finalColor = vec4(col * a, a);
}`;

const FILTER_VERT = `
in vec2 aPosition; out vec2 vTextureCoord;
uniform vec4 uInputSize; uniform vec4 uOutputFrame; uniform vec4 uOutputTexture;
void main() {
  vec2 position = aPosition * uOutputFrame.zw + uOutputFrame.xy;
  position.x = position.x * (2.0 / uOutputTexture.x) - 1.0;
  position.y = position.y * (2.0 * uOutputTexture.z / uOutputTexture.y) - uOutputTexture.z;
  gl_Position = vec4(position, 0.0, 1.0);
  vTextureCoord = aPosition * (uOutputFrame.zw * uInputSize.zw);
}`;
// colour grade: warm and rich in the light, cold, desaturated and grainy in the dark, soft vignette
const GRADE = `
precision highp float;
in vec2 vTextureCoord; out vec4 finalColor;
uniform sampler2D uTexture; uniform vec4 uInputSize; uniform vec4 uOutputFrame; uniform float uTime; uniform vec3 uTint; uniform float uWet; uniform float uInk;
void main() {
  vec4 c = texture(uTexture, vTextureCoord);
  c.rgb *= uTint; c.rgb = mix(c.rgb, c.rgb * vec3(0.8, 0.88, 1.02), uWet);
  vec2 suv = vTextureCoord * uInputSize.xy / uOutputFrame.zw;
  float l = dot(c.rgb, vec3(0.299, 0.587, 0.114));
  vec3 warm = mix(vec3(l), c.rgb, 1.18) * vec3(1.07, 1.0, 0.86);
  vec3 cold = mix(vec3(l), c.rgb, 0.5) * vec3(0.82, 0.92, 1.18);
  vec3 col = mix(cold, warm, smoothstep(0.06, 0.32, l));
  float gr = fract(sin(dot(floor(suv * uOutputFrame.zw) + fract(uTime * 7.0) * 113.0, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
  col += gr * 0.045 * (1.0 - smoothstep(0.0, 0.35, l));
  float v = smoothstep(1.2, 0.4, length((suv - 0.5) * vec2(1.25, 1.0)) * 1.35);
  col *= mix(0.8, 1.0, v);
  if (uInk > 0.5) { // paper: fixed fibre grain over everything, a touch warmer
    vec2 px = floor(suv * uOutputFrame.zw / 1.5);
    float f = fract(sin(dot(px, vec2(41.31, 289.17))) * 15731.743) * 0.6 + fract(sin(dot(floor(px / 3.0), vec2(12.99, 78.23))) * 43758.55) * 0.4;
    col *= 0.94 + 0.08 * f; col *= vec3(1.02, 1.0, 0.95);
  }
  finalColor = vec4(max(col, 0.0), c.a);
}`;

export class Gpu {
  app = new Application(); ready = false;
  world = document.createElement('canvas'); worldCtx = this.world.getContext('2d')!;
  ground!: Mesh<MeshGeometry, Shader> | Mesh; walls!: Mesh; worldSprite!: Sprite; dark!: Mesh<MeshGeometry, Shader>; glows = new Container();
  darkTex!: Texture; glowTex!: Texture; groundTex!: Texture; worldTex!: Texture;
  glowKinds: Record<string, Texture> = {}; pool: Sprite[] = []; used = 0;
  shadows = new Container(); shadowTex!: Texture; spool: Sprite[] = []; sused = 0;
  water!: Mesh<MeshGeometry, Shader>; maskTex!: Texture; grade!: Filter; fx = true;
  // world objects (trees, rocks, buildings, units) as sprites, in depth order
  objs = new Container(); opool: Sprite[] = []; oused = 0; texs = new WeakMap<HTMLCanvasElement, Texture>(); clips = new Map<string, Texture>();
  dyns = new Map<string, { cv: HTMLCanvasElement; ctx: CanvasRenderingContext2D; tex: Texture; hit: boolean }>();
  uni = new UniformGroup({ uTime: { value: 0, type: 'f32' }, uN: { value: N, type: 'f32' }, uAmb: { value: new Float32Array([0, 0, 0]), type: 'vec3<f32>' },
    uLift: { value: 0, type: 'f32' }, uDeep: { value: 0, type: 'f32' }, uFog: { value: 0, type: 'f32' }, uInk: { value: SETTINGS.style === 'ink' ? 1 : 0, type: 'f32' } });
  gradeU = new UniformGroup({ uTime: { value: 0, type: 'f32' }, uTint: { value: new Float32Array([1, 1, 1]), type: 'vec3<f32>' }, uWet: { value: 0, type: 'f32' }, uInk: { value: SETTINGS.style === 'ink' ? 1 : 0, type: 'f32' } });
  fog!: Mesh<MeshGeometry, Shader>; weather = new Container(); flashSp!: Sprite; dropTex!: Texture; ringTex!: Texture;
  drops: { sp: Sprite; x: number; y: number; s: number }[] = []; rings: { sp: Sprite; t: number }[] = []; ringAcc = 0;

  async init(surf: Surface, host: HTMLElement, groundCanvas: HTMLCanvasElement, dark: HTMLCanvasElement, glow: HTMLCanvasElement, glowSprites: Record<string, HTMLCanvasElement>, waterMask: HTMLCanvasElement) {
    await this.app.init({ preference: 'webgl', background: '#05050c', antialias: false, resizeTo: window, autoStart: false });
    // with no WebGL, Pixi quietly falls back to its own canvas renderer, which can't draw the terrain meshes (black map): refuse it so the game uses its flat canvas map and warns
    if (this.app.renderer.name !== 'webgl') { const n = this.app.renderer.name; this.app.destroy(); throw new Error('WebGL not available (got ' + n + ')'); }
    const cv = this.app.canvas; cv.style.cssText = 'position:fixed;inset:0;display:block;pointer-events:none';
    host.parentElement!.insertBefore(cv, host);
    this.groundTex = Texture.from(groundCanvas); this.groundTex.source.scaleMode = 'linear';
    this.darkTex = Texture.from(dark); this.darkTex.source.scaleMode = 'linear';
    this.glowTex = Texture.from(glow); this.glowTex.source.scaleMode = 'linear';
    // one mesh for the whole map, shared by the ground, the darkness, the water and the fog: a grid with a vertex at every
    // tile corner, each pushed up the screen by its height (lifting a point h levels = sliding it -0.75*LIFT/24*h tiles along both axes)
    const geom = this.terrainGeom(surf); this.geom = geom; this.surf = surf;
    this.ground = new Mesh({ geometry: geom, texture: this.groundTex });
    this.wgeom = this.wallGeom(surf); const rock = Texture.from(makeRockWall()); rock.source.scaleMode = 'linear'; rock.source.style.addressModeU = 'repeat'; rock.source.style.addressModeV = 'clamp-to-edge'; rock.source.style.update?.(); this.walls = new Mesh({ geometry: this.wgeom, texture: rock });
    const shader = Shader.from({ gl: { vertex: VERT, fragment: FRAG }, resources: { uDark: this.darkTex.source, uGlow: this.glowTex.source, u: this.uni } });
    this.dark = new Mesh({ geometry: geom, shader });
    // water
    this.maskTex = Texture.from(waterMask); this.maskTex.source.scaleMode = 'linear';
    const wshader = Shader.from({ gl: { vertex: VERT, fragment: WATER }, resources: { uMask: this.maskTex.source, uGlow: this.glowTex.source, uDark: this.darkTex.source, u: this.uni } });
    this.water = new Mesh({ geometry: geom, shader: wshader }); this.water.blendMode = 'add';
    // a soft shadow blob that starts at its anchor and fades away from it
    const sc = document.createElement('canvas'); sc.width = 128; sc.height = 32; const x = sc.getContext('2d')!;
    const gr = x.createLinearGradient(0, 0, 128, 0); gr.addColorStop(0, 'rgba(0,0,0,0.85)'); gr.addColorStop(0.5, 'rgba(0,0,0,0.45)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.filter = 'blur(3px)'; x.fillStyle = gr; x.beginPath(); x.ellipse(60, 16, 58, 11, 0, 0, Math.PI * 2); x.fill();
    this.shadowTex = Texture.from(sc);
    // screen effects: bloom on lamps and fire, then the colour grade
    this.fx = !/[?&]nofx\b/.test(location.search) && SETTINGS.gfx === 'full';
    this.grade = Filter.from({ gl: { vertex: FILTER_VERT, fragment: GRADE }, resources: { g: this.gradeU } });
    if (this.fx) { this.app.stage.filters = [new AdvancedBloomFilter({ threshold: 0.62, bloomScale: 0.65, brightness: 1.0, blur: 7, quality: 5 }), this.grade]; this.app.stage.filterArea = this.app.screen; }
    for (const k in glowSprites) this.glowKinds[k] = Texture.from(glowSprites[k]);
    const fshader = Shader.from({ gl: { vertex: VERT, fragment: FOG }, resources: { uGlow: this.glowTex.source, uDark: this.darkTex.source, u: this.uni } });
    this.fog = new Mesh({ geometry: geom, shader: fshader }); this.fog.visible = false;
    { const c = document.createElement('canvas'); c.width = 4; c.height = 64; const x = c.getContext('2d')!; const gr = x.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, 'rgba(170,190,230,0)'); gr.addColorStop(1, 'rgba(200,215,245,0.9)'); x.fillStyle = gr; x.fillRect(1, 0, 2, 64); this.dropTex = Texture.from(c); }
    { const c = document.createElement('canvas'); c.width = 32; c.height = 16; const x = c.getContext('2d')!; x.strokeStyle = 'rgba(190,210,240,0.9)'; x.lineWidth = 1.5; x.beginPath(); x.ellipse(16, 8, 14, 6, 0, 0, Math.PI * 2); x.stroke(); this.ringTex = Texture.from(c); }
    this.flashSp = new Sprite(Texture.WHITE); this.flashSp.tint = 0xc8d4ff; this.flashSp.blendMode = 'add'; this.flashSp.alpha = 0; this.weather.addChild(this.flashSp);
    this.makeWorld(window.innerWidth, window.innerHeight);
    // where a cliff faces away from the camera its face can fold behind the lip; those triangles turn over on screen, so cull them
    // (otherwise the darkness and its glow are added twice there and draw bright seams along the top of the cliff)
    for (const m of [this.ground, this.walls, this.water, this.dark, this.fog]) { m.state.culling = true; m.state.clockwiseFrontFace = CW_FRONT; }
    this.app.stage.addChild(this.ground, this.walls, this.water, this.shadows, this.worldSprite, this.objs, this.dark, this.fog, this.glows, this.weather);
    if (SETTINGS.gfx === 'basic') this.shadows.visible = false; // Basic: no bloom, grading or unit shadows, but the same raised ground
    this.ready = true;
  }
  terrainGeom(surf: Surface) {
    const V = N + 1, n = V * V; this.vx = new Float32Array(n); this.vy = new Float32Array(n); this.vh = new Float32Array(n);
    const uv = new Float32Array(n * 2);
    for (let y = 0; y < V; y++) for (let x = 0; x < V; x++) { const i = y * V + x; this.vx[i] = x; this.vy[i] = y; this.vh[i] = surf.hv[i]; uv[i * 2] = x / N; uv[i * 2 + 1] = y / N; }
    return new MeshGeometry({ positions: lift(this.vx, this.vy, this.vh, 1, 0), uvs: uv, indices: this.order(0) });
  }
  /** The cliffs' vertical faces (cliffwall.ts) as their own mesh, drawn over the ground with the ground's texture: two vertices per wall
   *  point (top and bottom at the same map spot). The top takes its colour from the lit upper face painted into the ground texture, the
   *  bottom from the dark foot. Wound to face the open ground, so a wall seen from behind turns over on screen and is culled. */
  wallGeom(surf: Surface) {
    const walls = surf.walls; let n = 0, q = 0; for (const w of walls) { n += w.x.length * 2; q += w.x.length - 1; }
    this.wx = new Float32Array(n); this.wy = new Float32Array(n); this.wh = new Float32Array(n); const uv = new Float32Array(n * 2), idx = new Uint32Array(Math.max(1, q) * 6);
    let k = 0, m = 0;
    let run = 0, mat = 0;
    for (const w of walls) for (let i = 0; i < w.x.length; i++, k += 2) {
      const x = w.x[i], y = w.y[i], nx = w.nx[i], ny = w.ny[i];
      if (i === 0) { run = 0; let mm = 0; for (let j = 0; j < w.x.length && !mm; j += 3) mm = surf.cliff[Math.min(N - 1, Math.max(0, Math.floor(w.y[j]))) * N + Math.min(N - 1, Math.max(0, Math.floor(w.x[j])))]; mat = Math.max(0, (mm || 1) - 1); }
      this.wx[k] = this.wx[k + 1] = x; this.wy[k] = this.wy[k + 1] = y; this.wh[k] = w.top[i]; this.wh[k + 1] = w.bot[i];
      // rock texture (art/rockwall.ts): u runs along the wall (one texture width per ~9 tiles), v picks the strip for this wall's material
      // and how it faces the light (from the upper left, like the ground), top of the strip at the top of the wall
      if (i > 0) run += Math.hypot(x - w.x[i - 1], y - w.y[i - 1]);
      const face = -(0.9 * nx + 0.45 * ny), shade = Math.max(0, Math.min(ROCK_SHADES - 1, Math.round((face + 1) / 2 * (ROCK_SHADES - 1))));
      const strip = mat * ROCK_SHADES + shade, rows = ROCK_STRIP * ROCK_MAT * ROCK_SHADES, inset = 1.5 / rows;
      uv[k * 2] = uv[k * 2 + 2] = run * 56 / ROCK_W; uv[k * 2 + 1] = strip / (ROCK_MAT * ROCK_SHADES) + inset; uv[k * 2 + 3] = (strip + 1) / (ROCK_MAT * ROCK_SHADES) - inset;
      if (i === w.x.length - 1) continue;
      const t0 = k, b0 = k + 1, t1 = k + 2, b1 = k + 3;
      // a wall line can run either way along the band, so wind each piece by which side the band is on: then every wall faces the open
      // ground and is culled when seen from behind (from the high side), at every camera angle
      const side = (w.x[i + 1] - x) * ny - (w.y[i + 1] - y) * nx > 0;
      if (side !== WALL_FLIP) { idx[m++] = t0; idx[m++] = b0; idx[m++] = t1; idx[m++] = t1; idx[m++] = b0; idx[m++] = b1; } else { idx[m++] = t0; idx[m++] = t1; idx[m++] = b0; idx[m++] = t1; idx[m++] = b1; idx[m++] = b0; }
    }
    return new MeshGeometry({ positions: lift(this.wx, this.wy, this.wh, 1, 0), uvs: uv, indices: idx });
  }
  geom: MeshGeometry | null = null; wgeom: MeshGeometry | null = null; surf: Surface | null = null; private lastCS = '1,0'; private lastQ = 0; private orders: Uint32Array[] = [];
  private vx = new Float32Array(0); private vy = new Float32Array(0); private vh = new Float32Array(0);
  private wx = new Float32Array(0); private wy = new Float32Array(0); private wh = new Float32Array(0);
  /** Triangles listed back to front for quarter turn q, so a high shelf is drawn over the low ground behind it, like a painter would.
   *  Each tile splits along the corner (x+1,y) to (x,y+1), the same diagonal Surface.height uses. */
  order(q: number) {
    q = ((q % 4) + 4) % 4; if (this.orders[q]) return this.orders[q];
    const V = N + 1, idx = new Uint32Array(N * N * 6); let n = 0;
    // depth of a tile once turned: the quarter turn decides which way x and y run towards the viewer
    const sx = q === 0 || q === 1 ? 1 : -1, sy = q === 0 || q === 3 ? 1 : -1;
    for (let d = 0; d <= 2 * N - 2; d++) for (let i = Math.max(0, d - N + 1); i <= Math.min(N - 1, d); i++) {
      const x = sx > 0 ? i : N - 1 - i, y = sy > 0 ? d - i : N - 1 - (d - i), a = y * V + x, b = a + 1, c = a + V, e = c + 1;
      idx[n++] = a; idx[n++] = b; idx[n++] = c; idx[n++] = b; idx[n++] = e; idx[n++] = c;
    }
    return this.orders[q] = idx;
  }
  /** Follow the view's turn: re-lift the corners whenever the angle changes, and re-order the triangles at each new quarter turn. */
  turn(co: number, si: number) {
    if (!this.geom || !this.surf) return; const key = co.toFixed(4) + ',' + si.toFixed(4); if (key === this.lastCS) return; this.lastCS = key;
    this.geom.positions = lift(this.vx, this.vy, this.vh, co, si); if (this.wgeom) this.wgeom.positions = lift(this.wx, this.wy, this.wh, co, si);
    const q = ((Math.round(Math.atan2(si, co) / (Math.PI / 2)) % 4) + 4) % 4; if (q !== this.lastQ) { this.lastQ = q; this.geom.indices = this.order(q); }
  }
  makeWorld(w: number, h: number) {
    this.world.width = w; this.world.height = h;
    const old = this.worldTex; this.worldTex = Texture.from(this.world, true);
    if (this.worldSprite) this.worldSprite.texture = this.worldTex; else this.worldSprite = new Sprite(this.worldTex);
    old?.destroy(true);
  }
  /** Start a frame: size the world canvas to the screen and clear it. */
  begin(w: number, h: number) {
    if (this.world.width !== w || this.world.height !== h) this.makeWorld(w, h);
    this.worldCtx.setTransform(1, 0, 0, 1, 0, 0); this.worldCtx.clearRect(0, 0, w, h);
    this.used = 0; this.sused = 0; this.oused = 0;
    for (const d of this.dyns.values()) d.hit = false;
  }
  /** The GPU copy of a cached canvas (made once). */
  tex(cv: HTMLCanvasElement) { let t = this.texs.get(cv); if (!t) { t = Texture.from(cv, true); this.texs.set(cv, t); } return t; }
  /** The lower part of a texture, for buildings rising out of the ground while they're built. */
  clipTex(cv: HTMLCanvasElement, frac: number) {
    const q = Math.max(1, Math.round(frac * 40)), key = cv.width + 'x' + cv.height + ':' + q; const base = this.tex(cv);
    let t = this.clips.get(key);
    if (!t || t.source !== base.source) { const h = Math.max(1, Math.round(cv.height * q / 40)); t = new Texture({ source: base.source, frame: new Rectangle(0, cv.height - h, cv.width, h) }); this.clips.set(key, t); }
    return t;
  }
  /** One world object. (x, y) is the screen point the anchor (ax, ay, 0..1 of the texture) sits on. */
  obj(t: Texture, x: number, y: number, ax: number, ay: number, sx: number, sy: number, rot = 0, skew = 0, a = 1, flash = false) {
    for (let pass = 0; pass < (flash ? 2 : 1); pass++) {
      let sp = this.opool[this.oused];
      if (!sp) { sp = new Sprite(); this.opool.push(sp); this.objs.addChild(sp); }
      this.oused++; sp.visible = true; sp.texture = t; sp.anchor.set(ax, ay); sp.position.set(x, y); sp.scale.set(sx, sy);
      sp.rotation = rot; sp.skew.x = skew; sp.alpha = a; sp.blendMode = pass ? 'add' : 'normal';
    }
  }
  /** A small canvas redrawn every frame, for things too animated to cache (beasts, shrines, the lighthouse). */
  dyn(key: string, w: number, h: number) {
    w = Math.ceil(w / 32) * 32; h = Math.ceil(h / 32) * 32;
    let d = this.dyns.get(key);
    if (!d || d.cv.width !== w || d.cv.height !== h) {
      if (d) this.freeTex(d.tex); const cv = d?.cv || document.createElement('canvas'); cv.width = w; cv.height = h;
      d = { cv, ctx: cv.getContext('2d')!, tex: Texture.from(cv, true), hit: true }; this.dyns.set(key, d);
    }
    d.hit = true; d.ctx.setTransform(1, 0, 0, 1, 0, 0); d.ctx.clearRect(0, 0, w, h); return d;
  }
  /** Destroy a texture only after unhooking it from pooled sprites (hidden ones still hold it; Pixi warns otherwise). */
  freeTex(t: Texture) {
    for (const sp of this.opool) if (sp.texture === t) sp.texture = Texture.EMPTY;
    t.destroy(true);
  }
  /** A ground shadow from (x, y) pointing at angle rot, len px long and wid px wide. */
  shadow(x: number, y: number, rot: number, len: number, wid: number, a: number) {
    let sp = this.spool[this.sused];
    if (!sp) { sp = new Sprite(this.shadowTex); sp.anchor.set(0.03, 0.5); this.spool.push(sp); this.shadows.addChild(sp); }
    this.sused++; sp.visible = true; sp.position.set(x, y); sp.rotation = rot; sp.width = len; sp.height = wid; sp.alpha = a;
  }
  glow(x: number, y: number, s: number, kind: string, a: number) {
    let sp = this.pool[this.used];
    if (!sp) { sp = new Sprite(); sp.anchor.set(0.5); sp.blendMode = 'add'; this.pool.push(sp); this.glows.addChild(sp); }
    this.used++; sp.visible = true; sp.texture = this.glowKinds[kind] || this.glowKinds.amber;
    sp.position.set(x, y); sp.width = sp.height = s * 2; sp.alpha = a;
  }
  /** Time of night, fog, rain and lightning for this frame. */
  atmos(dt: number, w: number, h: number, o: { amb: number[]; lift: number; deep: number; fog: number; rain: number; flash: number; tint: number[] }) {
    const u = this.uni.uniforms; (u.uAmb as Float32Array).set(o.amb); u.uLift = o.lift; u.uDeep = o.deep; u.uFog = o.fog; this.fog.visible = o.fog > 0.01;
    const gu = this.gradeU.uniforms; (gu.uTint as Float32Array).set(o.tint); gu.uWet = o.rain * 0.6;
    this.flashSp.width = w; this.flashSp.height = h; this.flashSp.alpha = o.flash * 0.14;
    // rain: slanted streaks falling across the screen, and little rings where they land
    const n = Math.round(o.rain * 650);
    while (this.drops.length < n) { const sp = new Sprite(this.dropTex); sp.anchor.set(0.5, 0); sp.rotation = 0.22; sp.blendMode = 'add'; this.weather.addChild(sp); this.drops.push({ sp, x: Math.random() * (w + 300), y: Math.random() * h, s: 0.55 + Math.random() * 0.75 }); }
    for (let i = 0; i < this.drops.length; i++) {
      const d = this.drops[i]; if (i >= n) { d.sp.visible = false; continue; }
      d.y += dt * 1150 * d.s; d.x -= dt * 260 * d.s; if (d.y > h) { d.y = -70; d.x = Math.random() * (w + 300); }
      d.sp.visible = true; d.sp.position.set(d.x, d.y); d.sp.scale.set(1, 0.5 + d.s * 0.7); d.sp.alpha = 0.32 * d.s;
    }
    this.ringAcc += dt * o.rain * 90;
    while (this.ringAcc >= 1) { this.ringAcc--; let r = this.rings.find(r => r.t >= 0.4); if (!r) { r = { sp: new Sprite(this.ringTex), t: 1 }; r.sp.anchor.set(0.5); r.sp.blendMode = 'add'; this.weather.addChild(r.sp); this.rings.push(r); } r.t = 0; r.sp.position.set(Math.random() * w, h * 0.1 + Math.random() * h * 0.9); }
    for (const r of this.rings) { r.t += dt; r.sp.visible = r.t < 0.4; if (r.sp.visible) { r.sp.scale.set(0.25 + r.t * 2.2); r.sp.alpha = (1 - r.t / 0.4) * 0.35; } }
  }
  /** Draw the frame. tile = the iso transform for one map tile (canvas setTransform order). */
  render(tile: number[], groundDirty: boolean, overlaysDirty: boolean, time: number) {
    for (let i = this.used; i < this.pool.length; i++) this.pool[i].visible = false;
    for (let i = this.sused; i < this.spool.length; i++) this.spool[i].visible = false;
    for (let i = this.oused; i < this.opool.length; i++) this.opool[i].visible = false;
    for (const [k, d] of this.dyns) { if (d.hit) d.tex.source.update(); else { this.freeTex(d.tex); this.dyns.delete(k); } }
    if (groundDirty) this.groundTex.source.update();
    if (overlaysDirty) { this.darkTex.source.update(); this.glowTex.source.update(); }
    this.worldTex.source.update();
    const [a, b, c, d, e, f] = tile;
    this.ground.setFromMatrix(new Matrix(a, b, c, d, e, f)); this.walls.setFromMatrix(new Matrix(a, b, c, d, e, f));
    this.dark.setFromMatrix(new Matrix(a, b, c, d, e, f)); this.water.setFromMatrix(new Matrix(a, b, c, d, e, f)); this.fog.setFromMatrix(new Matrix(a, b, c, d, e, f));
    this.gradeU.uniforms.uTime = time;
    this.uni.uniforms.uTime = time;
    this.app.render();
  }
}
