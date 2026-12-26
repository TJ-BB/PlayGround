// Laberintos y utilidades de navegación de Protocolo Espectro.
export const CELL = 1.2;
export const WALL_H = 2.35;

export const MAP_DEFS = [
  {
    id: 'A',
    name: 'AURORA-7',
    tag: 'Instalación periférica',
    grid: [
      '#####################',
      '#.........#.........#',
      '#.###.###.#.###.###.#',
      '#.#...#.......#...#.#',
      '#.#.#.#.#####.#.#.#.#',
      '#.....#...#...#.....#',
      '#####.###.#.###.#####',
      '#.......#...#.......#',
      '#.#####.#.###.#####.#',
      '#.#...#.......#...#.#',
      '#.#.#.####.####.#.#.#',
      '#.....#.......#.....#',
      '#.###.#.#####.#.###.#',
      '#...#...........#...#',
      '###.#.###.#.###.#.###',
      '#.....#...#...#.....#',
      '#.#####.#####.#####.#',
      '#...................#',
      '#.###.####.####.###.#',
      '#.........#.........#',
      '#####################',
    ],
    theme: {
      key: 'cyan',
      fog: 0x050c15,
      sky: 0x040911,
      floor: 0x0b1722,
      floorLine: 0x22506a,
      wall: 0x172635,
      wallEdge: 0x2a4257,
      trim: 0x2fe4ff,
      trimSoft: 0x0f7c9c,
      ambient: 0x6f98c4,
      hemi: 0xa9e7ff,
      ground: 0x0d2030,
      accentCss: '#43e8ff',
    },
  },
  {
    id: 'B',
    name: 'VÓRTICE',
    tag: 'Reactor de plasma',
    grid: [
      '#######################',
      '#.........###.........#',
      '#.###.###.###.###.###.#',
      '#.#...#...###...#...#.#',
      '#.#.#.#.#######.#.#.#.#',
      '#.....#...###...#.....#',
      '#####.###.###.###.#####',
      '#.......#.....#.......#',
      '#.#####.#.#.#.#.#####.#',
      '#.#...#...#.#...#...#.#',
      '#...#.....#.#.....#...#',
      '#.#...#...#.#...#...#.#',
      '#.#####.#.#.#.#.#####.#',
      '#.......#.....#.......#',
      '#####.###.###.###.#####',
      '#.....#...###...#.....#',
      '#.#.#.#.#######.#.#.#.#',
      '#.#...#...###...#...#.#',
      '#.###.###.###.###.###.#',
      '#.........###.........#',
      '#######################',
    ],
    theme: {
      key: 'violet',
      fog: 0x0a0618,
      sky: 0x070413,
      floor: 0x120e24,
      floorLine: 0x4b2d86,
      wall: 0x201b3c,
      wallEdge: 0x45357c,
      trim: 0xff44da,
      trimSoft: 0x8c238a,
      ambient: 0x9b86d8,
      hemi: 0xf0c8ff,
      ground: 0x16102e,
      accentCss: '#ff5be2',
    },
  },
  {
    id: 'C',
    name: 'CENIZA',
    tag: 'Núcleo en llamas',
    grid: [
      '#######################',
      '#.........###.........#',
      '#.###.###.###.###.###.#',
      '#...#.....###.....#...#',
      '#.#.#.#.#######.#.#.#.#',
      '#.#...#...###...#...#.#',
      '#.#.#.###########.#.#.#',
      '#...#.....###.....#...#',
      '###.#.###.###.###.#.###',
      '#.....#...###...#.....#',
      '#.###.#.#.....#.#.###.#',
      '#...#.....#.#.....#...#',
      '#.###.#.#.....#.#.###.#',
      '#.....#...###...#.....#',
      '###.#.###.###.###.#.###',
      '#...#.....###.....#...#',
      '#.#.#.###########.#.#.#',
      '#.#...#...###...#...#.#',
      '#.#.#.#.#######.#.#.#.#',
      '#...#.....###.....#...#',
      '#.###.###.###.###.###.#',
      '#.........###.........#',
      '#######################',
    ],
    theme: {
      key: 'ember',
      fog: 0x120705,
      sky: 0x0c0403,
      floor: 0x1e120d,
      floorLine: 0x7c3c1d,
      wall: 0x30201a,
      wallEdge: 0x6b3c27,
      trim: 0xff922e,
      trimSoft: 0x9c4615,
      ambient: 0xd6a07e,
      hemi: 0xffd7b0,
      ground: 0x26130c,
      accentCss: '#ffa43d',
    },
  },
];

export function clamp(v, a, b) {
  return v < a ? a : v > b ? b : v;
}

function findNearestOpen(grid, cols, rows, tx, ty) {
  let best = null;
  let bestD = Infinity;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (grid[y][x] !== '.') continue;
      const d = (x - tx) * (x - tx) + (y - ty) * (y - ty);
      if (d < bestD) {
        bestD = d;
        best = { x, y };
      }
    }
  }
  return best;
}

export function parseMaze(mapIndex) {
  const def = MAP_DEFS[((mapIndex % MAP_DEFS.length) + MAP_DEFS.length) % MAP_DEFS.length];
  const grid = def.grid;
  const rows = grid.length;
  const cols = grid[0].length;
  const isWall = (cx, cy) => {
    if (cx < 0 || cy < 0 || cx >= cols || cy >= rows) return true;
    return grid[cy][cx] === '#';
  };
  const open = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (grid[y][x] === '.') open.push({ x, y });
    }
  }
  const spawn = findNearestOpen(grid, cols, rows, Math.floor(cols / 2), Math.floor(rows / 2));
  // Cuatro núcleos de sobrecarga, uno por esquina.
  const coreCandidates = [
    [1, 1],
    [cols - 2, 1],
    [1, rows - 2],
    [cols - 2, rows - 2],
  ];
  const cores = [];
  const coreSet = new Set();
  for (const [tx, ty] of coreCandidates) {
    const c = findNearestOpen(grid, cols, rows, tx, ty);
    if (c && !coreSet.has(c.x + ',' + c.y) && !(c.x === spawn.x && c.y === spawn.y)) {
      cores.push(c);
      coreSet.add(c.x + ',' + c.y);
    }
  }
  const distFromSpawn = bfs(grid, cols, rows, spawn.x, spawn.y);
  // Puntos de aparición enemigos: celdas lejanas y bien repartidas.
  const farCells = open
    .filter((c) => distFromSpawn[c.y * cols + c.x] >= 4 && !coreSet.has(c.x + ',' + c.y))
    .sort((a, b) => {
      const dd = distFromSpawn[b.y * cols + b.x] - distFromSpawn[a.y * cols + a.x];
      return dd || a.y - b.y || a.x - b.x;
    });
  const enemySpawns = [];
  for (const minSep of [5, 4, 3, 2]) {
    for (const c of farCells) {
      if (enemySpawns.length >= 12) break;
      if (enemySpawns.every((p) => Math.abs(p.x - c.x) + Math.abs(p.y - c.y) >= minSep)) enemySpawns.push(c);
    }
    if (enemySpawns.length >= 8) break;
  }
  // Suministros: uno por cuadrante, a media distancia.
  const supplyCells = [];
  const taken = new Set([spawn.x + ',' + spawn.y, ...coreSet, ...enemySpawns.slice(0, 4).map((p) => p.x + ',' + p.y)]);
  const quads = [
    [0, 0],
    [1, 0],
    [0, 1],
    [1, 1],
  ];
  for (let qi = 0; qi < quads.length; qi++) {
    const [qx, qy] = quads[qi];
    const cands = open
      .filter((c) => {
        const right = c.x > spawn.x;
        const bottom = c.y > spawn.y;
        return right === !!qx && bottom === !!qy && !taken.has(c.x + ',' + c.y);
      })
      .sort((a, b) => {
        const da = Math.abs(distFromSpawn[a.y * cols + a.x] - 8);
        const db = Math.abs(distFromSpawn[b.y * cols + b.x] - 8);
        return da - db || a.y - b.y || a.x - b.x;
      });
    if (cands.length) {
      const pick = cands[0];
      supplyCells.push({ x: pick.x, y: pick.y, type: qi % 2 === 0 ? 'ammo' : 'health' });
      taken.add(pick.x + ',' + pick.y);
    }
  }
  // Aseguramos dos de munición y dos de salud.
  supplyCells[0].type = 'ammo';
  if (supplyCells[1]) supplyCells[1].type = 'health';
  if (supplyCells[2]) supplyCells[2].type = 'ammo';
  if (supplyCells[3]) supplyCells[3].type = 'health';

  return {
    index: mapIndex,
    def,
    name: def.name,
    tag: def.tag,
    theme: def.theme,
    grid,
    cols,
    rows,
    open,
    spawn,
    cores,
    coreSet,
    enemySpawns,
    supplies: supplyCells,
    distFromSpawn,
    isWall,
  };
}

export function isWalkableCell(maze, cx, cy) {
  return !maze.isWall(cx, cy);
}

export function cellToWorld(cx, cy) {
  return { x: (cx + 0.5) * CELL, z: (cy + 0.5) * CELL };
}

export function worldToCell(x, z) {
  return { x: Math.floor(x / CELL), y: Math.floor(z / CELL) };
}

export function bfs(grid, cols, rows, sx, sy) {
  const dist = new Int16Array(cols * rows);
  dist.fill(-1);
  if (sx < 0 || sy < 0 || sx >= cols || sy >= rows || grid[sy][sx] === '#') return dist;
  const qx = new Int16Array(cols * rows);
  const qy = new Int16Array(cols * rows);
  let head = 0;
  let tail = 0;
  qx[tail] = sx;
  qy[tail] = sy;
  tail++;
  dist[sy * cols + sx] = 0;
  while (head < tail) {
    const x = qx[head];
    const y = qy[head];
    head++;
    const d = dist[y * cols + x];
    if (x + 1 < cols && grid[y][x + 1] === '.' && dist[y * cols + x + 1] < 0) {
      dist[y * cols + x + 1] = d + 1;
      qx[tail] = x + 1;
      qy[tail] = y;
      tail++;
    }
    if (x - 1 >= 0 && grid[y][x - 1] === '.' && dist[y * cols + x - 1] < 0) {
      dist[y * cols + x - 1] = d + 1;
      qx[tail] = x - 1;
      qy[tail] = y;
      tail++;
    }
    if (y + 1 < rows && grid[y + 1][x] === '.' && dist[(y + 1) * cols + x] < 0) {
      dist[(y + 1) * cols + x] = d + 1;
      qx[tail] = x;
      qy[tail] = y + 1;
      tail++;
    }
    if (y - 1 >= 0 && grid[y - 1][x] === '.' && dist[(y - 1) * cols + x] < 0) {
      dist[(y - 1) * cols + x] = d + 1;
      qx[tail] = x;
      qy[tail] = y - 1;
      tail++;
    }
  }
  return dist;
}

export function bfsMaze(maze, sx, sy) {
  return bfs(maze.grid, maze.cols, maze.rows, sx, sy);
}

// Distancia a la primera pared usando DDA en coordenadas de mundo. Devuelve maxDist si está libre.
export function rayWallDistance(maze, x0, z0, dx, dz, maxDist = 200) {
  let mapX = Math.floor(x0 / CELL);
  let mapY = Math.floor(z0 / CELL);
  if (maze.isWall(mapX, mapY)) return 0;
  const deltaX = dx === 0 ? 1e30 : Math.abs(CELL / dx);
  const deltaY = dz === 0 ? 1e30 : Math.abs(CELL / dz);
  const stepX = dx < 0 ? -1 : 1;
  const stepY = dz < 0 ? -1 : 1;
  let sideX = dx === 0 ? 1e30 : dx > 0 ? ((mapX + 1) * CELL - x0) / dx : (x0 - mapX * CELL) / -dx;
  let sideY = dz === 0 ? 1e30 : dz > 0 ? ((mapY + 1) * CELL - z0) / dz : (z0 - mapY * CELL) / -dz;
  let dist = 0;
  for (let i = 0; i < 512; i++) {
    if (sideX < sideY) {
      dist = sideX;
      sideX += deltaX;
      mapX += stepX;
    } else {
      dist = sideY;
      sideY += deltaY;
      mapY += stepY;
    }
    if (dist > maxDist) return maxDist;
    if (maze.isWall(mapX, mapY)) return dist;
  }
  return maxDist;
}

export function hasLineOfSight(maze, ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const d = Math.hypot(dx, dz);
  if (d < 0.001) return true;
  return rayWallDistance(maze, ax, az, dx / d, dz / d, d) >= d - 0.04;
}

// Colisión de un círculo contra las paredes del laberinto.
export function resolveCircle(maze, x, z, radius) {
  let cx = x;
  let cz = z;
  for (let iter = 0; iter < 3; iter++) {
    const minX = Math.floor((cx - radius) / CELL);
    const maxX = Math.floor((cx + radius) / CELL);
    const minY = Math.floor((cz - radius) / CELL);
    const maxY = Math.floor((cz + radius) / CELL);
    for (let gy = minY; gy <= maxY; gy++) {
      for (let gx = minX; gx <= maxX; gx++) {
        if (!maze.isWall(gx, gy)) continue;
        const rx = gx * CELL;
        const rz = gy * CELL;
        const nx = clamp(cx, rx, rx + CELL);
        const nz = clamp(cz, rz, rz + CELL);
        let dx = cx - nx;
        let dz = cz - nz;
        const d2 = dx * dx + dz * dz;
        if (d2 < radius * radius) {
          if (d2 > 1e-9) {
            const d = Math.sqrt(d2);
            cx += (dx / d) * (radius - d);
            cz += (dz / d) * (radius - d);
          } else {
            // Centro dentro del bloque: empuja por el lado más cercano.
            const left = cx - rx;
            const right = rx + CELL - cx;
            const top = cz - rz;
            const bottom = rz + CELL - cz;
            const m = Math.min(left, right, top, bottom);
            if (m === left) cx = rx - radius;
            else if (m === right) cx = rx + CELL + radius;
            else if (m === top) cz = rz - radius;
            else cz = rz + CELL + radius;
          }
        }
      }
    }
  }
  return { x: cx, z: cz };
}
