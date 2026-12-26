// ============================================================
// PROTOCOLO ESPECTRO · configuración, mejoras y datos auxiliares
// ============================================================
export const SAVE_KEY = 'protocolo-espectro-v1';

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const pad2 = (n) => String(n).padStart(2, '0');
export const fmtTime = (sec) => {
  const s = Math.max(0, Math.floor(sec));
  return `${pad2(Math.floor(s / 60))}:${pad2(s % 60)}`;
};
export const rand = (a, b) => a + Math.random() * (b - a);
export const shuffle = (arr) => {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
};
export function lerpAngle(a, b, t) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}
export function easeOutBack(t) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

// ------------------------------------------------------------
// Mejoras permanentes del Arsenal
// ------------------------------------------------------------
export const UPGRADES = [
  {
    id: 'damage', name: 'NÚCLEO DE PLASMA', icon: 'i-fire', rarity: 'rare', max: 4, baseCost: 130,
    desc: (l) => `Sobrecarga las bobinas del rifle: <b>+20% de daño</b> por nivel. Actual: <b>+${l * 20}%</b>.`,
    next: (l) => `SIGUIENTE: +${(l + 1) * 20}%`,
  },
  {
    id: 'health', name: 'PLACAS DE BLINDAJE', icon: 'i-shield', rarity: 'common', max: 4, baseCost: 100,
    desc: (l) => `Refuerza el traje con <b>+25 de vida máxima</b> por nivel. Actual: <b>${100 + l * 25} PV</b>.`,
    next: (l) => `SIGUIENTE: ${100 + (l + 1) * 25} PV`,
  },
  {
    id: 'ammo', name: 'CARGADOR EXTENDIDO', icon: 'i-bullets', rarity: 'common', max: 4, baseCost: 95,
    desc: (l) => `<b>+6 balas</b> por cargador y <b>+30 de reserva máxima</b>. Actual: <b>${24 + l * 6} / ${120 + l * 30}</b>.`,
    next: (l) => `SIGUIENTE: ${24 + (l + 1) * 6} / ${120 + (l + 1) * 30}`,
  },
  {
    id: 'reserve', name: 'CINTURÓN DE MUNICIÓN', icon: 'i-bullets', rarity: 'common', max: 3, baseCost: 85,
    desc: (l) => `Más espacio para munición de reserva: <b>+40</b> por nivel. Actual: <b>+${l * 40}</b>.`,
    next: (l) => `SIGUIENTE: +${(l + 1) * 40}`,
  },
  {
    id: 'reload', name: 'RECARGA RÁPIDA', icon: 'i-reload', rarity: 'rare', max: 3, baseCost: 110,
    desc: (l) => `Recarga el rifle un <b>15% más rápido</b> por nivel. Actual: <b>-${l * 15}%</b>.`,
    next: (l) => `SIGUIENTE: -${(l + 1) * 15}%`,
  },
  {
    id: 'speed', name: 'SERVOS DE IMPULSO', icon: 'i-boot', rarity: 'rare', max: 3, baseCost: 115,
    desc: (l) => `Servos mejorados: <b>+8% de velocidad</b> de movimiento. Actual: <b>+${l * 8}%</b>.`,
    next: (l) => `SIGUIENTE: +${(l + 1) * 8}%`,
  },
  {
    id: 'magnet', name: 'CAMPO MAGNÉTICO', icon: 'i-magnet', rarity: 'common', max: 3, baseCost: 80,
    desc: (l) => `Atrae los núcleos desde más lejos: <b>+35% de radio</b> por nivel. Actual: <b>+${l * 35}%</b>.`,
    next: (l) => `SIGUIENTE: +${(l + 1) * 35}%`,
  },
  {
    id: 'shield', name: 'ESCUDO REGENERATIVO', icon: 'i-shield', rarity: 'epic', max: 2, baseCost: 170,
    desc: (l) => `Regenera vida automáticamente tras 4 s sin recibir daño. Actual: <b>${l * 3} PV/s</b>.`,
    next: (l) => `SIGUIENTE: ${(l + 1) * 3} PV/s`,
  },
  {
    id: 'crit', name: 'MIRA DE PRECISIÓN', icon: 'i-core', rarity: 'rare', max: 3, baseCost: 125,
    desc: (l) => `<b>+10% de probabilidad de crítico</b> (x2 daño) por nivel. Actual: <b>${l * 10}%</b>.`,
    next: (l) => `SIGUIENTE: ${(l + 1) * 10}%`,
  },
  {
    id: 'power', name: 'NÚCLEO DE SOBRECARGA', icon: 'i-bolt', rarity: 'epic', max: 3, baseCost: 150,
    desc: (l) => `La Sobrecarga dura <b>+2 s</b> más por nivel. Actual: <b>${8 + l * 2} s</b>.`,
    next: (l) => `SIGUIENTE: ${8 + (l + 1) * 2} s`,
  },
  {
    id: 'credits', name: 'SAQUEADOR', icon: 'i-credit', rarity: 'common', max: 3, baseCost: 120,
    desc: (l) => `Ganas un <b>15% más de créditos</b> por nivel. Actual: <b>+${l * 15}%</b>.`,
    next: (l) => `SIGUIENTE: +${(l + 1) * 15}%`,
  },
];

export const RARITY_LABEL = { common: 'COMÚN', rare: 'RARA', epic: 'ÉPICA' };

export function upgradeCost(def, level) {
  return Math.round((def.baseCost * Math.pow(1.55, level)) / 5) * 5;
}

// ------------------------------------------------------------
// Arquetipos de Espectros
// ------------------------------------------------------------
export const SPECTER_TYPES = {
  minor: { primary: 0x5a3fa8, accent: 0x8f6bff, eye: 0xff4d6d, dark: 0x17141d, hp: 55, speedMul: 1.0, dmgMul: 1.0, fireMul: 1.0, reward: 24, scale: 0.96 },
  major: { primary: 0xb03a2e, accent: 0xff8a3d, eye: 0xffd24a, dark: 0x1d1412, hp: 88, speedMul: 0.88, dmgMul: 1.3, fireMul: 1.15, reward: 38, scale: 1.08 },
  elite: { primary: 0x2a6f8f, accent: 0x66e0ff, eye: 0x9dffb0, dark: 0x101a20, hp: 70, speedMul: 1.16, dmgMul: 1.15, fireMul: 0.85, reward: 50, scale: 1.0 },
};

export const TIPS = [
  'Los <b>núcleos de sobrecarga</b> vuelven azules y vulnerables a los Espectros. Absórbelos para sumar créditos y recuperar vida.',
  'Los <b>núcleos dorados</b> abren el portal de extracción. Recógelos todos y vuelve al centro del laberinto.',
  'Las cajas <b>azules</b> recargan munición y las <b>verdes</b> restauran vida. Reaparecen pasado un tiempo.',
  'Si caes, <b>reapareces en el nivel 1</b> con tus créditos y mejoras intactos. Cada intento te hace más fuerte.',
  'Los <b>disparos a la cabeza</b> hacen más daño. Apunta con precisión y usa las esquinas para cubrirte.',
  'Pulsa <b>SHIFT</b> para el impulso. Muévete mientras disparas: los proyectiles de plasma son lentos.',
  'Entre sector y sector, gasta tus créditos en el <b>Arsenal</b>. Las ofertas cambian en cada nivel.',
];
