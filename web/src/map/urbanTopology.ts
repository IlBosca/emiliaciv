import { HEX_IDX, type RawHexTuple, type SllCity } from "../civTypes";
import {
  EDGE_NEIGHBOR_EVEN,
  EDGE_NEIGHBOR_ODD,
  HEX_VERTS,
  hash2d,
  hexToBoard,
} from "./mapGeometry";

export type UrbanRole =
  | "bologna_core"
  | "historic_core"
  | "merged_fabric"
  | "borgo_plain"
  | "borgo_stone";

export type SceneItemKind =
  | "landmark_bologna"
  | "landmark_historic"
  | "landmark_borgo_plain"
  | "landmark_borgo_stone"
  | "house_brick"
  | "house_stone"
  | "bush";

export interface UrbanNodeInfo {
  role: UrbanRole;
  clusterSize: number;
  surroundBiome: number;
  isStone: boolean;
}

export interface UrbanHexSpot {
  key: string;
  col: number;
  row: number;
  gx: number;
  gy: number;
  isStone: boolean;
  isMulti: boolean;
  rad: number;
}

export interface UrbanBridge {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  isStone: boolean;
  seed: number;
}

export interface UrbanSceneItem {
  kind: SceneItemKind;
  gx: number;
  gy: number;
  varSeed: number;
  scale: number;
  minR: number;
  showInLens: boolean;
  lensAlpha: number;
  col: number;
  row: number;
}

export interface UrbanTopologyResult {
  byKey: Map<string, UrbanNodeInfo>;
  multiHexKeys: Set<string>;
  urbanHexSpots: UrbanHexSpot[];
  urbanBridges: UrbanBridge[];
  sceneItems: UrbanSceneItem[];
}

export function computeUrbanTopology(
  hexes: RawHexTuple[],
  sllHqMap: Map<string, SllCity>
): UrbanTopologyResult {
  const byKey = new Map<string, UrbanNodeInfo>();
  const multiHexKeys = new Set<string>();
  const urbanHexSpots: UrbanHexSpot[] = [];
  const urbanBridges: UrbanBridge[] = [];
  const sceneItems: UrbanSceneItem[] = [];

  const hexByKey = new Map<string, RawHexTuple>();
  const urbanSet = new Set<string>();
  for (const h of hexes) {
    if (h[HEX_IDX.KIND] < 3) continue;
    const k = `${h[HEX_IDX.COL]},${h[HEX_IDX.ROW]}`;
    hexByKey.set(k, h);
    if (h[HEX_IDX.KIND] === 4 && (h[HEX_IDX.BIOME] === 8 || sllHqMap.has(k))) {
      urbanSet.add(k);
    }
  }

  // Bioma di campagna circostante per ogni esagono urbano (così il bordo del tile si fonde col vicino!)
  const pickSurroundBiome = (h: RawHexTuple): number => {
    if (h[HEX_IDX.BIOME] !== 8) return h[HEX_IDX.BIOME];
    const c = h[HEX_IDX.COL];
    const r = h[HEX_IDX.ROW];
    const nbOffs = c % 2 === 0 ? EDGE_NEIGHBOR_EVEN : EDGE_NEIGHBOR_ODD;
    const counts = new Map<number, number>();
    for (const [dc, dr] of nbOffs) {
      const nb = hexByKey.get(`${c + dc},${r + dr}`);
      if (nb && nb[HEX_IDX.BIOME] !== 8) {
        counts.set(nb[HEX_IDX.BIOME], (counts.get(nb[HEX_IDX.BIOME]) ?? 0) + 1);
      }
    }
    let bestBiome = -1;
    let bestCount = 0;
    for (const [b, cnt] of counts) {
      if (cnt > bestCount) {
        bestCount = cnt;
        bestBiome = b;
      }
    }
    if (bestBiome >= 0) return bestBiome;
    return h[HEX_IDX.RELIEF] >= 1 && h[HEX_IDX.ELEV] >= 250 ? 2 : 6;
  };

  const visited = new Set<string>();
  const seenBridges = new Set<string>();

  for (const startKey of urbanSet) {
    if (visited.has(startKey)) continue;
    const queue: string[] = [startKey];
    const comp: RawHexTuple[] = [];
    visited.add(startKey);

    while (queue.length > 0) {
      const cur = queue.shift()!;
      const ch = hexByKey.get(cur);
      if (!ch) continue;
      comp.push(ch);
      const c = ch[HEX_IDX.COL];
      const r = ch[HEX_IDX.ROW];
      const nbOffs = c % 2 === 0 ? EDGE_NEIGHBOR_EVEN : EDGE_NEIGHBOR_ODD;
      for (const [dc, dr] of nbOffs) {
        const nk = `${c + dc},${r + dr}`;
        if (urbanSet.has(nk) && !visited.has(nk)) {
          visited.add(nk);
          queue.push(nk);
        }
      }
    }

    const cSize = comp.length;
    if (cSize === 0) continue;

    let fallbackTopKey: string | null = null;
    if (cSize > 1) {
      const hasAnyHq = comp.some((h) => sllHqMap.has(`${h[HEX_IDX.COL]},${h[HEX_IDX.ROW]}`));
      if (!hasAnyHq) {
        const topHex = [...comp].sort((a, b) => (b[HEX_IDX.POP] ?? 0) - (a[HEX_IDX.POP] ?? 0))[0];
        if (topHex) fallbackTopKey = `${topHex[HEX_IDX.COL]},${topHex[HEX_IDX.ROW]}`;
      }
    }

    for (const h of comp) {
      const c = h[HEX_IDX.COL];
      const r = h[HEX_IDX.ROW];
      const k = `${c},${r}`;
      const hq = sllHqMap.get(k);
      const isStone = h[HEX_IDX.RELIEF] >= 1 && h[HEX_IDX.ELEV] >= 250;
      const surroundBiome = pickSurroundBiome(h);
      const [gx, gy] = hexToBoard(c, r);
      const varSeed = Math.abs(c * 31 + r * 17);
      const houseKind: SceneItemKind = isStone ? "house_stone" : "house_brick";

      let role: UrbanRole;
      if (cSize === 1) {
        role = isStone ? "borgo_stone" : "borgo_plain";
        if (hq?.name === "Bologna") role = "bologna_core";
        else if (hq && hq.pop >= 80_000 && !isStone) role = "historic_core";
      } else {
        multiHexKeys.add(k);
        if (hq?.name === "Bologna") role = "bologna_core";
        else if (hq || k === fallbackTopKey) role = "historic_core";
        else role = "merged_fabric";
      }

      byKey.set(k, { role, clusterSize: cSize, surroundBiome, isStone });
      urbanHexSpots.push({
        key: k,
        col: c,
        row: r,
        gx,
        gy,
        isStone,
        isMulti: cSize > 1,
        rad: cSize > 1 ? 0.68 : 0.6,
      });

      const isLandmark =
        role === "bologna_core" ||
        role === "historic_core" ||
        role === "borgo_plain" ||
        role === "borgo_stone";
      if (role === "bologna_core") {
        sceneItems.push({
          kind: "landmark_bologna",
          gx,
          gy: gy + 0.02,
          varSeed,
          scale: 2.52,
          minR: 5.0,
          showInLens: true,
          lensAlpha: 0.9,
          col: c,
          row: r,
        });
      } else if (role === "historic_core") {
        sceneItems.push({
          kind: "landmark_historic",
          gx,
          gy: gy + 0.02,
          varSeed,
          scale: cSize >= 4 ? 2.35 : 2.15,
          minR: 5.0,
          showInLens: true,
          lensAlpha: 0.88,
          col: c,
          row: r,
        });
      } else if (role === "borgo_stone" || role === "borgo_plain") {
        sceneItems.push({
          kind: isStone ? "landmark_borgo_stone" : "landmark_borgo_plain",
          gx,
          gy: gy + 0.02,
          varSeed,
          scale: 1.98,
          minR: hq ? 5.0 : 6.0,
          showInLens: true,
          lensAlpha: 0.8,
          col: c,
          row: r,
        });
      }

      const houseOffsets: [number, number, number][] = isLandmark
        ? [
            [-0.42, -0.34, 8.0],
            [0.4, -0.32, 8.2],
            [-0.45, 0.24, 8.8],
            [0.44, 0.26, 9.0],
            [0.02, 0.44, 10.5],
          ]
        : [
            [-0.3, -0.28, 6.2],
            [0.24, -0.3, 8.5],
            [-0.36, 0.06, 9.2],
            [0.03, -0.02, 6.2],
            [0.36, 0.09, 9.0],
            [-0.14, 0.34, 9.6],
            [0.25, 0.31, 10.2],
          ];

      for (let i = 0; i < houseOffsets.length; i++) {
        const [ox, oy, minR] = houseOffsets[i];
        const jx = (hash2d(c * 7 + i, r * 11) - 0.5) * 0.09;
        const jy = (hash2d(c * 13, r * 5 + i) - 0.5) * 0.08;
        const sizeJitter = 1.18 + hash2d(c + i * 3, r + i * 7) * 0.24;
        sceneItems.push({
          kind: houseKind,
          gx: gx + ox + jx,
          gy: gy + oy + jy,
          varSeed: varSeed + i * 19,
          scale: sizeJitter,
          minR,
          showInLens: !isLandmark && minR < 7.0,
          lensAlpha: 0.34,
          col: c,
          row: r,
        });
      }

      const nbOffs = c % 2 === 0 ? EDGE_NEIGHBOR_EVEN : EDGE_NEIGHBOR_ODD;
      for (let e = 0; e < 6; e++) {
        const [dc, dr] = nbOffs[e];
        const nc = c + dc;
        const nr = r + dr;
        const nk = `${nc},${nr}`;
        if (urbanSet.has(nk)) {
          const pairKey = k < nk ? `${k}|${nk}` : `${nk}|${k}`;
          if (!seenBridges.has(pairKey)) {
            seenBridges.add(pairKey);
            const [nx, ny] = hexToBoard(nc, nr);
            const bridgeSeed = varSeed + nc * 13 + nr * 7;
            urbanBridges.push({
              x0: gx,
              y0: gy,
              x1: nx,
              y1: ny,
              isStone,
              seed: bridgeSeed,
            });
            const dx = nx - gx;
            const dy = ny - gy;
            const len = Math.hypot(dx, dy) || 1;
            const px = -dy / len;
            const py = dx / len;
            for (let b = 0; b < 2; b++) {
              const t = b === 0 ? 0.45 : 0.56;
              const side = b === 0 ? -0.17 : 0.17;
              sceneItems.push({
                kind: houseKind,
                gx: gx + dx * t + px * side,
                gy: gy + dy * t + py * side,
                varSeed: bridgeSeed + b * 29,
                scale: 1.2 + (b % 2) * 0.14,
                minR: b === 0 ? 7.4 : 9.8,
                showInLens: false,
                lensAlpha: 0,
                col: c,
                row: r,
              });
            }
          }
        } else if (hash2d(c * 17 + e, r * 23 + e) < 0.62) {
          const v0 = HEX_VERTS[e];
          const v1 = HEX_VERTS[(e + 1) % 6];
          const mx = (v0[0] + v1[0]) * 0.5;
          const my = (v0[1] + v1[1]) * 0.5;
          sceneItems.push({
            kind: "bush",
            gx: gx + mx * 0.72 + (hash2d(c + e, r) - 0.5) * 0.08,
            gy: gy + my * 0.72 + (hash2d(c, r + e) - 0.5) * 0.08,
            varSeed: varSeed + e,
            scale: 0.74 + hash2d(c * 3, r + e) * 0.18,
            minR: 9.8,
            showInLens: false,
            lensAlpha: 0,
            col: c,
            row: r,
          });
        }
      }
    }
  }

  sceneItems.sort((a, b) => a.gy - b.gy);
  return {
    byKey,
    multiHexKeys,
    urbanHexSpots,
    urbanBridges,
    sceneItems,
  };
}
