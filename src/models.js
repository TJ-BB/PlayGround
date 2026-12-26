import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const rb = (w, h, d, r = 0.04, seg = 3) => new RoundedBoxGeometry(w, h, d, seg, r);
const capsule = (radius, length) => new THREE.CapsuleGeometry(radius, length, 5, 10);

function std(color, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, metalness: 0.55, roughness: 0.42, ...opts });
}

function makeNumberDecal(text) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 64);
  ctx.fillStyle = '#f2e6b8';
  ctx.font = 'bold 44px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 64, 34);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// ============================================================
// VANGUARDIA · supersoldado acorazado en tercera persona
// ============================================================
export function createHero() {
  const root = new THREE.Group();
  const rig = new THREE.Group();
  root.add(rig);

  const armor = std(0x2e7c60, { metalness: 0.74, roughness: 0.33, emissive: 0x0a241c, emissiveIntensity: 0.75 });
  const armorLight = std(0x4a9f7d, { metalness: 0.7, roughness: 0.3, emissive: 0x0e2f24, emissiveIntensity: 0.65 });
  const armorDark = std(0x183a32, { metalness: 0.68, roughness: 0.4, emissive: 0x061712, emissiveIntensity: 0.6 });
  const suit = std(0x12181d, { metalness: 0.25, roughness: 0.82, emissive: 0x000000 });
  const rubber = std(0x0b0f12, { metalness: 0.1, roughness: 0.92 });
  const gunmetal = std(0x1c2329, { metalness: 0.85, roughness: 0.3, emissive: 0x05080a, emissiveIntensity: 0.4 });
  const gunLight = std(0x39454d, { metalness: 0.8, roughness: 0.28 });
  const gold = std(0xffb52e, { metalness: 1.0, roughness: 0.12, emissive: 0xff9600, emissiveIntensity: 1.55 });
  const accent = std(0x55e8ff, { metalness: 0.2, roughness: 0.3, emissive: 0x27d9ff, emissiveIntensity: 2.6 });
  const accentAmber = std(0xffc24a, { metalness: 0.2, roughness: 0.3, emissive: 0xff9a1e, emissiveIntensity: 2.2 });

  const add = (parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.castShadow = true;
    parent.add(m);
    return m;
  };

  // ---------- piernas ----------
  const legs = [];
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.145, 0.84, 0);
    rig.add(pivot);
    add(pivot, capsule(0.092, 0.2), suit, 0, -0.15, 0);
    add(pivot, rb(0.21, 0.34, 0.24, 0.075), armor, 0, -0.17, -0.005);
    add(pivot, rb(0.13, 0.24, 0.08, 0.035), armorLight, 0, -0.17, -0.125);
    add(pivot, new THREE.SphereGeometry(0.11, 14, 10), armorLight, 0, -0.37, -0.055);
    const kneeCap = add(pivot, rb(0.15, 0.17, 0.1, 0.04), armorDark, 0, -0.37, -0.12);
    kneeCap.scale.set(1, 1, 0.8);
    add(pivot, capsule(0.082, 0.18), suit, 0, -0.53, 0.015);
    add(pivot, rb(0.18, 0.32, 0.2, 0.065), armor, 0, -0.57, 0.02);
    add(pivot, rb(0.1, 0.24, 0.07, 0.03), armorDark, 0, -0.57, -0.085);
    // bota
    add(pivot, rb(0.21, 0.17, 0.36, 0.065), armorDark, 0, -0.755, -0.07);
    add(pivot, rb(0.215, 0.06, 0.37, 0.025), rubber, 0, -0.82, -0.07);
    add(pivot, rb(0.16, 0.07, 0.15, 0.03), armorLight, 0, -0.735, -0.185);
    add(pivot, rb(0.09, 0.025, 0.02, 0.01), accent, 0, -0.66, 0.125);
    legs.push(pivot);
  }

  // ---------- cuerpo ----------
  const body = new THREE.Group();
  body.position.y = 0.86;
  rig.add(body);
  const baseBodyY = body.position.y;

  add(body, rb(0.36, 0.21, 0.26, 0.07), suit, 0, 0.02, 0);
  add(body, rb(0.4, 0.14, 0.29, 0.055), armorDark, 0, 0.08, 0);
  add(body, rb(0.12, 0.12, 0.06, 0.025), armorLight, 0, 0.07, -0.15);
  add(body, rb(0.1, 0.06, 0.04, 0.02), accentAmber, 0, 0.07, -0.185);
  add(body, rb(0.14, 0.14, 0.05, 0.025), armorDark, 0, 0.07, 0.15);
  // abdomen
  add(body, capsule(0.145, 0.16), suit, 0, 0.21, 0);
  add(body, rb(0.3, 0.12, 0.23, 0.045), armorDark, 0, 0.23, 0);

  // torso
  const torso = new THREE.Group();
  torso.position.set(0, 0.3, 0);
  body.add(torso);
  add(torso, rb(0.53, 0.45, 0.37, 0.115, 4), armor, 0, 0.13, 0);
  add(torso, rb(0.43, 0.25, 0.14, 0.06), armorLight, 0, 0.19, -0.185, -0.06);
  add(torso, rb(0.3, 0.12, 0.06, 0.03), armorDark, 0, 0.31, -0.225);
  add(torso, rb(0.12, 0.04, 0.03, 0.015), accent, 0, 0.19, -0.26);
  add(torso, rb(0.26, 0.05, 0.03, 0.015), accentAmber, 0, 0.06, -0.23);
  // placas laterales
  add(torso, rb(0.09, 0.3, 0.3, 0.035), armorDark, -0.24, 0.12, 0.01);
  add(torso, rb(0.09, 0.3, 0.3, 0.035), armorDark, 0.24, 0.12, 0.01);
  // cuello
  add(torso, new THREE.CylinderGeometry(0.13, 0.15, 0.09, 14), suit, 0, 0.39, 0);
  add(torso, new THREE.TorusGeometry(0.145, 0.035, 8, 18), armorDark, 0, 0.38, 0, Math.PI / 2);

  // mochila / propulsores
  const pack = new THREE.Group();
  pack.position.set(0, 0.13, 0.235);
  torso.add(pack);
  add(pack, rb(0.37, 0.42, 0.19, 0.07), armorDark, 0, 0, 0);
  add(pack, rb(0.2, 0.36, 0.09, 0.04), armor, 0, 0.02, 0.105);
  add(pack, rb(0.24, 0.075, 0.12, 0.03), armorLight, 0, 0.18, 0.075);
  add(pack, rb(0.1, 0.06, 0.035, 0.015), accent, -0.09, 0.27, 0.09);
  add(pack, rb(0.1, 0.06, 0.035, 0.015), accent, 0.09, 0.27, 0.09);
  for (const side of [-1, 1]) {
    const thr = add(pack, new THREE.CylinderGeometry(0.055, 0.075, 0.13, 12), gunmetal, side * 0.115, -0.25, 0.02, 0, 0, 0);
    thr.rotation.x = 0.12;
    add(pack, new THREE.CylinderGeometry(0.047, 0.047, 0.03, 12), accent, side * 0.115, -0.315, 0.0, 0.12);
  }
  // identificador táctico en la espalda
  const decal = new THREE.Mesh(
    new THREE.PlaneGeometry(0.2, 0.1),
    new THREE.MeshBasicMaterial({ map: makeNumberDecal('S-07'), transparent: true, depthWrite: false, toneMapped: false })
  );
  decal.position.set(0, 0.04, 0.152);
  pack.add(decal);

  // hombreras
  for (const side of [-1, 1]) {
    const pad = add(torso, rb(0.28, 0.25, 0.34, 0.095, 4), armorLight, side * 0.39, 0.27, 0.0, 0, 0, side * -0.18);
    add(pad, rb(0.085, 0.2, 0.35, 0.03, 2), armor, side * 0.145, -0.035, 0, 0, 0, 0);
    add(pad, rb(0.15, 0.035, 0.04, 0.012), side < 0 ? accent : accentAmber, 0.02, 0.105, -0.175, 0, 0, 0);
    add(pad, rb(0.04, 0.2, 0.3, 0.018), armorDark, side * 0.145, -0.035, 0, 0, 0, side * 0.05);
  }

  // ---------- brazos ----------
  function makeArm(side) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.4, 0.23, 0.0);
    torso.add(shoulder);
    add(shoulder, capsule(0.082, 0.19), suit, 0, -0.16, 0);
    add(shoulder, rb(0.19, 0.25, 0.21, 0.07), armor, 0, -0.17, 0);
    add(shoulder, rb(0.11, 0.14, 0.07, 0.03), armorLight, 0, -0.17, -0.11);
    const elbow = new THREE.Group();
    elbow.position.set(0, -0.31, 0);
    shoulder.add(elbow);
    add(elbow, new THREE.SphereGeometry(0.09, 12, 10), armorDark, 0, 0, 0);
    add(elbow, capsule(0.075, 0.15), suit, 0, -0.12, -0.03);
    add(elbow, rb(0.19, 0.28, 0.21, 0.07), armorLight, 0, -0.15, -0.05);
    add(elbow, rb(0.1, 0.2, 0.06, 0.025), armorDark, 0, -0.15, -0.16);
    add(elbow, rb(0.16, 0.05, 0.17, 0.02), accent, 0, -0.255, -0.055);
    const hand = add(elbow, rb(0.15, 0.14, 0.17, 0.055), suit, 0, -0.33, -0.07);
    hand.rotation.x = 0.2;
    return { shoulder, elbow, hand };
  }
  const armR = makeArm(1);
  const armL = makeArm(-1);
  // postura de rifle (brazo derecho dominante, izquierdo de apoyo)
  armR.shoulder.rotation.set(0.72, 0, -0.26);
  armR.elbow.rotation.set(0.78, 0.08, 0);
  armL.shoulder.rotation.set(0.88, 0, 0.48);
  armL.elbow.rotation.set(0.68, -0.2, 0);

  // ---------- rifle de pulso ----------
  const weapon = new THREE.Group();
  weapon.position.set(0.2, 0.035, -0.36);
  torso.add(weapon);
  const wBase = weapon.position.clone();
  add(weapon, rb(0.1, 0.14, 0.48, 0.03), gunmetal, 0, 0, -0.08);
  add(weapon, rb(0.085, 0.085, 0.26, 0.025), gunLight, 0, 0.1, -0.04);
  add(weapon, rb(0.065, 0.07, 0.2, 0.02), gunmetal, 0, 0.105, -0.32);
  add(weapon, rb(0.04, 0.035, 0.12, 0.012), accent, 0, 0.152, -0.32);
  add(weapon, rb(0.035, 0.09, 0.11, 0.012), accent, 0.055, 0.0, -0.04);
  add(weapon, rb(0.035, 0.09, 0.11, 0.012), accent, -0.055, 0.0, -0.04);
  add(weapon, rb(0.075, 0.18, 0.13, 0.025), gunLight, 0, -0.13, -0.02, 0.16);
  add(weapon, new THREE.CylinderGeometry(0.032, 0.04, 0.3, 12), gunmetal, 0, 0.0, -0.46, -Math.PI / 2);
  add(weapon, new THREE.CylinderGeometry(0.05, 0.05, 0.07, 12), gunLight, 0, 0.0, -0.6, -Math.PI / 2);
  add(weapon, new THREE.CylinderGeometry(0.043, 0.043, 0.02, 12), accent, 0, 0.0, -0.635, -Math.PI / 2);
  add(weapon, rb(0.085, 0.17, 0.3, 0.04), armorDark, 0, -0.015, 0.27);
  add(weapon, rb(0.095, 0.21, 0.055, 0.02), rubber, 0, -0.01, 0.42);
  add(weapon, rb(0.025, 0.1, 0.05, 0.01), gunLight, 0, -0.1, -0.3);
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.0, -0.68);
  weapon.add(muzzle);

  // ---------- casco ----------
  const helmet = new THREE.Group();
  helmet.position.set(0, 0.42, -0.01);
  torso.add(helmet);
  const dome = add(helmet, new THREE.SphereGeometry(0.205, 22, 16), armor, 0, 0.14, 0);
  dome.scale.set(1.02, 1.04, 1.08);
  add(helmet, rb(0.24, 0.13, 0.35, 0.055), armorLight, 0, 0.265, 0.025);
  add(helmet, rb(0.085, 0.065, 0.28, 0.025), armorDark, 0, 0.315, 0.03);
  add(helmet, rb(0.31, 0.085, 0.14, 0.035), armorLight, 0, 0.205, -0.145);
  // visera dorada
  const visor = add(helmet, rb(0.255, 0.1, 0.07, 0.032), gold, 0, 0.135, -0.196, -0.12);
  visor.scale.z = 0.8;
  add(helmet, rb(0.28, 0.14, 0.17, 0.055), armorDark, 0, 0.035, -0.115);
  add(helmet, rb(0.19, 0.085, 0.08, 0.03), armor, 0, -0.015, -0.165);
  for (const side of [-1, 1]) {
    add(helmet, new THREE.CylinderGeometry(0.062, 0.062, 0.075, 14), armorDark, side * 0.205, 0.12, -0.02, 0, 0, Math.PI / 2);
    add(helmet, new THREE.CylinderGeometry(0.036, 0.036, 0.08, 12), armorLight, side * 0.215, 0.12, -0.02, 0, 0, Math.PI / 2);
    add(helmet, rb(0.045, 0.1, 0.13, 0.02), armor, side * 0.19, 0.03, -0.08);
  }
  add(helmet, rb(0.035, 0.035, 0.035, 0.01), accent, -0.228, 0.17, 0.03);
  // respiraderos
  for (const side of [-1, 1]) add(helmet, rb(0.06, 0.07, 0.035, 0.015), gunLight, side * 0.07, 0.02, -0.215);
  add(helmet, rb(0.14, 0.03, 0.035, 0.01), armorLight, 0, 0.085, -0.235);

  // escudo de energía (destello al recibir daño)
  const shieldMat = new THREE.MeshBasicMaterial({
    color: 0x66e6ff,
    transparent: true,
    opacity: 0,
    wireframe: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const shield = new THREE.Mesh(new THREE.IcosahedronGeometry(0.72, 2), shieldMat);
  shield.scale.set(0.92, 1.25, 0.92);
  shield.position.y = 0.95;
  shield.visible = false;
  rig.add(shield);

  // luz de contorno del traje
  const rim = new THREE.PointLight(0x5be7ff, 1.2, 3.4, 2);
  rim.position.set(0, 1.4, 0.45);
  rig.add(rim);

  const hero = {
    root,
    rig,
    body,
    torso,
    baseBodyY,
    legs,
    armL,
    armR,
    weapon,
    wBase,
    muzzle,
    helmet,
    shield,
    shieldMat,
    phase: 0,
    recoil: 0,
    flash: 0,
    materials: { armor, armorLight, armorDark, gold, accent },
  };
  return hero;
}

export function updateHero(hero, dt, { speedNorm = 0, time = 0, reloading = false, shieldFlash = 0 }) {
  hero.phase += dt * (4.5 + speedNorm * 6.5) * (speedNorm > 0.03 ? 1 : 0);
  const swing = Math.sin(hero.phase) * 0.68 * speedNorm;
  hero.legs[0].rotation.x = swing;
  hero.legs[1].rotation.x = -swing;
  const bob = Math.abs(Math.sin(hero.phase)) * 0.04 * speedNorm + Math.sin(time * 1.9) * 0.008;
  hero.body.position.y = hero.baseBodyY + bob;
  hero.body.rotation.z = Math.sin(hero.phase) * 0.028 * speedNorm;
  hero.body.rotation.y = Math.sin(hero.phase) * 0.05 * speedNorm;
  hero.torso.rotation.x = -0.055 * speedNorm + Math.sin(time * 1.9) * 0.008;
  hero.helmet.rotation.x = Math.sin(time * 1.3) * 0.015 - 0.02 * speedNorm;

  hero.recoil = Math.max(0, hero.recoil - dt * 9);
  const r = hero.recoil;
  hero.torso.rotation.x -= r * 0.045;
  hero.weapon.position.set(hero.wBase.x, hero.wBase.y - (reloading ? 0.13 : 0) + Math.sin(time * 1.9) * 0.006, hero.wBase.z + r * 0.15);
  if (reloading) {
    hero.weapon.rotation.x = THREE.MathUtils.lerp(hero.weapon.rotation.x, -0.55, Math.min(1, dt * 10));
    hero.weapon.rotation.z = THREE.MathUtils.lerp(hero.weapon.rotation.z, 0.42, Math.min(1, dt * 10));
    hero.weapon.rotation.y = THREE.MathUtils.lerp(hero.weapon.rotation.y, 0.22, Math.min(1, dt * 10));
    hero.armL.shoulder.rotation.x = THREE.MathUtils.lerp(hero.armL.shoulder.rotation.x, 0.35, Math.min(1, dt * 8));
  } else {
    hero.weapon.rotation.x = THREE.MathUtils.lerp(hero.weapon.rotation.x, r * 0.07, Math.min(1, dt * 16));
    hero.weapon.rotation.z = THREE.MathUtils.lerp(hero.weapon.rotation.z, 0, Math.min(1, dt * 10));
    hero.weapon.rotation.y = THREE.MathUtils.lerp(hero.weapon.rotation.y, 0, Math.min(1, dt * 10));
    hero.armL.shoulder.rotation.x = THREE.MathUtils.lerp(hero.armL.shoulder.rotation.x, 0.88, Math.min(1, dt * 8));
  }
  if (shieldFlash > 0) {
    hero.shieldFlash = Math.max(hero.shieldFlash || 0, shieldFlash);
  }
  hero.shieldFlash = Math.max(0, (hero.shieldFlash || 0) - dt * 2.8);
  const sf = hero.shieldFlash;
  hero.shield.visible = sf > 0.01;
  hero.shieldMat.opacity = sf * 0.55;
  hero.shield.rotation.y += dt * 2.5;
  hero.shield.scale.setScalar(1 + (1 - sf) * 0.16);
}

// ============================================================
// ESPECTROS · guerreros alienígenas acorazados (estilo élite)
// ============================================================
function makeHealthBar() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 20;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(0.8, 0.125, 1);
  sprite.center.set(0.5, 0.5);
  return { canvas: c, ctx: c.getContext('2d'), tex, sprite };
}

function drawHealthBar(bar, ratio, color = '#ff5d6c') {
  const ctx = bar.ctx;
  ctx.clearRect(0, 0, 128, 20);
  ctx.fillStyle = 'rgba(4,8,12,0.78)';
  ctx.fillRect(0, 3, 128, 14);
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 4, 126, 12);
  ctx.fillStyle = color;
  ctx.fillRect(5, 7, Math.max(0, 118 * ratio), 6);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(5, 7, Math.max(0, 118 * ratio), 2);
  bar.tex.needsUpdate = true;
}

export function createSpecter({ primary, accent, eye, dark = 0x17141d }) {
  const root = new THREE.Group();
  const rig = new THREE.Group();
  root.add(rig);

  const armorMat = std(primary, { metalness: 0.58, roughness: 0.36, emissive: primary, emissiveIntensity: 0.12 });
  const accentMat = std(accent, { metalness: 0.55, roughness: 0.33, emissive: accent, emissiveIntensity: 0.22 });
  const darkMat = std(dark, { metalness: 0.45, roughness: 0.58, emissive: 0x000000, emissiveIntensity: 0.2 });
  const suitMat = std(0x0e1015, { metalness: 0.2, roughness: 0.86 });
  const gunMat = std(0x22262f, { metalness: 0.82, roughness: 0.32 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(eye).multiplyScalar(2.6), toneMapped: false });
  const energyMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(eye).multiplyScalar(2.2), toneMapped: false });
  const armorMats = [armorMat, accentMat];

  const add = (parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.castShadow = true;
    parent.add(m);
    return m;
  };

  // piernas digitígradas
  const legs = [];
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.15, 0.85, 0);
    rig.add(pivot);
    add(pivot, rb(0.2, 0.36, 0.25, 0.075), armorMat, 0, -0.2, -0.035, 0.22);
    add(pivot, new THREE.SphereGeometry(0.1, 12, 10), accentMat, 0, -0.4, 0.055);
    add(pivot, rb(0.16, 0.36, 0.2, 0.06), accentMat, 0, -0.57, 0.0, -0.28);
    add(pivot, rb(0.1, 0.25, 0.07, 0.03), darkMat, 0, -0.57, -0.095, -0.28);
    add(pivot, rb(0.19, 0.16, 0.35, 0.06), armorMat, 0, -0.775, -0.085);
    add(pivot, rb(0.15, 0.11, 0.15, 0.035), darkMat, 0, -0.755, -0.23);
    add(pivot, rb(0.2, 0.045, 0.37, 0.02), suitMat, 0, -0.845, -0.085);
    legs.push(pivot);
  }

  const body = new THREE.Group();
  body.position.y = 0.9;
  rig.add(body);
  const baseBodyY = body.position.y;

  // pelvis y abdomen
  add(body, rb(0.38, 0.22, 0.28, 0.08), darkMat, 0, 0.0, 0);
  add(body, rb(0.24, 0.18, 0.08, 0.035), armorMat, 0, -0.01, -0.145);
  add(body, rb(0.14, 0.08, 0.05, 0.02), energyMat, 0, -0.01, -0.19);
  add(body, capsule(0.15, 0.15), suitMat, 0, 0.18, 0.01);

  // torso inclinado hacia delante
  const torso = new THREE.Group();
  torso.position.set(0, 0.27, 0);
  torso.rotation.x = -0.12;
  body.add(torso);
  add(torso, rb(0.55, 0.47, 0.4, 0.115, 4), armorMat, 0, 0.13, 0);
  add(torso, rb(0.42, 0.27, 0.13, 0.06), accentMat, 0, 0.19, -0.205);
  add(torso, rb(0.2, 0.07, 0.05, 0.02), darkMat, 0, 0.19, -0.275);
  add(torso, rb(0.1, 0.1, 0.04, 0.02), energyMat, 0, 0.19, -0.3, 0, 0, Math.PI / 4);
  add(torso, rb(0.3, 0.07, 0.035, 0.015), armorMat, 0, 0.055, -0.225);
  add(torso, rb(0.36, 0.3, 0.1, 0.04), darkMat, 0, 0.13, 0.19);
  add(torso, rb(0.14, 0.26, 0.08, 0.035), accentMat, 0, 0.13, 0.245);
  // espina dorsal
  for (let i = 0; i < 3; i++) add(torso, rb(0.08, 0.055, 0.08, 0.02), armorMat, 0, 0.04 + i * 0.09, 0.3);
  add(torso, new THREE.CylinderGeometry(0.14, 0.17, 0.1, 14), suitMat, 0, 0.41, -0.01);

  // hombreras angulosas
  for (const side of [-1, 1]) {
    const pad = add(torso, rb(0.34, 0.27, 0.4, 0.1, 4), armorMat, side * 0.42, 0.29, 0.0, 0, 0, side * -0.22);
    add(pad, rb(0.12, 0.22, 0.42, 0.045, 2), accentMat, side * 0.13, -0.05, 0, 0, 0, 0);
    add(pad, rb(0.2, 0.045, 0.05, 0.015), energyMat, 0, 0.105, -0.195);
    add(pad, rb(0.2, 0.045, 0.05, 0.015), energyMat, 0, 0.105, 0.195);
  }

  // brazos
  function makeArm(side) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.43, 0.23, 0);
    torso.add(shoulder);
    add(shoulder, capsule(0.088, 0.2), suitMat, 0, -0.16, 0);
    add(shoulder, rb(0.2, 0.26, 0.22, 0.07), armorMat, 0, -0.17, 0);
    const elbow = new THREE.Group();
    elbow.position.set(0, -0.32, 0);
    shoulder.add(elbow);
    add(elbow, new THREE.SphereGeometry(0.095, 12, 10), accentMat, 0, 0, 0);
    add(elbow, capsule(0.075, 0.16), suitMat, 0, -0.13, 0);
    add(elbow, rb(0.2, 0.31, 0.22, 0.075), accentMat, 0, -0.15, -0.01);
    add(elbow, rb(0.11, 0.21, 0.06, 0.025), armorMat, 0, -0.15, -0.115);
    add(elbow, rb(0.18, 0.055, 0.19, 0.02), energyMat, 0, -0.265, -0.005);
    const hand = add(elbow, rb(0.16, 0.15, 0.19, 0.055), suitMat, 0, -0.35, -0.02);
    hand.rotation.x = 0.15;
    return { shoulder, elbow, hand };
  }
  const armR = makeArm(1);
  const armL = makeArm(-1);
  armR.shoulder.rotation.set(0.85, 0, -0.3);
  armR.elbow.rotation.set(0.65, 0.12, 0);
  armL.shoulder.rotation.set(0.32, 0, 0.34);
  armL.elbow.rotation.set(0.45, 0, 0);

  // pistola de plasma
  const weapon = new THREE.Group();
  weapon.position.set(0.2, 0.07, -0.45);
  torso.add(weapon);
  add(weapon, rb(0.11, 0.17, 0.36, 0.04), gunMat, 0, 0, -0.06);
  add(weapon, rb(0.08, 0.14, 0.2, 0.035), armorMat, 0, 0.025, -0.2);
  add(weapon, rb(0.055, 0.055, 0.16, 0.02), energyMat, 0, 0.08, -0.08);
  add(weapon, new THREE.CylinderGeometry(0.035, 0.045, 0.12, 10), gunMat, 0, 0.0, -0.31, -Math.PI / 2);
  add(weapon, new THREE.SphereGeometry(0.042, 10, 8), energyMat, 0, 0.0, -0.38);
  add(weapon, rb(0.075, 0.19, 0.1, 0.03), darkMat, 0, -0.14, 0.05, 0.2);
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0, -0.44);
  weapon.add(muzzle);

  // cabeza alargada tipo élite
  const head = new THREE.Group();
  head.position.set(0, 0.46, -0.06);
  head.rotation.x = 0.14;
  torso.add(head);
  add(head, rb(0.28, 0.27, 0.4, 0.105, 4), armorMat, 0, 0.07, 0.03);
  add(head, rb(0.2, 0.15, 0.44, 0.065, 3), accentMat, 0, 0.16, 0.14); // cresta posterior
  add(head, rb(0.09, 0.08, 0.5, 0.035), armorMat, 0, 0.235, 0.1);
  add(head, rb(0.235, 0.19, 0.14, 0.055), darkMat, 0, 0.0, -0.14);
  add(head, rb(0.26, 0.075, 0.15, 0.03), accentMat, 0, 0.095, -0.19, -0.12);
  // ojos brillantes
  for (const side of [-1, 1]) {
    add(head, new THREE.SphereGeometry(0.043, 12, 10), eyeMat, side * 0.072, 0.02, -0.215);
    add(head, rb(0.1, 0.035, 0.06, 0.015), darkMat, side * 0.076, 0.075, -0.235, -0.25, 0, side * -0.22);
  }
  // mandíbulas
  const boneMat = std(0xcfc3a6, { metalness: 0.2, roughness: 0.55 });
  const mands = [
    [-0.075, -0.095, -0.225, 0.15],
    [0.075, -0.095, -0.225, -0.15],
    [-0.115, -0.065, -0.185, 0.45],
    [0.115, -0.065, -0.185, -0.45],
  ];
  for (const [mx, my, mz, rz] of mands) {
    add(head, new THREE.ConeGeometry(0.036, 0.17, 5), boneMat, mx, my, mz, -2.65, 0, rz);
  }
  add(head, rb(0.11, 0.055, 0.06, 0.02), boneMat, 0, -0.045, -0.225);
  // respiraderos laterales
  for (const side of [-1, 1]) {
    add(head, new THREE.CylinderGeometry(0.05, 0.055, 0.16, 10), darkMat, side * 0.155, 0.05, -0.03, 0, 0, Math.PI / 2);
    add(head, rb(0.045, 0.035, 0.22, 0.015), energyMat, side * 0.175, 0.15, 0.07);
  }

  // escudo de sobrecarga (cuando está aturdido/vulnerable)
  const shieldMat = new THREE.MeshBasicMaterial({
    color: 0x7fd8ff,
    transparent: true,
    opacity: 0.28,
    wireframe: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const shield = new THREE.Mesh(new THREE.IcosahedronGeometry(0.86, 1), shieldMat);
  shield.scale.set(0.86, 1.25, 0.86);
  shield.position.y = 0.96;
  shield.visible = false;
  rig.add(shield);

  // barra de vida flotante
  const bar = makeHealthBar();
  bar.sprite.position.set(0, 2.12, 0);
  bar.sprite.visible = false;
  root.add(bar.sprite);

  return {
    root,
    rig,
    body,
    torso,
    baseBodyY,
    legs,
    armL,
    armR,
    weapon,
    muzzle,
    head,
    shield,
    shieldMat,
    bar,
    armorMat,
    accentMat,
    darkMat,
    eyeMat,
    energyMat,
    armorMats,
    base: {
      primary: new THREE.Color(primary),
      accent: new THREE.Color(accent),
      eye: new THREE.Color(eye),
    },
    phase: Math.random() * Math.PI * 2,
    hitFlash: 0,
    chargeGlow: 0,
    frightened: false,
    _colorDirty: true,
  };
}

export function updateSpecter(model, dt, { speedNorm = 0, time = 0, frightened = false, charging = 0 }) {
  model.phase += dt * (3.4 + speedNorm * 6.5) * (speedNorm > 0.03 ? 1 : 0);
  const swing = Math.sin(model.phase) * 0.55 * speedNorm;
  model.legs[0].rotation.x = swing;
  model.legs[1].rotation.x = -swing;
  const bob = Math.abs(Math.sin(model.phase)) * 0.035 * speedNorm + Math.sin(time * 2.2 + model.phase) * 0.012;
  model.body.position.y = model.baseBodyY + bob;
  model.torso.rotation.z = Math.sin(model.phase) * 0.035 * speedNorm;
  model.torso.rotation.x = -0.12 - 0.06 * speedNorm;
  model.head.rotation.y = Math.sin(time * 0.9 + model.phase) * 0.12;
  model.shield.rotation.y += dt * (frightened ? 3.6 : 1);
  model.shield.rotation.x += dt * 0.7;
  if (frightened) {
    model.rig.position.x = Math.sin(time * 38 + model.phase) * 0.015;
  } else {
    model.rig.position.x = 0;
  }
  // brillo de carga del arma
  model.chargeGlow = Math.max(0, Math.min(1, charging));
  const charge = model.chargeGlow;
  model.eyeMat.color.copy(model.base.eye).multiplyScalar((frightened ? 1.6 : 2.6) + charge * 3.5);
  model.energyMat.color.copy(model.base.eye).multiplyScalar((frightened ? 1.5 : 2.2) + charge * 2.5);
  model.weapon.scale.setScalar(1 + charge * (0.12 + Math.sin(time * 46) * 0.035));
}

export function setSpecterFrightened(model, frightened) {
  if (model.frightened === frightened) return;
  model.frightened = frightened;
  if (frightened) {
    model.armorMat.color.setHex(0x2757ff);
    model.armorMat.emissive.setHex(0x1b46ff);
    model.armorMat.emissiveIntensity = 0.6;
    model.accentMat.color.setHex(0x79c9ff);
    model.accentMat.emissive.setHex(0x3d9dff);
    model.accentMat.emissiveIntensity = 0.9;
    model.eyeMat.color.setHex(0xffffff);
    model.shield.visible = true;
  } else {
    model.armorMat.color.copy(model.base.primary);
    model.armorMat.emissive.copy(model.base.primary);
    model.armorMat.emissiveIntensity = 0.12;
    model.accentMat.color.copy(model.base.accent);
    model.accentMat.emissive.copy(model.base.accent);
    model.accentMat.emissiveIntensity = 0.22;
    model.shield.visible = false;
  }
}

export function updateSpecterHealthBar(model, hp, maxHp, frightened = false) {
  if (hp >= maxHp && !frightened) {
    model.bar.sprite.visible = false;
    return;
  }
  if (frightened) {
    model.bar.sprite.visible = false;
    return;
  }
  model.bar.sprite.visible = true;
  drawHealthBar(model.bar, Math.max(0, hp / maxHp), '#ff5d6c');
}

export function setSpecterFlash(model, amount) {
  model.hitFlash = Math.max(model.hitFlash || 0, amount);
}

export function tickSpecterFlash(model, dt) {
  if (!model.hitFlash) return;
  model.hitFlash = Math.max(0, model.hitFlash - dt * 6);
  const k = model.hitFlash;
  if (model.frightened) {
    model.armorMat.emissive.setRGB(0.1 + k * 0.9, 0.27 + k * 0.8, 1.0);
  } else {
    model.armorMat.emissive.copy(model.base.primary).lerp(new THREE.Color(1, 1, 1), k);
    model.accentMat.emissive.copy(model.base.accent).lerp(new THREE.Color(1, 1, 1), k);
  }
}
