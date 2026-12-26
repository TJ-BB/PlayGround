// ============================================================
// PROTOCOLO ESPECTRO · bucle principal, combate, progresión y UI
// ============================================================
import * as THREE from 'three';
import {
  CELL, MAP_DEFS, parseMaze, cellToWorld, worldToCell, bfsMaze,
  rayWallDistance, hasLineOfSight, resolveCircle, clamp,
} from './maze.js';
import { createEngine, buildWorld, updateWorld } from './world.js';
import {
  createHero, updateHero, createSpecter, updateSpecter,
  setSpecterFrightened, updateSpecterHealthBar, setSpecterFlash, tickSpecterFlash,
} from './models.js';
import { SoundEngine } from './audio.js';
import {
  SAVE_KEY, sleep, pad2, fmtTime, rand, shuffle, lerpAngle, easeOutBack,
  UPGRADES, RARITY_LABEL, upgradeCost, SPECTER_TYPES, TIPS,
} from './config.js';

const $ = (id) => document.getElementById(id);
const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;

// ------------------------------------------------------------
// Referencias del DOM
// ------------------------------------------------------------
const canvas = $('game-canvas');
const fxPower = $('fx-power');
const fxDamage = $('fx-damage');
const fxLow = $('fx-low');
const hud = $('hud');
const hudCredits = $('hud-credits');
const creditsBox = hudCredits.parentElement;
const hudHealthFill = $('hud-health-fill');
const hudHealthNum = $('hud-health-num');
const hudSectorChip = $('hud-sector-chip');
const hudSectorName = $('hud-sector-name');
const hudDifficulty = $('hud-difficulty');
const hudOrbsFill = $('hud-orbs-fill');
const hudOrbsNum = $('hud-orbs-num');
const hudObjective = $('hud-objective');
const hudObjectiveText = $('hud-objective-text');
const powerMeter = $('hud-power');
const powerFill = $('hud-power-fill');
const powerNum = $('hud-power-num');
const hudEnemies = $('hud-enemies');
const minimap = $('minimap');
const mctx = minimap.getContext('2d');
const btnMuteHud = $('btn-mute-hud');
const btnPause = $('btn-pause');
const crosshair = $('crosshair');
const hitmarker = $('hitmarker');
const reloadWrap = $('reload-wrap');
const reloadRing = reloadWrap.querySelector('.reload-ring');
const reloadText = $('reload-text');
const powerBanner = $('power-banner');
const interactTip = $('interact-tip');
const toastsEl = $('toasts');
const dmgLayer = $('dmg-layer');
const hudAmmo = $('hud-ammo');
const hudReserve = $('hud-reserve');
const hudAmmoFill = $('hud-ammo-fill');
const ammoBar = hudAmmoFill.parentElement;
const weaponState = $('weapon-state');
const joystickZone = $('joystick-zone');
const joystickBase = $('joystick-base');
const joystickKnob = $('joystick-knob');
const btnTouchReload = $('btn-touch-reload');
const btnTouchFire = $('btn-touch-fire');

const loadingScreen = $('screen-loading');
const loadingText = $('loading-text');
const startScreen = $('screen-start');
const pauseScreen = $('screen-pause');
const deathScreen = $('screen-death');
const shopScreen = $('screen-shop');
const helpScreen = $('screen-help');
const fader = $('screen-fader');

const btnStart = $('btn-start');
const btnStartSub = $('btn-start-sub');
const btnHow = $('btn-how');
const btnHelpTop = $('btn-help-top');
const btnMuteMenu = $('btn-mute-menu');
const statBest = $('stat-best');
const statCredits = $('stat-credits');
const statUpgrades = $('stat-upgrades');
const statKills = $('stat-kills');
const tipText = $('tip-text');
const menuSectorLine = $('menu-sector-line');

const pauseSector = $('pause-sector');
const pauseCredits = $('pause-credits');
const pauseOrbs = $('pause-orbs');
const btnResume = $('btn-resume');
const btnHelpPause = $('btn-help-pause');
const btnAbandon = $('btn-abandon');

const deathSector = $('death-sector');
const deathOrbs = $('death-orbs');
const deathKills = $('death-kills');
const deathCredits = $('death-credits');
const deathTime = $('death-time');
const btnRespawn = $('btn-respawn');
const btnDeathMenu = $('btn-death-menu');

const shopKicker = $('shop-kicker');
const shopSub = $('shop-sub');
const shopCredits = $('shop-credits');
const shopWallet = shopCredits.closest('.shop-wallet');
const shopSummary = $('shop-summary');
const shopOffers = $('shop-offers');
const btnNextSector = $('btn-next-sector');
const btnNextSub = $('btn-next-sub');

const btnHelpClose = $('btn-help-close');
const btnHelpOk = $('btn-help-ok');

// ------------------------------------------------------------
// Perfil persistente
// ------------------------------------------------------------
function defaultProfile() {
  return { credits: 0, upgrades: {}, bestSector: 1, kills: 0, muted: false };
}
let profile = defaultProfile();
let dirty = false;

function loadProfile() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return;
    const data = JSON.parse(raw);
    profile = { ...defaultProfile(), ...data, upgrades: { ...(data.upgrades || {}) } };
    for (const k of Object.keys(profile.upgrades)) {
      const def = UPGRADES.find((u) => u.id === k);
      if (!def) delete profile.upgrades[k];
      else profile.upgrades[k] = Math.max(0, Math.min(def.max, Math.floor(Number(profile.upgrades[k]) || 0)));
    }
    profile.credits = Math.max(0, Math.floor(Number(profile.credits) || 0));
    profile.bestSector = Math.max(1, Math.floor(Number(profile.bestSector) || 1));
    profile.kills = Math.max(0, Math.floor(Number(profile.kills) || 0));
    profile.muted = !!profile.muted;
  } catch (err) {
    profile = defaultProfile();
  }
}
function saveProfile() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(profile));
    dirty = false;
  } catch (err) { /* almacenamiento no disponible */ }
}
function markDirty() { dirty = true; }

// Estadísticas derivadas del perfil
const stat = (id) => profile.upgrades[id] || 0;
const maxHp = () => 100 + stat('health') * 25;
const magSize = () => 24 + stat('ammo') * 6;
const reserveMax = () => 120 + stat('ammo') * 30 + stat('reserve') * 40;
const reloadTime = () => 1.35 * (1 - stat('reload') * 0.15);
const moveSpeed = () => 4.3 * (1 + stat('speed') * 0.08);
const pickupRadius = () => 0.62 * (1 + stat('magnet') * 0.35);
const powerDuration = () => 8 + stat('power') * 2;
const creditMul = () => 1 + stat('credits') * 0.15;
const critChance = () => stat('crit') * 0.10;
const shotDamage = () => 16 * (1 + stat('damage') * 0.20);
const totalUpgradeLevels = () => UPGRADES.reduce((sum, u) => sum + stat(u.id), 0);

// ------------------------------------------------------------
// Estado global
// ------------------------------------------------------------
const audio = new SoundEngine();
let engine = null;
let scene = null;
let camera = null;
let hero = null;
let world = null;
let maze = null;

let state = 'loading';
let helpOpen = false;
let sector = 1;
let time = 0;
let lastTime = performance.now();
let quality = 2;
let perfAcc = 0;
let perfFrames = 0;
let saveTimer = 0;

let run = { orbs: 0, kills: 0, credits: 0, time: 0 };
let sectorStats = { orbs: 0, kills: 0, credits: 0, time: 0, totalOrbs: 0, bonus: 0 };

const player = { x: 0, z: 0, vx: 0, vz: 0, speed: 0 };
let camYaw = 0;
let camPitch = -0.06;
let heroYaw = 0;
let hp = 100;
let mag = 24;
let reserve = 120;
let reloading = false;
let reloadTimer = 0;
let reloadTotal = 1;
let fireCooldown = 0;
let emptyClickCd = 0;
let invulnTimer = 0;
let timeSinceDamage = 99;
let shake = 0;
let damageFlash = 0;
let crateMsgCd = 0;
let powerTimer = 0;
let powerMax = 8;
let powerWarned = false;
let portalActive = false;
let pendingShop = 0;
let levelToken = 0;

let keys = {};
let firing = false;
let lockFailed = false;
let wasLocked = false;
const joystick = { active: false, x: 0, y: 0, mag: 0 };

let enemies = [];
let distField = null;
let bfsCell = { x: -1, y: -1 };
let bfsTimer = 0;
let offers = [];
let tipIndex = 0;
let tipTimer = 0;

const ORB_COLOR = new THREE.Color(0xffd15c);
const CORE_COLOR = new THREE.Color(0xff4fd8);
const AMMO_COLOR = new THREE.Color(0x35d8ff);
const HEALTH_COLOR = new THREE.Color(0x7dff9b);
const TRACER_COLOR = 0x9ff4ff;

// ------------------------------------------------------------
// Utilidades de HUD
// ------------------------------------------------------------
function setText(el, v) {
  if (el && el._t !== v) { el._t = v; el.textContent = v; }
}
function setStyle(el, prop, v) {
  if (!el) return;
  el._st = el._st || {};
  if (el._st[prop] !== v) { el._st[prop] = v; el.style[prop] = v; }
}
function toast(html, cls = '', ms = 2200) {
  const el = document.createElement('div');
  el.className = 'toast ' + cls;
  el.innerHTML = html;
  toastsEl.appendChild(el);
  while (toastsEl.children.length > 4) toastsEl.firstChild.remove();
  setTimeout(() => {
    el.classList.add('out');
    setTimeout(() => el.remove(), 300);
  }, ms);
}
const _projV = new THREE.Vector3();
function project(x, y, z) {
  _projV.set(x, y, z);
  camera.updateMatrixWorld();
  _projV.project(camera);
  if (_projV.z > 1 || _projV.z < -1) return null;
  return { x: (_projV.x * 0.5 + 0.5) * window.innerWidth, y: (-_projV.y * 0.5 + 0.5) * window.innerHeight };
}
function dmgNumber(x, y, z, text, cls = '') {
  const p = project(x, y, z);
  if (!p) return;
  const el = document.createElement('div');
  el.className = 'dmg-num ' + cls;
  el.textContent = text;
  el.style.left = p.x.toFixed(1) + 'px';
  el.style.top = p.y.toFixed(1) + 'px';
  dmgLayer.appendChild(el);
  while (dmgLayer.children.length > 26) dmgLayer.firstChild.remove();
  setTimeout(() => el.remove(), 700);
}
function showHitmarker(cls = '') {
  hitmarker.className = 'hitmarker';
  void hitmarker.offsetWidth;
  hitmarker.className = 'hitmarker show' + (cls ? ' ' + cls : '');
}
function bumpCredits() {
  creditsBox.classList.remove('bump');
  void creditsBox.offsetWidth;
  creditsBox.classList.add('bump');
}

// ------------------------------------------------------------
// Pantallas y estados
// ------------------------------------------------------------
function showScreen(el) { el.classList.remove('is-hidden'); }
function hideScreen(el) { el.classList.add('is-hidden'); }
function hideAllScreens() {
  [startScreen, pauseScreen, deathScreen, shopScreen, helpScreen].forEach(hideScreen);
  helpOpen = false;
}
function setState(s) {
  state = s;
  document.body.classList.remove('state-loading', 'state-menu', 'state-playing', 'state-paused', 'state-dead', 'state-shop', 'state-transition');
  document.body.classList.add('state-' + s);
  if (s !== 'playing') fxLow.classList.remove('on');
}
function showFader(on) { fader.classList.toggle('show', on); }

function applyMuteUI() {
  const href = profile.muted ? '#i-mute' : '#i-sound';
  for (const btn of [btnMuteMenu, btnMuteHud]) {
    const use = btn.querySelector('use');
    if (use) use.setAttribute('href', href);
    btn.title = profile.muted ? 'Activar sonido (M)' : 'Silenciar (M)';
    btn.setAttribute('aria-label', profile.muted ? 'Activar sonido' : 'Silenciar');
  }
}
function toggleMute() {
  profile.muted = !profile.muted;
  audio.setMuted(profile.muted);
  applyMuteUI();
  saveProfile();
  if (!profile.muted) audio.ui();
}
function openHelp() {
  if (helpOpen) return;
  helpOpen = true;
  showScreen(helpScreen);
  audio.ui();
}
function closeHelp() {
  if (!helpOpen) return;
  helpOpen = false;
  hideScreen(helpScreen);
  audio.ui();
}

function updateMenuUI() {
  setText(statBest, pad2(profile.bestSector));
  setText(statCredits, String(profile.credits));
  setText(statUpgrades, String(totalUpgradeLevels()));
  setText(statKills, String(profile.kills));
  const def0 = MAP_DEFS[0];
  setText(btnStartSub, `SECTOR 01 · ${def0.name}`);
  setText(menuSectorLine, `SECTOR 01 — ${def0.name}`);
}
function rotateTip() {
  tipIndex = (tipIndex + 1) % TIPS.length;
  tipText.style.opacity = '0';
  setTimeout(() => {
    tipText.innerHTML = TIPS[tipIndex];
    tipText.style.opacity = '1';
  }, 260);
}

// ------------------------------------------------------------
// Pools de efectos: trazadoras, fogonazo, plasma enemigo, botín
// ------------------------------------------------------------
const tracers = [];
let muzzleFlash = null;
let muzzleFlashLife = 0;
const projectiles = [];
const drops = [];
let dropGeo = null;
const dropMats = {};

function initPools() {
  for (let i = 0; i < 14; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: TRACER_COLOR, transparent: true, opacity: 0.95,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.032, 1), mat);
    mesh.visible = false;
    mesh.frustumCulled = false;
    scene.add(mesh);
    tracers.push({ mesh, mat, life: 0 });
  }
  muzzleFlash = new THREE.Sprite(new THREE.SpriteMaterial({
    map: engine.glowTex, color: 0xbdf6ff, transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  }));
  muzzleFlash.scale.setScalar(0.9);
  muzzleFlash.visible = false;
  scene.add(muzzleFlash);

  for (let i = 0; i < 28; i++) {
    const group = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), mat);
    group.add(core);
    const gmat = new THREE.SpriteMaterial({
      map: engine.glowTex, color: 0xffffff, transparent: true, opacity: 0.9,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    });
    const glow = new THREE.Sprite(gmat);
    glow.scale.set(0.85, 0.85, 1);
    group.add(glow);
    group.visible = false;
    scene.add(group);
    projectiles.push({ group, mat, gmat, active: false, vx: 0, vy: 0, vz: 0, life: 0, damage: 0 });
  }

  dropGeo = new THREE.OctahedronGeometry(0.13, 0);
  dropMats.ammo = new THREE.MeshBasicMaterial({ color: AMMO_COLOR.clone().multiplyScalar(2.2), toneMapped: false });
  dropMats.health = new THREE.MeshBasicMaterial({ color: HEALTH_COLOR.clone().multiplyScalar(2.2), toneMapped: false });
}

function spawnTracer(start, end, color = TRACER_COLOR) {
  const len = start.distanceTo(end);
  if (len < 0.08) return;
  const t = tracers.find((x) => x.life <= 0) || tracers[0];
  t.mesh.position.copy(start).add(end).multiplyScalar(0.5);
  t.mesh.lookAt(end);
  t.mesh.scale.set(1, 1, len);
  t.mat.color.setHex(color);
  t.mat.opacity = 0.95;
  t.mesh.visible = true;
  t.life = 0.075;
}
function updateTracers(dt) {
  for (const t of tracers) {
    if (t.life <= 0) continue;
    t.life -= dt;
    if (t.life <= 0) { t.mesh.visible = false; continue; }
    t.mat.opacity = (t.life / 0.075) * 0.95;
  }
}
function updateMuzzleFlash(dt) {
  if (muzzleFlashLife <= 0) return;
  muzzleFlashLife -= dt;
  const k = Math.max(0, muzzleFlashLife / 0.055);
  muzzleFlash.material.opacity = k;
  muzzleFlash.scale.setScalar(0.75 + (1 - k) * 0.75);
  if (muzzleFlashLife <= 0) muzzleFlash.visible = false;
}

function spawnDrop(type, x, z) {
  const mesh = new THREE.Mesh(dropGeo, dropMats[type]);
  mesh.position.set(x, 0.45, z);
  scene.add(mesh);
  const gmat = new THREE.SpriteMaterial({
    map: engine.glowTex, color: type === 'ammo' ? 0x35d8ff : 0x7dff9b, transparent: true, opacity: 0.7,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  });
  const glow = new THREE.Sprite(gmat);
  glow.scale.set(0.9, 0.9, 1);
  glow.position.copy(mesh.position);
  scene.add(glow);
  drops.push({ type, mesh, glow, gmat, x, z, life: 20, phase: Math.random() * 6.28 });
}
function updateDrops(dt) {
  for (let i = drops.length - 1; i >= 0; i--) {
    const d = drops[i];
    d.life -= dt;
    const y = 0.42 + Math.sin(time * 3 + d.phase) * 0.08;
    d.mesh.position.y = y;
    d.glow.position.y = y;
    d.mesh.rotation.y = time * 2.4 + d.phase;
    const dx = player.x - d.x, dz = player.z - d.z;
    let remove = d.life <= 0;
    if (!remove && dx * dx + dz * dz < 1.15 * 1.15) {
      if (d.type === 'ammo') {
        if (reserve < reserveMax()) {
          reserve = Math.min(reserveMax(), reserve + 14);
          audio.pickup();
          dmgNumber(d.x, 1.0, d.z, '+14 MUNICIÓN', 'absorb');
          remove = true;
        }
      } else if (hp < maxHp()) {
        const heal = Math.min(18, maxHp() - hp);
        hp += heal;
        audio.pickup();
        dmgNumber(d.x, 1.0, d.z, `+${Math.round(heal)} VIDA`, 'crit');
        remove = true;
      }
    }
    if (remove) {
      scene.remove(d.mesh);
      scene.remove(d.glow);
      d.gmat.dispose();
      drops.splice(i, 1);
    }
  }
}

// ------------------------------------------------------------
// HUD: vitales, objetivo, arma, sobrecarga, recarga, radar
// ------------------------------------------------------------
function updateHud() {
  if (!world) return;
  setText(hudCredits, String(profile.credits));
  const mh = maxHp();
  const ratio = Math.max(0, Math.min(1, hp / mh));
  setStyle(hudHealthFill, 'clipPath', `inset(0 ${((1 - ratio) * 100).toFixed(1)}% 0 0)`);
  setText(hudHealthNum, String(Math.ceil(hp)));
  const low = ratio < 0.3;
  if (hudHealthNum._low !== low) { hudHealthNum._low = low; hudHealthNum.classList.toggle('low', low); }
  fxLow.classList.toggle('on', low && state === 'playing');

  setText(hudSectorChip, `SECTOR ${pad2(sector)}`);
  setText(hudSectorName, world.maze.name);
  setText(hudDifficulty, `AMENAZA ${sector}`);

  const total = Math.max(1, sectorStats.totalOrbs);
  setStyle(hudOrbsFill, 'width', `${Math.min(100, (sectorStats.orbs / total) * 100).toFixed(1)}%`);
  setText(hudOrbsNum, `${sectorStats.orbs} / ${sectorStats.totalOrbs}`);

  const alive = enemies.reduce((n, e) => n + (e.dead ? 0 : 1), 0);
  setText(hudEnemies, `${alive} ${alive === 1 ? 'ESPECTRO' : 'ESPECTROS'}`);

  const objOpen = portalActive;
  if (hudObjective._open !== objOpen) { hudObjective._open = objOpen; hudObjective.classList.toggle('open', objOpen); }
  setText(hudObjectiveText, objOpen ? 'VUELVE AL PORTAL DE EXTRACCIÓN' : 'RECOLECTA LOS NÚCLEOS DE ENERGÍA');
  const tipOn = objOpen && state === 'playing';
  if (interactTip._on !== tipOn) { interactTip._on = tipOn; interactTip.classList.toggle('show', tipOn); }
  setText(interactTip, tipOn ? 'PORTAL DE EXTRACCIÓN ACTIVO · REGRESA AL CENTRO' : '');

  const ms = magSize();
  setText(hudAmmo, String(mag));
  setText(hudReserve, String(reserve));
  setStyle(hudAmmoFill, 'width', `${Math.max(0, Math.min(100, (mag / ms) * 100)).toFixed(1)}%`);
  const lowAmmo = mag <= Math.max(1, Math.floor(ms * 0.25));
  if (hudAmmo._low !== lowAmmo) { hudAmmo._low = lowAmmo; hudAmmo.classList.toggle('low', lowAmmo); }
  if (hudAmmo._rel !== reloading) { hudAmmo._rel = reloading; hudAmmo.classList.toggle('reloading', reloading); }
  if (ammoBar._low !== lowAmmo) { ammoBar._low = lowAmmo; ammoBar.classList.toggle('low', lowAmmo); }

  let ws = 'LISTO', wc = '';
  if (reloading) { ws = 'RECARGANDO'; wc = 'reloading'; }
  else if (mag === 0 && reserve === 0) { ws = 'SIN MUNICIÓN'; wc = 'empty'; }
  else if (powerTimer > 0) { ws = 'SOBRECARGA'; wc = 'power'; }
  if (weaponState._t !== ws) { weaponState._t = ws; weaponState.innerHTML = '<i></i> ' + ws; }
  if (weaponState._c !== wc) { weaponState._c = wc; weaponState.className = 'weapon-state' + (wc ? ' ' + wc : ''); }
}

function updatePowerUI() {
  const active = powerTimer > 0;
  if (powerMeter._on !== active) {
    powerMeter._on = active;
    powerMeter.classList.toggle('active', active);
    powerBanner.classList.toggle('show', active);
    fxPower.classList.toggle('on', active);
  }
  const ending = active && powerTimer < 2.2;
  if (powerBanner._end !== ending) { powerBanner._end = ending; powerBanner.classList.toggle('ending', ending); }
  if (active) {
    setStyle(powerFill, 'width', `${Math.max(0, Math.min(100, (powerTimer / powerMax) * 100)).toFixed(1)}%`);
    setText(powerNum, `${Math.max(0, powerTimer).toFixed(1)}s`);
  }
}
function endPower() {
  powerWarned = false;
  audio.powerEnd();
  powerMeter._on = false;
  powerMeter.classList.remove('active');
  powerBanner._end = false;
  powerBanner.classList.remove('show', 'ending');
  fxPower.classList.remove('on');
}

function updateReloadUI() {
  if (reloadWrap._on !== reloading) { reloadWrap._on = reloading; reloadWrap.classList.toggle('show', reloading); }
  if (btnTouchReload._on !== reloading) { btnTouchReload._on = reloading; btnTouchReload.classList.toggle('active', reloading); }
  if (reloading) {
    const pct = Math.max(0, Math.min(100, (1 - reloadTimer / reloadTotal) * 100));
    reloadRing.style.setProperty('--p', pct.toFixed(0));
    setText(reloadText, `RECARGANDO ${Math.round(pct)}%`);
  }
}

function drawMinimap() {
  const W = 352, H = 352;
  mctx.clearRect(0, 0, W, H);
  if (!maze || !world) return;
  const cols = maze.cols, rows = maze.rows;
  const scale = Math.min(W / cols, H / rows);
  const ox = (W - cols * scale) / 2;
  const oy = (H - rows * scale) / 2;
  const accent = world.theme.accentCss || '#43e8ff';

  mctx.fillStyle = 'rgba(96, 150, 190, 0.3)';
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (maze.grid[y][x] === '#') mctx.fillRect(ox + x * scale, oy + y * scale, scale + 0.6, scale + 0.6);
    }
  }
  // núcleos dorados
  mctx.fillStyle = 'rgba(255, 209, 92, 0.85)';
  const os = Math.max(1.8, scale * 0.17);
  for (const o of world.orbs) {
    if (!o.active) continue;
    mctx.fillRect(ox + (o.cx + 0.5) * scale - os / 2, oy + (o.cy + 0.5) * scale - os / 2, os, os);
  }
  // núcleos de sobrecarga
  for (const c of world.cores) {
    if (!c.active) continue;
    const px = ox + (c.cx + 0.5) * scale, py = oy + (c.cy + 0.5) * scale;
    mctx.fillStyle = '#ff5be2';
    mctx.beginPath();
    mctx.moveTo(px, py - 5); mctx.lineTo(px + 5, py); mctx.lineTo(px, py + 5); mctx.lineTo(px - 5, py);
    mctx.closePath(); mctx.fill();
  }
  // cajas de suministros
  for (const c of world.crates) {
    if (!c.active) continue;
    mctx.fillStyle = c.type === 'ammo' ? '#35d8ff' : '#7dff9b';
    mctx.fillRect(ox + (c.cx + 0.5) * scale - 3, oy + (c.cy + 0.5) * scale - 3, 6, 6);
  }
  // portal
  const ppx = ox + (maze.spawn.x + 0.5) * scale, ppy = oy + (maze.spawn.y + 0.5) * scale;
  mctx.strokeStyle = portalActive ? '#8dffaf' : '#2a9aa8';
  mctx.lineWidth = portalActive ? 3.5 : 2;
  mctx.beginPath();
  mctx.arc(ppx, ppy, scale * 0.44, 0, Math.PI * 2);
  mctx.stroke();
  if (portalActive) { mctx.fillStyle = 'rgba(141,255,175,0.28)'; mctx.fill(); }
  // botín
  for (const d of drops) {
    mctx.fillStyle = d.type === 'ammo' ? '#35d8ff' : '#7dff9b';
    mctx.beginPath();
    mctx.arc(ox + (d.x / CELL) * scale, oy + (d.z / CELL) * scale, 2.6, 0, Math.PI * 2);
    mctx.fill();
  }
  // espectros
  for (const e of enemies) {
    if (e.dead) continue;
    const px = ox + (e.x / CELL) * scale, py = oy + (e.z / CELL) * scale;
    mctx.fillStyle = powerTimer > 0 ? '#6fc8ff' : '#ff5b5b';
    mctx.beginPath();
    mctx.arc(px, py, 4.4, 0, Math.PI * 2);
    mctx.fill();
    mctx.strokeStyle = 'rgba(0,0,0,0.65)';
    mctx.lineWidth = 1.5;
    mctx.stroke();
  }
  // jugador
  const px = ox + (player.x / CELL) * scale, py = oy + (player.z / CELL) * scale;
  const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw);
  const rx = Math.cos(camYaw), rz = -Math.sin(camYaw);
  mctx.fillStyle = '#ffffff';
  mctx.strokeStyle = accent;
  mctx.lineWidth = 2;
  mctx.beginPath();
  mctx.moveTo(px + fx * 8.5, py + fz * 8.5);
  mctx.lineTo(px - fx * 5 + rx * 5.2, py - fz * 5 + rz * 5.2);
  mctx.lineTo(px - fx * 2.6, py - fz * 2.6);
  mctx.lineTo(px - fx * 5 - rx * 5.2, py - fz * 5 - rz * 5.2);
  mctx.closePath();
  mctx.fill();
  mctx.stroke();
}

// ------------------------------------------------------------
// Resolución adaptable y cámara en tercera persona
// ------------------------------------------------------------
function applyResolution() {
  if (!engine) return;
  const w = window.innerWidth, h = window.innerHeight;
  const maxR = isTouch ? 1.5 : 1.75;
  const dpr = window.devicePixelRatio || 1;
  const pr = quality >= 2 ? Math.min(dpr, maxR) : quality === 1 ? Math.min(dpr, 1) : 0.75;
  engine.pixelRatio = pr;
  engine.renderer.setPixelRatio(pr);
  engine.renderer.setSize(w, h, false);
  engine.composer.setPixelRatio(pr);
  engine.composer.setSize(w, h);
  engine.camera.aspect = w / h;
  engine.camera.updateProjectionMatrix();
  engine.particles.setScale(h * pr);
}
function adaptQuality(rawDt) {
  if (rawDt > 0.5) return;
  perfAcc += rawDt;
  perfFrames++;
  if (perfAcc >= 2.5) {
    const fps = perfFrames / perfAcc;
    perfAcc = 0;
    perfFrames = 0;
    if (fps < 28 && quality > 0) {
      quality--;
      applyResolution();
    }
  }
}

const aimOrigin = new THREE.Vector3();
const aimDir = new THREE.Vector3();
const camTarget = new THREE.Vector3();
const tmpV1 = new THREE.Vector3();
const tmpV2 = new THREE.Vector3();

function computeAimDir(out) {
  const cp = Math.cos(camPitch), sp = Math.sin(camPitch);
  out.set(-Math.sin(camYaw) * cp, sp, -Math.cos(camYaw) * cp);
  return out;
}
function castAim(dir) {
  const hLen = Math.hypot(dir.x, dir.z) || 0.0001;
  const wallD = rayWallDistance(maze, aimOrigin.x, aimOrigin.z, dir.x / hLen, dir.z / hLen, 45);
  const tWall = hLen > 0.001 ? wallD / hLen : 45;
  let best = null;
  let bestT = Math.min(tWall, 45);
  for (const e of enemies) {
    if (e.dead || e.state === 'spawning') continue;
    const cy = 1.05 * e.scale;
    const vx = e.x - aimOrigin.x, vy = cy - aimOrigin.y, vz = e.z - aimOrigin.z;
    const t = vx * dir.x + vy * dir.y + vz * dir.z;
    if (t <= 0 || t >= bestT) continue;
    const px = aimOrigin.x + dir.x * t, py = aimOrigin.y + dir.y * t, pz = aimOrigin.z + dir.z * t;
    const d2 = (px - e.x) ** 2 + (py - cy) ** 2 + (pz - e.z) ** 2;
    const r = 0.56 * e.scale;
    if (d2 <= r * r) {
      best = { enemy: e, t, hitY: py, point: new THREE.Vector3(px, py, pz) };
      bestT = t;
    }
  }
  return { target: best, tWall, tEnd: best ? best.t : Math.min(tWall, 45), hitWall: !best && tWall < 45 };
}

function updateCamera(dt) {
  const cp = Math.cos(camPitch);
  computeAimDir(aimDir);
  const tx = player.x, ty = 1.45, tz = player.z;
  const backX = Math.sin(camYaw), backZ = Math.cos(camYaw);
  let hd = 4.3 * cp;
  const wall = rayWallDistance(maze, tx, tz, backX, backZ, hd + 0.4);
  if (wall < hd + 0.3) hd = Math.max(0.45, wall - 0.3);
  let cy = ty + 0.55 - hd * Math.tan(camPitch);
  cy = Math.max(0.32, cy);
  let cx = tx + backX * hd;
  let cz = tz + backZ * hd;
  if (shake > 0.001) {
    const s = shake * 0.13;
    cx += (Math.random() - 0.5) * s;
    cy += (Math.random() - 0.5) * s;
    cz += (Math.random() - 0.5) * s;
  }
  camera.position.set(cx, cy, cz);
  camTarget.set(cx + aimDir.x, cy + aimDir.y, cz + aimDir.z);
  camera.lookAt(camTarget);
}

// ------------------------------------------------------------
// Combate del jugador
// ------------------------------------------------------------
function shoot() {
  fireCooldown = 0.115;
  mag -= 1;
  hero.recoil = 1;
  shake = Math.min(1, shake + 0.1);
  audio.shoot();

  const mp = hero.muzzle.getWorldPosition(tmpV1);
  muzzleFlash.position.copy(mp);
  muzzleFlash.material.rotation = Math.random() * 6.28;
  muzzleFlash.material.opacity = 1;
  muzzleFlash.scale.setScalar(0.8);
  muzzleFlash.visible = true;
  muzzleFlashLife = 0.055;

  aimOrigin.set(player.x, 1.38, player.z);
  computeAimDir(aimDir);
  const spread = 0.007;
  aimDir.x += (Math.random() - 0.5) * spread;
  aimDir.y += (Math.random() - 0.5) * spread;
  aimDir.z += (Math.random() - 0.5) * spread;
  aimDir.normalize();

  const res = castAim(aimDir);
  const end = tmpV2.copy(aimOrigin).addScaledVector(aimDir, res.tEnd);
  spawnTracer(mp, end, TRACER_COLOR);

  if (res.target) {
    const e = res.target.enemy;
    const head = res.target.hitY > 1.36 * e.scale;
    const crit = head || Math.random() < critChance();
    const dmg = Math.round(shotDamage() * (head ? 1.5 : 1) * (crit ? 2 : 1));
    e.hp -= dmg;
    setSpecterFlash(e.model, 1);
    showHitmarker(e.hp <= 0 ? 'kill' : '');
    audio.hitmarker();
    dmgNumber(res.target.point.x, res.target.point.y + 0.16, res.target.point.z, String(dmg), crit ? 'crit' : '');
    engine.particles.burst(res.target.point.x, res.target.point.y, res.target.point.z, e.model.base.eye, 6, 2.2, { life: 0.35, size: 0.14 });
    if (e.hp <= 0) killEnemy(e, false);
  } else if (res.hitWall) {
    const wallCol = new THREE.Color(world.theme.trim);
    engine.particles.burst(end.x, end.y, end.z, wallCol, 5, 1.8, { life: 0.3, size: 0.12 });
  }
  if (mag <= 0 && reserve > 0) startReload();
  updateHud();
}

function startReload() {
  if (reloading || mag >= magSize() || reserve <= 0) return;
  reloading = true;
  reloadTotal = reloadTime();
  reloadTimer = reloadTotal;
  audio.reloadStart();
}
function finishReload() {
  reloading = false;
  const need = magSize() - mag;
  const take = Math.min(need, reserve);
  mag += take;
  reserve -= take;
  audio.reloadEnd();
  updateHud();
}

function damagePlayer(amount, fromX, fromZ) {
  if (state !== 'playing' || invulnTimer > 0) return;
  hp -= amount;
  timeSinceDamage = 0;
  shake = Math.min(1, shake + 0.55);
  damageFlash = 0.9;
  hero.shieldFlash = 1;
  audio.hurt();
  dmgNumber(player.x, 1.95, player.z, `-${Math.round(amount)}`, 'hurt');
  if (fromX !== undefined) {
    const dx = player.x - fromX, dz = player.z - fromZ;
    const d = Math.hypot(dx, dz) || 1;
    const r = resolveCircle(maze, player.x + (dx / d) * 0.28, player.z + (dz / d) * 0.28, 0.36);
    player.x = r.x;
    player.z = r.z;
  }
  if (hp <= 0) {
    hp = 0;
    die();
  }
  updateHud();
}

function die() {
  if (state !== 'playing') return;
  setState('dead');
  firing = false;
  reloading = false;
  keys = {};
  resetJoystickUI();
  exitPointerLock();
  audio.death();
  hero.root.visible = false;
  engine.particles.burst(player.x, 1.1, player.z, new THREE.Color(0xff6a5e), 40, 3.6, { life: 1.0, size: 0.26 });
  setText(deathSector, `Sector ${pad2(sector)}`);
  setText(deathOrbs, String(run.orbs));
  setText(deathKills, String(run.kills));
  setText(deathCredits, String(run.credits));
  setText(deathTime, fmtTime(run.time));
  hud.classList.add('is-hidden');
  showScreen(deathScreen);
  saveProfile();
}

function respawn() {
  audio.respawn();
  hideAllScreens();
  sector = 1;
  run = { orbs: 0, kills: 0, credits: 0, time: 0 };
  startLevel(1, { respawn: true });
}

function killEnemy(e, absorbed) {
  if (e.dead) return;
  e.dead = true;
  const eye = e.model.base.eye;
  const col = absorbed ? new THREE.Color(0x7fe8ff) : eye.clone();
  engine.particles.burst(e.x, 1.1, e.z, col, absorbed ? 30 : 24, absorbed ? 3.4 : 3.0, { life: 0.8, size: 0.24 });
  if (absorbed) {
    audio.absorb();
    const gain = earnCredits(55 + sector * 6);
    hp = Math.min(maxHp(), hp + 12);
    dmgNumber(e.x, 1.85, e.z, `ABSORBIDO +${gain}`, 'absorb');
    showHitmarker('absorb');
  } else {
    audio.kill();
    const gain = earnCredits(e.reward);
    dmgNumber(e.x, 1.95, e.z, `+${gain}`, 'crit');
    const r = Math.random();
    if (r < 0.28) spawnDrop('ammo', e.x, e.z);
    else if (r < 0.56) spawnDrop('health', e.x, e.z);
  }
  sectorStats.kills += 1;
  run.kills += 1;
  profile.kills += 1;
  markDirty();
  disposeSpecter(e.model);
  const idx = enemies.indexOf(e);
  if (idx >= 0) enemies.splice(idx, 1);
}
function absorbEnemy(e) { killEnemy(e, true); }

function firePlasma(e) {
  const p = projectiles.find((x) => !x.active);
  if (!p) return;
  const eye = e.model.base.eye;
  const ox = e.x - Math.sin(e.yaw) * 0.55;
  const oy = 1.22;
  const oz = e.z - Math.cos(e.yaw) * 0.55;
  let dx = player.x - ox, dy = 1.05 - oy, dz = player.z - oz;
  const d = Math.hypot(dx, dy, dz) || 1;
  dx /= d; dy /= d; dz /= d;
  const spread = 0.035 + Math.min(0.03, sector * 0.004);
  dx += (Math.random() - 0.5) * spread;
  dy += (Math.random() - 0.5) * spread * 0.7;
  dz += (Math.random() - 0.5) * spread;
  const n = Math.hypot(dx, dy, dz) || 1;
  dx /= n; dy /= n; dz /= n;
  const sp = 6.6 + sector * 0.22;
  p.active = true;
  p.life = 4.5;
  p.vx = dx * sp; p.vy = dy * sp; p.vz = dz * sp;
  p.damage = e.shotDamage;
  p.group.position.set(ox, oy, oz);
  p.group.visible = true;
  p.mat.color.copy(eye).multiplyScalar(2.8);
  p.gmat.color.copy(eye).multiplyScalar(1.5);
  engine.particles.burst(ox, oy, oz, eye, 4, 1.2, { life: 0.25, size: 0.12, gravity: 0 });
  audio.enemyShoot();
}

function updateProjectiles(dt) {
  for (const p of projectiles) {
    if (!p.active) continue;
    p.life -= dt;
    const g = p.group;
    g.position.x += p.vx * dt;
    g.position.y += p.vy * dt;
    g.position.z += p.vz * dt;
    let hit = false;
    if (p.life <= 0 || g.position.y < 0.05 || g.position.y > 3.2) hit = true;
    else {
      const c = worldToCell(g.position.x, g.position.z);
      if (maze.isWall(c.x, c.y)) hit = true;
    }
    if (!hit) {
      const dx = player.x - g.position.x, dz = player.z - g.position.z;
      if (dx * dx + dz * dz < 0.46 * 0.46 && g.position.y > 0.15 && g.position.y < 1.95) {
        hit = true;
        damagePlayer(p.damage, g.position.x - p.vx * 0.1, g.position.z - p.vz * 0.1);
      }
    }
    if (hit) {
      engine.particles.burst(g.position.x, g.position.y, g.position.z, p.mat.color.clone().multiplyScalar(0.5), 6, 1.8, { life: 0.3, size: 0.14, gravity: 0.6 });
      p.active = false;
      g.visible = false;
      if (state !== 'playing') return;
    }
  }
}

// ------------------------------------------------------------
// Créditos e interacciones con el mundo
// ------------------------------------------------------------
function earnCredits(base, multiply = true) {
  const v = Math.max(0, Math.round(base * (multiply ? creditMul() : 1)));
  profile.credits += v;
  run.credits += v;
  if (sectorStats) sectorStats.credits += v;
  markDirty();
  bumpCredits();
  setText(hudCredits, String(profile.credits));
  return v;
}

function openPortal() {
  if (portalActive) return;
  portalActive = true;
  world.portalState.setActive(true);
  audio.portalOpen();
  const pp = cellToWorld(maze.spawn.x, maze.spawn.y);
  engine.particles.burst(pp.x, 0.8, pp.z, new THREE.Color(0x9dffb8), 30, 3.2, { life: 0.9, size: 0.22 });
  toast('<b>PORTAL DE EXTRACCIÓN</b> ABIERTO · VUELVE AL CENTRO', 'green', 3600);
  updateHud();
}

function clearLevel() {
  if (state !== 'playing') return;
  setState('transition');
  firing = false;
  reloading = false;
  keys = {};
  resetJoystickUI();
  exitPointerLock();
  audio.levelClear();
  const timeBonus = Math.max(0, Math.round((90 - sectorStats.time) * 1.2));
  const bonus = 60 + sector * 30 + sectorStats.kills * 4 + timeBonus;
  sectorStats.bonus = earnCredits(bonus, false);
  profile.bestSector = Math.max(profile.bestSector, sector);
  saveProfile();
  const pp = cellToWorld(maze.spawn.x, maze.spawn.y);
  engine.particles.burst(pp.x, 1.2, pp.z, new THREE.Color(0x9dffb8), 44, 4.2, { life: 1.2, size: 0.28 });
  portalActive = false;
  world.portalState.setActive(false);
  pendingShop = 0.75;
}

function collectCore(c) {
  c.active = false;
  c.group.visible = false;
  powerMax = powerDuration();
  powerTimer = powerMax;
  powerWarned = false;
  audio.core();
  audio.powerUp();
  earnCredits(25);
  hp = Math.min(maxHp(), hp + 15);
  engine.particles.burst(c.x, 0.7, c.z, CORE_COLOR, 26, 3.0, { life: 0.8, size: 0.22 });
  toast('<b>SOBRECARGA</b> · LOS ESPECTROS SON VULNERABLES', 'gold', 2600);
  updatePowerUI();
  updateHud();
}

function tryCollectCrate(c) {
  if (c.type === 'ammo') {
    if (reserve >= reserveMax()) {
      if (crateMsgCd <= 0) { toast('MUNICIÓN AL MÁXIMO', '', 1200); crateMsgCd = 1.6; }
      return;
    }
    reserve = Math.min(reserveMax(), reserve + 70);
    toast('<b>+70</b> MUNICIÓN DE RESERVA', '', 1500);
    engine.particles.burst(c.x, 0.4, c.z, AMMO_COLOR, 18, 2.2, { life: 0.6, size: 0.16 });
  } else {
    if (hp >= maxHp()) {
      if (crateMsgCd <= 0) { toast('VIDA AL MÁXIMO', '', 1200); crateMsgCd = 1.6; }
      return;
    }
    const heal = Math.min(45, maxHp() - hp);
    hp += heal;
    toast(`<b>+${Math.round(heal)}</b> VIDA`, 'green', 1500);
    engine.particles.burst(c.x, 0.4, c.z, HEALTH_COLOR, 18, 2.2, { life: 0.6, size: 0.16 });
  }
  c.active = false;
  c.group.visible = false;
  c.respawn = 22;
  audio.crate();
  updateHud();
}

function updateWorldInteractions(dt) {
  const pr = pickupRadius();
  const pr2 = pr * pr;
  for (const o of world.orbs) {
    if (!o.active) continue;
    const dx = o.x - player.x, dz = o.z - player.z;
    if (dx * dx + dz * dz < pr2) {
      o.active = false;
      sectorStats.orbs += 1;
      run.orbs += 1;
      earnCredits(3);
      audio.pickup();
      engine.particles.burst(o.x, 0.35, o.z, ORB_COLOR, 4, 1.4, { life: 0.35, size: 0.12, gravity: 0.5 });
      if (sectorStats.orbs >= sectorStats.totalOrbs) openPortal();
    }
  }
  for (const c of world.cores) {
    if (!c.active) continue;
    const dx = c.x - player.x, dz = c.z - player.z;
    if (dx * dx + dz * dz < 0.8 * 0.8) collectCore(c);
  }
  for (const c of world.crates) {
    if (c.active) {
      const dx = c.x - player.x, dz = c.z - player.z;
      if (dx * dx + dz * dz < 0.9 * 0.9) tryCollectCrate(c);
    } else if (c.respawn > 0) {
      c.respawn -= dt;
      if (c.respawn <= 0) {
        c.active = true;
        c.group.visible = true;
        engine.particles.burst(c.x, 0.4, c.z, c.type === 'ammo' ? AMMO_COLOR : HEALTH_COLOR, 14, 2.0, { life: 0.6, size: 0.16 });
      }
    }
  }
  if (portalActive) {
    const pp = cellToWorld(maze.spawn.x, maze.spawn.y);
    const dx = pp.x - player.x, dz = pp.z - player.z;
    if (dx * dx + dz * dz < 0.68 * 0.68) clearLevel();
  }
}

// ------------------------------------------------------------
// Espectros: aparición, IA, persecución y disparo
// ------------------------------------------------------------
function levelConfig(num) {
  return {
    count: Math.min(4 + Math.floor((num - 1) * 0.7), 9),
    hpScale: 1 + (num - 1) * 0.22,
  };
}
function pickType(num) {
  const r = Math.random();
  if (num <= 1) return r < 0.75 ? 'minor' : 'major';
  if (num === 2) return r < 0.55 ? 'minor' : r < 0.85 ? 'major' : 'elite';
  return r < 0.4 ? 'minor' : r < 0.7 ? 'major' : 'elite';
}
function disposeSpecter(model) {
  scene.remove(model.root);
  model.root.traverse((o) => {
    if (o.geometry) o.geometry.dispose?.();
    if (o.material) {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (m.map && m.map !== engine.glowTex) m.map.dispose?.();
        m.dispose?.();
      }
    }
  });
  model.bar.tex.dispose?.();
}

function spawnEnemies() {
  const cfg = levelConfig(sector);
  const cells = maze.enemySpawns.slice(0, cfg.count);
  for (const c of cells) {
    const typeKey = pickType(sector);
    const type = SPECTER_TYPES[typeKey];
    const model = createSpecter({ primary: type.primary, accent: type.accent, eye: type.eye, dark: type.dark });
    scene.add(model.root);
    const p = cellToWorld(c.x, c.y);
    const maxHpE = Math.round(type.hp * cfg.hpScale);
    const e = {
      model, type, typeKey,
      x: p.x, z: p.z, yaw: Math.random() * Math.PI * 2,
      cell: { x: c.x, y: c.y }, next: null, prev: null,
      hp: maxHpE, maxHp: maxHpE,
      scale: type.scale,
      speed: Math.min(2.75, (1.42 + sector * 0.055) * type.speedMul),
      fireInterval: Math.max(1.05, (2.25 - sector * 0.07) * type.fireMul),
      fireCd: 0.9 + Math.random() * 1.5,
      chargeTime: Math.max(0.42, 0.72 - sector * 0.02),
      charging: false, charge: 0,
      touchCd: 0,
      touchDamage: (7 + sector * 0.8) * type.dmgMul,
      shotDamage: (9 + sector * 0.9) * type.dmgMul,
      reward: Math.round(type.reward + sector * 3),
      state: 'spawning', spawnT: 0, dead: false,
    };
    model.root.position.set(e.x, 0, e.z);
    model.root.rotation.y = e.yaw;
    model.root.scale.setScalar(0.01);
    model.bar.sprite.visible = false;
    enemies.push(e);
    engine.particles.burst(e.x, 0.9, e.z, model.base.eye, 16, 2.4, { life: 0.6, size: 0.18 });
  }
}

function chooseNext(e, flee) {
  const dirs = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  let best = null;
  let bestScore = flee ? -Infinity : Infinity;
  for (const [dx, dz] of dirs) {
    const nx = e.cell.x + dx, ny = e.cell.y + dz;
    if (maze.isWall(nx, ny)) continue;
    const d = distField[ny * maze.cols + nx];
    if (d < 0) continue;
    let score = d;
    if (e.prev && nx === e.prev.x && ny === e.prev.y) score += flee ? -0.6 : 0.6;
    if (flee ? score > bestScore : score < bestScore) {
      bestScore = score;
      best = { x: nx, y: ny };
    }
  }
  if (best) {
    e.prev = { x: e.cell.x, y: e.cell.y };
    e.next = best;
  }
}

function moveEnemy(e, dt, speed, flee) {
  if (!e.next) chooseNext(e, flee);
  if (!e.next) return;
  const tw = cellToWorld(e.next.x, e.next.y);
  const dx = tw.x - e.x, dz = tw.z - e.z;
  const d = Math.hypot(dx, dz);
  if (d < 0.09) {
    e.x = tw.x;
    e.z = tw.z;
    e.cell = { x: e.next.x, y: e.next.y };
    e.next = null;
    chooseNext(e, flee);
    return;
  }
  const step = Math.min(d, speed * dt);
  e.x += (dx / d) * step;
  e.z += (dz / d) * step;
  e.yaw = lerpAngle(e.yaw, Math.atan2(-dx, -dz), 1 - Math.exp(-dt * 12));
}

function updateEnemies(dt) {
  const pc = worldToCell(player.x, player.z);
  bfsTimer -= dt;
  if (bfsTimer <= 0 || pc.x !== bfsCell.x || pc.y !== bfsCell.y) {
    distField = bfsMaze(maze, pc.x, pc.y);
    bfsCell = pc;
    bfsTimer = 0.22;
  }
  const frightened = powerTimer > 0;
  const list = enemies.slice();
  for (const e of list) {
    if (e.dead) continue;
    const model = e.model;
    if (e.state === 'spawning') {
      e.spawnT += dt;
      const t = Math.min(1, e.spawnT / 0.85);
      model.root.scale.setScalar(Math.max(0.01, easeOutBack(t) * e.scale));
      model.root.position.set(e.x, 0, e.z);
      model.root.rotation.y = e.yaw + (1 - t) * 4;
      updateSpecter(model, dt, { speedNorm: 0, time, frightened: false, charging: 0 });
      if (t >= 1) {
        e.state = 'chase';
        model.root.scale.setScalar(e.scale);
      }
      continue;
    }
    e.fireCd -= dt;
    e.touchCd -= dt;
    const dx = player.x - e.x, dz = player.z - e.z;
    const dist = Math.hypot(dx, dz) || 0.0001;
    const los = dist < 11 && hasLineOfSight(maze, e.x, e.z, player.x, player.z);
    setSpecterFrightened(model, frightened);
    let moving = false;
    const speed = e.speed * (frightened ? 1.2 : 1);

    if (frightened) {
      e.charging = false;
      e.charge = 0;
      moveEnemy(e, dt, speed, true);
      moving = true;
    } else if (los && dist < 9.5 && dist > 2.0) {
      e.yaw = lerpAngle(e.yaw, Math.atan2(-dx, -dz), 1 - Math.exp(-dt * 10));
      if (!e.charging && e.fireCd <= 0) {
        e.charging = true;
        e.charge = 0;
        audio.enemyCharge();
      }
      if (e.charging) {
        e.charge += dt / e.chargeTime;
        if (e.charge >= 1) {
          firePlasma(e);
          e.charging = false;
          e.charge = 0;
          e.fireCd = e.fireInterval * (0.8 + Math.random() * 0.4);
        }
      }
    } else {
      e.charging = false;
      e.charge = Math.max(0, e.charge - dt * 3);
      moveEnemy(e, dt, speed, false);
      moving = true;
    }

    if (dist < 0.85) {
      if (frightened) { absorbEnemy(e); continue; }
      if (e.touchCd <= 0) {
        e.touchCd = 0.95;
        damagePlayer(e.touchDamage, e.x, e.z);
        if (state !== 'playing') return;
      }
    }

    let pushed = false;
    for (const o of enemies) {
      if (o === e || o.dead || o.state === 'spawning') continue;
      const sx = e.x - o.x, sz = e.z - o.z;
      const sd = Math.hypot(sx, sz);
      if (sd > 0.001 && sd < 0.72) {
        const push = (0.72 - sd) * 0.5;
        e.x += (sx / sd) * push;
        e.z += (sz / sd) * push;
        pushed = true;
      }
    }
    if (pushed) {
      const rr = resolveCircle(maze, e.x, e.z, 0.3);
      e.x = rr.x;
      e.z = rr.z;
    }

    model.root.position.set(e.x, 0, e.z);
    model.root.rotation.y = e.yaw;
    model.root.scale.setScalar(e.scale);
    updateSpecter(model, dt, {
      speedNorm: moving ? Math.min(1, speed / 3.0) : 0,
      time, frightened, charging: e.charging ? e.charge : 0,
    });
    tickSpecterFlash(model, dt);
    updateSpecterHealthBar(model, e.hp, e.maxHp, frightened);
  }
}

// ------------------------------------------------------------
// Ciclo de nivel: inicio, limpieza, menú y pausa
// ------------------------------------------------------------
function clearLevelEntities() {
  for (const e of enemies) {
    if (!e.dead) disposeSpecter(e.model);
  }
  enemies = [];
  for (const p of projectiles) {
    p.active = false;
    p.group.visible = false;
  }
  for (const d of drops) {
    scene.remove(d.mesh);
    scene.remove(d.glow);
    d.gmat.dispose();
  }
  drops.length = 0;
  for (const t of tracers) {
    t.life = 0;
    t.mesh.visible = false;
  }
  if (muzzleFlash) muzzleFlash.visible = false;
  muzzleFlashLife = 0;
}

async function startLevel(num, opts = {}) {
  const token = ++levelToken;
  sector = num;
  pendingShop = 0;
  setState('transition');
  firing = false;
  reloading = false;
  keys = {};
  resetJoystickUI();
  exitPointerLock();
  hideAllScreens();
  showFader(true);
  await sleep(270);
  if (token !== levelToken) return;

  clearLevelEntities();
  if (world) { world.dispose(); world = null; }
  maze = parseMaze(sector - 1);
  world = buildWorld(engine, maze);
  world.crates.forEach((c) => { c.respawn = 0; });

  const sp = cellToWorld(maze.spawn.x, maze.spawn.y);
  player.x = sp.x; player.z = sp.z; player.vx = 0; player.vz = 0; player.speed = 0;
  let yaw0 = 0;
  for (const [dx, dz] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
    if (!maze.isWall(maze.spawn.x + dx, maze.spawn.y + dz)) { yaw0 = Math.atan2(-dx, -dz); break; }
  }
  camYaw = yaw0;
  camPitch = -0.06;
  heroYaw = yaw0;

  hp = maxHp();
  mag = magSize();
  reserve = reserveMax();
  powerTimer = 0;
  powerMax = powerDuration();
  powerWarned = false;
  reloadTimer = 0;
  reloadTotal = 1;
  fireCooldown = 0;
  invulnTimer = 1.5;
  timeSinceDamage = 99;
  shake = 0;
  damageFlash = 0;
  emptyClickCd = 0;
  crateMsgCd = 0;
  portalActive = false;
  bfsTimer = 0;
  bfsCell = { x: -1, y: -1 };
  sectorStats = { orbs: 0, kills: 0, credits: 0, time: 0, totalOrbs: world.orbs.length, bonus: 0 };

  spawnEnemies();

  hero.root.visible = true;
  hero.root.position.set(player.x, 0, player.z);
  hero.root.rotation.y = heroYaw;
  hero.rig.position.set(0, 0, 0);
  hero.rig.rotation.set(0, 0, 0);
  hero.shieldFlash = 0.8;

  fxDamage.style.opacity = '0';
  fxLow.classList.remove('on');
  powerMeter._on = false;
  powerMeter.classList.remove('active');
  powerBanner._end = false;
  powerBanner.classList.remove('show', 'ending');
  fxPower.classList.remove('on');
  reloadWrap._on = false;
  reloadWrap.classList.remove('show');
  hitmarker.className = 'hitmarker';
  crosshair.className = 'crosshair';
  dmgLayer.innerHTML = '';
  toastsEl.innerHTML = '';

  hud.classList.remove('is-hidden');
  hud.setAttribute('aria-hidden', 'false');
  updateCamera(0);
  updateHud();
  updatePowerUI();
  updateReloadUI();
  drawMinimap();
  setState('playing');
  showFader(false);
  if (opts.respawn) audio.respawn();
  saveProfile();
}

async function goMenu() {
  if (state === 'transition') return;
  const token = ++levelToken;
  setState('transition');
  firing = false;
  reloading = false;
  keys = {};
  resetJoystickUI();
  exitPointerLock();
  hideAllScreens();
  showFader(true);
  await sleep(270);
  if (token !== levelToken) return;
  clearLevelEntities();
  if (world) { world.dispose(); world = null; }
  maze = parseMaze(0);
  world = buildWorld(engine, maze);
  hero.root.visible = false;
  hud.classList.add('is-hidden');
  hud.setAttribute('aria-hidden', 'true');
  tipTimer = 0;
  updateMenuUI();
  showScreen(startScreen);
  setState('menu');
  showFader(false);
  saveProfile();
}

function startRun() {
  if (state !== 'menu' || helpOpen) return;
  audio.init();
  audio.ui();
  sector = 1;
  run = { orbs: 0, kills: 0, credits: 0, time: 0 };
  startLevel(1, { respawn: false });
}

function pauseGame() {
  if (state !== 'playing') return;
  setState('paused');
  firing = false;
  keys = {};
  resetJoystickUI();
  exitPointerLock();
  setText(pauseSector, pad2(sector));
  setText(pauseCredits, String(profile.credits));
  setText(pauseOrbs, `${Math.round((sectorStats.orbs / Math.max(1, sectorStats.totalOrbs)) * 100)}%`);
  showScreen(pauseScreen);
  audio.ui();
}
function resumeGame() {
  if (state !== 'paused') return;
  hideScreen(pauseScreen);
  setState('playing');
  lastTime = performance.now();
  requestLock();
  audio.ui();
}

// ------------------------------------------------------------
// Arsenal (tienda entre sectores)
// ------------------------------------------------------------
function rollOffers() {
  const avail = UPGRADES.filter((u) => stat(u.id) < u.max);
  shuffle(avail);
  const picks = avail.slice(0, 3);
  if (picks.length < 3) {
    const rest = UPGRADES.filter((u) => !picks.includes(u));
    shuffle(rest);
    picks.push(...rest.slice(0, 3 - picks.length));
  }
  offers = picks.map((def) => ({ def, bought: false }));
}

function offerHTML(o, i) {
  const def = o.def;
  const lvl = stat(def.id);
  const maxed = lvl >= def.max;
  const cost = upgradeCost(def, lvl);
  const canAfford = profile.credits >= cost;
  const pips = Array.from({ length: def.max }, (_, k) => `<span class="pip${k < lvl ? ' on' : ''}"></span>`).join('');
  let cls = `offer-card ${def.rarity}`;
  if (o.bought) cls += ' bought';
  else if (maxed) cls += ' maxed';
  else if (!canAfford) cls += ' poor';
  let btn;
  if (o.bought) btn = '<button class="offer-buy" disabled><span>ADQUIRIDA</span><span class="price">✓</span></button>';
  else if (maxed) btn = '<button class="offer-buy" disabled><span>NIVEL MÁXIMO</span><span class="price">MAX</span></button>';
  else if (!canAfford) btn = `<button class="offer-buy" disabled><span>SIN CRÉDITOS</span><span class="price"><svg><use href="#i-credit"/></svg>${cost}</span></button>`;
  else btn = `<button class="offer-buy" data-i="${i}"><span>MEJORAR</span><span class="price"><svg><use href="#i-credit"/></svg>${cost}</span></button>`;
  return `<article class="${cls}" style="animation-delay:${i * 70}ms">
    <div class="offer-top">
      <div class="offer-icon"><svg><use href="#${def.icon}"/></svg></div>
      <span class="rarity">${RARITY_LABEL[def.rarity]}</span>
    </div>
    <h3 class="offer-name">${def.name}</h3>
    <p class="offer-desc">${def.desc(lvl)}</p>
    <div class="offer-pips">${pips}</div>
    <div class="offer-level"><span>NIVEL <b>${lvl} / ${def.max}</b></span><span>${maxed ? 'COMPLETADA' : def.next(lvl)}</span></div>
    ${btn}
    <span class="bought-stamp">ADQUIRIDA</span>
  </article>`;
}

function renderShop() {
  setText(shopKicker, `SECTOR ${pad2(sector)} DESPEJADO`);
  setText(shopSub, 'Elige mejoras con tus créditos. Las ofertas cambian en cada sector y las mejoras son permanentes.');
  setText(shopCredits, String(profile.credits));
  const nextDef = MAP_DEFS[sector % MAP_DEFS.length];
  setText(btnNextSub, `SECTOR ${pad2(sector + 1)} · ${nextDef.name}`);
  shopSummary.innerHTML = [
    `<span class="sum-chip"><svg><use href="#i-core"/></svg>NÚCLEOS <b>${sectorStats.orbs}/${sectorStats.totalOrbs}</b></span>`,
    `<span class="sum-chip"><svg><use href="#i-specter"/></svg>ESPECTROS <b>${sectorStats.kills}</b></span>`,
    `<span class="sum-chip"><svg><use href="#i-reload"/></svg>TIEMPO <b>${fmtTime(sectorStats.time)}</b></span>`,
    `<span class="sum-chip"><svg><use href="#i-credit"/></svg>GANADOS <b>+${sectorStats.credits}</b></span>`,
    `<span class="sum-chip bonus"><svg><use href="#i-credit"/></svg>BONUS DE SECTOR <b>+${sectorStats.bonus}</b></span>`,
  ].join('');
  shopOffers.innerHTML = offers.map(offerHTML).join('');
}

function openShop() {
  setState('shop');
  hud.classList.add('is-hidden');
  hud.setAttribute('aria-hidden', 'true');
  rollOffers();
  renderShop();
  showScreen(shopScreen);
  audio.ui();
}

function buyOffer(i) {
  const o = offers[i];
  if (!o || o.bought) return;
  const def = o.def;
  const lvl = stat(def.id);
  if (lvl >= def.max) return;
  const cost = upgradeCost(def, lvl);
  if (profile.credits < cost) { audio.denied(); return; }
  profile.credits -= cost;
  profile.upgrades[def.id] = lvl + 1;
  o.bought = true;
  if (def.id === 'health') hp = Math.min(maxHp(), hp + 25);
  if (def.id === 'ammo') {
    mag = Math.min(magSize(), mag + 6);
    reserve = Math.min(reserveMax(), reserve + 30);
  }
  if (def.id === 'reserve') reserve = Math.min(reserveMax(), reserve + 40);
  audio.buy();
  saveProfile();
  renderShop();
  shopWallet.classList.remove('bump');
  void shopWallet.offsetWidth;
  shopWallet.classList.add('bump');
}

function nextSector() {
  if (state !== 'shop') return;
  audio.ui();
  hideScreen(shopScreen);
  startLevel(sector + 1, { respawn: false });
}

// ------------------------------------------------------------
// Entrada: teclado, ratón, puntero y táctil
// ------------------------------------------------------------
function requestLock() {
  if (isTouch) return;
  if (document.pointerLockElement === canvas) return;
  try {
    const p = canvas.requestPointerLock?.();
    if (p && typeof p.catch === 'function') p.catch(() => { lockFailed = true; });
  } catch (err) {
    lockFailed = true;
  }
}
function exitPointerLock() {
  if (document.pointerLockElement) {
    try { document.exitPointerLock(); } catch (err) { /* ignorar */ }
  }
}
function resetJoystickUI() {
  joystick.active = false;
  joystick.x = 0;
  joystick.y = 0;
  joystick.mag = 0;
  if (joystickKnob) joystickKnob.style.transform = 'translate(0px, 0px)';
}

const MOVE_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight']);

function bindUI() {
  btnStart.addEventListener('click', () => startRun());
  btnHow.addEventListener('click', () => openHelp());
  btnHelpTop.addEventListener('click', () => openHelp());
  btnHelpClose.addEventListener('click', () => closeHelp());
  btnHelpOk.addEventListener('click', () => closeHelp());
  btnMuteMenu.addEventListener('click', () => toggleMute());
  btnMuteHud.addEventListener('click', () => toggleMute());
  btnPause.addEventListener('click', () => pauseGame());
  btnResume.addEventListener('click', () => resumeGame());
  btnHelpPause.addEventListener('click', () => openHelp());
  btnAbandon.addEventListener('click', () => { audio.ui(); hideScreen(pauseScreen); goMenu(); });
  btnRespawn.addEventListener('click', () => respawn());
  btnDeathMenu.addEventListener('click', () => { audio.ui(); hideScreen(deathScreen); goMenu(); });
  btnNextSector.addEventListener('click', () => nextSector());
  shopOffers.addEventListener('click', (e) => {
    const btn = e.target.closest('.offer-buy');
    if (!btn || btn.disabled) return;
    buyOffer(Number(btn.dataset.i));
  });
  for (const el of document.querySelectorAll('.btn, .text-btn, .icon-btn')) {
    el.addEventListener('mouseenter', () => { if (audio.ctx) audio.hover(); });
  }

  window.addEventListener('keydown', (e) => {
    if (e.repeat) {
      if (MOVE_KEYS.has(e.code)) e.preventDefault();
      return;
    }
    if (MOVE_KEYS.has(e.code)) {
      keys[e.code] = true;
      if (e.code.startsWith('Arrow')) e.preventDefault();
    }
    if (e.code === 'KeyR') {
      if (state === 'playing') startReload();
    } else if (e.code === 'Escape' || e.code === 'KeyP') {
      if (helpOpen) { closeHelp(); e.preventDefault(); return; }
      if (state === 'playing') { pauseGame(); e.preventDefault(); }
      else if (state === 'paused') { resumeGame(); e.preventDefault(); }
    } else if (e.code === 'KeyM') {
      toggleMute();
    } else if ((e.code === 'Enter' || e.code === 'Space') && state === 'menu' && !helpOpen) {
      e.preventDefault();
      startRun();
    }
  });
  window.addEventListener('keyup', (e) => {
    if (MOVE_KEYS.has(e.code)) keys[e.code] = false;
  });
  window.addEventListener('blur', () => { keys = {}; firing = false; });

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('mousedown', (e) => {
    if (state !== 'playing' || isTouch) return;
    if (e.button === 0) {
      if (document.pointerLockElement !== canvas) requestLock();
      firing = true;
      e.preventDefault();
    }
  });
  window.addEventListener('mouseup', (e) => { if (e.button === 0) firing = false; });
  document.addEventListener('mousemove', (e) => {
    if (state !== 'playing') return;
    if (document.pointerLockElement === canvas) {
      camYaw -= e.movementX * 0.0022;
      camPitch = clamp(camPitch - e.movementY * 0.0020, -0.55, 0.45);
    } else if (lockFailed && (e.buttons & 1)) {
      camYaw -= e.movementX * 0.004;
      camPitch = clamp(camPitch - e.movementY * 0.0035, -0.55, 0.45);
    }
  });
  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement === canvas) {
      wasLocked = true;
      lockFailed = false;
    } else {
      const was = wasLocked;
      wasLocked = false;
      if (was && state === 'playing') pauseGame();
    }
  });
  document.addEventListener('pointerlockerror', () => { lockFailed = true; });

  // táctil: joystick
  let joyId = null;
  const updateJoy = (e) => {
    const base = joystickBase.getBoundingClientRect();
    const cx = base.left + base.width / 2;
    const cy = base.top + base.height / 2;
    let dx = e.clientX - cx, dy = e.clientY - cy;
    const maxR = base.width * 0.36;
    const d = Math.hypot(dx, dy);
    if (d > maxR) { dx = (dx / d) * maxR; dy = (dy / d) * maxR; }
    joystickKnob.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
    joystick.x = dx / maxR;
    joystick.y = dy / maxR;
    joystick.mag = Math.min(1, Math.hypot(joystick.x, joystick.y));
    joystick.active = true;
  };
  joystickZone.addEventListener('pointerdown', (e) => {
    if (state !== 'playing') return;
    joyId = e.pointerId;
    try { joystickZone.setPointerCapture(e.pointerId); } catch (err) { /* ignorar */ }
    updateJoy(e);
    e.preventDefault();
  });
  joystickZone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== joyId) return;
    updateJoy(e);
    e.preventDefault();
  });
  const endJoy = (e) => {
    if (e.pointerId !== joyId) return;
    joyId = null;
    resetJoystickUI();
  };
  joystickZone.addEventListener('pointerup', endJoy);
  joystickZone.addEventListener('pointercancel', endJoy);

  // táctil: cámara
  let lookId = null, lookX = 0, lookY = 0;
  canvas.addEventListener('pointerdown', (e) => {
    if (state !== 'playing' || e.pointerType === 'mouse') return;
    if (lookId !== null) return;
    lookId = e.pointerId;
    lookX = e.clientX;
    lookY = e.clientY;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignorar */ }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId !== lookId) return;
    const dx = e.clientX - lookX, dy = e.clientY - lookY;
    lookX = e.clientX;
    lookY = e.clientY;
    camYaw -= dx * 0.0055;
    camPitch = clamp(camPitch - dy * 0.0042, -0.55, 0.45);
  });
  const endLook = (e) => { if (e.pointerId === lookId) lookId = null; };
  canvas.addEventListener('pointerup', endLook);
  canvas.addEventListener('pointercancel', endLook);

  // táctil: botones
  let fireId = null;
  btnTouchFire.addEventListener('pointerdown', (e) => {
    if (state !== 'playing') return;
    fireId = e.pointerId;
    try { btnTouchFire.setPointerCapture(e.pointerId); } catch (err) { /* ignorar */ }
    firing = true;
    btnTouchFire.classList.add('down');
    e.preventDefault();
  });
  const endFire = (e) => {
    if (e.pointerId !== fireId) return;
    fireId = null;
    firing = false;
    btnTouchFire.classList.remove('down');
  };
  btnTouchFire.addEventListener('pointerup', endFire);
  btnTouchFire.addEventListener('pointercancel', endFire);
  btnTouchReload.addEventListener('pointerdown', (e) => {
    if (state !== 'playing') return;
    startReload();
    e.preventDefault();
  });

  window.addEventListener('resize', () => applyResolution());
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state === 'playing') pauseGame();
  });
  window.addEventListener('touchstart', () => document.body.classList.add('touch-mode'), { once: true, passive: true });
}

// ------------------------------------------------------------
// Bucle de juego
// ------------------------------------------------------------
function updatePlayerMovement(dt) {
  let fwd = 0, strafe = 0;
  if (keys.KeyW || keys.ArrowUp) fwd += 1;
  if (keys.KeyS || keys.ArrowDown) fwd -= 1;
  if (keys.KeyD || keys.ArrowRight) strafe += 1;
  if (keys.KeyA || keys.ArrowLeft) strafe -= 1;
  if (joystick.active) {
    fwd += -joystick.y;
    strafe += joystick.x;
  }
  const len = Math.hypot(fwd, strafe);
  if (len > 1) { fwd /= len; strafe /= len; }
  const sprint = (keys.ShiftLeft || keys.ShiftRight || (joystick.active && joystick.mag > 0.92)) && len > 0.1;
  const maxSp = moveSpeed() * (sprint ? 1.5 : 1) * (reloading ? 0.86 : 1);
  const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw);
  const rx = Math.cos(camYaw), rz = -Math.sin(camYaw);
  const tx = (fx * fwd + rx * strafe) * maxSp;
  const tz = (fz * fwd + rz * strafe) * maxSp;
  const accel = 1 - Math.exp(-dt * 14);
  player.vx += (tx - player.vx) * accel;
  player.vz += (tz - player.vz) * accel;
  const nx = player.x + player.vx * dt;
  const nz = player.z + player.vz * dt;
  const res = resolveCircle(maze, nx, nz, 0.36);
  if (Math.abs(res.x - nx) > 0.0001) player.vx *= 0.4;
  if (Math.abs(res.z - nz) > 0.0001) player.vz *= 0.4;
  player.x = res.x;
  player.z = res.z;
  player.speed = Math.hypot(player.vx, player.vz);
  heroYaw = lerpAngle(heroYaw, camYaw, 1 - Math.exp(-dt * 16));
}

function updateCrosshair() {
  aimOrigin.set(player.x, 1.38, player.z);
  computeAimDir(aimDir);
  const res = castAim(aimDir);
  const onTarget = !!res.target;
  if (crosshair._ot !== onTarget) { crosshair._ot = onTarget; crosshair.classList.toggle('on-target', onTarget); }
  const pw = powerTimer > 0;
  if (crosshair._pw !== pw) { crosshair._pw = pw; crosshair.classList.toggle('power', pw); }
  if (crosshair._rl !== reloading) { crosshair._rl = reloading; crosshair.classList.toggle('reloading', reloading); }
}

function updatePlaying(dt) {
  sectorStats.time += dt;
  run.time += dt;

  if (invulnTimer > 0) invulnTimer -= dt;
  timeSinceDamage += dt;
  shake = Math.max(0, shake - dt * 3.2);
  damageFlash = Math.max(0, damageFlash - dt * 2.6);
  fxDamage.style.opacity = damageFlash > 0.005 ? damageFlash.toFixed(3) : '0';
  fireCooldown = Math.max(0, fireCooldown - dt);
  emptyClickCd = Math.max(0, emptyClickCd - dt);
  crateMsgCd = Math.max(0, crateMsgCd - dt);

  if (powerTimer > 0) {
    powerTimer -= dt;
    if (!powerWarned && powerTimer <= 2.2) { powerWarned = true; audio.alarm(); }
    if (powerTimer <= 0) { powerTimer = 0; endPower(); }
  }

  const sh = stat('shield');
  if (sh > 0 && timeSinceDamage > 4 && hp > 0 && hp < maxHp()) {
    hp = Math.min(maxHp(), hp + sh * 3 * dt);
  }

  updatePlayerMovement(dt);

  hero.root.position.set(player.x, 0, player.z);
  hero.root.rotation.y = heroYaw;
  hero.root.updateMatrixWorld(true);
  updateHero(hero, dt, { speedNorm: Math.min(1, player.speed / moveSpeed()), time, reloading });
  if (invulnTimer > 0) hero.shieldFlash = Math.max(hero.shieldFlash || 0, 0.35);

  updateCamera(dt);

  if (reloading) {
    reloadTimer -= dt;
    if (reloadTimer <= 0) finishReload();
  }
  if (firing && !reloading) {
    if (mag > 0) {
      if (fireCooldown <= 0) shoot();
    } else if (reserve > 0) {
      startReload();
    } else if (emptyClickCd <= 0) {
      audio.empty();
      emptyClickCd = 0.35;
    }
  }

  updateWorldInteractions(dt);
  if (state !== 'playing') return;

  updateEnemies(dt);
  if (state !== 'playing') return;
  updateProjectiles(dt);
  if (state !== 'playing') return;
  updateDrops(dt);

  updateTracers(dt);
  updateMuzzleFlash(dt);
  engine.particles.update(dt);
  updateWorld(world, engine, dt, time);

  updateHud();
  updatePowerUI();
  updateReloadUI();
  updateCrosshair();
  drawMinimap();

  saveTimer += dt;
  if (saveTimer > 2 && dirty) { saveProfile(); saveTimer = 0; }
}

function updateMenu(dt) {
  if (!world) return;
  updateWorld(world, engine, dt, time);
  engine.particles.update(dt);
  const cx = world.worldW / 2, cz = world.worldD / 2;
  const a = time * 0.07 + 0.5;
  const r = Math.min(world.worldW, world.worldD) * 0.34;
  camera.position.set(cx + Math.sin(a) * r, 9.2, cz + Math.cos(a) * r);
  camera.lookAt(cx, 0.0, cz);
  tipTimer += dt;
  if (tipTimer > 7) { tipTimer = 0; rotateTip(); }
}

function updateTransition(dt) {
  if (world) updateWorld(world, engine, dt, time);
  engine.particles.update(dt);
  updateTracers(dt);
  updateMuzzleFlash(dt);
  if (hero && hero.root.visible) updateHero(hero, dt, { speedNorm: 0, time, reloading: false });
  if (pendingShop > 0) {
    pendingShop -= dt;
    if (pendingShop <= 0) { pendingShop = 0; openShop(); }
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  const rawDt = (now - lastTime) / 1000;
  lastTime = now;
  const dt = Math.min(0.05, Math.max(0.0001, rawDt));
  time += dt;
  adaptQuality(rawDt);

  if (state === 'playing') {
    updatePlaying(dt);
  } else if (state === 'transition') {
    updateTransition(dt);
  } else if (state === 'menu') {
    updateMenu(dt);
  } else if (state === 'dead') {
    if (world) updateWorld(world, engine, dt, time);
    engine.particles.update(dt);
    updateTracers(dt);
    updateMuzzleFlash(dt);
  }
  engine.render();
}

// ------------------------------------------------------------
// Arranque
// ------------------------------------------------------------
async function init() {
  loadProfile();
  applyMuteUI();
  bindUI();
  if (isTouch) document.body.classList.add('touch-mode');
  setState('loading');
  try {
    engine = createEngine(canvas);
    scene = engine.scene;
    camera = engine.camera;
    applyResolution();
    initPools();
    audio.setMuted(profile.muted);

    setText(loadingText, 'CALIBRANDO TRAJE...');
    await sleep(280);
    maze = parseMaze(0);
    world = buildWorld(engine, maze);
    setText(loadingText, 'TEJIENDO LABERINTO...');
    await sleep(280);
    hero = createHero();
    scene.add(hero.root);
    hero.root.visible = false;
    setText(loadingText, 'SINTONIZANDO RADAR...');
    await sleep(240);

    loadingScreen.classList.add('is-hidden');
    updateMenuUI();
    showScreen(startScreen);
    setState('menu');
    lastTime = performance.now();
    requestAnimationFrame(frame);
  } catch (err) {
    console.error('Error al iniciar Protocolo Espectro:', err);
    setText(loadingText, 'ERROR AL INICIAR: ' + (err && err.message ? err.message : String(err)));
  }
}

init();

// Puente de depuración opcional (?debug=1) para validación automatizada.
if (new URLSearchParams(location.search).has('debug')) {
  window.__espectro = {
    get engine() { return engine; },
    get scene() { return scene; },
    get camera() { return camera; },
    get state() { return state; },
    get sector() { return sector; },
    get player() { return player; },
    get hp() { return hp; },
    get mag() { return mag; },
    get reserve() { return reserve; },
    get reloading() { return reloading; },
    get portalActive() { return portalActive; },
    get powerTimer() { return powerTimer; },
    get invulnTimer() { return invulnTimer; },
    get enemies() { return enemies; },
    get world() { return world; },
    get maze() { return maze; },
    get profile() { return profile; },
    get run() { return run; },
    get sectorStats() { return sectorStats; },
    get offers() { return offers; },
    startLevel, openPortal, clearLevel, collectCore, tryCollectCrate, damagePlayer, die, respawn,
    openShop, buyOffer, nextSector, pauseGame, resumeGame, startRun, goMenu,
    beginReload: startReload, shootNow: shoot,
    teleport(x, z) { player.x = x; player.z = z; player.vx = 0; player.vz = 0; },
    setHp(v) { hp = clamp(v, 0, maxHp()); if (hp <= 0) die(); updateHud(); },
    aimAt(x, y, z) {
      const dx = x - player.x, dy = y - 1.38, dz = z - player.z;
      camYaw = Math.atan2(-dx, -dz);
      camPitch = clamp(Math.atan2(dy, Math.hypot(dx, dz)), -0.55, 0.45);
      updateCamera(0);
    },
    collectAllOrbs() {
      for (const o of world.orbs) {
        if (!o.active) continue;
        o.active = false;
        sectorStats.orbs += 1;
        run.orbs += 1;
        earnCredits(3);
      }
      if (sectorStats.orbs >= sectorStats.totalOrbs) openPortal();
      updateHud();
    },
  };
}

