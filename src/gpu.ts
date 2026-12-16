// Graphics-card layer (PixiJS / WebGL). Draws the ground, the canvas-drawn world on top of it,
// the soft darkness and lamplight, and additive glows. The 2D canvas above it keeps the HUD-in-world.
import { Application, Container, Sprite, Texture, Mesh, MeshGeometry, Shader, UniformGroup, Matrix } from 'pixi.js';
import { N } from './map';

const VERT = `
in vec2 aPosition; in vec2 aUV; out vec2 vUV;
uniform mat3 uProjectionMatrix; uniform mat3 uWorldTransformMatrix; uniform mat3 uTransformMatrix;
void main() { mat3 mvp = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix; gl_Position = vec4((mvp * vec3(aPosition, 1.0)).xy, 0.0, 1.0); vUV = aUV; }`;

const FRAG = `
precision highp float;
in vec2 vUV; out vec4 finalColor;
uniform sampler2D uDark; uniform sampler2D uGlow; uniform float uTime; uniform float uN;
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
  finalColor = vec4(col * a2 + glow, a2);
}`;

export class Gpu {
  app = new Application(); ready = false;
  world = document.createElement('canvas'); worldCtx = this.world.getContext('2d')!;
  ground!: Sprite; worldSprite!: Sprite; dark!: Mesh<MeshGeometry, Shader>; glows = new Container();
  darkTex!: Texture; glowTex!: Texture; groundTex!: Texture; worldTex!: Texture;
  glowKinds: Record<string, Texture> = {}; pool: Sprite[] = []; used = 0;
  uni = new UniformGroup({ uTime: { value: 0, type: 'f32' }, uN: { value: N, type: 'f32' } });

  async init(host: HTMLElement, groundCanvas: HTMLCanvasElement, dark: HTMLCanvasElement, glow: HTMLCanvasElement, glowSprites: Record<string, HTMLCanvasElement>) {
    await this.app.init({ preference: 'webgl', background: '#05050c', antialias: false, resizeTo: window, autoStart: false });
    const cv = this.app.canvas; cv.style.cssText = 'position:fixed;inset:0;display:block;pointer-events:none';
    host.parentElement!.insertBefore(cv, host);
    this.groundTex = Texture.from(groundCanvas); this.groundTex.source.scaleMode = 'nearest';
    this.ground = new Sprite(this.groundTex);
    this.darkTex = Texture.from(dark); this.darkTex.source.scaleMode = 'linear';
    this.glowTex = Texture.from(glow); this.glowTex.source.scaleMode = 'linear';
    const geom = new MeshGeometry({ positions: new Float32Array([0, 0, N, 0, N, N, 0, N]), uvs: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), indices: new Uint32Array([0, 1, 2, 0, 2, 3]) });
    const shader = Shader.from({ gl: { vertex: VERT, fragment: FRAG }, resources: { uDark: this.darkTex.source, uGlow: this.glowTex.source, u: this.uni } });
    this.dark = new Mesh({ geometry: geom, shader });
    for (const k in glowSprites) this.glowKinds[k] = Texture.from(glowSprites[k]);
    this.makeWorld(window.innerWidth, window.innerHeight);
    this.app.stage.addChild(this.ground, this.worldSprite, this.dark, this.glows);
    this.ready = true;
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
    this.used = 0;
  }
  glow(x: number, y: number, s: number, kind: string, a: number) {
    let sp = this.pool[this.used];
    if (!sp) { sp = new Sprite(); sp.anchor.set(0.5); sp.blendMode = 'add'; this.pool.push(sp); this.glows.addChild(sp); }
    this.used++; sp.visible = true; sp.texture = this.glowKinds[kind] || this.glowKinds.amber;
    sp.position.set(x, y); sp.width = sp.height = s * 2; sp.alpha = a;
  }
  /** Draw the frame. tile = the iso transform for one map tile (canvas setTransform order). */
  render(tile: number[], groundDirty: boolean, overlaysDirty: boolean, time: number) {
    for (let i = this.used; i < this.pool.length; i++) this.pool[i].visible = false;
    if (groundDirty) this.groundTex.source.update();
    if (overlaysDirty) { this.darkTex.source.update(); this.glowTex.source.update(); }
    this.worldTex.source.update();
    const [a, b, c, d, e, f] = tile, k = this.groundTex.width / N;
    this.ground.setFromMatrix(new Matrix(a / k, b / k, c / k, d / k, e, f));
    this.dark.setFromMatrix(new Matrix(a, b, c, d, e, f));
    this.uni.uniforms.uTime = time;
    this.app.render();
  }
}
