import {
  HEX_IDX,
  type RailPolyline,
  type RawHexTuple,
  type RiverPolyline,
  type RoadPolyline,
} from "../civTypes";

export const SQRT3 = Math.sqrt(3);
export const HALF_SQRT3 = SQRT3 * 0.5;

export const HEX_VERTS: [number, number][] = [
  [1, 0],
  [0.5, HALF_SQRT3],
  [-0.5, HALF_SQRT3],
  [-1, 0],
  [-0.5, -HALF_SQRT3],
  [0.5, -HALF_SQRT3],
];

// Per ciascun lato k (v_k -> v_{(k+1)%6}), offset (dc, dr) del vicino per colonne pari e dispari
export const EDGE_NEIGHBOR_EVEN: [number, number][] = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [-1, -1],
  [0, -1],
  [1, -1],
];

export const EDGE_NEIGHBOR_ODD: [number, number][] = [
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [0, -1],
  [1, 0],
];

export function hash2d(c: number, r: number): number {
  let h = (c * 374761393 + r * 668265263) ^ 0x5bf03635;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

export function hexToBoard(col: number, row: number): [number, number] {
  const gx = col * 1.5;
  const gy = row * SQRT3 + (col % 2 === 1 ? HALF_SQRT3 : 0);
  return [gx, gy];
}

export interface RiverLabelRect {
  name: string;
  cx: number;
  cy: number;
  hw: number;
  hh: number;
  angle: number;
}

export function hitTestRiverLabel(
  sx: number,
  sy: number,
  rects: RiverLabelRect[]
): RiverLabelRect | undefined {
  return rects.find((r) => {
    const dx = sx - r.cx;
    const dy = sy - r.cy;
    const cos = Math.cos(r.angle);
    const sin = Math.sin(r.angle);
    const lx = dx * cos + dy * sin;
    const ly = -dx * sin + dy * cos;
    return Math.abs(lx) <= r.hw && Math.abs(ly) <= r.hh;
  });
}

export function pointToSegmentDistSq(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const wx = px - x1;
  const wy = py - y1;
  const c1 = vx * wx + vy * wy;
  if (c1 <= 0) return wx * wx + wy * wy;
  const c2 = vx * vx + vy * vy;
  if (c2 <= c1) {
    const dx = px - x2;
    const dy = py - y2;
    return dx * dx + dy * dy;
  }
  const b = c1 / c2;
  const bx = x1 + b * vx;
  const by = y1 + b * vy;
  const dx = px - bx;
  const dy = py - by;
  return dx * dx + dy * dy;
}

/**
 * Trova il fiume visibile più vicino al cursore entro maxPx (hit-test diretto sull'alveo).
 */
export function hitTestRiverPolyline(
  sx: number,
  sy: number,
  rivers: RiverPolyline[],
  boardToScreen: (gx: number, gy: number) => [number, number],
  R: number,
  selectedRiverName: string | null,
  maxPx = 6.5
): string | null {
  let bestName: string | null = null;
  let bestDistSq = maxPx * maxPx;

  for (const rv of rivers) {
    const isSel = selectedRiverName === rv.n;
    if (rv.r === 3 && R < 6.8 && !isSel) continue;
    const pts = rv.p;
    if (pts.length < 2) continue;

    let prev = boardToScreen(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      const curr = boardToScreen(pts[i][0], pts[i][1]);
      const minX = Math.min(prev[0], curr[0]) - maxPx;
      const maxX = Math.max(prev[0], curr[0]) + maxPx;
      const minY = Math.min(prev[1], curr[1]) - maxPx;
      const maxY = Math.max(prev[1], curr[1]) + maxPx;
      if (sx >= minX && sx <= maxX && sy >= minY && sy <= maxY) {
        const dSq = pointToSegmentDistSq(sx, sy, prev[0], prev[1], curr[0], curr[1]);
        // Leggera preferenza ai ranghi maggiori in caso di confluenza
        const rankBonusSq = rv.r === 1 ? -1.5 : 0;
        if (dSq + rankBonusSq < bestDistSq) {
          bestDistSq = dSq + rankBonusSq;
          bestName = rv.n;
        }
      }
      prev = curr;
    }
  }
  return bestName;
}

export interface MotorwayShieldRect {
  code: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Trova la strada/autostrada etichettata più vicina al cursore entro maxPx.
 */
export function hitTestRoadPolyline(
  sx: number,
  sy: number,
  roads: RoadPolyline[],
  boardToScreen: (gx: number, gy: number) => [number, number],
  _R: number,
  selectedRoadCode: string | null,
  maxPx = 5.5
): string | null {
  let bestCode: string | null = null;
  let bestDistSq = maxPx * maxPx;

  for (const r of roads) {
    if (!r.l || r.p.length < 2) continue;
    let prev = boardToScreen(r.p[0][0], r.p[0][1]);
    for (let i = 1; i < r.p.length; i++) {
      const curr = boardToScreen(r.p[i][0], r.p[i][1]);
      const minX = Math.min(prev[0], curr[0]) - maxPx;
      const maxX = Math.max(prev[0], curr[0]) + maxPx;
      const minY = Math.min(prev[1], curr[1]) - maxPx;
      const maxY = Math.max(prev[1], curr[1]) + maxPx;
      if (sx >= minX && sx <= maxX && sy >= minY && sy <= maxY) {
        const dSq = pointToSegmentDistSq(sx, sy, prev[0], prev[1], curr[0], curr[1]);
        const bonusSq = (r.c === "m" ? -1.4 : 0) + (selectedRoadCode === r.l ? -0.8 : 0);
        if (dSq + bonusSq < bestDistSq) {
          bestDistSq = dSq + bonusSq;
          bestCode = r.l;
        }
      }
      prev = curr;
    }
  }
  return bestCode;
}

/**
 * Trova il corridoio ferroviario ER più vicino al cursore entro maxPx.
 */
export function hitTestRailPolyline(
  sx: number,
  sy: number,
  railways: RailPolyline[],
  boardToScreen: (gx: number, gy: number) => [number, number],
  _R: number,
  selectedRailId: string | null,
  maxPx = 5.0
): string | null {
  let bestId: string | null = null;
  let bestDistSq = maxPx * maxPx;

  for (const rw of railways) {
    if (!rw.id || rw.p.length < 2) continue;
    let prev = boardToScreen(rw.p[0][0], rw.p[0][1]);
    for (let i = 1; i < rw.p.length; i++) {
      const curr = boardToScreen(rw.p[i][0], rw.p[i][1]);
      const minX = Math.min(prev[0], curr[0]) - maxPx;
      const maxX = Math.max(prev[0], curr[0]) + maxPx;
      const minY = Math.min(prev[1], curr[1]) - maxPx;
      const maxY = Math.max(prev[1], curr[1]) + maxPx;
      if (sx >= minX && sx <= maxX && sy >= minY && sy <= maxY) {
        const dSq = pointToSegmentDistSq(sx, sy, prev[0], prev[1], curr[0], curr[1]);
        const tierBonus = rw.k === "av" ? -1.4 : rw.k === "main" ? -0.6 : 0;
        const selBonus = selectedRailId === rw.id ? -0.8 : 0;
        if (dSq + tierBonus + selBonus < bestDistSq) {
          bestDistSq = dSq + tierBonus + selBonus;
          bestId = rw.id;
        }
      }
      prev = curr;
    }
  }
  return bestId;
}

export function computeStaticEdges(
  hexes: RawHexTuple[],
  getHexAt: (c: number, r: number) => RawHexTuple | null
) {
  const coastSegs: [number, number, number, number][] = [];
  const erBorderSegs: [number, number, number, number][] = [];
  const provBorderSegs: [number, number, number, number][] = [];
  const comBorderSegs: [number, number, number, number][] = [];

  for (const h of hexes) {
    const c = h[HEX_IDX.COL];
    const r = h[HEX_IDX.ROW];
    const kind = h[HEX_IDX.KIND];
    if (kind < 3) continue;

    const [gx, gy] = hexToBoard(c, r);
    const nbOffsets = c % 2 === 0 ? EDGE_NEIGHBOR_EVEN : EDGE_NEIGHBOR_ODD;
    const inER = kind === 4;

    for (let k = 0; k < 6; k++) {
      const [dc, dr] = nbOffsets[k];
      const nb = getHexAt(c + dc, r + dr);
      const nbInER = Boolean(nb && nb[HEX_IDX.KIND] === 4);
      const nbLand = Boolean(nb && nb[HEX_IDX.KIND] >= 3);

      const v0 = HEX_VERTS[k];
      const v1 = HEX_VERTS[(k + 1) % 6];
      const x0 = gx + v0[0];
      const y0 = gy + v0[1];
      const x1 = gx + v1[0];
      const y1 = gy + v1[1];

      if (!nbLand) {
        coastSegs.push([x0, y0, x1, y1]);
      }

      if (inER && !nbInER) {
        erBorderSegs.push([x0, y0, x1, y1]);
      } else if (inER && nbInER && nb) {
        if (
          nb[HEX_IDX.PROV_IDX] !== h[HEX_IDX.PROV_IDX] &&
          (c < nb[HEX_IDX.COL] || (c === nb[HEX_IDX.COL] && r < nb[HEX_IDX.ROW]))
        ) {
          provBorderSegs.push([x0, y0, x1, y1]);
        }
        if (
          nb[HEX_IDX.COM_IDX] !== h[HEX_IDX.COM_IDX] &&
          (c < nb[HEX_IDX.COL] || (c === nb[HEX_IDX.COL] && r < nb[HEX_IDX.ROW]))
        ) {
          comBorderSegs.push([x0, y0, x1, y1]);
        }
      }
    }
  }

  return { coastSegs, erBorderSegs, provBorderSegs, comBorderSegs };
}
