import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CELL, WALL_H, cellToWorld } from './maze.js';

export const FONT_DISPLAY = "'Orbitron', 'Arial Black', sans-serif";

function hexToRgb(hex) {
  return { r: (hex >> 16) & 255, g: (hex >> 8) & 255, b: hex & 255 };
}
function rgba(hex, a) {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}
function css(hex) {
  const { r, g, b } = hexToRgb(hex);
  return `rgb(${r},${g},${b})`;
}
function seeded(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function makeGlowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.22, 'rgba(255,255,255,0.85)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.32)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  return tex;
}

function makeFloorTexture(theme) {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seeded(1337 + theme.floor);
  ctx.fillStyle = css(theme.floor);
  ctx.fillRect(0, 0, S, S);

  // ruido sutil
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.028)' : 'rgba(0,0,0,0.06)';
    const w = 2 + rnd() * 9;
    ctx.fillRect(rnd() * S, rnd() * S, w, 1 + rnd() * 2);
  }

  // 2 x 2 celdas
  const half = S / 2;
  for (let ty = 0; ty < 2; ty++) {
    for (let tx = 0; tx < 2; tx++) {
      const x0 = tx * half;
      const y0 = ty * half;
      const alt = (tx + ty) % 2 === 0;
      const g = ctx.createLinearGradient(x0, y0, x0 + half, y0 + half);
      g.addColorStop(0, alt ? 'rgba(255,255,255,0.055)' : 'rgba(255,255,255,0.02)');
      g.addColorStop(1, 'rgba(0,0,0,0.14)');
      ctx.fillStyle = g;
      ctx.fillRect(x0 + 8, y0 + 8, half - 16, half - 16);

      // marco interior
      ctx.strokeStyle = rgba(theme.floorLine, 0.5);
      ctx.lineWidth = 3;
      ctx.strokeRect(x0 + 10, y0 + 10, half - 20, half - 20);
      ctx.strokeStyle = 'rgba(0,0,0,0.4)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x0 + 18, y0 + 18, half - 36, half - 36);

      // esquinas en L
      ctx.strokeStyle = rgba(theme.trim, 0.62);
      ctx.lineWidth = 3;
      const arm = 26;
      for (const [sx, sy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
        const px = x0 + (sx ? half - 22 : 22);
        const py = y0 + (sy ? half - 22 : 22);
        ctx.beginPath();
        ctx.moveTo(px + (sx ? -arm : arm), py);
        ctx.lineTo(px, py);
        ctx.lineTo(px, py + (sy ? -arm : arm));
        ctx.stroke();
      }

      // placa central
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      ctx.fillRect(x0 + half / 2 - 48, y0 + half / 2 - 48, 96, 96);
      ctx.strokeStyle = rgba(theme.floorLine, 0.85);
      ctx.lineWidth = 2;
      ctx.strokeRect(x0 + half / 2 - 48, y0 + half / 2 - 48, 96, 96);
      ctx.strokeStyle = rgba(theme.trim, 0.5);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x0 + half / 2, y0 + half / 2 - 28);
      ctx.lineTo(x0 + half / 2 + 24, y0 + half / 2);
      ctx.lineTo(x0 + half / 2, y0 + half / 2 + 28);
      ctx.lineTo(x0 + half / 2 - 24, y0 + half / 2);
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = rgba(theme.trim, 0.72);
      ctx.beginPath();
      ctx.arc(x0 + half / 2, y0 + half / 2, 4, 0, Math.PI * 2);
      ctx.fill();

      // circuitos
      ctx.strokeStyle = rgba(theme.floorLine, 0.55);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x0 + 30, y0 + half / 2);
      ctx.lineTo(x0 + 58, y0 + half / 2);
      ctx.lineTo(x0 + 70, y0 + half / 2 - 14);
      ctx.moveTo(x0 + half - 30, y0 + half / 2);
      ctx.lineTo(x0 + half - 58, y0 + half / 2);
      ctx.lineTo(x0 + half - 70, y0 + half / 2 + 14);
      ctx.stroke();
      for (let k = 0; k < 5; k++) {
        ctx.fillStyle = rgba(theme.trim, 0.38);
        ctx.fillRect(x0 + 28 + k * 12, y0 + 30, 5, 3);
        ctx.fillRect(x0 + half - 30 - k * 12, y0 + half - 34, 5, 3);
      }
    }
  }
  // juntas principales
  ctx.strokeStyle = 'rgba(0,0,0,0.62)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(half, 0); ctx.lineTo(half, S);
  ctx.moveTo(0, half); ctx.lineTo(S, half);
  ctx.moveTo(0, 0); ctx.lineTo(S, 0);
  ctx.moveTo(0, 0); ctx.lineTo(0, S);
  ctx.stroke();
  ctx.strokeStyle = rgba(theme.floorLine, 0.5);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(half + 4, 0); ctx.lineTo(half + 4, S);
  ctx.moveTo(0, half + 4); ctx.lineTo(S, half + 4);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function makeWallTextures(theme) {
  const W = 256;
  const H = 320;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const e = document.createElement('canvas');
  e.width = W; e.height = H;
  const ex = e.getContext('2d');

  // base metálica
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, rgba(theme.wallEdge, 0.95));
  bg.addColorStop(0.12, css(theme.wall));
  bg.addColorStop(0.82, css(theme.wall));
  bg.addColorStop(1, 'rgba(0,0,0,0.9)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  ex.fillStyle = '#000';
  ex.fillRect(0, 0, W, H);

  const rnd = seeded(4242 + theme.wall);
  for (let i = 0; i < 500; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.028)' : 'rgba(0,0,0,0.07)';
    ctx.fillRect(rnd() * W, rnd() * H, 2 + rnd() * 12, 1 + rnd() * 2);
  }
  // remaches / tornillos
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  for (const [x, y] of [[22, 22], [W - 22, 22], [22, H - 22], [W - 22, H - 22], [22, H / 2], [W - 22, H / 2]]) {
    ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
  }

  // marco
  ctx.strokeStyle = rgba(theme.wallEdge, 0.95);
  ctx.lineWidth = 9;
  ctx.strokeRect(12, 12, W - 24, H - 24);
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = 4;
  ctx.strokeRect(23, 23, W - 46, H - 46);
  ctx.strokeStyle = rgba(theme.trimSoft, 0.65);
  ctx.lineWidth = 3;
  ctx.strokeRect(28, 28, W - 56, H - 56);

  // paneles laterales
  for (const side of [0, 1]) {
    const x = side ? W - 64 : 28;
    ctx.fillStyle = side ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.18)';
    ctx.fillRect(x, 60, 36, H - 120);
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 0.5, 60.5, 35, H - 121);
    for (let k = 0; k < 4; k++) {
      ctx.fillStyle = rgba(theme.trim, 0.55);
      ctx.fillRect(x + 12, 82 + k * 42, 12, 4);
    }
  }
  // bandas horizontales
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.fillRect(24, 46, W - 48, 12);
  ctx.fillRect(24, H - 78, W - 48, 14);
  ctx.fillStyle = rgba(theme.wallEdge, 0.8);
  ctx.fillRect(24, 58, W - 48, 3);
  ctx.fillStyle = rgba(theme.trim, 0.5);
  ctx.fillRect(36, 51, 34, 3);
  ctx.fillRect(36, H - 72, 64, 3);

  // ranuras de ventilación
  for (let k = 0; k < 5; k++) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(82, H - 68 + 0, 92, 3);
    ctx.fillStyle = rgba(theme.wallEdge, 0.5);
    ctx.fillRect(82, H - 65, 92, 1.5);
    break;
  }
  for (let k = 0; k < 3; k++) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(88 + k * 30, H - 66, 18, 6);
  }

  // franja luminosa central (mapa de emisión)
  const grad = ex.createLinearGradient(0, 76, 0, 236);
  grad.addColorStop(0, rgba(theme.trim, 0.15));
  grad.addColorStop(0.2, rgba(theme.trim, 1));
  grad.addColorStop(0.5, '#ffffff');
  grad.addColorStop(0.8, rgba(theme.trim, 1));
  grad.addColorStop(1, rgba(theme.trim, 0.15));
  ex.fillStyle = grad;
  ex.fillRect(W / 2 - 6, 82, 12, 148);
  ex.fillStyle = rgba(theme.trim, 0.95);
  ex.fillRect(W / 2 - 17, 82, 4, 148);
  ex.fillRect(W / 2 + 13, 82, 4, 148);
  ex.fillRect(W / 2 - 26, 100, 2, 112);
  ex.fillRect(W / 2 + 24, 100, 2, 112);
  // marco luminoso alrededor de la franja
  ex.strokeStyle = rgba(theme.trim, 0.8);
  ex.lineWidth = 3;
  ex.strokeRect(W / 2 - 36, 70, 72, 172);
  ex.fillStyle = rgba(theme.trim, 0.95);
  ex.fillRect(W / 2 - 36, 70, 72, 4);
  ex.fillRect(W / 2 - 36, 238, 72, 4);
  // marcadores superiores
  ex.fillStyle = rgba(theme.trim, 0.9);
  for (let k = 0; k < 5; k++) ex.fillRect(74 + k * 24, 34, 14, 4);
  ex.fillStyle = rgba(theme.trim, 0.55);
  ex.fillRect(W / 2 - 2, 42, 4, 14);
  ex.fillRect(W / 2 - 18, 42, 4, 8);
  ex.fillRect(W / 2 + 14, 42, 4, 8);

  // pintura sobre el mapa
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.85;
  ctx.drawImage(e, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const emissive = new THREE.CanvasTexture(e);
  emissive.colorSpace = THREE.SRGBColorSpace;
  return { map, emissive };
}

function makeLabelTexture(text, color = '#9bffb5') {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 128);
  ctx.fillStyle = 'rgba(4, 14, 20, 0.82)';
  ctx.beginPath();
  ctx.moveTo(22, 16); ctx.lineTo(490, 16); ctx.lineTo(466, 112); ctx.lineTo(22, 112); ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.font = `800 44px ${FONT_DISPLAY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 65);
  // flecha
  ctx.beginPath();
  ctx.moveTo(256, 112); ctx.lineTo(234, 126); ctx.lineTo(278, 126); ctx.closePath();
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ============================================================
// Partículas (Points con shader propio, colores HDR)
// ============================================================
export class Particles {
  constructor(scene, glowTex, max = 420) {
    this.max = max;
    this.cursor = 0;
    this.pos = new Float32Array(max * 3);
    this.col = new Float32Array(max * 4);
    this.size = new Float32Array(max);
    this.data = new Array(max);
    for (let i = 0; i < max; i++) {
      this.data[i] = { life: 0, maxLife: 1, vx: 0, vy: 0, vz: 0, gravity: 0, drag: 0, baseSize: 0 };
      this.pos[i * 3 + 1] = -100;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('pcolor', new THREE.BufferAttribute(this.col, 4));
    geo.setAttribute('size', new THREE.BufferAttribute(this.size, 1));
    this.geo = geo;
    this.mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: glowTex }, uScale: { value: 500 } },
      vertexShader: `
        attribute float size; attribute vec4 pcolor; varying vec4 vColor; uniform float uScale;
        void main() {
          vColor = pcolor;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = size * uScale / max(0.35, -mv.z);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform sampler2D map; varying vec4 vColor;
        void main() {
          vec4 t = texture2D(map, gl_PointCoord);
          gl_FragColor = vec4(vColor.rgb, 1.0) * t.a * vColor.a;
        }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
    scene.add(this.points);
  }
  setScale(heightPx) { this.mat.uniforms.uScale.value = heightPx * 0.46; }
  spawn(x, y, z, vx, vy, vz, color, life, size, opts = {}) {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % this.max;
    const d = this.data[i];
    d.life = d.maxLife = life;
    d.vx = vx; d.vy = vy; d.vz = vz;
    d.gravity = opts.gravity ?? 2.2;
    d.drag = opts.drag ?? 1.4;
    d.baseSize = size;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
    this.col[i * 4] = color.r; this.col[i * 4 + 1] = color.g; this.col[i * 4 + 2] = color.b; this.col[i * 4 + 3] = 1;
    this.size[i] = size;
  }
  burst(x, y, z, color, count = 16, speed = 2.6, opts = {}) {
    const up = opts.up ?? 0.8;
    for (let k = 0; k < count; k++) {
      const a = Math.random() * Math.PI * 2;
      const e = (Math.random() - 0.35) * Math.PI * 0.9;
      const sp = speed * (0.35 + Math.random() * 0.85);
      const c = color.clone().multiplyScalar(0.7 + Math.random() * 0.8);
      this.spawn(
        x + (Math.random() - 0.5) * 0.18, y + (Math.random() - 0.5) * 0.25, z + (Math.random() - 0.5) * 0.18,
        Math.cos(a) * Math.cos(e) * sp, Math.sin(e) * sp + up * speed * 0.4, Math.sin(a) * Math.cos(e) * sp,
        c, (opts.life ?? 0.65) * (0.55 + Math.random() * 0.7), (opts.size ?? 0.2) * (0.55 + Math.random() * 0.8),
        { gravity: opts.gravity ?? 2.8, drag: opts.drag ?? 1.9 }
      );
    }
  }
  update(dt) {
    const { pos, col, size, data } = this;
    for (let i = 0; i < this.max; i++) {
      const d = data[i];
      if (d.life <= 0) continue;
      d.life -= dt;
      if (d.life <= 0) {
        size[i] = 0;
        col[i * 4 + 3] = 0;
        pos[i * 3 + 1] = -100;
        continue;
      }
      const drag = Math.exp(-d.drag * dt);
      d.vx *= drag; d.vz *= drag; d.vy = d.vy * drag - d.gravity * dt;
      pos[i * 3] += d.vx * dt;
      pos[i * 3 + 1] += d.vy * dt;
      pos[i * 3 + 2] += d.vz * dt;
      const t = d.life / d.maxLife;
      col[i * 4 + 3] = Math.min(1, t * 1.9);
      size[i] = d.baseSize * (0.45 + 0.55 * t);
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.pcolor.needsUpdate = true;
    this.geo.attributes.size.needsUpdate = true;
  }
  reset() {
    for (let i = 0; i < this.max; i++) {
      this.data[i].life = 0;
      this.size[i] = 0; this.col[i * 4 + 3] = 0; this.pos[i * 3 + 1] = -100;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.pcolor.needsUpdate = true;
    this.geo.attributes.size.needsUpdate = true;
  }
}

// ============================================================
// Motor de render
// ============================================================
export function createEngine(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: false });
  const touch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
  const maxRatio = touch ? 1.5 : 1.75;
  const pixelRatio = Math.min(window.devicePixelRatio || 1, maxRatio);
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = false;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x040911);
  scene.fog = new THREE.FogExp2(0x050c15, 0.027);

  const camera = new THREE.PerspectiveCamera(69, window.innerWidth / window.innerHeight, 0.07, 140);
  camera.position.set(0, 2, 4);
  scene.add(camera);

  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(pixelRatio);
  composer.setSize(window.innerWidth, window.innerHeight);
  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);
  const bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.42, 0.32, 0.86);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  const hemi = new THREE.HemisphereLight(0xa9e7ff, 0x0b1520, 0.95);
  scene.add(hemi);
  const ambient = new THREE.AmbientLight(0x6f98c4, 0.42);
  scene.add(ambient);
  const dir = new THREE.DirectionalLight(0xcfeeff, 1.25);
  dir.position.set(-8, 18, 10);
  scene.add(dir);
  const fill = new THREE.DirectionalLight(0x4c7fff, 0.35);
  fill.position.set(12, 6, -10);
  scene.add(fill);

  const glowTex = makeGlowTexture();
  const particles = new Particles(scene, glowTex, 440);

  // estrellas lejanas
  const starGeo = new THREE.BufferGeometry();
  const starPos = new Float32Array(360 * 3);
  const srnd = seeded(9001);
  for (let i = 0; i < 360; i++) {
    const a = srnd() * Math.PI * 2;
    const r = 26 + srnd() * 26;
    starPos[i * 3] = Math.cos(a) * r;
    starPos[i * 3 + 1] = 4 + srnd() * 26;
    starPos[i * 3 + 2] = Math.sin(a) * r;
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0x8fc9ff, size: 0.22, sizeAttenuation: true, transparent: true, opacity: 0.65, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
  stars.frustumCulled = false;
  scene.add(stars);

  const engine = {
    renderer, scene, camera, composer, bloom, hemi, ambient, dir, fill, glowTex, particles, stars,
    pixelRatio, bloomEnabled: true, fpsAvg: 60, perfTime: 0,
    setSize(w, h) {
      const pr = Math.min(window.devicePixelRatio || 1, maxRatio);
      engine.pixelRatio = pr;
      renderer.setPixelRatio(pr);
      renderer.setSize(w, h, false);
      composer.setPixelRatio(pr);
      composer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      particles.setScale(h * pr);
    },
    render() {
      composer.render();
    },
    resetFogDensity(d) { scene.fog.density = d; },
  };
  particles.setScale(window.innerHeight * pixelRatio);
  return engine;
}

// ============================================================
// Construcción de un nivel
// ============================================================
export function buildWorld(engine, maze) {
  const theme = maze.theme;
  const { scene } = engine;
  const group = new THREE.Group();
  group.name = 'level';
  scene.add(group);
  scene.background = new THREE.Color(theme.sky);
  scene.fog = new THREE.FogExp2(theme.fog, 0.026);
  engine.hemi.color.setHex(theme.hemi);
  engine.hemi.groundColor.setHex(theme.ground);
  engine.hemi.intensity = 0.9;
  engine.ambient.color.setHex(theme.ambient);
  engine.ambient.intensity = 0.46;
  engine.dir.color.setHex(theme.hemi);
  engine.dir.intensity = 1.3;
  scene.add(group);

  const cols = maze.cols;
  const rows = maze.rows;
  const worldW = cols * CELL;
  const worldD = rows * CELL;

  // Suelo exterior
  const outerMat = new THREE.MeshStandardMaterial({ color: theme.ground, roughness: 0.85, metalness: 0.25 });
  const outer = new THREE.Mesh(new THREE.PlaneGeometry(100, 100), outerMat);
  outer.rotation.x = -Math.PI / 2;
  outer.position.set(worldW / 2, -0.035, worldD / 2);
  group.add(outer);

  // Suelo del laberinto
  const floorTex = makeFloorTexture(theme);
  floorTex.repeat.set(cols / 2, rows / 2);
  floorTex.anisotropy = Math.min(8, engine.renderer.capabilities.getMaxAnisotropy());
  const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.46, metalness: 0.5, color: 0xffffff, emissive: new THREE.Color(theme.floor), emissiveIntensity: 0.12, emissiveMap: floorTex });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(worldW, worldD), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(worldW / 2, 0, worldD / 2);
  group.add(floor);

  // Paredes instanciadas
  const wallCells = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (maze.grid[y][x] === '#') wallCells.push([x, y]);
  const { map: wallMap, emissive: wallEmissive } = makeWallTextures(theme);
  wallMap.anisotropy = Math.min(8, engine.renderer.capabilities.getMaxAnisotropy());
  const wallMat = new THREE.MeshStandardMaterial({
    map: wallMap, emissiveMap: wallEmissive, emissive: 0xffffff, emissiveIntensity: 1.3,
    roughness: 0.42, metalness: 0.66, color: 0xffffff,
  });
  const wallGeo = new THREE.BoxGeometry(CELL, WALL_H, CELL);
  const walls = new THREE.InstancedMesh(wallGeo, wallMat, wallCells.length);
  const dummy = new THREE.Object3D();
  const colorTmp = new THREE.Color();
  const wrnd = seeded(77 + maze.index);
  for (let i = 0; i < wallCells.length; i++) {
    const [cx, cy] = wallCells[i];
    dummy.position.set((cx + 0.5) * CELL, WALL_H / 2, (cy + 0.5) * CELL);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    walls.setMatrixAt(i, dummy.matrix);
    const shade = 0.86 + wrnd() * 0.24;
    walls.setColorAt(i, colorTmp.setRGB(shade, shade, shade));
  }
  walls.instanceMatrix.needsUpdate = true;
  if (walls.instanceColor) walls.instanceColor.needsUpdate = true;
  group.add(walls);

  // Coronas / zócalos de neón
  const trimColor = new THREE.Color(theme.trim);
  const capColor = new THREE.Color(theme.wall).lerp(trimColor, 0.1);
  const trimMat = new THREE.MeshStandardMaterial({ color: capColor, emissive: trimColor, emissiveIntensity: 0.22, roughness: 0.5, metalness: 0.62 });
  const capGeo = new THREE.BoxGeometry(CELL * 0.985, 0.06, CELL * 0.985);
  const caps = new THREE.InstancedMesh(capGeo, trimMat, wallCells.length);
  for (let i = 0; i < wallCells.length; i++) {
    const [cx, cy] = wallCells[i];
    dummy.position.set((cx + 0.5) * CELL, WALL_H + 0.022, (cy + 0.5) * CELL);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    caps.setMatrixAt(i, dummy.matrix);
    const shade = 0.84 + wrnd() * 0.28;
    caps.setColorAt(i, colorTmp.copy(capColor).multiplyScalar(shade));
  }
  caps.instanceMatrix.needsUpdate = true;
  if (caps.instanceColor) caps.instanceColor.needsUpdate = true;
  group.add(caps);

  const baseMat = new THREE.MeshStandardMaterial({ color: trimColor.clone().multiplyScalar(0.55), emissive: trimColor, emissiveIntensity: 0.62, roughness: 0.4, metalness: 0.5 });
  const baseGeo = new THREE.BoxGeometry(CELL * 0.97, 0.055, CELL * 0.97);
  const bases = new THREE.InstancedMesh(baseGeo, baseMat, wallCells.length);
  for (let i = 0; i < wallCells.length; i++) {
    const [cx, cy] = wallCells[i];
    dummy.position.set((cx + 0.5) * CELL, 0.03, (cy + 0.5) * CELL);
    dummy.updateMatrix();
    bases.setMatrixAt(i, dummy.matrix);
  }
  bases.instanceMatrix.needsUpdate = true;
  group.add(bases);

  // Anillos de aparición enemiga
  const ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff4b4b).multiplyScalar(1.15), transparent: true, opacity: 0.55, toneMapped: false, side: THREE.DoubleSide });
  const ringGeo = new THREE.RingGeometry(0.24, 0.31, 22);
  maze.enemySpawns.slice(0, 10).forEach((c) => {
    const p = cellToWorld(c.x, c.y);
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(p.x, 0.022, p.z);
    group.add(ring);
    const ring2 = new THREE.Mesh(ringGeo, ringMat);
    ring2.rotation.x = -Math.PI / 2;
    ring2.scale.setScalar(0.55);
    ring2.position.set(p.x, 0.024, p.z);
    group.add(ring2);
  });

  // ---------- Núcleos de energía ----------
  const coreSet = maze.coreSet;
  const orbs = [];
  for (const c of maze.open) {
    if (c.x === maze.spawn.x && c.y === maze.spawn.y) continue;
    if (coreSet.has(c.x + ',' + c.y)) continue;
    const p = cellToWorld(c.x, c.y);
    orbs.push({ cx: c.x, cy: c.y, x: p.x, z: p.z, active: true, phase: (c.x * 0.7 + c.y * 1.3) % 6.28 });
  }
  const orbGeo = new THREE.OctahedronGeometry(0.1, 0);
  orbGeo.scale(1, 1.4, 1);
  const orbMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd15c).multiplyScalar(2.25), toneMapped: false });
  const orbMesh = new THREE.InstancedMesh(orbGeo, orbMat, orbs.length);
  orbMesh.frustumCulled = false;
  const orbHaloGeo = new THREE.OctahedronGeometry(0.2, 0);
  orbHaloGeo.scale(1, 1.35, 1);
  const orbHaloMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffb43c).multiplyScalar(0.9), transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const orbHalo = new THREE.InstancedMesh(orbHaloGeo, orbHaloMat, orbs.length);
  orbHalo.frustumCulled = false;
  group.add(orbMesh, orbHalo);

  // ---------- Núcleos de sobrecarga ----------
  const cores = [];
  const coreColor = new THREE.Color(0xff4fd8);
  maze.cores.forEach((c, idx) => {
    const p = cellToWorld(c.x, c.y);
    const g = new THREE.Group();
    g.position.set(p.x, 0, p.z);
    const gemMat = new THREE.MeshStandardMaterial({ color: coreColor, emissive: coreColor, emissiveIntensity: 3.2, metalness: 0.5, roughness: 0.2 });
    const gem = new THREE.Mesh(new THREE.IcosahedronGeometry(0.21, 0), gemMat);
    gem.position.y = 0.58;
    g.add(gem);
    const innerMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd6f6).multiplyScalar(2.2), toneMapped: false });
    const inner = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), innerMat);
    gem.add(inner);
    const haloMat = new THREE.MeshBasicMaterial({ color: coreColor.clone().multiplyScalar(1.1), wireframe: true, transparent: true, opacity: 0.38, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const halo = new THREE.Mesh(new THREE.IcosahedronGeometry(0.36, 1), haloMat);
    halo.position.y = 0.58;
    g.add(halo);
    const glowMat = new THREE.SpriteMaterial({ map: engine.glowTex, color: coreColor.clone().multiplyScalar(1.4), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const glow = new THREE.Sprite(glowMat);
    glow.scale.set(1.25, 1.25, 1);
    glow.position.y = 0.58;
    g.add(glow);
    const ringMat2 = new THREE.MeshBasicMaterial({ color: coreColor.clone().multiplyScalar(1.3), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    const floorRing = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.36, 26), ringMat2);
    floorRing.rotation.x = -Math.PI / 2;
    floorRing.position.y = 0.026;
    g.add(floorRing);
    const light = new THREE.PointLight(coreColor, 2.2, 4.8, 2);
    light.position.y = 0.8;
    g.add(light);
    group.add(g);
    cores.push({ x: p.x, z: p.z, cx: c.x, cy: c.y, active: true, group: g, gem, halo, glow, floorRing, light, phase: idx * 1.7 });
  });

  // ---------- Cajas de suministros ----------
  const crates = [];
  maze.supplies.forEach((s, idx) => {
    const p = cellToWorld(s.x, s.y);
    const col = s.type === 'ammo' ? new THREE.Color(0x35d8ff) : new THREE.Color(0x7dff9b);
    const g = new THREE.Group();
    g.position.set(p.x, 0, p.z);
    const boxMat = new THREE.MeshStandardMaterial({ color: 0x1b2a36, metalness: 0.7, roughness: 0.38, emissive: 0x071018, emissiveIntensity: 0.5 });
    const box = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.34, 0.46, 3, 0.055), boxMat);
    box.position.y = 0.23;
    g.add(box);
    const trimMat2 = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 2.2, roughness: 0.3, metalness: 0.4 });
    // marco superior e inferior
    for (const yy of [0.065, 0.4]) {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.49, 0.035, 0.49), trimMat2);
      frame.position.y = yy;
      g.add(frame);
    }
    if (s.type === 'health') {
      // cruz médica en tapa y laterales
      const a = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.03, 0.085), trimMat2);
      a.position.y = 0.42; g.add(a);
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.03, 0.25), trimMat2);
      b.position.y = 0.42; g.add(b);
    } else {
      // franjas de munición
      for (let k = -1; k <= 1; k++) {
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.03, 0.28), trimMat2);
        strip.position.set(k * 0.11, 0.42, 0);
        g.add(strip);
      }
    }
    const sidePanelMat = new THREE.MeshBasicMaterial({ color: col.clone().multiplyScalar(1.5), toneMapped: false });
    for (const side of [-1, 1]) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.07, 0.012), sidePanelMat);
      panel.position.set(0, 0.24, side * 0.235);
      g.add(panel);
    }
    const glowMat = new THREE.SpriteMaterial({ map: engine.glowTex, color: col.clone().multiplyScalar(1.1), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const glow = new THREE.Sprite(glowMat);
    glow.scale.set(1.05, 1.05, 1);
    glow.position.y = 0.3;
    g.add(glow);
    const light = new THREE.PointLight(col, 0.9, 2.8, 2);
    light.position.y = 0.6;
    g.add(light);
    group.add(g);
    crates.push({ x: p.x, z: p.z, cx: s.x, cy: s.y, type: s.type, active: true, group: g, glow, light, phase: idx * 1.3 });
  });

  // ---------- Portal de extracción ----------
  const sp = cellToWorld(maze.spawn.x, maze.spawn.y);
  const portal = new THREE.Group();
  portal.position.set(sp.x, 0, sp.z);
  const portalMat = new THREE.MeshStandardMaterial({ color: 0x1d6a72, emissive: 0x1d8a92, emissiveIntensity: 0.75, roughness: 0.3, metalness: 0.6 });
  const pRingGeo = new THREE.TorusGeometry(0.46, 0.04, 10, 44);
  const pRing = new THREE.Mesh(pRingGeo, portalMat);
  pRing.rotation.x = Math.PI / 2;
  pRing.position.y = 0.06;
  portal.add(pRing);
  const pRing2 = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.022, 8, 36), portalMat);
  pRing2.rotation.x = Math.PI / 2;
  pRing2.position.y = 0.11;
  portal.add(pRing2);
  const discMat = new THREE.MeshBasicMaterial({ color: 0x27c9d8, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.43, 36), discMat);
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.045;
  portal.add(disc);
  const beamMat = new THREE.MeshBasicMaterial({ color: 0x7dffb0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.47, 3.6, 28, 1, true), beamMat);
  beam.position.y = 1.82;
  portal.add(beam);
  const beamInnerMat = new THREE.MeshBasicMaterial({ color: 0xd6fff0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const beamInner = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.2, 4.2, 16, 1, true), beamInnerMat);
  beamInner.position.y = 2.1;
  portal.add(beamInner);
  const pGlowMat = new THREE.SpriteMaterial({ map: engine.glowTex, color: 0x4fe2ff, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const pGlow = new THREE.Sprite(pGlowMat);
  pGlow.scale.set(2.0, 2.0, 1);
  pGlow.position.y = 0.3;
  portal.add(pGlow);
  const pLight = new THREE.PointLight(0x2a9aa8, 1.2, 4.5, 2);
  pLight.position.y = 0.9;
  portal.add(pLight);
  const labelTex = makeLabelTexture('EXTRACCIÓN', '#9dffb8');
  const labelMat = new THREE.SpriteMaterial({ map: labelTex, transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
  const label = new THREE.Sprite(labelMat);
  label.scale.set(2.1, 0.52, 1);
  label.position.y = 2.75;
  portal.add(label);
  const baseRing = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.62, 40), new THREE.MeshBasicMaterial({ color: 0x43e8ff, transparent: true, opacity: 0.32, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  baseRing.rotation.x = -Math.PI / 2;
  baseRing.position.y = 0.028;
  portal.add(baseRing);
  group.add(portal);

  // ---------- motas ambientales ----------
  const dustCount = 150;
  const dustGeo = new THREE.BufferGeometry();
  const dustPos = new Float32Array(dustCount * 3);
  const dustSeed = [];
  const drnd = seeded(2024 + maze.index * 3);
  let di = 0;
  while (di < dustCount) {
    const cx = Math.floor(drnd() * cols);
    const cy = Math.floor(drnd() * rows);
    if (maze.grid[cy][cx] === '#') continue;
    dustPos[di * 3] = (cx + drnd()) * CELL;
    dustPos[di * 3 + 1] = 0.3 + drnd() * 2.6;
    dustPos[di * 3 + 2] = (cy + drnd()) * CELL;
    dustSeed.push({ speed: 0.06 + drnd() * 0.15, phase: drnd() * 6.28, baseX: dustPos[di * 3], baseZ: dustPos[di * 3 + 2] });
    di++;
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({ map: engine.glowTex, color: theme.trim, size: 0.1, sizeAttenuation: true, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending });
  const dust = new THREE.Points(dustGeo, dustMat);
  dust.frustumCulled = false;
  group.add(dust);

  let disposed = false;
  const world = {
    group, maze, theme, cols, rows, worldW, worldD, walls, orbs, orbMesh, orbHalo, cores, crates, portal, dust, dustGeometry: dustGeo, dustSeed, floor, floorTex,
    portalState: {
      active: false, pRing, pRing2, portalMat, discMat, beamMat, beamInnerMat, pGlowMat, pLight, labelMat, baseRing, beam, beamInner, label,
      setActive(v) {
        this.active = v;
        if (v) {
          portalMat.color.setHex(0x7dffb0);
          portalMat.emissive.setHex(0x5cff9e);
          portalMat.emissiveIntensity = 2.6;
          discMat.color.setHex(0x7dffb0);
          discMat.opacity = 0.28;
          beamMat.opacity = 0.13;
          beamInnerMat.opacity = 0.42;
          pGlowMat.color.setHex(0x7dffb0);
          pGlowMat.opacity = 0.75;
          pLight.color.setHex(0x7dffb0);
          pLight.intensity = 3.4;
          labelMat.opacity = 1;
          baseRing.material.color.setHex(0x9dffb8);
          baseRing.material.opacity = 0.7;
        } else {
          portalMat.color.setHex(0x1d6a72);
          portalMat.emissive.setHex(0x1d8a92);
          portalMat.emissiveIntensity = 0.75;
          discMat.color.setHex(0x27c9d8);
          discMat.opacity = 0.1;
          beamMat.opacity = 0;
          beamInnerMat.opacity = 0;
          pGlowMat.color.setHex(0x4fe2ff);
          pGlowMat.opacity = 0.45;
          pLight.color.setHex(0x2a9aa8);
          pLight.intensity = 1.2;
          labelMat.opacity = 0;
          baseRing.material.color.setHex(0x43e8ff);
          baseRing.material.opacity = 0.32;
        }
      },
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      scene.remove(group);
      group.traverse((o) => {
        if (o.geometry && !o.geometry.userData?.shared) o.geometry.dispose?.();
        if (o.material) {
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          for (const m of mats) {
            for (const k of ['map', 'emissiveMap', 'alphaMap']) {
              const t = m[k];
              if (t && !t.userData?.shared) t.dispose?.();
            }
            m.dispose?.();
          }
        }
      });
      ringMat.dispose?.();
    },
  };
  return world;
}

const _dummy = new THREE.Object3D();
const _col = new THREE.Color();

export function updateWorld(world, engine, dt, time) {
  if (!world) return;
  // orbes
  const { orbs, orbMesh, orbHalo } = world;
  for (let i = 0; i < orbs.length; i++) {
    const o = orbs[i];
    if (!o.active) {
      if (o._hidden) continue;
      _dummy.position.set(0, -50, 0);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.setScalar(0.0001);
      _dummy.updateMatrix();
      orbMesh.setMatrixAt(i, _dummy.matrix);
      orbHalo.setMatrixAt(i, _dummy.matrix);
      o._hidden = true;
      continue;
    }
    o._hidden = false;
    const bob = Math.sin(time * 2.6 + o.phase) * 0.055;
    _dummy.position.set(o.x, 0.3 + bob, o.z);
    _dummy.rotation.set(0, time * 2.1 + o.phase, 0);
    const sc = 1 + Math.sin(time * 3.2 + o.phase) * 0.09;
    _dummy.scale.set(sc, sc, sc);
    _dummy.updateMatrix();
    orbMesh.setMatrixAt(i, _dummy.matrix);
    orbHalo.setMatrixAt(i, _dummy.matrix);
  }
  orbMesh.instanceMatrix.needsUpdate = true;
  orbHalo.instanceMatrix.needsUpdate = true;

  // núcleos de sobrecarga
  for (const c of world.cores) {
    if (!c.active) {
      if (c.group.visible) c.group.visible = false;
      continue;
    }
    c.gem.position.y = 0.58 + Math.sin(time * 2.3 + c.phase) * 0.07;
    c.gem.rotation.y = time * 1.8 + c.phase;
    c.gem.rotation.x = Math.sin(time * 1.2 + c.phase) * 0.3;
    c.halo.position.y = c.gem.position.y;
    c.halo.rotation.y = -time * 1.1 + c.phase;
    c.halo.rotation.z = time * 0.7;
    c.glow.position.y = c.gem.position.y;
    const p = 0.85 + Math.sin(time * 4 + c.phase) * 0.15;
    c.glow.material.opacity = 0.7 + p * 0.18;
    c.light.intensity = 1.9 + p * 0.9;
    c.floorRing.rotation.z = time * 0.5 + c.phase;
    c.floorRing.scale.setScalar(1 + Math.sin(time * 3 + c.phase) * 0.07);
  }
  // cajas
  for (const c of world.crates) {
    if (!c.active) {
      if (c.group.visible) c.group.visible = false;
      continue;
    }
    const p = 0.6 + Math.sin(time * 3.4 + c.phase) * 0.18;
    c.glow.material.opacity = p;
    c.light.intensity = 0.7 + p * 0.5;
    c.group.position.y = 0.015 + Math.sin(time * 2.1 + c.phase) * 0.015;
  }
  // portal
  const ps = world.portalState;
  ps.pRing.rotation.z = time * (ps.active ? 1.3 : 0.35);
  ps.pRing2.rotation.z = -time * (ps.active ? 2.1 : 0.5);
  ps.baseRing.rotation.z = time * 0.3;
  ps.baseRing.scale.setScalar(1 + Math.sin(time * (ps.active ? 4 : 1.6)) * 0.04);
  if (ps.active) {
    ps.beam.rotation.y = time * 0.6;
    ps.beamInner.rotation.y = -time * 1.1;
    ps.pLight.intensity = 3.2 + Math.sin(time * 5) * 0.7;
    ps.label.position.y = 2.75 + Math.sin(time * 2.2) * 0.08;
  }
  // polvo
  const pos = world.dust.geometry.attributes.position;
  for (let i = 0; i < world.dustSeed.length; i++) {
    const s = world.dustSeed[i];
    pos.array[i * 3] = s.baseX + Math.sin(time * 0.35 + s.phase) * 0.28;
    let y = pos.array[i * 3 + 1] + s.speed * dt;
    if (y > 3.2) y = 0.15;
    pos.array[i * 3 + 1] = y;
    pos.array[i * 3 + 2] = s.baseZ + Math.cos(time * 0.3 + s.phase) * 0.28;
  }
  pos.needsUpdate = true;
}
