import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  BIOME_COLORS,
  BIOME_NAMES,
  type EmiliaCivData,
  HEX_IDX,
  type HubItem,
  LENSES,
  type LensId,
  type MapLayerFlags,
  PLACE_KIND_LABELS,
  type PeakItem,
  RELIEF_NAMES,
  type RawHexTuple,
  type RiverPolyline,
  type RoadPolyline,
  type SllCity,
  type WonderItem,
  elevationBand,
  fmtCompact,
  sampleHypsometric,
  sampleRamp,
} from "../civTypes";
import { getHubProfile, getRailProfile, getRoadProfile } from "../data/infraCatalog";
import { getRiverProfile } from "../data/riversCatalog";
import { getWonderInfo } from "../data/wikiCatalog";
import {
  EDGE_NEIGHBOR_EVEN,
  EDGE_NEIGHBOR_ODD,
  HALF_SQRT3,
  HEX_VERTS,
  type MotorwayShieldRect,
  type RiverLabelRect,
  SQRT3,
  computeStaticEdges,
  hash2d,
  hexToBoard,
  hitTestRailPolyline,
  hitTestRiverLabel,
  hitTestRiverPolyline,
  hitTestRoadPolyline,
} from "../map/mapGeometry";
import { computeUrbanTopology } from "../map/urbanTopology";
import {
  drawAirportGlyph,
  drawDistrictGlyph,
  drawHydroGlyph,
  drawParkTreeGlyph,
  drawPortGlyph,
  drawSpecGlyph,
  drawThermalGlyph,
} from "./civMapIcons";
import { createCivArtAtlas } from "./civSprites";

export { hexToBoard };

export interface CameraState {
  gx: number; // coordinata tavola centro visuale
  gy: number;
  scale: number; // pixel per raggio esagono R
}

export interface CivMapHandle {
  flyTo: (gx: number, gy: number, targetScale?: number) => void;
  zoomBy: (factor: number) => void;
  resetCamera: () => void;
  exportPng: () => void;
}

interface CivMapCanvasProps {
  data: EmiliaCivData;
  lensId: LensId;
  rangeFilter: [number, number] | null; // [minVal, maxVal] dalla legenda istogramma
  layers: MapLayerFlags;
  selectedSllIdx: number | null;
  cityView: boolean;
  selectedComuneIdx: number | null;
  selectedParkIdx: number | null;
  selectedRiverName: string | null;
  showRiverBasin?: boolean;
  selectedRoadCode: string | null;
  selectedRailId: string | null;
  selectedHubId: string | null;
  selectedWonderId: string | null;
  selectedHexKey: string | null;
  camera: CameraState;
  onCameraChange: (cam: CameraState) => void;
  onSelectSll: (sllIdx: number, enterCityView: boolean) => void;
  onSelectPark: (parkIdx: number) => void;
  onSelectRiver: (riverName: string) => void;
  onSelectRoad: (code: string) => void;
  onSelectRail: (id: string) => void;
  onSelectHub: (id: string) => void;
  onSelectWonder: (wonderId: string) => void;
  onSelectHex: (hex: RawHexTuple | null) => void;
}

function tierColor(pop: number): string {
  if (pop >= 500_000) return "#36b5d8"; // Metropoli ciano (Bologna)
  if (pop >= 250_000) return "#55b867"; // Grandi città verdi (Parma, Modena, Reggio, Ferrara)
  if (pop >= 120_000) return "#d98a3c"; // Città medie ambra (Piacenza, Rimini, Ravenna, Forlì, Cesena...)
  if (pop >= 50_000) return "#9d72d4";  // Centri distrettuali viola
  return "#8b7c62";                     // Piccoli sistemi locali bronzo
}

const WONDER_BOARD_OFFSETS: Record<string, [number, number]> = {
  unesco_bo: [-1.11, 0.50], // Costa Saragozza (bordo urbano SO di Bologna, salita San Luca)
  unesco_mo: [0, 0],        // Centro urbano di Modena
  unesco_fe: [0, 0],        // Ferrara Centro
  unesco_ra: [0, 0],        // Centro Urbano di Ravenna
  unesco_gessi: [0, 0],     // Appennino / Gessi
};

const WONDER_SHORT_LABELS: Record<string, string> = {
  unesco_bo: "★ Portici di San Luca",
  unesco_ra: "★ San Vitale",
  unesco_mo: "★ Duomo e Ghirlandina",
  unesco_fe: "★ Castello Estense",
  unesco_gessi: "★ Grotte e Gessi",
};

export function getWonderBoardPos(w: WonderItem): [number, number] {
  const [dx, dy] = WONDER_BOARD_OFFSETS[w.id] ?? [0, 0];
  return [w.gx + dx, w.gy + dy];
}

interface WonderLabelRect {
  wonderId: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

interface BannerRect {
  sllIdx: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

interface ParkBadgeRect {
  parkIdx: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

export const CivMapCanvas = forwardRef<CivMapHandle, CivMapCanvasProps>(
  function CivMapCanvas(
    {
      data,
      lensId,
      rangeFilter,
      layers,
      selectedSllIdx,
      cityView,
      selectedComuneIdx,
      selectedParkIdx,
      selectedRiverName,
      showRiverBasin = true,
      selectedRoadCode,
      selectedRailId,
      selectedHubId,
      selectedWonderId,
      selectedHexKey,
      camera,
      onCameraChange,
      onSelectSll,
      onSelectPark,
      onSelectRiver,
      onSelectRoad,
      onSelectRail,
      onSelectHub,
      onSelectWonder,
      onSelectHex,
    },
    ref
  ) {
    const wrapRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const hoverCanvasRef = useRef<HTMLCanvasElement>(null);
    const miniRef = useRef<HTMLCanvasElement>(null);
    const bannerRectsRef = useRef<BannerRect[]>([]);
    const parkRectsRef = useRef<ParkBadgeRect[]>([]);
    const wonderRectsRef = useRef<WonderLabelRect[]>([]);
    const riverLabelRectsRef = useRef<RiverLabelRect[]>([]);
    const shieldRectsRef = useRef<MotorwayShieldRect[]>([]);
    const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
    const pinchRef = useRef<{
      startDist: number;
      startScale: number;
      anchorGx: number;
      anchorGy: number;
    } | null>(null);
    const patternsRef = useRef<{
      ctx: CanvasRenderingContext2D;
      farmland: CanvasPattern | null;
      meadow: CanvasPattern | null;
      mottle: CanvasPattern | null;
      sea: CanvasPattern | null;
    } | null>(null);

    const artAtlas = useMemo(() => createCivArtAtlas(), []);

    const sllHqMap = useMemo(() => {
      const m = new Map<string, SllCity>();
      for (const s of data.slls) {
        if (!s.isERLead) continue;
        m.set(`${s.hqCol},${s.hqRow}`, s);
      }
      return m;
    }, [data.slls]);

    // Topologia agglomerati urbani alla Carcassonne: bordi esterni fusi con la campagna circostante, terreno sabbioso continuo e casette "carine" Y-sorted
    const urbanTopology = useMemo(
      () => computeUrbanTopology(data.hexes, sllHqMap),
      [data.hexes, sllHqMap]
    );

    // Gerarchia stradale + punti ancora per scudetti autostradali italiani
    const roadGroups = useMemo(() => {
      const motorways: RoadPolyline[] = [];
      const primaries: RoadPolyline[] = [];
      const secondaries: RoadPolyline[] = [];
      const motorwayAnchors: { label: string; gx: number; gy: number }[] = [];

      const sllCenters = data.slls
        .filter((s) => s.isERLead)
        .map((s) => hexToBoard(s.hqCol, s.hqRow));

      for (const r of data.overlays.roads) {
        if (r.c === "m") {
          motorways.push(r);
          if (r.l && r.p.length >= 2) {
            // Lunghezza cumulativa per campionare 1-2 punti interni puliti lontani dalle etichette città
            const cum: number[] = [0];
            for (let i = 1; i < r.p.length; i++) {
              cum.push(
                cum[i - 1] +
                  Math.hypot(r.p[i][0] - r.p[i - 1][0], r.p[i][1] - r.p[i - 1][1])
              );
            }
            const totalLen = cum[cum.length - 1];
            const fracs = totalLen >= 22 ? [0.28, 0.68] : totalLen >= 5 ? [0.52] : [];
            for (const f of fracs) {
              const target = totalLen * f;
              let idx = 1;
              while (idx < cum.length - 1 && cum[idx] < target) idx++;
              const segLen = Math.max(1e-6, cum[idx] - cum[idx - 1]);
              const t = Math.max(0, Math.min(1, (target - cum[idx - 1]) / segLen));
              const gx = r.p[idx - 1][0] + (r.p[idx][0] - r.p[idx - 1][0]) * t;
              const gy = r.p[idx - 1][1] + (r.p[idx][1] - r.p[idx - 1][1]) * t;
              if (gx < 4 || gy < 4 || gx > data.grid.cols * 1.5 - 2) continue;
              const nearCity = sllCenters.some(
                ([cx, cy]) => Math.hypot(gx - cx, gy - cy) < 2.4
              );
              if (!nearCity) {
                motorwayAnchors.push({ label: r.l, gx, gy });
              }
            }
          }
        } else if (r.c === "p") {
          primaries.push(r);
        } else {
          secondaries.push(r);
        }
      }

      return {
        motorways,
        primaries,
        secondaries,
        motorwayAnchors,
        flares: data.overlays.roadFlares ?? [],
      };
    }, [data.overlays.roads, data.overlays.roadFlares, data.slls, data.grid.cols]);

    // Idrografia gerarchica + punti ancora per etichette fiumi orientate lungo la corrente
    const riverGroups = useMemo(() => {
      const rank1: RiverPolyline[] = [];
      const rank2: RiverPolyline[] = [];
      const rank3: RiverPolyline[] = [];
      const longestByName = new Map<string, { poly: RiverPolyline; len: number }>();
      const CONTEXT_ONLY = new Set(["Adige", "Mincio", "Ticino", "Tevere"]);

      for (const rv of data.overlays.rivers) {
        if (rv.r === 1) rank1.push(rv);
        else if (rv.r === 2) rank2.push(rv);
        else rank3.push(rv);

        if (CONTEXT_ONLY.has(rv.n) || rv.p.length < 2) continue;
        let segSum = 0;
        for (let i = 1; i < rv.p.length; i++) {
          segSum += Math.hypot(rv.p[i][0] - rv.p[i - 1][0], rv.p[i][1] - rv.p[i - 1][1]);
        }
        const cur = longestByName.get(rv.n);
        if (!cur || segSum > cur.len) {
          longestByName.set(rv.n, { poly: rv, len: segSum });
        }
      }

      const riverAnchors: {
        name: string;
        rank: 1 | 2 | 3;
        gx: number;
        gy: number;
        angle: number;
      }[] = [];

      for (const [name, { poly, len }] of longestByName) {
        const pts = poly.p;
        const cum: number[] = [0];
        for (let i = 1; i < pts.length; i++) {
          cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
        }
        const fracs =
          poly.r === 1 && len >= 70
            ? [0.22, 0.56, 0.82]
            : len >= 34
            ? [0.30, 0.72]
            : [0.52];

        for (const f of fracs) {
          const target = len * f;
          let idx = 1;
          while (idx < cum.length - 1 && cum[idx] < target) idx++;
          const segLen = Math.max(1e-6, cum[idx] - cum[idx - 1]);
          const t = Math.max(0, Math.min(1, (target - cum[idx - 1]) / segLen));
          const gx = pts[idx - 1][0] + (pts[idx][0] - pts[idx - 1][0]) * t;
          const gy = pts[idx - 1][1] + (pts[idx][1] - pts[idx - 1][1]) * t;
          if (gx < 5 || gx > data.grid.cols * 1.5 - 3 || gy < 3 || gy > data.grid.rows * SQRT3 - 3) {
            continue;
          }
          const i0 = Math.max(0, idx - 2);
          const i1 = Math.min(pts.length - 1, idx + 1);
          let ang = Math.atan2(pts[i1][1] - pts[i0][1], pts[i1][0] - pts[i0][0]);
          if (ang > Math.PI * 0.5) ang -= Math.PI;
          else if (ang < -Math.PI * 0.5) ang += Math.PI;
          riverAnchors.push({ name, rank: poly.r, gx, gy, angle: ang });
        }
      }

      riverAnchors.sort((a, b) => a.rank - b.rank);
      return { rank1, rank2, rank3, riverAnchors };
    }, [data.overlays.rivers, data.grid.cols, data.grid.rows]);

    const [size, setSize] = useState<{ w: number; h: number }>({
      w: window.innerWidth,
      h: window.innerHeight - 44,
    });
    const [hoverState, setHoverState] = useState<{
      sx: number;
      sy: number;
      hex: RawHexTuple | null;
      hoverSllIdx: number | null;
      hoverParkIdx: number | null;
      hoverRiverName: string | null;
      hoverRoadCode: string | null;
      hoverRailId: string | null;
      hoverHub: HubItem | null;
      hoverWonder: WonderItem | null;
      hoverResource: string | null;
      hoverPeak: PeakItem | null;
    } | null>(null);

    const animRef = useRef<number | null>(null);
    const dragRef = useRef<{
      active: boolean;
      moved: boolean;
      startX: number;
      startY: number;
      startCam: CameraState;
    }>({
      active: false,
      moved: false,
      startX: 0,
      startY: 0,
      startCam: camera,
    });

    const boardMaxX = (data.grid.cols - 1) * 1.5;
    const boardMaxY = (data.grid.rows - 1) * SQRT3 + HALF_SQRT3;

    // Lookup veloce (col, row) -> RawHexTuple
    const hexGrid = useMemo(() => {
      const cols = data.grid.cols;
      const rows = data.grid.rows;
      const arr: (RawHexTuple | null)[] = new Array(cols * rows).fill(null);
      for (const h of data.hexes) {
        arr[h[1] * cols + h[0]] = h;
      }
      return arr;
    }, [data]);

    const getHexAt = useCallback(
      (c: number, r: number): RawHexTuple | null => {
        if (c < 0 || c >= data.grid.cols || r < 0 || r >= data.grid.rows) {
          return null;
        }
        return hexGrid[r * data.grid.cols + c];
      },
      [data.grid.cols, data.grid.rows, hexGrid]
    );

    const activeLens = useMemo(
      () => LENSES.find((l) => l.id === lensId) ?? LENSES[0],
      [lensId]
    );

    // Pre-calcola segmenti di bordo costiero e confine regionale/provinciale/comunale per un disegno nitido e istantaneo
    const staticEdges = useMemo(
      () => computeStaticEdges(data.hexes, getHexAt),
      [data.hexes, getHexAt]
    );

    // Segmenti del perimetro ciano per il SLL attivo (Vista Città) o Comune selezionato
    const selectionEdges = useMemo(() => {
      const sllSegs: [number, number, number, number][] = [];
      const comSegs: [number, number, number, number][] = [];

      if (selectedSllIdx === null && selectedComuneIdx === null) {
        return { sllSegs, comSegs };
      }

      for (const h of data.hexes) {
        if (h[2] !== 4) continue;
        const c = h[0];
        const r = h[1];
        const matchSll = selectedSllIdx !== null && h[8] === selectedSllIdx;
        const matchCom = selectedComuneIdx !== null && h[7] === selectedComuneIdx;
        if (!matchSll && !matchCom) continue;

        const [gx, gy] = hexToBoard(c, r);
        const nbOffs = c % 2 === 0 ? EDGE_NEIGHBOR_EVEN : EDGE_NEIGHBOR_ODD;
        for (let e = 0; e < 6; e++) {
          const [dc, dr] = nbOffs[e];
          const nb = getHexAt(c + dc, r + dr);
          const v0 = HEX_VERTS[e];
          const v1 = HEX_VERTS[(e + 1) % 6];
          if (matchSll && (!nb || nb[2] !== 4 || nb[8] !== selectedSllIdx)) {
            sllSegs.push([gx + v0[0], gy + v0[1], gx + v1[0], gy + v1[1]]);
          }
          if (matchCom && (!nb || nb[2] !== 4 || nb[7] !== selectedComuneIdx)) {
            comSegs.push([gx + v0[0], gy + v0[1], gx + v1[0], gy + v1[1]]);
          }
        }
      }
      return { sllSegs, comSegs };
    }, [data.hexes, selectedSllIdx, selectedComuneIdx, getHexAt]);

    // Pre-calcola i perimetri esagonali (Opzione A) dei 17 Parchi Naturali
    const parkEdges = useMemo(() => {
      const parks = data.parks ?? [];
      return parks.map((park) => {
        const keySet = new Set(park.hexes.map(([c, r]) => `${c},${r}`));
        const segs: [number, number, number, number][] = [];
        for (const [c, r] of park.hexes) {
          const [gx, gy] = hexToBoard(c, r);
          const nbOffs = c % 2 === 0 ? EDGE_NEIGHBOR_EVEN : EDGE_NEIGHBOR_ODD;
          for (let e = 0; e < 6; e++) {
            const [dc, dr] = nbOffs[e];
            if (!keySet.has(`${c + dc},${r + dr}`)) {
              const v0 = HEX_VERTS[e];
              const v1 = HEX_VERTS[(e + 1) % 6];
              segs.push([gx + v0[0], gy + v0[1], gx + v1[0], gy + v1[1]]);
            }
          }
        }
        return { park, segs };
      });
    }, [data.parks]);

    // Pre-calcola i bordi di salto tra fasce altimetriche per la Lente Orografica
    const elevationContourSegs = useMemo(() => {
      const segs: [number, number, number, number][] = [];
      for (const h of data.hexes) {
        if (h[2] !== 4) continue;
        const c = h[0];
        const r = h[1];
        const band = elevationBand(Number(h[5] ?? 0));
        const [gx, gy] = hexToBoard(c, r);
        const nbOffs = c % 2 === 0 ? EDGE_NEIGHBOR_EVEN : EDGE_NEIGHBOR_ODD;
        for (let e = 0; e < 6; e++) {
          const [dc, dr] = nbOffs[e];
          const nb = getHexAt(c + dc, r + dr);
          if (!nb || nb[2] !== 4) continue;
          const nbBand = elevationBand(Number(nb[5] ?? 0));
          if (band > nbBand) {
            const v0 = HEX_VERTS[e];
            const v1 = HEX_VERTS[(e + 1) % 6];
            segs.push([gx + v0[0], gy + v0[1], gx + v1[0], gy + v1[1]]);
          }
        }
      }
      return segs;
    }, [data.hexes, getHexAt]);

    // Pre-calcola il perimetro del bacino idrografico del fiume selezionato
    const activeRiverBasinEdges = useMemo(() => {
      if (!selectedRiverName || !showRiverBasin) return null;
      const basin = data.overlays.riverBasins?.[selectedRiverName];
      if (!basin || !basin.hexes.length) return null;
      const keySet = new Set(basin.hexes.map(([c, r]) => `${c},${r}`));
      const segs: [number, number, number, number][] = [];
      for (const [c, r] of basin.hexes) {
        const [gx, gy] = hexToBoard(c, r);
        const nbOffs = c % 2 === 0 ? EDGE_NEIGHBOR_EVEN : EDGE_NEIGHBOR_ODD;
        for (let e = 0; e < 6; e++) {
          const [dc, dr] = nbOffs[e];
          if (!keySet.has(`${c + dc},${r + dr}`)) {
            const v0 = HEX_VERTS[e];
            const v1 = HEX_VERTS[(e + 1) % 6];
            segs.push([gx + v0[0], gy + v0[1], gx + v1[0], gy + v1[1]]);
          }
        }
      }
      return { hexes: basin.hexes, segs };
    }, [data.overlays.riverBasins, selectedRiverName, showRiverBasin]);

    // Resize observer
    useEffect(() => {
      const el = wrapRef.current;
      if (!el) return;
      const obs = new ResizeObserver((entries) => {
        const cr = entries[0]?.contentRect;
        if (cr && cr.width > 0 && cr.height > 0) {
          setSize({ w: cr.width, h: cr.height });
        }
      });
      obs.observe(el);
      return () => obs.disconnect();
    }, []);

    const clampCamera = useCallback(
      (cam: CameraState): CameraState => {
        const s = Math.max(4.8, Math.min(48, cam.scale));
        const gx = Math.max(4, Math.min(boardMaxX - 4, cam.gx));
        const gy = Math.max(4, Math.min(boardMaxY - 4, cam.gy));
        return { gx, gy, scale: s };
      },
      [boardMaxX, boardMaxY]
    );

    const animateCameraTo = useCallback(
      (target: CameraState) => {
        if (animRef.current) cancelAnimationFrame(animRef.current);
        const start = { ...camera };
        const end = clampCamera(target);
        const t0 = performance.now();
        const dur = 420;

        const step = (now: number) => {
          const u = Math.min(1, (now - t0) / dur);
          const ease = 1 - Math.pow(1 - u, 3);
          onCameraChange({
            gx: start.gx + (end.gx - start.gx) * ease,
            gy: start.gy + (end.gy - start.gy) * ease,
            scale: start.scale + (end.scale - start.scale) * ease,
          });
          if (u < 1) {
            animRef.current = requestAnimationFrame(step);
          } else {
            animRef.current = null;
          }
        };
        animRef.current = requestAnimationFrame(step);
      },
      [camera, clampCamera, onCameraChange]
    );

    useImperativeHandle(
      ref,
      () => ({
        flyTo: (gx, gy, targetScale) => {
          animateCameraTo({
            gx,
            gy,
            scale: targetScale ?? Math.max(camera.scale, 16),
          });
        },
        zoomBy: (factor) => {
          animateCameraTo({
            ...camera,
            scale: camera.scale * factor,
          });
        },
        resetCamera: () => {
          const sbW = 388;
          const availW = Math.max(420, size.w - sbW - 36);
          const fitScale = Math.min(
            availW / (boardMaxX * 0.86),
            (size.h * 0.84) / (boardMaxY * 0.86)
          );
          const sc = Math.max(4.9, Math.min(9.5, fitScale));
          animateCameraTo({
            gx: boardMaxX * 0.51 + (sbW * 0.5) / sc,
            gy: boardMaxY * 0.5,
            scale: sc,
          });
        },
        exportPng: () => {
          const srcCanvas = canvasRef.current;
          if (!srcCanvas) return;
          const out = document.createElement("canvas");
          out.width = 1600;
          out.height = 900;
          const octx = out.getContext("2d");
          if (!octx) return;
          octx.fillStyle = "#131e2a";
          octx.fillRect(0, 0, 1600, 900);

          // Center-crop (cover) per preservare l'aspect ratio senza distorsioni
          const srcRatio = srcCanvas.width / Math.max(1, srcCanvas.height);
          const dstRatio = 1600 / 900;
          let sx = 0;
          let sy = 0;
          let sw = srcCanvas.width;
          let sh = srcCanvas.height;
          if (srcRatio > dstRatio) {
            sw = Math.round(srcCanvas.height * dstRatio);
            sx = Math.round((srcCanvas.width - sw) * 0.5);
          } else if (srcRatio < dstRatio) {
            sh = Math.round(srcCanvas.width / dstRatio);
            sy = Math.round((srcCanvas.height - sh) * 0.5);
          }
          octx.drawImage(srcCanvas, sx, sy, sw, sh, 0, 0, 1600, 900);

          // Cartiglio oro doppio bordo in basso a sinistra
          const cardX = 24;
          const cardY = 818;
          const cardW = 540;
          const cardH = 58;
          octx.fillStyle = "rgba(12, 20, 32, 0.92)";
          octx.strokeStyle = "#c9a45c";
          octx.lineWidth = 1.6;
          octx.beginPath();
          octx.roundRect(cardX, cardY, cardW, cardH, 8);
          octx.fill();
          octx.stroke();

          octx.strokeStyle = "rgba(255, 240, 198, 0.24)";
          octx.lineWidth = 0.8;
          octx.beginPath();
          octx.roundRect(cardX + 3, cardY + 3, cardW - 6, cardH - 6, 6);
          octx.stroke();

          octx.fillStyle = "#f2dca6";
          octx.font = "700 16px Cinzel, serif";
          octx.fillText(
            `EMILIACIV · ${activeLens.name.toUpperCase()}`,
            cardX + 16,
            cardY + 26
          );
          octx.fillStyle = "#a89f8d";
          octx.font = "500 11.5px Inter, sans-serif";
          octx.fillText(
            `Emilia-Romagna · Scala 10× · ${activeLens.sourceNote}`,
            cardX + 16,
            cardY + 45
          );
          const link = document.createElement("a");
          link.download = `emiliaciv_${lensId}.png`;
          link.href = out.toDataURL("image/png");
          link.click();
        },
      }),
      [
        animateCameraTo,
        boardMaxX,
        boardMaxY,
        camera,
        lensId,
        activeLens.name,
        size.h,
        size.w,
      ]
    );

    // Coordinate schermo <-> tavola
    const boardToScreen = useCallback(
      (gx: number, gy: number): [number, number] => [
        size.w * 0.5 + (gx - camera.gx) * camera.scale,
        size.h * 0.5 + (gy - camera.gy) * camera.scale,
      ],
      [camera.gx, camera.gy, camera.scale, size.h, size.w]
    );

    const screenToBoard = useCallback(
      (sx: number, sy: number): [number, number] => [
        camera.gx + (sx - size.w * 0.5) / camera.scale,
        camera.gy + (sy - size.h * 0.5) / camera.scale,
      ],
      [camera.gx, camera.gy, camera.scale, size.h, size.w]
    );

    const pickHexAtBoard = useCallback(
      (gx: number, gy: number): RawHexTuple | null => {
        const approxCol = Math.round(gx / 1.5);
        let best: RawHexTuple | null = null;
        let bestDist = 1.15;
        for (let dc = -1; dc <= 1; dc++) {
          const c = approxCol + dc;
          if (c < 0 || c >= data.grid.cols) continue;
          const shift = c % 2 === 1 ? HALF_SQRT3 : 0;
          const approxRow = Math.round((gy - shift) / SQRT3);
          for (let dr = -1; dr <= 1; dr++) {
            const r = approxRow + dr;
            const h = getHexAt(c, r);
            if (!h) continue;
            const [hx, hy] = hexToBoard(c, r);
            const d = Math.hypot(gx - hx, gy - hy);
            if (d < bestDist) {
              bestDist = d;
              best = h;
            }
          }
        }
        return best;
      },
      [data.grid.cols, getHexAt]
    );

    // Scorciatoie tastiera (WASD / Frecce / + / -)
    useEffect(() => {
      const onKey = (e: KeyboardEvent) => {
        if (
          e.target instanceof HTMLInputElement ||
          e.target instanceof HTMLTextAreaElement
        ) {
          return;
        }
        const panStep = 65 / camera.scale;
        if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
          onCameraChange(clampCamera({ ...camera, gx: camera.gx - panStep }));
        } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
          onCameraChange(clampCamera({ ...camera, gx: camera.gx + panStep }));
        } else if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") {
          onCameraChange(clampCamera({ ...camera, gy: camera.gy - panStep }));
        } else if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") {
          onCameraChange(clampCamera({ ...camera, gy: camera.gy + panStep }));
        } else if (e.key === "+" || e.key === "=") {
          animateCameraTo({ ...camera, scale: camera.scale * 1.25 });
        } else if (e.key === "-" || e.key === "_") {
          animateCameraTo({ ...camera, scale: camera.scale / 1.25 });
        }
      };
      window.addEventListener("keydown", onKey);
      return () => window.removeEventListener("keydown", onKey);
    }, [animateCameraTo, camera, clampCamera, onCameraChange]);

    // DISEGNO PRINCIPALE 2D CANVAS
    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(size.w * dpr);
      canvas.height = Math.round(size.h * dpr);
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // 1. Sfondo mare profondo con gradiente e pattern world-space sincronizzati con la camera
      const seaBg = ctx.createLinearGradient(0, 0, 0, size.h);
      seaBg.addColorStop(0, "#183d60");
      seaBg.addColorStop(0.55, "#1e4a72");
      seaBg.addColorStop(1, "#14324f");
      ctx.fillStyle = seaBg;
      ctx.fillRect(0, 0, size.w, size.h);

      const R = camera.scale;
      const [minGx, minGy] = screenToBoard(-R * 2, -R * 2);
      const [maxGx, maxGy] = screenToBoard(size.w + R * 2, size.h + R * 2);

      const cStart = Math.max(0, Math.floor(minGx / 1.5) - 1);
      const cEnd = Math.min(data.grid.cols - 1, Math.ceil(maxGx / 1.5) + 1);
      const rStart = Math.max(0, Math.floor(minGy / SQRT3) - 1);
      const rEnd = Math.min(data.grid.rows - 1, Math.ceil(maxGy / SQRT3) + 1);

      const lStats = data.lensStats[lensId];
      const isTerrain = lensId === "terrain";

      if (!patternsRef.current || patternsRef.current.ctx !== ctx) {
        patternsRef.current = {
          ctx,
          farmland: ctx.createPattern(artAtlas.farmlandCanvas, "repeat"),
          meadow: ctx.createPattern(artAtlas.meadowCanvas, "repeat"),
          mottle: ctx.createPattern(artAtlas.mottleCanvas, "repeat"),
          sea: ctx.createPattern(artAtlas.seaCanvas, "repeat"),
        };
      }
      const {
        farmland: farmlandPat,
        meadow: meadowPat,
        mottle: mottlePat,
        sea: seaPat,
      } = patternsRef.current;

      const patOriginX = size.w * 0.5 - camera.gx * R;
      const patOriginY = size.h * 0.5 - camera.gy * R;
      if (farmlandPat?.setTransform) {
        farmlandPat.setTransform(
          new DOMMatrix()
            .translate(patOriginX, patOriginY)
            .scale(R / 22)
            .rotate(-18)
        );
      }
      if (meadowPat?.setTransform) {
        meadowPat.setTransform(
          new DOMMatrix()
            .translate(patOriginX, patOriginY)
            .scale(R / 20)
            .rotate(-8)
        );
      }
      if (mottlePat?.setTransform) {
        mottlePat.setTransform(
          new DOMMatrix().translate(patOriginX, patOriginY).scale(R / 16)
        );
      }
      if (seaPat?.setTransform) {
        seaPat.setTransform(
          new DOMMatrix().translate(patOriginX, patOriginY).scale(R / 18)
        );
      }

      const traceHex = (sx: number, sy: number, rad: number) => {
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const vx = sx + HEX_VERTS[i][0] * rad;
          const vy = sy + HEX_VERTS[i][1] * rad;
          if (i === 0) ctx.moveTo(vx, vy);
          else ctx.lineTo(vx, vy);
        }
        ctx.closePath();
      };

      // Cache stato filtrato per la seconda passata sprite Y-sorted
      const dimmedSet = !isTerrain && rangeFilter ? new Set<number>() : null;

      // 2a. Passata Mare aperto / Mare costiero (senza griglia a zoom panoramici)
      for (let r = rStart; r <= rEnd; r++) {
        for (let c = cStart; c <= cEnd; c++) {
          const h = getHexAt(c, r);
          if (!h || h[2] >= 3) continue;
          const kind = h[2];
          const [gx, gy] = hexToBoard(c, r);
          const [sx, sy] = boardToScreen(gx, gy);
          const seaJitter = Math.round((hash2d(c, r) - 0.5) * 7);

          traceHex(sx, sy, R + 0.45);
          if (kind === 1) {
            ctx.fillStyle = `rgb(${44 + seaJitter},${104 + seaJitter},${150 + seaJitter})`;
          } else {
            ctx.fillStyle = `rgb(${28 + seaJitter},${72 + seaJitter},${112 + seaJitter})`;
          }
          ctx.fill();
          if (seaPat && R >= 5.5) {
            ctx.fillStyle = seaPat;
            ctx.fill();
          }
          if (R >= 16) {
            ctx.strokeStyle = "rgba(255, 255, 255, 0.035)";
            ctx.lineWidth = 0.55;
            traceHex(sx, sy, R);
            ctx.stroke();
          }
        }
      }

      // 2b. Batimetria costiera morbida (disegnata prima della terraferma così resta lato mare)
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      for (const [x0, y0, x1, y1] of staticEdges.coastSegs) {
        const [sx0, sy0] = boardToScreen(x0, y0);
        const [sx1, sy1] = boardToScreen(x1, y1);
        ctx.moveTo(sx0, sy0);
        ctx.lineTo(sx1, sy1);
      }
      ctx.strokeStyle = "rgba(64, 152, 204, 0.24)";
      ctx.lineWidth = Math.max(10, R * 1.05);
      ctx.stroke();
      ctx.strokeStyle = "rgba(110, 196, 234, 0.28)";
      ctx.lineWidth = Math.max(6, R * 0.62);
      ctx.stroke();
      ctx.strokeStyle = "rgba(176, 232, 250, 0.36)";
      ctx.lineWidth = Math.max(3.2, R * 0.30);
      ctx.stroke();
      ctx.restore();

      // 2c. Passata riempimento esagoni di terra (patchwork coltivi, biomi pittorici, hillshade caldo/freddo, griglia adattiva)
      for (let r = rStart; r <= rEnd; r++) {
        for (let c = cStart; c <= cEnd; c++) {
          const h = getHexAt(c, r);
          if (!h || h[2] < 3) continue;
          const kind = h[2];
          const biome = h[3];
          const shade = h[6];
          const [gx, gy] = hexToBoard(c, r);
          const [sx, sy] = boardToScreen(gx, gy);

          const inER = kind === 4;
          const rnd = hash2d(c, r);

          traceHex(sx, sy, R + 0.42);

          if (!inER) {
            // Contesto oltre confine: verde-oliva desaturato sotto nebbia morbida
            const bc = BIOME_COLORS[biome] ?? [90, 100, 80];
            const lum = bc[0] * 0.3 + bc[1] * 0.5 + bc[2] * 0.2;
            const rCol = Math.round((bc[0] * 0.32 + lum * 0.68) * 0.46 + shade * 8);
            const gCol = Math.round((bc[1] * 0.32 + lum * 0.68) * 0.5 + shade * 8);
            const bCol = Math.round((bc[2] * 0.32 + lum * 0.68) * 0.52 + shade * 7);
            ctx.fillStyle = `rgb(${Math.max(18, rCol)},${Math.max(22, gCol)},${Math.max(22, bCol)})`;
            ctx.fill();
            if (mottlePat && R >= 6) {
              ctx.save();
              ctx.globalAlpha = 0.14;
              ctx.fillStyle = mottlePat;
              ctx.fill();
              ctx.restore();
            }
          } else if (isTerrain) {
            const uNode = urbanTopology.byKey.get(`${c},${r}`);
            const effectiveBiome = uNode ? uNode.surroundBiome : biome;
            if (effectiveBiome === 6 && farmlandPat && R >= 5.2) {
              ctx.fillStyle = farmlandPat;
              ctx.fill();
              // Velatura hillshade a temperatura colore (luce oro NO / ombra ardesia SE)
              if (Math.abs(shade) > 0.04) {
                ctx.fillStyle =
                  shade > 0
                    ? `rgba(255, 246, 204, ${Math.min(0.20, shade * 0.17).toFixed(3)})`
                    : `rgba(22, 34, 54, ${Math.min(0.24, -shade * 0.22).toFixed(3)})`;
                ctx.fill();
              }
            } else if ((effectiveBiome === 5 || effectiveBiome === 4) && meadowPat && R >= 5.2) {
              ctx.fillStyle = meadowPat;
              ctx.fill();
              if (effectiveBiome === 4) {
                ctx.fillStyle = "rgba(104, 118, 60, 0.22)";
                ctx.fill();
              }
              if (Math.abs(shade) > 0.04) {
                ctx.fillStyle =
                  shade > 0
                    ? `rgba(255, 246, 204, ${Math.min(0.19, shade * 0.16).toFixed(3)})`
                    : `rgba(22, 34, 54, ${Math.min(0.24, -shade * 0.22).toFixed(3)})`;
                ctx.fill();
              }
            } else {
              const base = BIOME_COLORS[effectiveBiome] ?? [120, 140, 80];
              const jitter = (rnd - 0.5) * 14;
              // Modulazione luce calda NO / ombra fredda SE
              const rMod = shade * 28;
              const gMod = shade >= 0 ? shade * 25 : shade * 24;
              const bMod = shade >= 0 ? shade * 15 : shade * 16;
              const rCol = Math.max(16, Math.min(248, Math.round(base[0] + jitter + rMod)));
              const gCol = Math.max(20, Math.min(248, Math.round(base[1] + jitter * 0.85 + gMod)));
              const bCol = Math.max(16, Math.min(248, Math.round(base[2] - jitter * 0.25 + bMod)));
              ctx.fillStyle = `rgb(${rCol},${gCol},${bCol})`;
              ctx.fill();
              if (mottlePat && R >= 6) {
                ctx.save();
                ctx.globalAlpha = 0.24;
                ctx.fillStyle = mottlePat;
                ctx.fill();
                ctx.restore();
              }
            }
          } else {
            const val = Number(h[activeLens.tupleIndex] ?? 0);
            if (
              rangeFilter &&
              (val < rangeFilter[0] - 1e-6 || val > rangeFilter[1] + 1e-6)
            ) {
              dimmedSet?.add(r * data.grid.cols + c);
              ctx.fillStyle = "rgb(34, 42, 54)";
              ctx.fill();
            } else {
              const p02 = lStats?.p02 ?? 0;
              const p98 = lStats?.p98 ?? 1;
              const rawRgb =
                lensId === "elevation"
                  ? sampleHypsometric(val)
                  : sampleRamp(
                      val,
                      p02,
                      p98,
                      activeLens.ramp,
                      activeLens.log
                    );
              const rMod = lensId === "elevation" ? shade * 23 : shade * 11;
              const gMod = lensId === "elevation" ? shade * 21 : shade * 11;
              const bMod = lensId === "elevation" ? shade * 15 : shade * 10;
              const rCol = Math.max(6, Math.min(255, Math.round(rawRgb[0] + rMod)));
              const gCol = Math.max(6, Math.min(255, Math.round(rawRgb[1] + gMod)));
              const bCol = Math.max(8, Math.min(255, Math.round(rawRgb[2] + bMod)));
              ctx.fillStyle = `rgb(${rCol},${gCol},${bCol})`;
              ctx.fill();
              if (mottlePat && R >= 6) {
                ctx.save();
                ctx.globalAlpha = 0.11;
                ctx.fillStyle = mottlePat;
                ctx.fill();
                ctx.restore();
              }
            }
          }

          // Griglia esagonale adattiva (omessa dentro i cluster Carcassonne in vista Terreno)
          const isMergedTile = isTerrain && urbanTopology.multiHexKeys.has(`${c},${r}`);
          if (!isMergedTile) {
            if (!inER) {
              ctx.strokeStyle = "rgba(16, 24, 34, 0.14)";
              ctx.lineWidth = R >= 14 ? 0.75 : 0.55;
            } else if (isTerrain) {
              ctx.strokeStyle = "rgba(42, 34, 20, 0.12)";
              ctx.lineWidth = R >= 14 ? 0.8 : 0.6;
            } else {
              ctx.strokeStyle = "rgba(255, 255, 255, 0.11)";
              ctx.lineWidth = R >= 14 ? 0.75 : 0.55;
            }
            traceHex(sx, sy, R);
            ctx.stroke();
          }
        }
      }

      // 2b. Curve di livello a gradini tra fasce altimetriche (solo Lente Orografia)
      if (lensId === "elevation" && elevationContourSegs.length > 0) {
        ctx.save();
        ctx.beginPath();
        for (const [x0, y0, x1, y1] of elevationContourSegs) {
          const [sx0, sy0] = boardToScreen(x0, y0);
          const [sx1, sy1] = boardToScreen(x1, y1);
          ctx.moveTo(sx0, sy0);
          ctx.lineTo(sx1, sy1);
        }
        ctx.strokeStyle = "rgba(32, 22, 12, 0.26)";
        ctx.lineWidth = R >= 12 ? 1.15 : 0.8;
        ctx.stroke();
        ctx.restore();
      }

      // 3. Riva sabbiosa e linea di costa pulita sopra la terraferma
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      for (const [x0, y0, x1, y1] of staticEdges.coastSegs) {
        const [sx0, sy0] = boardToScreen(x0, y0);
        const [sx1, sy1] = boardToScreen(x1, y1);
        ctx.moveTo(sx0, sy0);
        ctx.lineTo(sx1, sy1);
      }
      ctx.strokeStyle = "rgba(44, 34, 22, 0.48)";
      ctx.lineWidth = Math.max(2.6, R * 0.23);
      ctx.stroke();
      ctx.strokeStyle = "#d9c589";
      ctx.lineWidth = Math.max(1.6, R * 0.15);
      ctx.stroke();
      ctx.restore();

      const traceSmoothPolyline = (pts: number[][]) => {
        if (pts.length < 2) return;
        const [x0, y0] = boardToScreen(pts[0][0], pts[0][1]);
        ctx.moveTo(x0, y0);
        if (pts.length === 2) {
          const [x1, y1] = boardToScreen(pts[1][0], pts[1][1]);
          ctx.lineTo(x1, y1);
          return;
        }
        const [x1, y1] = boardToScreen(pts[1][0], pts[1][1]);
        ctx.lineTo((x0 + x1) * 0.5, (y0 + y1) * 0.5);
        for (let i = 1; i < pts.length - 1; i++) {
          const [cx, cy] = boardToScreen(pts[i][0], pts[i][1]);
          const [nx, ny] = boardToScreen(pts[i + 1][0], pts[i + 1][1]);
          ctx.quadraticCurveTo(cx, cy, (cx + nx) * 0.5, (cy + ny) * 0.5);
        }
        const last = pts[pts.length - 1];
        const [lx, ly] = boardToScreen(last[0], last[1]);
        ctx.lineTo(lx, ly);
      };

      // 4. Fiumi gerarchici (azzurro nitido a 2 passate fuse per confluenze organiche)
      if (layers.rivers) {
        const traceRiverTier = (arr: RiverPolyline[]) => {
          ctx.beginPath();
          for (const rv of arr) traceSmoothPolyline(rv.p);
        };

        ctx.save();
        if (selectedRiverName) {
          ctx.globalAlpha = isTerrain ? 0.52 : 0.42;
        } else if (!isTerrain) {
          ctx.globalAlpha = 0.72;
        }
        ctx.lineCap = "round";
        ctx.lineJoin = "round";

        if (R >= 6.8 && riverGroups.rank3.length > 0) {
          traceRiverTier(riverGroups.rank3);
          ctx.strokeStyle = "rgba(18, 46, 72, 0.56)";
          ctx.lineWidth = Math.max(1.5, R * 0.14);
          ctx.stroke();
          ctx.strokeStyle = "#4892c7";
          ctx.lineWidth = Math.max(0.85, R * 0.085);
          ctx.stroke();
        }

        if (riverGroups.rank2.length > 0) {
          traceRiverTier(riverGroups.rank2);
          ctx.strokeStyle = "rgba(16, 44, 70, 0.65)";
          ctx.lineWidth = Math.max(2.1, R * 0.21);
          ctx.stroke();
          ctx.strokeStyle = "#3f8cc4";
          ctx.lineWidth = Math.max(1.25, R * 0.13);
          ctx.stroke();
          if (R >= 12.0) {
            ctx.strokeStyle = "rgba(142, 206, 245, 0.52)";
            ctx.lineWidth = Math.max(0.55, R * 0.045);
            ctx.stroke();
          }
        }

        if (riverGroups.rank1.length > 0) {
          traceRiverTier(riverGroups.rank1);
          ctx.strokeStyle = "rgba(12, 36, 62, 0.76)";
          ctx.lineWidth = Math.max(3.4, R * 0.36);
          ctx.stroke();
          ctx.strokeStyle = "#3684c2";
          ctx.lineWidth = Math.max(2.1, R * 0.24);
          ctx.stroke();
          if (R >= 9.0) {
            ctx.strokeStyle = "rgba(154, 214, 248, 0.58)";
            ctx.lineWidth = Math.max(0.8, R * 0.075);
            ctx.stroke();
          }
        }
        ctx.restore();
      }

      // 5a. Sprite naturalistici 2.5D ordinati riga-per-riga (sotto strade/ferrovie)
      const pickVar = (arr: HTMLCanvasElement[], seedVal: number) =>
        arr[Math.abs(seedVal) % arr.length];

      if (R >= 5.0) {
        for (let r = rStart; r <= rEnd; r++) {
          for (let parity = 0; parity < 2; parity++) {
            const firstC = cStart % 2 === parity ? cStart : cStart + 1;
            for (let c = firstC; c <= cEnd; c += 2) {
              const h = getHexAt(c, r);
              if (!h || h[2] < 3) continue;
              const inER = h[2] === 4;
              const biome = h[3];
              const relief = h[4];
              const isDimmed = dimmedSet?.has(r * data.grid.cols + c) ?? false;
              if (!isTerrain && (!inER || isDimmed)) continue;
              if (inER && urbanTopology.byKey.has(`${c},${r}`)) continue;

              const [gx, gy] = hexToBoard(c, r);
              const [sx, sy] = boardToScreen(gx, gy);
              const varSeed = c * 31 + r * 17;
              const rnd = hash2d(c, r);

              let sprite: HTMLCanvasElement | null = null;
              let scaleMul = 2.15;
              let alpha = inER ? 1.0 : 0.34;
              let overlaySprite: HTMLCanvasElement | null = null;
              let overlayScaleMul = 2.2;
              let overlayAlpha = alpha;

              if (relief === 3) {
                sprite = pickVar(artAtlas.sprites.peak, varSeed);
                scaleMul = 2.38;
                if (!isTerrain) alpha = 0.32;
              } else if (relief === 2) {
                sprite = pickVar(artAtlas.sprites.mountain, varSeed);
                scaleMul = 2.32;
                if (!isTerrain) alpha = 0.3;
              } else if (relief === 1 && R >= 5.5) {
                sprite = pickVar(artAtlas.sprites.hill, varSeed);
                scaleMul = 2.2;
                if (!isTerrain) {
                  alpha = 0.25;
                } else {
                  if (biome === 3 && R >= 6.0) {
                    overlaySprite = pickVar(artAtlas.sprites.hillTreesConifer, varSeed);
                    overlayScaleMul = 2.2;
                  } else if (biome === 2 && R >= 6.0) {
                    overlaySprite = pickVar(artAtlas.sprites.hillTreesMixed, varSeed);
                    overlayScaleMul = 2.2;
                  } else if (biome === 1 && R >= 6.0) {
                    overlaySprite = pickVar(artAtlas.sprites.hillTreesBroadleaf, varSeed);
                    overlayScaleMul = 2.2;
                  } else if (biome === 4 && R >= 8.5) {
                    overlaySprite = pickVar(artAtlas.sprites.shrubland, varSeed);
                    overlayScaleMul = 1.65;
                    overlayAlpha = inER ? 0.85 : 0.25;
                  } else if (biome === 6 && R >= 10.5 && rnd < 0.28) {
                    overlaySprite = pickVar(artAtlas.sprites.farmstead, varSeed);
                    overlayScaleMul = 1.3;
                    overlayAlpha = inER ? 0.92 : 0.3;
                  }
                }
              } else if (isTerrain) {
                if (biome === 3 && R >= 6.0) {
                  sprite = pickVar(artAtlas.sprites.conifer, varSeed);
                } else if (biome === 2 && R >= 6.0) {
                  sprite = pickVar(artAtlas.sprites.mixedForest, varSeed);
                } else if (biome === 1 && R >= 6.0) {
                  sprite = pickVar(artAtlas.sprites.broadleaf, varSeed);
                } else if (biome === 6 && R >= 9.5 && rnd < 0.34) {
                  sprite = pickVar(artAtlas.sprites.farmstead, varSeed);
                  scaleMul = 1.6;
                } else if (biome === 5 && R >= 10.0 && rnd < 0.78) {
                  sprite = pickVar(artAtlas.sprites.meadow, varSeed);
                  scaleMul = 1.85;
                } else if (biome === 4 && R >= 8.5) {
                  sprite = pickVar(artAtlas.sprites.shrubland, varSeed);
                  scaleMul = 1.85;
                } else if ((biome === 0 || biome === 7) && R >= 6.5) {
                  sprite = pickVar(artAtlas.sprites.wetland, varSeed);
                  scaleMul = 2.0;
                }
              } else if (biome === 6 && R >= 16 && rnd < 0.28) {
                sprite = pickVar(artAtlas.sprites.farmstead, varSeed);
                scaleMul = 1.5;
                alpha = 0.48;
              }

              if (sprite) {
                const sw = R * scaleMul;
                const sh = sw;
                if (alpha < 0.99) {
                  ctx.save();
                  ctx.globalAlpha = alpha;
                  ctx.drawImage(sprite, sx - sw * 0.5, sy - sh * 0.54, sw, sh);
                  ctx.restore();
                } else {
                  ctx.drawImage(sprite, sx - sw * 0.5, sy - sh * 0.54, sw, sh);
                }
              }
              if (overlaySprite) {
                const sw = R * overlayScaleMul;
                const sh = sw;
                if (overlayAlpha < 0.99) {
                  ctx.save();
                  ctx.globalAlpha = overlayAlpha;
                  ctx.drawImage(overlaySprite, sx - sw * 0.5, sy - sh * 0.54, sw, sh);
                  ctx.restore();
                } else {
                  ctx.drawImage(overlaySprite, sx - sw * 0.5, sy - sh * 0.54, sw, sh);
                }
              }
            }
          }
        }
      }

      // 6. Strade gerarchiche base (Locali, Statali, Autostrade con svincoli a Y curvi) e Ferrovie base
      if (layers.roads) {
        const traceGroup = (arr: RoadPolyline[]) => {
          ctx.beginPath();
          for (const r of arr) traceSmoothPolyline(r.p);
        };

        const traceMotorwayNetwork = () => {
          ctx.beginPath();
          for (const r of roadGroups.motorways) traceSmoothPolyline(r.p);
          for (const fl of roadGroups.flares) {
            if (fl.length < 3) continue;
            const [bx, by] = boardToScreen(fl[0][0], fl[0][1]);
            const [qx, qy] = boardToScreen(fl[1][0], fl[1][1]);
            const [tx, ty] = boardToScreen(fl[2][0], fl[2][1]);
            ctx.moveTo(bx, by);
            ctx.quadraticCurveTo(qx, qy, tx, ty);
          }
        };

        ctx.save();
        ctx.lineCap = "round";
        ctx.lineJoin = "round";

        // Livello "s": strade locali (visibili solo da zoom medio in su)
        if (R >= 8.0 && roadGroups.secondaries.length > 0) {
          traceGroup(roadGroups.secondaries);
          ctx.strokeStyle = isTerrain ? "rgba(76, 62, 44, 0.68)" : "rgba(76, 62, 44, 0.45)";
          ctx.lineWidth = Math.max(1.4, R * 0.105);
          ctx.stroke();
          ctx.strokeStyle = isTerrain ? "#e2d6b8" : "rgba(226, 214, 184, 0.72)";
          ctx.lineWidth = Math.max(0.8, R * 0.058);
          ctx.stroke();
        }

        // Livello "p": strade statali / superstrade (tutte le cornici prima dei riempimenti -> incroci puliti)
        if (roadGroups.primaries.length > 0) {
          traceGroup(roadGroups.primaries);
          ctx.strokeStyle = isTerrain ? "#52432f" : "rgba(44, 36, 26, 0.78)";
          ctx.lineWidth = Math.max(2.1, R * 0.165);
          ctx.stroke();
          ctx.strokeStyle = isTerrain ? "#f3e8cc" : "rgba(243, 232, 204, 0.84)";
          ctx.lineWidth = Math.max(1.15, R * 0.095);
          ctx.stroke();
        }

        // Livello "m": autostrade e raccordi + svincoli curvi (4 passate fuse su tutta la rete)
        if (roadGroups.motorways.length > 0) {
          if (isTerrain && R >= 7.0) {
            ctx.save();
            ctx.translate(0.8, 1.0);
            traceMotorwayNetwork();
            ctx.strokeStyle = "rgba(24, 14, 8, 0.24)";
            ctx.lineWidth = Math.max(3.6, R * 0.30);
            ctx.stroke();
            ctx.restore();
          }

          traceMotorwayNetwork();
          ctx.strokeStyle = isTerrain ? "#472a15" : "rgba(54, 32, 16, 0.82)";
          ctx.lineWidth = Math.max(3.0, R * 0.255);
          ctx.stroke();

          ctx.strokeStyle = isTerrain ? "#eba838" : "rgba(235, 168, 56, 0.82)";
          ctx.lineWidth = Math.max(1.8, R * 0.165);
          ctx.stroke();

          if (R >= 10.0) {
            ctx.strokeStyle = isTerrain ? "rgba(255, 245, 212, 0.86)" : "rgba(255, 245, 212, 0.55)";
            ctx.lineWidth = Math.max(0.65, R * 0.036);
            ctx.stroke();
          }
        }

        ctx.restore();
      }

      if (layers.railways) {
        ctx.save();
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        for (const rw of data.overlays.railways) {
          const isCtx = rw.k === "ctx";
          const isAv = rw.k === "av";
          const isMain = rw.k === "main";
          ctx.beginPath();
          traceSmoothPolyline(rw.p);
          ctx.strokeStyle = isCtx
            ? "rgba(36, 32, 28, 0.40)"
            : isAv
            ? "rgba(68, 26, 24, 0.88)"
            : "rgba(32, 28, 24, 0.78)";
          ctx.lineWidth = isCtx
            ? Math.max(1.1, R * 0.08)
            : isAv
            ? Math.max(2.2, R * 0.165)
            : isMain
            ? Math.max(1.8, R * 0.13)
            : Math.max(1.4, R * 0.105);
          ctx.setLineDash([]);
          ctx.stroke();

          // Binario stile carta topografica (accento bordeaux-rame su AV, avorio su altre linee ER)
          ctx.strokeStyle = isCtx
            ? "rgba(210, 204, 192, 0.42)"
            : isAv
            ? "#f7cfc4"
            : "rgba(232, 224, 206, 0.74)";
          ctx.lineWidth = isAv ? Math.max(1.05, R * 0.075) : Math.max(0.8, R * 0.055);
          const dashLen = isAv ? Math.max(4.5, R * 0.40) : Math.max(3.5, R * 0.34);
          ctx.setLineDash([dashLen, dashLen]);
          ctx.stroke();

          if (!isCtx && R >= 10) {
            ctx.strokeStyle = isAv ? "rgba(184, 66, 56, 0.72)" : "rgba(32, 28, 24, 0.65)";
            ctx.lineWidth = Math.max(2.6, R * 0.21);
            ctx.setLineDash([1.1, Math.max(3.6, R * 0.30)]);
            ctx.stroke();
          }
        }
        ctx.setLineDash([]);
        ctx.restore();
      }

      // 6c. Radura urbana morbida stile Carcassonne (sopra fiumi, strade e ferrovie nelle aree urbane)
      if (isTerrain && R >= 4.6) {
        ctx.save();
        ctx.lineCap = "round";
        ctx.lineJoin = "round";

        // Passata 1: alone morbido di transizione tra prato/campi e terra battuta del borgo
        for (const br of urbanTopology.urbanBridges) {
          const [sx0, sy0] = boardToScreen(br.x0, br.y0);
          const [sx1, sy1] = boardToScreen(br.x1, br.y1);
          if (Math.max(sx0, sx1) < -R * 2 || Math.min(sx0, sx1) > size.w + R * 2) continue;
          if (Math.max(sy0, sy1) < -R * 2 || Math.min(sy0, sy1) > size.h + R * 2) continue;
          ctx.strokeStyle = br.isStone ? "rgba(182, 174, 142, 0.44)" : "rgba(162, 140, 92, 0.46)";
          ctx.lineWidth = 1.56 * R;
          ctx.beginPath();
          ctx.moveTo(sx0, sy0);
          ctx.lineTo(sx1, sy1);
          ctx.stroke();
        }
        for (const sp of urbanTopology.urbanHexSpots) {
          const [sx, sy] = boardToScreen(sp.gx, sp.gy);
          if (sx < -R * 2 || sx > size.w + R * 2 || sy < -R * 2 || sy > size.h + R * 2) continue;
          ctx.fillStyle = sp.isStone ? "rgba(182, 174, 142, 0.44)" : "rgba(162, 140, 92, 0.46)";
          ctx.beginPath();
          ctx.arc(sx, sy, (sp.rad + 0.14) * R, 0, Math.PI * 2);
          ctx.fill();
        }

        // Passata 2: terreno caldo sabbioso/ocra del tessuto urbano fuso
        for (const br of urbanTopology.urbanBridges) {
          const [sx0, sx1] = [boardToScreen(br.x0, br.y0), boardToScreen(br.x1, br.y1)];
          if (Math.max(sx0[0], sx1[0]) < -R * 2 || Math.min(sx0[0], sx1[0]) > size.w + R * 2) continue;
          if (Math.max(sx0[1], sx1[1]) < -R * 2 || Math.min(sx0[1], sx1[1]) > size.h + R * 2) continue;
          ctx.strokeStyle = br.isStone ? "rgba(206, 196, 168, 0.86)" : "rgba(196, 164, 114, 0.88)";
          ctx.lineWidth = 1.32 * R;
          ctx.beginPath();
          ctx.moveTo(sx0[0], sx0[1]);
          ctx.lineTo(sx1[0], sx1[1]);
          ctx.stroke();
        }
        for (const sp of urbanTopology.urbanHexSpots) {
          const [sx, sy] = boardToScreen(sp.gx, sp.gy);
          if (sx < -R * 2 || sx > size.w + R * 2 || sy < -R * 2 || sy > size.h + R * 2) continue;
          ctx.fillStyle = sp.isStone ? "rgba(206, 196, 168, 0.86)" : "rgba(196, 164, 114, 0.88)";
          ctx.beginPath();
          ctx.arc(sx, sy, sp.rad * R, 0, Math.PI * 2);
          ctx.fill();
        }

        // Passata 3: cuore chiaro ocra-crema sotto le casette
        for (const br of urbanTopology.urbanBridges) {
          const [sx0, sx1] = [boardToScreen(br.x0, br.y0), boardToScreen(br.x1, br.y1)];
          if (Math.max(sx0[0], sx1[0]) < -R * 2 || Math.min(sx0[0], sx1[0]) > size.w + R * 2) continue;
          if (Math.max(sx0[1], sx1[1]) < -R * 2 || Math.min(sx0[1], sx1[1]) > size.h + R * 2) continue;
          ctx.strokeStyle = br.isStone ? "rgba(224, 215, 190, 0.90)" : "rgba(216, 188, 138, 0.90)";
          ctx.lineWidth = 0.98 * R;
          ctx.beginPath();
          ctx.moveTo(sx0[0], sx0[1]);
          ctx.lineTo(sx1[0], sx1[1]);
          ctx.stroke();
        }
        for (const sp of urbanTopology.urbanHexSpots) {
          const [sx, sy] = boardToScreen(sp.gx, sp.gy);
          if (sx < -R * 2 || sx > size.w + R * 2 || sy < -R * 2 || sy > size.h + R * 2) continue;
          ctx.fillStyle = sp.isStone ? "rgba(224, 215, 190, 0.90)" : "rgba(216, 188, 138, 0.90)";
          ctx.beginPath();
          ctx.arc(sx, sy, sp.rad * 0.74 * R, 0, Math.PI * 2);
          ctx.fill();
        }

        // Passata 4: stradine crema sinuose stile Carcassonne che uniscono le casette
        if (R >= 7.5 && urbanTopology.urbanBridges.length > 0) {
          ctx.beginPath();
          for (const br of urbanTopology.urbanBridges) {
            const [sx0, sy0] = boardToScreen(br.x0, br.y0);
            const [sx1, sy1] = boardToScreen(br.x1, br.y1);
            if (Math.max(sx0, sx1) < -R * 2 || Math.min(sx0, sx1) > size.w + R * 2) continue;
            if (Math.max(sy0, sy1) < -R * 2 || Math.min(sy0, sy1) > size.h + R * 2) continue;
            const mx = (sx0 + sx1) * 0.5;
            const my = (sy0 + sy1) * 0.5;
            const dx = sx1 - sx0;
            const dy = sy1 - sy0;
            const sway = ((br.seed % 2 === 0 ? 1 : -1) * 0.12);
            ctx.moveTo(sx0, sy0);
            ctx.quadraticCurveTo(mx - dy * sway, my + dx * sway, sx1, sy1);
          }
          ctx.strokeStyle = "rgba(136, 112, 74, 0.52)";
          ctx.lineWidth = Math.max(2.2, R * 0.16);
          ctx.stroke();
          ctx.strokeStyle = "rgba(244, 232, 202, 0.88)";
          ctx.lineWidth = Math.max(1.3, R * 0.095);
          ctx.stroke();
        }

        ctx.restore();
      }

      // 6d. Casette, cespugli e monumenti Carcassonne ordinati globalmente per Y (sopra strade, ferrovie e fiumi!)
      if (R >= 5.0) {
        const colsTotal = data.grid.cols;
        for (const it of urbanTopology.sceneItems) {
          if (R < it.minR) continue;
          if (!isTerrain) {
            if (!it.showInLens) continue;
            if (dimmedSet?.has(it.row * colsTotal + it.col)) continue;
          }
          const [sx, sy] = boardToScreen(it.gx, it.gy);
          const sw = R * it.scale;
          if (sx < -sw || sx > size.w + sw || sy < -sw || sy > size.h + sw) continue;

          let sprite: HTMLCanvasElement;
          switch (it.kind) {
            case "landmark_bologna":
              sprite = artAtlas.sprites.landmarkBologna;
              break;
            case "landmark_historic":
              sprite = pickVar(artAtlas.sprites.landmarkHistoric, it.varSeed);
              break;
            case "landmark_borgo_stone":
              sprite = pickVar(artAtlas.sprites.landmarkBorgoStone, it.varSeed);
              break;
            case "landmark_borgo_plain":
              sprite = pickVar(artAtlas.sprites.landmarkBorgoPlain, it.varSeed);
              break;
            case "house_stone":
              sprite = pickVar(artAtlas.sprites.cozyHouseStone, it.varSeed);
              break;
            case "bush":
              sprite = pickVar(artAtlas.sprites.cozyBush, it.varSeed);
              break;
            default:
              sprite = pickVar(artAtlas.sprites.cozyHouseBrick, it.varSeed);
              break;
          }

          if (!isTerrain && it.lensAlpha < 0.99) {
            ctx.save();
            ctx.globalAlpha = it.lensAlpha;
            ctx.drawImage(sprite, sx - sw * 0.5, sy - sw * 0.58, sw, sw);
            ctx.restore();
          } else {
            ctx.drawImage(sprite, sx - sw * 0.5, sy - sw * 0.58, sw, sw);
          }
        }
      }

      // 6e. Scudetti autostradali + evidenziazione attiva di strada/ferrovia selezionata (sopra le aree urbane)
      if (layers.roads) {
        ctx.save();
        ctx.lineCap = "round";
        ctx.lineJoin = "round";

        // Scudetti verdi autostradali italiani (visibili a zoom medio-alto, o sempre se l'autostrada è selezionata)
        const placedShieldRects: MotorwayShieldRect[] = [];
        if ((R >= 13.5 || selectedRoadCode) && roadGroups.motorwayAnchors.length > 0) {
          ctx.font = "700 9px system-ui, -apple-system, sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          const sllScreen = data.slls
            .filter((s) => s.isERLead)
            .map((s) => {
              const [bx, by] = hexToBoard(s.hqCol, s.hqRow);
              return boardToScreen(bx, by);
            });
          const placedShields: [number, number][] = [];

          for (const a of roadGroups.motorwayAnchors) {
            const isSelShield = a.label === selectedRoadCode;
            if (R < 13.5 && !isSelShield) continue;
            const [sx, sy] = boardToScreen(a.gx, a.gy);
            if (sx < 26 || sx > size.w - 26 || sy < 20 || sy > size.h - 20) continue;
            if (placedShields.some(([px, py]) => Math.hypot(sx - px, sy - py) < 110)) continue;
            if (!isSelShield && sllScreen.some(([cx, cy]) => Math.hypot(sx - cx, sy - cy) < 42)) continue;
            placedShields.push([sx, sy]);

            const tw = ctx.measureText(a.label).width;
            const bw = Math.max(22, tw + 10);
            const bh = 14;
            const rx = sx - bw * 0.5;
            const ry = sy - bh * 0.5;
            ctx.fillStyle = isSelShield ? "#185d38" : "#1f6f43";
            ctx.strokeStyle = isSelShield ? "#ffe588" : "#eef6ee";
            ctx.lineWidth = isSelShield ? 1.6 : 1;
            ctx.beginPath();
            ctx.roundRect(rx, ry, bw, bh, 3.5);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = "#ffffff";
            ctx.fillText(a.label, sx, sy + 0.5);
            placedShieldRects.push({ code: a.label, x: rx, y: ry, w: bw, h: bh });
          }
        }
        shieldRectsRef.current = placedShieldRects;

        if (selectedRoadCode) {
          const selRoads = data.overlays.roads.filter((r) => r.l === selectedRoadCode);
          if (selRoads.length > 0) {
            ctx.beginPath();
            for (const sr of selRoads) traceSmoothPolyline(sr.p);
            ctx.strokeStyle = "rgba(255, 198, 64, 0.36)";
            ctx.lineWidth = Math.max(9, R * 0.80);
            ctx.stroke();
            ctx.strokeStyle = "#3a2208";
            ctx.lineWidth = Math.max(4.4, R * 0.40);
            ctx.stroke();
            ctx.strokeStyle = "#ffd15c";
            ctx.lineWidth = Math.max(2.6, R * 0.23);
            ctx.stroke();
            ctx.strokeStyle = "#fff8dc";
            ctx.lineWidth = Math.max(0.9, R * 0.065);
            ctx.stroke();
          }
        }
        ctx.restore();
      } else {
        shieldRectsRef.current = [];
      }

      if (layers.railways && selectedRailId) {
        const selRails = data.overlays.railways.filter((rw) => rw.id === selectedRailId);
        if (selRails.length > 0) {
          const isAvSel = selRails.some((rw) => rw.k === "av");
          ctx.save();
          ctx.lineCap = "round";
          ctx.lineJoin = "round";
          ctx.beginPath();
          for (const rw of selRails) traceSmoothPolyline(rw.p);
          ctx.strokeStyle = isAvSel
            ? "rgba(255, 108, 86, 0.36)"
            : "rgba(164, 138, 255, 0.34)";
          ctx.lineWidth = Math.max(9, R * 0.78);
          ctx.stroke();
          ctx.strokeStyle = "#1c1328";
          ctx.lineWidth = Math.max(4.2, R * 0.36);
          ctx.stroke();
          ctx.strokeStyle = isAvSel ? "#ff7b6b" : "#b8a0ff";
          ctx.lineWidth = Math.max(2.4, R * 0.20);
          ctx.stroke();
          ctx.strokeStyle = "#fff6e8";
          ctx.lineWidth = Math.max(0.95, R * 0.065);
          ctx.setLineDash([5, 4]);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }
      }

      // 6a. Bacino idrografico del fiume selezionato (sotto l'evidenziazione dell'asta)
      if (activeRiverBasinEdges && layers.rivers) {
        ctx.save();
        ctx.fillStyle =
          lensId === "elevation"
            ? "rgba(38, 168, 245, 0.24)"
            : "rgba(56, 189, 248, 0.20)";
        for (const [c, r] of activeRiverBasinEdges.hexes) {
          const [gx, gy] = hexToBoard(c, r);
          const [sx, sy] = boardToScreen(gx, gy);
          if (
            sx < -R * 2 ||
            sx > size.w + R * 2 ||
            sy < -R * 2 ||
            sy > size.h + R * 2
          ) {
            continue;
          }
          traceHex(sx, sy, R + 0.25);
          ctx.fill();
        }

        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();
        for (const [x0, y0, x1, y1] of activeRiverBasinEdges.segs) {
          const [sx0, sy0] = boardToScreen(x0, y0);
          const [sx1, sy1] = boardToScreen(x1, y1);
          ctx.moveTo(sx0, sy0);
          ctx.lineTo(sx1, sy1);
        }
        ctx.strokeStyle = "rgba(8, 34, 62, 0.72)";
        ctx.lineWidth = Math.max(3.6, R * 0.30);
        ctx.stroke();

        ctx.strokeStyle = "#38bdf8";
        ctx.setLineDash([7, 4]);
        ctx.lineWidth = Math.max(2.0, R * 0.17);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // 6b. Evidenziazione luminosa dell'intero corso del fiume selezionato
      if (selectedRiverName && layers.rivers) {
        const selPolys = data.overlays.rivers.filter(
          (rv) => rv.n === selectedRiverName
        );
        if (selPolys.length > 0) {
          ctx.save();
          ctx.lineCap = "round";
          ctx.lineJoin = "round";
          ctx.beginPath();
          for (const rv of selPolys) traceSmoothPolyline(rv.p);

          ctx.strokeStyle = "rgba(44, 212, 255, 0.34)";
          ctx.lineWidth = Math.max(9.5, R * 0.88);
          ctx.stroke();

          ctx.strokeStyle = "rgba(10, 56, 98, 0.92)";
          ctx.lineWidth = Math.max(4.8, R * 0.44);
          ctx.stroke();

          ctx.strokeStyle = "#4ce0ff";
          ctx.lineWidth = Math.max(2.9, R * 0.26);
          ctx.stroke();

          ctx.strokeStyle = "rgba(235, 252, 255, 0.92)";
          ctx.lineWidth = Math.max(1.05, R * 0.09);
          ctx.stroke();
          ctx.restore();
        }
      }

      // 7. Confini comunali + provinciali + Etichette Regioni Confinanti in nebbia
      if (layers.comBorders && (R >= 9 || selectedComuneIdx !== null || cityView)) {
        ctx.save();
        ctx.beginPath();
        for (const [x0, y0, x1, y1] of staticEdges.comBorderSegs) {
          const [sx0, sy0] = boardToScreen(x0, y0);
          const [sx1, sy1] = boardToScreen(x1, y1);
          ctx.moveTo(sx0, sy0);
          ctx.lineTo(sx1, sy1);
        }
        ctx.strokeStyle =
          R >= 14
            ? "rgba(232, 220, 192, 0.36)"
            : "rgba(232, 220, 192, 0.22)";
        ctx.lineWidth = R >= 14 ? 1.15 : 0.85;
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.beginPath();
      for (const [x0, y0, x1, y1] of staticEdges.provBorderSegs) {
        const [sx0, sy0] = boardToScreen(x0, y0);
        const [sx1, sy1] = boardToScreen(x1, y1);
        ctx.moveTo(sx0, sy0);
        ctx.lineTo(sx1, sy1);
      }
      ctx.strokeStyle = "rgba(232, 220, 192, 0.24)";
      ctx.setLineDash([3, 3]);
      ctx.lineWidth = 1.05;
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.font = `600 ${Math.max(11, Math.min(18, R * 1.45))}px Cinzel, serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "rgba(216, 206, 184, 0.28)";
      for (const lbl of data.contextLabels) {
        const [sx, sy] = boardToScreen(lbl.gx, lbl.gy);
        ctx.fillText(lbl.name.split("").join(" "), sx, sy);
      }
      ctx.restore();

      // 8. Nastro di confine Civilization continuo attorno all'Emilia-Romagna con ombra di stacco
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      for (const [x0, y0, x1, y1] of staticEdges.erBorderSegs) {
        const [sx0, sy0] = boardToScreen(x0, y0);
        const [sx1, sy1] = boardToScreen(x1, y1);
        ctx.moveTo(sx0, sy0);
        ctx.lineTo(sx1, sy1);
      }
      ctx.strokeStyle = "rgba(6, 12, 20, 0.44)";
      ctx.lineWidth = Math.max(8, R * 0.75);
      ctx.stroke();
      ctx.strokeStyle = "rgba(232, 192, 92, 0.42)";
      ctx.lineWidth = Math.max(4.5, R * 0.4);
      ctx.stroke();
      ctx.strokeStyle = "#16202e";
      ctx.lineWidth = Math.max(2.2, R * 0.2);
      ctx.stroke();
      ctx.strokeStyle = "#f0cc74";
      ctx.lineWidth = Math.max(1.2, R * 0.11);
      ctx.stroke();
      ctx.restore();

      // 8b. Parchi Naturali (perimetri esagonali stile Civ, Opzione A)
      if (layers.parks || selectedParkIdx !== null) {
        for (const { park, segs } of parkEdges) {
          const isSelPark = park.idx === selectedParkIdx;
          if (!layers.parks && !isSelPark) continue;
          const isNat = park.kind === "nazionale" || park.kind === "interregionale";

          // Velatura verde smeraldo morbida sugli esagoni del parco
          ctx.save();
          ctx.fillStyle = isSelPark
            ? "rgba(72, 232, 132, 0.25)"
            : isNat
            ? "rgba(44, 178, 96, 0.19)"
            : "rgba(92, 206, 126, 0.14)";
          for (const [c, r] of park.hexes) {
            const [gx, gy] = hexToBoard(c, r);
            const [sx, sy] = boardToScreen(gx, gy);
            if (sx < -R * 2 || sx > size.w + R * 2 || sy < -R * 2 || sy > size.h + R * 2) {
              continue;
            }
            traceHex(sx, sy, R + 0.2);
            ctx.fill();
          }

          // Bordo esagonale esterno (con alone acceso se selezionato in Vista Parco)
          ctx.lineCap = "round";
          ctx.lineJoin = "round";
          ctx.beginPath();
          for (const [x0, y0, x1, y1] of segs) {
            const [sx0, sy0] = boardToScreen(x0, y0);
            const [sx1, sy1] = boardToScreen(x1, y1);
            ctx.moveTo(sx0, sy0);
            ctx.lineTo(sx1, sy1);
          }
          if (isSelPark) {
            ctx.strokeStyle = "rgba(72, 240, 140, 0.36)";
            ctx.lineWidth = Math.max(6.5, R * 0.58);
            ctx.stroke();
          }
          ctx.strokeStyle = "#0b2416";
          ctx.lineWidth = Math.max(isSelPark ? 3.2 : 2.3, R * (isSelPark ? 0.28 : 0.2));
          ctx.stroke();
          ctx.strokeStyle = isSelPark
            ? "#72ffad"
            : isNat
            ? "#38d678"
            : "#74de94";
          ctx.lineWidth = Math.max(isSelPark ? 2.0 : 1.35, R * (isSelPark ? 0.17 : 0.12));
          ctx.stroke();
          ctx.restore();
        }
      }

      // 8c. Perimetro Ciano Luminoso per SLL attivo e Oro Brillante per Comune selezionato
      if (selectionEdges.sllSegs.length > 0) {
        const sllFocus = selectedComuneIdx === null;
        ctx.save();
        ctx.lineCap = "round";
        ctx.beginPath();
        for (const [x0, y0, x1, y1] of selectionEdges.sllSegs) {
          const [sx0, sy0] = boardToScreen(x0, y0);
          const [sx1, sy1] = boardToScreen(x1, y1);
          ctx.moveTo(sx0, sy0);
          ctx.lineTo(sx1, sy1);
        }
        ctx.strokeStyle = sllFocus
          ? "rgba(68, 224, 255, 0.34)"
          : "rgba(68, 224, 255, 0.18)";
        ctx.lineWidth = Math.max(sllFocus ? 7 : 4.5, R * (sllFocus ? 0.65 : 0.42));
        ctx.stroke();
        ctx.strokeStyle = "#0b1a28";
        ctx.lineWidth = Math.max(sllFocus ? 3.2 : 2.2, R * 0.24);
        ctx.stroke();
        ctx.strokeStyle = sllFocus ? "#5ce6ff" : "rgba(92, 230, 255, 0.58)";
        ctx.lineWidth = Math.max(sllFocus ? 1.8 : 1.2, R * 0.14);
        ctx.stroke();
        ctx.restore();
      }

      if (selectionEdges.comSegs.length > 0) {
        ctx.save();
        ctx.lineCap = "round";
        ctx.beginPath();
        for (const [x0, y0, x1, y1] of selectionEdges.comSegs) {
          const [sx0, sy0] = boardToScreen(x0, y0);
          const [sx1, sy1] = boardToScreen(x1, y1);
          ctx.moveTo(sx0, sy0);
          ctx.lineTo(sx1, sy1);
        }
        ctx.strokeStyle = "rgba(242, 201, 76, 0.38)";
        ctx.lineWidth = Math.max(6.5, R * 0.6);
        ctx.stroke();
        ctx.strokeStyle = "#12161e";
        ctx.lineWidth = Math.max(3.2, R * 0.28);
        ctx.stroke();
        ctx.strokeStyle = "#ffe484";
        ctx.lineWidth = Math.max(1.9, R * 0.17);
        ctx.stroke();
        ctx.restore();
      }

      // 9. In Vista Città: Placche esagonali dei Distretti schematici con glifi vettoriali
      if (selectedComuneIdx === null && cityView && selectedSllIdx !== null) {
        const activeCity = data.slls[selectedSllIdx];
        if (activeCity) {
          for (const dist of activeCity.districts) {
            const [gx, gy] = hexToBoard(dist.col, dist.row);
            const [sx, sy] = boardToScreen(gx, gy);
            const pr = Math.max(11.5, Math.min(18.5, R * 0.74));
            ctx.save();
            ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
            ctx.shadowBlur = 6;
            ctx.shadowOffsetY = 2;
            traceHex(sx, sy, pr);
            ctx.fillStyle = dist.color;
            ctx.fill();
            ctx.shadowColor = "transparent";
            ctx.strokeStyle = "#121a26";
            ctx.lineWidth = 2.6;
            ctx.stroke();
            ctx.strokeStyle = "#f5e6c4";
            ctx.lineWidth = 1.4;
            ctx.stroke();
            ctx.restore();
            drawDistrictGlyph(ctx, dist.id, sx, sy, pr * 0.52, "#ffffff");
          }
        }
      }

      // 10. Meraviglie (UNESCO 2.5D uniche stile Civilization & Parchi), Porti/Aeroporti, Risorse Energetiche
      const placedWonderLabels: WonderLabelRect[] = [];
      if (layers.wonders) {
        const wSize = Math.max(38, Math.min(92, R * 3.85));
        for (const w of data.overlays.wonders) {
          if (w.kind === "unesco") {
            const [wgx, wgy] = getWonderBoardPos(w);
            const [sx, sy] = boardToScreen(wgx, wgy);
            if (
              sx < -wSize ||
              sx > size.w + wSize ||
              sy < -wSize ||
              sy > size.h + wSize
            ) {
              continue;
            }
            const isSelWonder = selectedWonderId === w.id;
            if (isSelWonder) {
              ctx.save();
              ctx.strokeStyle = "rgba(255, 224, 114, 0.38)";
              ctx.lineWidth = 7.5;
              ctx.beginPath();
              ctx.ellipse(sx, sy + wSize * 0.04, wSize * 0.39, wSize * 0.18, 0, 0, Math.PI * 2);
              ctx.stroke();

              ctx.strokeStyle = "#ffe588";
              ctx.lineWidth = 2.4;
              ctx.beginPath();
              ctx.ellipse(sx, sy + wSize * 0.04, wSize * 0.36, wSize * 0.16, 0, 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
            }

            const sprite =
              artAtlas.sprites.wonders[w.id] ?? artAtlas.sprites.wonderArch;
            ctx.save();
            if (!isTerrain && !isSelWonder) {
              ctx.globalAlpha = 0.88;
            }
            ctx.drawImage(
              sprite,
              sx - wSize * 0.5,
              sy - wSize * 0.64,
              wSize,
              wSize
            );
            ctx.restore();

            if (R >= 10.5 || isSelWonder) {
              const shortLbl = WONDER_SHORT_LABELS[w.id] ?? `★ ${w.city}`;
              ctx.save();
              ctx.font = "700 10px Inter, sans-serif";
              const tw = ctx.measureText(shortLbl).width;
              const pw = tw + 12;
              const ph = 16;
              const px = sx - pw * 0.5;
              const py = sy + wSize * 0.14;
              ctx.fillStyle = isSelWonder
                ? "rgba(44, 32, 12, 0.96)"
                : "rgba(14, 22, 34, 0.88)";
              ctx.strokeStyle = isSelWonder
                ? "#ffe588"
                : "rgba(244, 205, 104, 0.88)";
              ctx.lineWidth = isSelWonder ? 1.5 : 1.1;
              ctx.beginPath();
              ctx.roundRect(px, py, pw, ph, 8);
              ctx.fill();
              ctx.stroke();

              ctx.fillStyle = isSelWonder ? "#ffffff" : "#ffe9a8";
              ctx.textAlign = "center";
              ctx.textBaseline = "middle";
              ctx.fillText(shortLbl, sx, py + ph * 0.5 + 0.4);
              ctx.restore();

              placedWonderLabels.push({
                wonderId: w.id,
                x: px,
                y: py,
                w: pw,
                h: ph,
              });
            }
          } else {
            const [sx, sy] = boardToScreen(w.gx, w.gy);
            ctx.save();
            ctx.shadowColor = "rgba(0, 0, 0, 0.5)";
            ctx.shadowBlur = 5;
            ctx.beginPath();
            ctx.arc(sx, sy, 9.5, 0, Math.PI * 2);
            ctx.fillStyle = "#183824";
            ctx.fill();
            ctx.shadowColor = "transparent";
            ctx.strokeStyle = "#6fcf97";
            ctx.lineWidth = 1.6;
            ctx.stroke();
            ctx.restore();
            drawParkTreeGlyph(ctx, sx, sy, 5.8, "#b8f7cd");
          }
        }
      }
      wonderRectsRef.current = placedWonderLabels;

      if (layers.hubs) {
        for (const hb of data.overlays.hubs) {
          const [sx, sy] = boardToScreen(hb.gx, hb.gy);
          const isSelHub = selectedHubId === hb.id;
          ctx.save();
          if (isSelHub) {
            ctx.strokeStyle = "rgba(108, 212, 255, 0.42)";
            ctx.lineWidth = 6;
            ctx.beginPath();
            ctx.arc(sx, sy, 14.5, 0, Math.PI * 2);
            ctx.stroke();
            ctx.strokeStyle = "#ffe588";
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.arc(sx, sy, 13, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.shadowColor = "rgba(0, 0, 0, 0.52)";
          ctx.shadowBlur = 5;
          ctx.shadowOffsetY = 1.5;
          const grad = ctx.createLinearGradient(sx, sy - 9, sx, sy + 9);
          grad.addColorStop(0, isSelHub ? "#24547e" : "#1d3854");
          grad.addColorStop(1, "#0f1e30");
          ctx.beginPath();
          ctx.arc(sx, sy, isSelHub ? 10.5 : 9.5, 0, Math.PI * 2);
          ctx.fillStyle = grad;
          ctx.fill();
          ctx.shadowColor = "transparent";
          ctx.strokeStyle = isSelHub ? "#ffe588" : "#6bb6ee";
          ctx.lineWidth = isSelHub ? 1.8 : 1.5;
          ctx.stroke();
          ctx.restore();
          if (hb.kind === "port") {
            drawPortGlyph(ctx, sx, sy, 5.5, "#eaf5ff");
          } else {
            drawAirportGlyph(ctx, sx, sy, 5.8, "#eaf5ff");
          }
          if (isSelHub || R >= 14) {
            ctx.save();
            ctx.font = "700 9.5px Inter, sans-serif";
            const tw = ctx.measureText(hb.code).width;
            const pw = tw + 10;
            const ph = 14;
            const px = sx - pw * 0.5;
            const py = sy + 12.5;
            ctx.fillStyle = isSelHub ? "rgba(14, 34, 54, 0.96)" : "rgba(12, 22, 34, 0.86)";
            ctx.strokeStyle = isSelHub ? "#ffe588" : "rgba(107, 182, 238, 0.72)";
            ctx.lineWidth = isSelHub ? 1.3 : 1;
            ctx.beginPath();
            ctx.roundRect(px, py, pw, ph, 7);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = isSelHub ? "#ffffff" : "#d8eeff";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(hb.code, sx, py + ph * 0.5 + 0.4);
            ctx.restore();
          }
        }
      }

      if (layers.resources) {
        for (const res of data.overlays.resources) {
          const [sx, sy] = boardToScreen(res.gx, res.gy);
          ctx.save();
          ctx.shadowColor = "rgba(0, 0, 0, 0.52)";
          ctx.shadowBlur = 5;
          ctx.shadowOffsetY = 1.5;
          const grad = ctx.createLinearGradient(sx, sy - 9, sx, sy + 9);
          if (res.fuel === "hydro") {
            grad.addColorStop(0, "#154666");
            grad.addColorStop(1, "#0b2438");
          } else {
            grad.addColorStop(0, "#56291a");
            grad.addColorStop(1, "#2c140c");
          }
          ctx.beginPath();
          ctx.arc(sx, sy, 9.5, 0, Math.PI * 2);
          ctx.fillStyle = grad;
          ctx.fill();
          ctx.shadowColor = "transparent";
          ctx.strokeStyle = res.fuel === "hydro" ? "#4fc3f7" : "#ff9852";
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.restore();
          if (res.fuel === "hydro") {
            drawHydroGlyph(ctx, sx, sy, 5.5, "#bfefff");
          } else {
            drawThermalGlyph(ctx, sx, sy, 5.6, "#ffd28a");
          }
        }
      }

      // 11. Esagono selezionato evidenziato in oro (con sotto-contorno scuro ad alto contrasto)
      if (selectedHexKey) {
        const [pc, pr] = selectedHexKey.split(",").map(Number);
        const ph = getHexAt(pc, pr);
        if (ph && ph[HEX_IDX.KIND] === 4) {
          const [gx, gy] = hexToBoard(ph[HEX_IDX.COL], ph[HEX_IDX.ROW]);
          const [sx, sy] = boardToScreen(gx, gy);
          traceHex(sx, sy, R);
          ctx.strokeStyle = "rgba(12, 18, 28, 0.75)";
          ctx.lineWidth = 4.4;
          ctx.stroke();
          ctx.strokeStyle = "#ffe484";
          ctx.lineWidth = 2.4;
          ctx.stroke();
        }
      }

      // 11b. Leggera vignettatura cartografica perimetrale prima di Banner ed etichette
      {
        const cxV = size.w * 0.5;
        const cyV = size.h * 0.5;
        const rInner = Math.min(size.w, size.h) * 0.36;
        const rOuter = Math.hypot(cxV, cyV) * 1.04;
        const vig = ctx.createRadialGradient(cxV, cyV, rInner, cxV, cyV, rOuter);
        vig.addColorStop(0, "rgba(8, 14, 24, 0)");
        vig.addColorStop(0.72, "rgba(8, 14, 24, 0.06)");
        vig.addColorStop(1, "rgba(8, 14, 24, 0.26)");
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, size.w, size.h);
      }

      // 12. TARGHE CITTÀ (CITY BANNERS) IN PURO STILE CIVILIZATION VI!
      const placedBanners: BannerRect[] = [];
      const wonderScreenBoxes = layers.wonders
        ? (() => {
            const wSize = Math.max(38, Math.min(92, R * 3.85));
            return data.overlays.wonders
              .filter((w) => w.kind === "unesco")
              .map((w) => {
                const [wgx, wgy] = getWonderBoardPos(w);
                const [wx, wy] = boardToScreen(wgx, wgy);
                return {
                  x0: wx - wSize * 0.44,
                  y0: wy - wSize * 0.62,
                  x1: wx + wSize * 0.44,
                  y1: wy + wSize * 0.28,
                };
              });
          })()
        : [];
      const minPopForZoom =
        R >= 14 ? 0 : R >= 9.5 ? 32_000 : R >= 7.2 ? 95_000 : 165_000;

      // Metti la città selezionata per prima così ha sempre priorità anti-collisione (escludi SLL extra-regionali)
      const orderedSlls: SllCity[] = [];
      if (
        selectedSllIdx !== null &&
        data.slls[selectedSllIdx] &&
        data.slls[selectedSllIdx].isERLead
      ) {
        orderedSlls.push(data.slls[selectedSllIdx]);
      }
      for (const s of data.slls) {
        if (s.isERLead && s.idx !== selectedSllIdx) orderedSlls.push(s);
      }

      for (const city of orderedSlls) {
        const isSelected = city.idx === selectedSllIdx;
        if (!isSelected && city.pop < minPopForZoom) continue;

        const [gx, gy] = hexToBoard(city.hqCol, city.hqRow);
        const [sx, sy] = boardToScreen(gx, gy);
        if (sx < -80 || sx > size.w + 80 || sy < -40 || sy > size.h + 40) {
          continue;
        }

        ctx.font = "700 11.5px Cinzel, serif";
        const nameUpper = city.name.toUpperCase();
        const nameW = ctx.measureText(nameUpper).width;
        const popStr = fmtCompact(city.pop);
        const bw = Math.max(126, nameW + 78);
        const bh = 23;
        const bx = sx - bw * 0.5;
        const defaultBy = sy - R * 0.55 - bh;
        let by = defaultBy;

        // Solleva la targa sopra l'eventuale monumento UNESCO così il monumento resta al centro città e visibile
        for (const wb of wonderScreenBoxes) {
          if (
            bx < wb.x1 &&
            bx + bw > wb.x0 &&
            by < wb.y1 &&
            by + bh > wb.y0
          ) {
            by = Math.min(by, wb.y0 - bh - 5);
          }
        }

        // Controllo anti-sovrapposizione targhe
        const overlaps =
          !isSelected &&
          placedBanners.some(
            (b) =>
              bx < b.x + b.w + 8 &&
              bx + bw + 8 > b.x &&
              by < b.y + b.h + 6 &&
              by + bh + 6 > b.y
          );
        if (overlaps) continue;

        placedBanners.push({ sllIdx: city.idx, x: bx, y: by, w: bw, h: bh });

        // Se il banner è sollevato sopra una Meraviglia UNESCO, disegna un sottile connettore al capoluogo
        if (by < defaultBy - 2) {
          ctx.save();
          ctx.strokeStyle = "rgba(244, 205, 104, 0.52)";
          ctx.lineWidth = 1.1;
          ctx.setLineDash([2.5, 2.5]);
          ctx.beginPath();
          ctx.moveTo(sx, by + bh);
          ctx.lineTo(sx, sy);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }

        // Icona centro città sull'esagono capoluogo solo a zoom panoramico (a zoom ravvicinato lascia visibile rocca/borgo)
        if (R < 13) {
          ctx.fillStyle = "rgba(238, 224, 192, 0.92)";
          ctx.strokeStyle = "#2b2214";
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(sx, sy, Math.max(3.5, Math.min(5.5, R * 0.34)), 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        // Capsula principale con gradiente scuro e filetto superiore luminoso
        ctx.save();
        ctx.shadowColor = "rgba(0, 0, 0, 0.65)";
        ctx.shadowBlur = 8;
        ctx.shadowOffsetY = 2;
        const capGrad = ctx.createLinearGradient(bx, by, bx, by + bh);
        if (isSelected) {
          capGrad.addColorStop(0, "#1e3750");
          capGrad.addColorStop(1, "#112234");
        } else {
          capGrad.addColorStop(0, "rgba(27, 43, 62, 0.96)");
          capGrad.addColorStop(1, "rgba(13, 22, 34, 0.96)");
        }
        ctx.fillStyle = capGrad;
        ctx.strokeStyle = isSelected ? "#5ce6ff" : "#c9a45c";
        ctx.lineWidth = isSelected ? 1.8 : 1.25;
        ctx.beginPath();
        ctx.roundRect(bx, by, bw, bh, 11.5);
        ctx.fill();
        ctx.stroke();

        // Sottile inner highlight superiore + doppio bordo discreto per metropoli (>= 500k)
        ctx.shadowColor = "transparent";
        ctx.strokeStyle = "rgba(255, 244, 212, 0.14)";
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.roundRect(bx + 1, by + 1, bw - 2, bh - 2, 10.5);
        ctx.stroke();

        if (city.pop >= 500_000) {
          ctx.strokeStyle = isSelected
            ? "rgba(92, 230, 255, 0.42)"
            : "rgba(244, 205, 104, 0.45)";
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.roundRect(bx - 2, by - 2, bw + 4, bh + 4, 13);
          ctx.stroke();
        }
        ctx.restore();

        // Scudo popolazione colorato a sinistra
        const pillW = 44;
        ctx.fillStyle = tierColor(city.pop);
        ctx.beginPath();
        ctx.roundRect(bx + 1.5, by + 1.5, pillW, bh - 3, [10, 4, 4, 10]);
        ctx.fill();

        ctx.fillStyle = "#081018";
        ctx.font = "700 10.5px Inter, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(popStr, bx + 1.5 + pillW * 0.5, by + bh * 0.5 + 0.5);

        // Nome città al centro
        ctx.fillStyle = "#f4ebd4";
        ctx.font = "700 11.5px Cinzel, serif";
        ctx.textAlign = "center";
        ctx.fillText(
          nameUpper,
          bx + pillW + (bw - pillW - 24) * 0.5,
          by + bh * 0.5 + 1
        );

        // Emblema specializzazione vettoriale a destra
        const ex = bx + bw - 12;
        const ey = by + bh * 0.5;
        ctx.fillStyle = "#18283b";
        ctx.strokeStyle = "#c9a45c";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(ex, ey, 8.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        drawSpecGlyph(ctx, city.specTitle, ex, ey, 5.2, "#f2dca6");

        // Se questa città è selezionata in Vista Città, mostra la seconda barra con le 5 Rese (pallini colorati puliti)
        if (isSelected && cityView) {
          const yieldParts: { label: string; col: string }[] = [
            { label: fmtCompact(city.yields.food), col: "#7fbf3f" },
            { label: fmtCompact(city.yields.prod), col: "#d9823b" },
            {
              label: `${(city.yields.gold / 1000).toFixed(1).replace(".", ",")} mld`,
              col: "#f2c94c",
            },
            { label: fmtCompact(city.yields.sci), col: "#5fa8e0" },
            { label: fmtCompact(city.yields.cul), col: "#b37feb" },
          ];
          ctx.font = "600 10px Inter, sans-serif";
          const sepW = 16;
          const totalItemsW = yieldParts.reduce(
            (acc, item, idx) =>
              acc + 9 + ctx.measureText(item.label).width + (idx < yieldParts.length - 1 ? sepW : 0),
            0
          );
          const yw = totalItemsW + 18;
          const yx = sx - yw * 0.5;
          const yy = by + bh + 4;
          ctx.fillStyle = "rgba(11, 18, 28, 0.94)";
          ctx.strokeStyle = "rgba(201, 164, 92, 0.75)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(yx, yy, yw, 18, 9);
          ctx.fill();
          ctx.stroke();

          let curX = yx + 9;
          const midY = yy + 9;
          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          for (let i = 0; i < yieldParts.length; i++) {
            const item = yieldParts[i];
            ctx.fillStyle = item.col;
            ctx.beginPath();
            ctx.arc(curX + 3, midY, 3, 0, Math.PI * 2);
            ctx.fill();
            curX += 9;
            ctx.fillStyle = "#e8dcc0";
            ctx.fillText(item.label, curX, midY + 0.5);
            curX += ctx.measureText(item.label).width;
            if (i < yieldParts.length - 1) {
              ctx.fillStyle = "rgba(201, 164, 92, 0.55)";
              ctx.fillText("·", curX + 6, midY + 0.5);
              curX += sepW;
            }
          }
        }
      }

      bannerRectsRef.current = placedBanners;

      // 12a. Etichette dei fiumi maggiori orientate lungo l'alveo (cliccabili + anti-collisione con targhe città)
      const placedRiverLabelRects: RiverLabelRect[] = [];
      if (layers.rivers && (R >= 5.5 || selectedRiverName) && riverGroups.riverAnchors.length > 0) {
        ctx.save();
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.lineJoin = "round";
        const placedRiverLabels: { name: string; sx: number; sy: number }[] = [];

        for (const a of riverGroups.riverAnchors) {
          const isSel = selectedRiverName === a.name;
          if (!isSel) {
            if (a.rank === 2 && R < 9.0) continue;
            if (a.rank === 3 && R < 13.5) continue;
          }
          const [sx, sy] = boardToScreen(a.gx, a.gy);
          if (sx < 40 || sx > size.w - 40 || sy < 24 || sy > size.h - 24) continue;

          const hitsBanner = placedBanners.some(
            (b) =>
              sx > b.x - 22 &&
              sx < b.x + b.w + 22 &&
              sy > b.y - 12 &&
              sy < b.y + b.h + 12
          );
          if (hitsBanner && !isSel) continue;

          const tooClose = placedRiverLabels.some((p) => {
            const d = Math.hypot(sx - p.sx, sy - p.sy);
            return d < (p.name === a.name ? 160 : 88);
          });
          if (tooClose) continue;
          placedRiverLabels.push({ name: a.name, sx, sy });

          const baseSize = a.rank === 1 ? 11 : a.rank === 2 ? 10 : 9.5;
          const fontSize = isSel ? baseSize + 1 : baseSize;
          ctx.font =
            isSel || a.rank === 1
              ? `italic 700 ${fontSize}px Georgia, serif`
              : `italic 600 ${fontSize}px Georgia, serif`;

          const tw = ctx.measureText(a.name).width;
          const hw = tw * 0.5 + 8;
          const hh = 11;
          placedRiverLabelRects.push({
            name: a.name,
            cx: sx + Math.sin(a.angle) * 5,
            cy: sy - Math.cos(a.angle) * 5,
            hw,
            hh,
            angle: a.angle,
          });

          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(a.angle);

          if (isSel) {
            const pw = tw + 14;
            const ph = 18;
            const px = -pw * 0.5;
            const py = -5 - ph * 0.5;
            ctx.fillStyle = "rgba(8, 34, 58, 0.92)";
            ctx.strokeStyle = "#5ce1ff";
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.roundRect(px, py, pw, ph, 9);
            ctx.fill();
            ctx.stroke();
          }

          ctx.strokeStyle = "rgba(10, 24, 40, 0.88)";
          ctx.lineWidth = 3.0;
          ctx.strokeText(a.name, 0, -5);
          ctx.fillStyle = isSel ? "#ffffff" : "#d2f0ff";
          ctx.fillText(a.name, 0, -5);
          ctx.restore();
        }
        ctx.restore();
      }
      riverLabelRectsRef.current = placedRiverLabelRects;

      // 12b. Emblemi cliccabili dei Parchi Naturali quando il layer è acceso o un parco è selezionato
      const placedParkBadges: ParkBadgeRect[] = [];
      if ((layers.parks || selectedParkIdx !== null) && R >= 6.5) {
        const orderedParks = [...(data.parks ?? [])].sort((a, b) => {
          if (a.idx === selectedParkIdx) return -1;
          if (b.idx === selectedParkIdx) return 1;
          return b.areaKm2 - a.areaKm2;
        });

        for (const park of orderedParks) {
          const isSelPark = park.idx === selectedParkIdx;
          if (!layers.parks && !isSelPark) continue;
          const [sx, sy] = boardToScreen(park.gx, park.gy);
          if (sx < -90 || sx > size.w + 90 || sy < -30 || sy > size.h + 30) {
            continue;
          }
          const showFull = isSelPark || R >= 10.5;
          const label = showFull ? park.shortName : "";
          ctx.font = "600 10.5px Inter, sans-serif";
          const pw = showFull ? ctx.measureText(label).width + 26 : 22;
          const ph = 19;
          const px = sx - pw * 0.5;
          let py = sy - ph * 0.5 + (R >= 12 ? R * 0.36 : 0);

          const overlappingBanner = placedBanners.find(
            (b) =>
              px < b.x + b.w + 4 &&
              px + pw + 4 > b.x &&
              py < b.y + b.h + 4 &&
              py + ph + 4 > b.y
          );
          if (isSelPark && overlappingBanner) {
            py = overlappingBanner.y + overlappingBanner.h + 5;
          }

          const collides =
            !isSelPark &&
            (Boolean(overlappingBanner) ||
              placedParkBadges.some(
                (p) =>
                  px < p.x + p.w + 4 &&
                  px + pw + 4 > p.x &&
                  py < p.y + p.h + 4 &&
                  py + ph + 4 > p.y
              ));
          if (collides) continue;

          placedParkBadges.push({
            parkIdx: park.idx,
            x: px,
            y: py,
            w: pw,
            h: ph,
          });

          const isNat =
            park.kind === "nazionale" || park.kind === "interregionale";
          ctx.save();
          ctx.fillStyle = isSelPark
            ? "rgba(18, 56, 36, 0.96)"
            : "rgba(13, 32, 24, 0.90)";
          ctx.strokeStyle = isSelPark
            ? "#72ffad"
            : isNat
            ? "#38d678"
            : "#6fcf97";
          ctx.lineWidth = isSelPark ? 1.6 : 1.1;
          ctx.beginPath();
          ctx.roundRect(px, py, pw, ph, 9.5);
          ctx.fill();
          ctx.stroke();
          ctx.restore();

          const treeColor = isSelPark ? "#a6ffca" : isNat ? "#5ce696" : "#8ce8ae";
          if (showFull) {
            drawParkTreeGlyph(ctx, px + 11, py + ph * 0.5, 4.8, treeColor);
            ctx.fillStyle = isSelPark ? "#eafff2" : "#d8f5e2";
            ctx.textAlign = "left";
            ctx.textBaseline = "middle";
            ctx.fillText(label, px + 19, py + ph * 0.5 + 0.5);
          } else {
            drawParkTreeGlyph(ctx, px + pw * 0.5, py + ph * 0.5, 5.2, treeColor);
          }
        }
      }
      parkRectsRef.current = placedParkBadges;

      // 12c. Vette e Passi appenninici iconici (visibili su Lente Orografia)
      if (lensId === "elevation" && data.overlays.peaks && R >= 5.2) {
        ctx.save();
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        for (const pk of data.overlays.peaks) {
          const isMajorPeak = pk.kind === "peak" && (pk.elevM >= 1800 || pk.id === "pk_bismantova" || pk.id === "pk_fumaiolo");
          if (R < 7.2 && !isMajorPeak) continue;
          const [sx, sy] = boardToScreen(pk.gx, pk.gy);
          if (sx < -20 || sx > size.w + 20 || sy < -20 || sy > size.h + 20) continue;

          if (pk.kind === "peak") {
            const sz = Math.max(4.5, Math.min(8.0, R * 0.42));
            ctx.beginPath();
            ctx.moveTo(sx, sy - sz);
            ctx.lineTo(sx - sz * 0.85, sy + sz * 0.72);
            ctx.lineTo(sx + sz * 0.85, sy + sz * 0.72);
            ctx.closePath();
            ctx.fillStyle = "#f8fafc";
            ctx.strokeStyle = "#2c1d11";
            ctx.lineWidth = 1.6;
            ctx.fill();
            ctx.stroke();
          } else {
            // Valico / Passo appenninico (doppio segno orografico a clessidra/rombo)
            const sz = Math.max(4.0, Math.min(6.5, R * 0.34));
            ctx.beginPath();
            ctx.moveTo(sx, sy - sz * 0.85);
            ctx.lineTo(sx + sz * 0.85, sy);
            ctx.lineTo(sx, sy + sz * 0.85);
            ctx.lineTo(sx - sz * 0.85, sy);
            ctx.closePath();
            ctx.fillStyle = "#fde68a";
            ctx.strokeStyle = "#3f2410";
            ctx.lineWidth = 1.4;
            ctx.fill();
            ctx.stroke();
          }

          const showLbl =
            (pk.kind === "peak" && (R >= 8.2 || pk.elevM >= 2000)) ||
            (pk.kind === "pass" && R >= 9.5);
          if (showLbl) {
            const shortName = pk.name
              .replace("Passo dell'", "P. ")
              .replace("Passo dei ", "P. ")
              .replace("Passo della ", "P. ")
              .replace("Passo del ", "P. ");
            const lblText = `${shortName} ${pk.elevM.toLocaleString("it-IT")} m`;
            ctx.font = `700 ${R >= 12 ? 10.5 : 9.5}px Inter, sans-serif`;
            ctx.lineJoin = "round";
            ctx.strokeStyle = "rgba(18, 12, 8, 0.86)";
            ctx.lineWidth = 3.2;
            ctx.strokeText(lblText, sx, sy + 7);
            ctx.fillStyle = pk.kind === "peak" ? "#fef3c7" : "#fde68a";
            ctx.fillText(lblText, sx, sy + 7);
          }
        }
        ctx.restore();
      }

      // 13. Etichette Comuni allo zoom ravvicinato (R >= 22) quando non già in Vista Comune
      if (R >= 22 && selectedComuneIdx === null) {
        const wonderBoxes = layers.wonders
          ? data.overlays.wonders
              .filter((w) => w.kind === "unesco")
              .map((w) => {
                const [wgx, wgy] = getWonderBoardPos(w);
                return boardToScreen(wgx, wgy);
              })
          : [];
        ctx.save();
        ctx.font = "600 10px Inter, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.lineJoin = "round";
        for (const com of data.comuni) {
          const [sx, sy] = boardToScreen(com.gx, com.gy);
          if (sx < 0 || sx > size.w || sy < 0 || sy > size.h) continue;
          const nearWonder = wonderBoxes.some(
            ([wx, wy]) => Math.abs(sx - wx) < 58 && Math.abs(sy - wy) < 46
          );
          if (nearWonder) continue;
          ctx.strokeStyle = "rgba(10, 16, 26, 0.80)";
          ctx.lineWidth = 2.8;
          ctx.strokeText(com.name, sx, sy);
          ctx.fillStyle = "#f0e6cc";
          ctx.fillText(com.name, sx, sy);
        }
        ctx.restore();
      }
    }, [
      activeLens,
      activeRiverBasinEdges,
      artAtlas,
      boardToScreen,
      camera,
      cityView,
      data,
      elevationContourSegs,
      getHexAt,
      layers,
      lensId,
      parkEdges,
      rangeFilter,
      riverGroups,
      screenToBoard,
      selectedComuneIdx,
      selectedHexKey,
      selectedHubId,
      selectedParkIdx,
      selectedRailId,
      selectedRiverName,
      selectedRoadCode,
      selectedSllIdx,
      selectedWonderId,
      selectionEdges,
      size.h,
      size.w,
      sllHqMap,
      staticEdges,
      urbanTopology,
    ]);

    // DISEGNO OVERLAY HOVER LEGGERO (esagono sotto cursore + fiume evidenziato al passaggio)
    useEffect(() => {
      const hCanvas = hoverCanvasRef.current;
      if (!hCanvas) return;
      const dpr = window.devicePixelRatio || 1;
      hCanvas.width = Math.round(size.w * dpr);
      hCanvas.height = Math.round(size.h * dpr);
      const hctx = hCanvas.getContext("2d");
      if (!hctx) return;

      hctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      hctx.clearRect(0, 0, size.w, size.h);

      const R = camera.scale;
      if (hoverState?.hex && hoverState.hex[HEX_IDX.KIND] >= 3) {
        const [gx, gy] = hexToBoard(
          hoverState.hex[HEX_IDX.COL],
          hoverState.hex[HEX_IDX.ROW]
        );
        const [sx, sy] = boardToScreen(gx, gy);
        hctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const vx = sx + HEX_VERTS[i][0] * R;
          const vy = sy + HEX_VERTS[i][1] * R;
          if (i === 0) hctx.moveTo(vx, vy);
          else hctx.lineTo(vx, vy);
        }
        hctx.closePath();
        hctx.fillStyle = "rgba(255, 244, 200, 0.09)";
        hctx.fill();
        hctx.strokeStyle = "rgba(10, 16, 24, 0.55)";
        hctx.lineWidth = 3.4;
        hctx.stroke();
        hctx.strokeStyle = "#f7e8b8";
        hctx.lineWidth = 1.8;
        hctx.stroke();
      }

      const hovRiver = hoverState?.hoverRiverName;
      if (hovRiver && layers.rivers) {
        if (hovRiver !== selectedRiverName) {
          hctx.save();
          hctx.lineCap = "round";
          hctx.lineJoin = "round";
          hctx.beginPath();
          for (const rv of data.overlays.rivers) {
            if (rv.n !== hovRiver || rv.p.length < 2) continue;
            const [x0, y0] = boardToScreen(rv.p[0][0], rv.p[0][1]);
            hctx.moveTo(x0, y0);
            if (rv.p.length === 2) {
              const [x1, y1] = boardToScreen(rv.p[1][0], rv.p[1][1]);
              hctx.lineTo(x1, y1);
            } else {
              const [x1, y1] = boardToScreen(rv.p[1][0], rv.p[1][1]);
              hctx.lineTo((x0 + x1) * 0.5, (y0 + y1) * 0.5);
              for (let i = 1; i < rv.p.length - 1; i++) {
                const [cx, cy] = boardToScreen(rv.p[i][0], rv.p[i][1]);
                const [nx, ny] = boardToScreen(rv.p[i + 1][0], rv.p[i + 1][1]);
                hctx.quadraticCurveTo(cx, cy, (cx + nx) * 0.5, (cy + ny) * 0.5);
              }
              const last = rv.p[rv.p.length - 1];
              const [lx, ly] = boardToScreen(last[0], last[1]);
              hctx.lineTo(lx, ly);
            }
          }
          hctx.strokeStyle = "rgba(124, 228, 255, 0.36)";
          hctx.lineWidth = Math.max(7, R * 0.52);
          hctx.stroke();
          hctx.strokeStyle = "#8ceaff";
          hctx.lineWidth = Math.max(2.2, R * 0.19);
          hctx.stroke();
          hctx.restore();
        }

        for (const r of riverLabelRectsRef.current) {
          if (r.name !== hovRiver) continue;
          hctx.save();
          hctx.translate(r.cx, r.cy);
          hctx.rotate(r.angle);
          const pw = r.hw * 2 - 2;
          const ph = 18;
          hctx.fillStyle = "rgba(12, 42, 68, 0.84)";
          hctx.strokeStyle = "#9beaff";
          hctx.lineWidth = 1.15;
          hctx.beginPath();
          hctx.roundRect(-pw * 0.5, -ph * 0.5, pw, ph, 9);
          hctx.fill();
          hctx.stroke();

          hctx.textAlign = "center";
          hctx.textBaseline = "middle";
          hctx.lineJoin = "round";
          hctx.font = "italic 700 11px Georgia, serif";
          hctx.strokeStyle = "rgba(10, 24, 40, 0.88)";
          hctx.lineWidth = 3.0;
          hctx.strokeText(r.name, 0, 0);
          hctx.fillStyle = "#e6faff";
          hctx.fillText(r.name, 0, 0);
          hctx.restore();
        }
      }

      if (hoverState?.hoverWonder && hoverState.hoverWonder.kind === "unesco" && layers.wonders) {
        const [wgx, wgy] = getWonderBoardPos(hoverState.hoverWonder);
        const [wx, wy] = boardToScreen(wgx, wgy);
        const wSize = Math.max(38, Math.min(92, R * 3.85));
        hctx.save();
        hctx.strokeStyle = "rgba(255, 224, 114, 0.92)";
        hctx.shadowColor = "rgba(255, 214, 96, 0.78)";
        hctx.shadowBlur = 10;
        hctx.lineWidth = 2.4;
        hctx.beginPath();
        hctx.ellipse(wx, wy + wSize * 0.04, wSize * 0.36, wSize * 0.16, 0, 0, Math.PI * 2);
        hctx.stroke();
        hctx.restore();
      }

      if (hoverState?.hoverHub && layers.hubs) {
        const [hx, hy] = boardToScreen(hoverState.hoverHub.gx, hoverState.hoverHub.gy);
        hctx.save();
        hctx.strokeStyle = "#7ce4ff";
        hctx.shadowColor = "rgba(124, 228, 255, 0.8)";
        hctx.shadowBlur = 8;
        hctx.lineWidth = 2.2;
        hctx.beginPath();
        hctx.arc(hx, hy, 12.5, 0, Math.PI * 2);
        hctx.stroke();
        hctx.restore();
      }

      const hovRoad = hoverState?.hoverRoadCode;
      if (hovRoad && layers.roads && hovRoad !== selectedRoadCode) {
        hctx.save();
        hctx.lineCap = "round";
        hctx.lineJoin = "round";
        hctx.beginPath();
        for (const r of data.overlays.roads) {
          if (r.l !== hovRoad || r.p.length < 2) continue;
          const [x0, y0] = boardToScreen(r.p[0][0], r.p[0][1]);
          hctx.moveTo(x0, y0);
          for (let i = 1; i < r.p.length; i++) {
            const [xi, yi] = boardToScreen(r.p[i][0], r.p[i][1]);
            hctx.lineTo(xi, yi);
          }
        }
        hctx.strokeStyle = "rgba(255, 210, 82, 0.34)";
        hctx.lineWidth = Math.max(7.5, R * 0.56);
        hctx.stroke();
        hctx.strokeStyle = "#ffd66b";
        hctx.lineWidth = Math.max(2.2, R * 0.18);
        hctx.stroke();
        hctx.restore();
      }

      const hovRail = hoverState?.hoverRailId;
      if (hovRail && layers.railways && hovRail !== selectedRailId) {
        const railMeta = getRailProfile(hovRail);
        const isAvHov = railMeta?.kind === "av";
        hctx.save();
        hctx.lineCap = "round";
        hctx.lineJoin = "round";
        hctx.beginPath();
        for (const rw of data.overlays.railways) {
          if (rw.id !== hovRail || rw.p.length < 2) continue;
          const [x0, y0] = boardToScreen(rw.p[0][0], rw.p[0][1]);
          hctx.moveTo(x0, y0);
          for (let i = 1; i < rw.p.length; i++) {
            const [xi, yi] = boardToScreen(rw.p[i][0], rw.p[i][1]);
            hctx.lineTo(xi, yi);
          }
        }
        hctx.strokeStyle = isAvHov ? "rgba(255, 118, 96, 0.34)" : "rgba(176, 152, 255, 0.34)";
        hctx.lineWidth = Math.max(7, R * 0.52);
        hctx.stroke();
        hctx.strokeStyle = isAvHov ? "#ff8b78" : "#c5b2ff";
        hctx.lineWidth = Math.max(2.1, R * 0.17);
        hctx.stroke();
        hctx.restore();
      }
    }, [
      boardToScreen,
      camera,
      data.overlays.railways,
      data.overlays.rivers,
      data.overlays.roads,
      hoverState?.hex,
      hoverState?.hoverHub,
      hoverState?.hoverRailId,
      hoverState?.hoverRiverName,
      hoverState?.hoverRoadCode,
      hoverState?.hoverWonder,
      layers.hubs,
      layers.railways,
      layers.rivers,
      layers.roads,
      layers.wonders,
      selectedRailId,
      selectedRiverName,
      selectedRoadCode,
      size.h,
      size.w,
    ]);

    // DISEGNO MINIMAPPA IN BASSO A SINISTRA
    useEffect(() => {
      const mc = miniRef.current;
      if (!mc) return;
      const mw = 210;
      const mh = 122;
      const dpr = window.devicePixelRatio || 1;
      mc.width = mw * dpr;
      mc.height = mh * dpr;
      const mctx = mc.getContext("2d");
      if (!mctx) return;
      mctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const miniBg = mctx.createLinearGradient(0, 0, 0, mh);
      miniBg.addColorStop(0, "#17395b");
      miniBg.addColorStop(1, "#102740");
      mctx.fillStyle = miniBg;
      mctx.fillRect(0, 0, mw, mh);

      const sxScale = (mw - 12) / boardMaxX;
      const syScale = (mh - 12) / boardMaxY;
      const ms = Math.min(sxScale, syScale);
      const ox = (mw - boardMaxX * ms) * 0.5;
      const oy = (mh - boardMaxY * ms) * 0.5;

      const lStats = data.lensStats[lensId];

      for (const h of data.hexes) {
        const kind = h[2];
        if (kind < 3) continue;
        const [gx, gy] = hexToBoard(h[0], h[1]);
        const px = ox + gx * ms;
        const py = oy + gy * ms;

        if (kind === 3) {
          mctx.fillStyle = "rgba(56, 64, 72, 0.42)";
        } else if (lensId === "terrain") {
          const bc = BIOME_COLORS[h[3]] ?? [120, 140, 80];
          mctx.fillStyle = `rgb(${bc[0]},${bc[1]},${bc[2]})`;
        } else {
          const val = Number(h[activeLens.tupleIndex] ?? 0);
          const rgb =
            lensId === "elevation"
              ? sampleHypsometric(val)
              : sampleRamp(
                  val,
                  lStats?.p02 ?? 0,
                  lStats?.p98 ?? 1,
                  activeLens.ramp,
                  activeLens.log
                );
          mctx.fillStyle = `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
        }
        mctx.fillRect(px - ms * 0.9, py - ms * 0.9, ms * 1.85, ms * 1.85);
      }

      // Contorno regionale dorato sulla minimappa
      mctx.save();
      mctx.beginPath();
      for (const [x0, y0, x1, y1] of staticEdges.erBorderSegs) {
        mctx.moveTo(ox + x0 * ms, oy + y0 * ms);
        mctx.lineTo(ox + x1 * ms, oy + y1 * ms);
      }
      mctx.strokeStyle = "rgba(240, 204, 116, 0.82)";
      mctx.lineWidth = 1.0;
      mctx.stroke();
      mctx.restore();

      // Rettangolo viewport oro sulla minimappa con oscuramento esterno evenodd
      const [tlGx, tlGy] = screenToBoard(0, 0);
      const [brGx, brGy] = screenToBoard(size.w, size.h);
      const vx = ox + tlGx * ms;
      const vy = oy + tlGy * ms;
      const vw = (brGx - tlGx) * ms;
      const vh = (brGy - tlGy) * ms;

      mctx.save();
      mctx.fillStyle = "rgba(6, 12, 20, 0.34)";
      mctx.beginPath();
      mctx.rect(0, 0, mw, mh);
      mctx.rect(vx, vy, vw, vh);
      mctx.fill("evenodd");

      mctx.shadowColor = "rgba(242, 201, 76, 0.55)";
      mctx.shadowBlur = 4;
      mctx.strokeStyle = "#f2c94c";
      mctx.lineWidth = 1.4;
      mctx.strokeRect(vx, vy, vw, vh);
      mctx.restore();
    }, [
      activeLens,
      boardMaxX,
      boardMaxY,
      camera,
      data.hexes,
      data.lensStats,
      lensId,
      screenToBoard,
      size.h,
      size.w,
      staticEdges.erBorderSegs,
    ]);

    // Gestione mouse e multi-touch (pan + pinch-to-zoom) Mappa principale
    const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (animRef.current) {
        cancelAnimationFrame(animRef.current);
        animRef.current = null;
      }
      e.currentTarget.setPointerCapture(e.pointerId);
      const rect = e.currentTarget.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      activePointersRef.current.set(e.pointerId, { x: sx, y: sy });

      if (activePointersRef.current.size === 2) {
        const pts = Array.from(activePointersRef.current.values());
        const dist = Math.max(12, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
        const midX = (pts[0].x + pts[1].x) * 0.5;
        const midY = (pts[0].y + pts[1].y) * 0.5;
        const [anchorGx, anchorGy] = screenToBoard(midX, midY);
        pinchRef.current = {
          startDist: dist,
          startScale: camera.scale,
          anchorGx,
          anchorGy,
        };
        dragRef.current.active = false;
        dragRef.current.moved = true;
        return;
      }

      dragRef.current = {
        active: true,
        moved: false,
        startX: e.clientX,
        startY: e.clientY,
        startCam: { ...camera },
      };
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;

      if (activePointersRef.current.has(e.pointerId)) {
        activePointersRef.current.set(e.pointerId, { x: sx, y: sy });
      }

      if (activePointersRef.current.size >= 2 && pinchRef.current) {
        const pts = Array.from(activePointersRef.current.values());
        const dist = Math.max(12, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
        const midX = (pts[0].x + pts[1].x) * 0.5;
        const midY = (pts[0].y + pts[1].y) * 0.5;
        const nextScale = Math.max(
          4.8,
          Math.min(48, pinchRef.current.startScale * (dist / pinchRef.current.startDist))
        );
        const nextGx = pinchRef.current.anchorGx - (midX - size.w * 0.5) / nextScale;
        const nextGy = pinchRef.current.anchorGy - (midY - size.h * 0.5) / nextScale;
        onCameraChange(clampCamera({ gx: nextGx, gy: nextGy, scale: nextScale }));
        return;
      }

      if (dragRef.current.active) {
        const dx = e.clientX - dragRef.current.startX;
        const dy = e.clientY - dragRef.current.startY;
        if (Math.hypot(dx, dy) > 4) {
          dragRef.current.moved = true;
        }
        onCameraChange(
          clampCamera({
            ...dragRef.current.startCam,
            gx: dragRef.current.startCam.gx - dx / dragRef.current.startCam.scale,
            gy: dragRef.current.startCam.gy - dy / dragRef.current.startCam.scale,
          })
        );
        return;
      }

      const [gx, gy] = screenToBoard(sx, sy);
      const hex = pickHexAtBoard(gx, gy);
      const isUrbanHex = Boolean(
        hex &&
          hex[HEX_IDX.KIND] === 4 &&
          urbanTopology.byKey.has(`${hex[HEX_IDX.COL]},${hex[HEX_IDX.ROW]}`)
      );

      // Hit-test prioritario: Banner -> Parco -> Meraviglia -> Hub -> Scudetto/Etichetta Fiume -> [Esagono Urbano] -> Strada -> Ferrovia -> Fiume -> Esagono
      const hitBanner = bannerRectsRef.current.find(
        (b) => sx >= b.x && sx <= b.x + b.w && sy >= b.y && sy <= b.y + b.h
      );
      const hitPark = !hitBanner
        ? parkRectsRef.current.find(
            (p) => sx >= p.x && sx <= p.x + p.w && sy >= p.y && sy <= p.y + p.h
          )
        : undefined;

      let hoverWonder: WonderItem | null = null;
      if (!hitBanner && !hitPark && layers.wonders) {
        const hitWonderLbl = wonderRectsRef.current.find(
          (wl) => sx >= wl.x && sx <= wl.x + wl.w && sy >= wl.y && sy <= wl.y + wl.h
        );
        if (hitWonderLbl) {
          hoverWonder =
            data.overlays.wonders.find((w) => w.id === hitWonderLbl.wonderId) ??
            null;
        }
        if (!hoverWonder) {
          const wSize = Math.max(38, Math.min(92, camera.scale * 3.85));
          const hitRadius = Math.max(13, Math.min(28, camera.scale * 1.2));
          for (const w of data.overlays.wonders) {
            const [wgx, wgy] =
              w.kind === "unesco" ? getWonderBoardPos(w) : [w.gx, w.gy];
            const [wx, wy] = boardToScreen(wgx, wgy);
            const cyOff = w.kind === "unesco" ? -wSize * 0.14 : 0;
            if (Math.hypot(sx - wx, sy - (wy + cyOff)) <= hitRadius) {
              hoverWonder = w;
              break;
            }
          }
        }
      }

      let hoverHub: HubItem | null = null;
      if (!hitBanner && !hitPark && !hoverWonder && layers.hubs) {
        for (const hb of data.overlays.hubs) {
          const [hx, hy] = boardToScreen(hb.gx, hb.gy);
          if (Math.hypot(sx - hx, sy - hy) <= 11) {
            hoverHub = hb;
            break;
          }
        }
      }

      const hitShield =
        !hitBanner && !hitPark && !hoverWonder && !hoverHub && layers.roads
          ? shieldRectsRef.current.find(
              (sh) => sx >= sh.x && sx <= sh.x + sh.w && sy >= sh.y && sy <= sh.y + sh.h
            )
          : undefined;

      const hitRiverLbl =
        !hitBanner && !hitPark && !hoverWonder && !hoverHub && !hitShield && layers.rivers
          ? hitTestRiverLabel(sx, sy, riverLabelRectsRef.current)
          : undefined;

      const hoverRoadCode =
        hitShield?.code ??
        (!isUrbanHex &&
        !hitBanner &&
        !hitPark &&
        !hoverWonder &&
        !hoverHub &&
        !hitRiverLbl &&
        layers.roads
          ? hitTestRoadPolyline(
              sx,
              sy,
              data.overlays.roads,
              boardToScreen,
              camera.scale,
              selectedRoadCode
            )
          : null);

      const hoverRailId =
        !isUrbanHex &&
        !hitBanner &&
        !hitPark &&
        !hoverWonder &&
        !hoverHub &&
        !hitRiverLbl &&
        !hoverRoadCode &&
        layers.railways
          ? hitTestRailPolyline(
              sx,
              sy,
              data.overlays.railways,
              boardToScreen,
              camera.scale,
              selectedRailId
            )
          : null;

      const hitRiverPoly =
        !isUrbanHex &&
        !hitBanner &&
        !hitPark &&
        !hoverWonder &&
        !hoverHub &&
        !hoverRoadCode &&
        !hoverRailId &&
        !hitRiverLbl &&
        layers.rivers
          ? hitTestRiverPolyline(
              sx,
              sy,
              data.overlays.rivers,
              boardToScreen,
              camera.scale,
              selectedRiverName
            )
          : null;
      const hoverRiverName = hitRiverLbl?.name ?? hitRiverPoly ?? null;

      let hoverResource: string | null = null;
      if (layers.resources) {
        for (const rs of data.overlays.resources) {
          const [rx, ry] = boardToScreen(rs.gx, rs.gy);
          if (Math.hypot(sx - rx, sy - ry) <= 11) {
            hoverResource = `${rs.name} · ${rs.typeLabel} (${rs.mw} MW)`;
            break;
          }
        }
      }

      let hoverPeak: PeakItem | null = null;
      if (lensId === "elevation" && data.overlays.peaks && camera.scale >= 5.2) {
        for (const pk of data.overlays.peaks) {
          const [px, py] = boardToScreen(pk.gx, pk.gy);
          if (Math.hypot(sx - px, sy - py) <= 11) {
            hoverPeak = pk;
            break;
          }
        }
      }

      setHoverState({
        sx,
        sy,
        hex,
        hoverSllIdx: hitBanner ? hitBanner.sllIdx : null,
        hoverParkIdx: hitPark ? hitPark.parkIdx : null,
        hoverRiverName,
        hoverRoadCode,
        hoverRailId,
        hoverHub,
        hoverWonder,
        hoverResource,
        hoverPeak,
      });
    };

    const handlePointerCancel = (e: React.PointerEvent<HTMLCanvasElement>) => {
      activePointersRef.current.delete(e.pointerId);
      if (activePointersRef.current.size < 2) {
        pinchRef.current = null;
      }
      if (activePointersRef.current.size === 0) {
        dragRef.current.active = false;
      }
    };

    const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
      activePointersRef.current.delete(e.pointerId);
      if (activePointersRef.current.size < 2) {
        pinchRef.current = null;
      }
      const wasMoved = dragRef.current.moved;
      dragRef.current.active = false;
      if (wasMoved) return;

      const rect = e.currentTarget.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;

      const [gx, gy] = screenToBoard(sx, sy);
      const hex = pickHexAtBoard(gx, gy);
      const isUrbanHex = Boolean(
        hex &&
          hex[HEX_IDX.KIND] === 4 &&
          urbanTopology.byKey.has(`${hex[HEX_IDX.COL]},${hex[HEX_IDX.ROW]}`)
      );

      // Click su targa città -> Apre Vista Città di quel SLL!
      const hitBanner = bannerRectsRef.current.find(
        (b) => sx >= b.x && sx <= b.x + b.w && sy >= b.y && sy <= b.y + b.h
      );
      if (hitBanner) {
        onSelectSll(hitBanner.sllIdx, true);
        return;
      }

      // Click su badge parco -> Apre Vista Parco!
      const hitPark = parkRectsRef.current.find(
        (p) => sx >= p.x && sx <= p.x + p.w && sy >= p.y && sy <= p.y + p.h
      );
      if (hitPark) {
        onSelectPark(hitPark.parkIdx);
        return;
      }

      // Click su Meraviglia UNESCO o sulla sua etichetta -> Apre Scheda Meraviglia!
      if (layers.wonders) {
        const hitWonderLbl = wonderRectsRef.current.find(
          (wl) => sx >= wl.x && sx <= wl.x + wl.w && sy >= wl.y && sy <= wl.y + wl.h
        );
        if (hitWonderLbl) {
          onSelectWonder(hitWonderLbl.wonderId);
          return;
        }
        const wSize = Math.max(38, Math.min(92, camera.scale * 3.85));
        const hitRadius = Math.max(13, Math.min(28, camera.scale * 1.2));
        for (const w of data.overlays.wonders) {
          if (w.kind !== "unesco") continue;
          const [wgx, wgy] = getWonderBoardPos(w);
          const [wx, wy] = boardToScreen(wgx, wgy);
          if (Math.hypot(sx - wx, sy - (wy - wSize * 0.14)) <= hitRadius) {
            onSelectWonder(w.id);
            return;
          }
        }
      }

      // Click su Hub strategico (Porto / Aeroporto) -> Apre Scheda Hub!
      if (layers.hubs) {
        for (const hb of data.overlays.hubs) {
          const [hx, hy] = boardToScreen(hb.gx, hb.gy);
          if (Math.hypot(sx - hx, sy - hy) <= 11) {
            onSelectHub(hb.id);
            return;
          }
        }
      }

      // Click su scudetto autostradale -> Apre Scheda Strada!
      if (layers.roads) {
        const hitShield = shieldRectsRef.current.find(
          (sh) => sx >= sh.x && sx <= sh.x + sh.w && sy >= sh.y && sy <= sh.y + sh.h
        );
        if (hitShield) {
          onSelectRoad(hitShield.code);
          return;
        }
      }

      // Click su nome fiume -> Apre Scheda Fiume!
      if (layers.rivers) {
        const hitRiver = hitTestRiverLabel(sx, sy, riverLabelRectsRef.current);
        if (hitRiver) {
          onSelectRiver(hitRiver.name);
          return;
        }
      }

      // Fuori dalle aree urbane, i tracciati lineari (strade, ferrovie, alvei) intercettano il click
      if (!isUrbanHex) {
        if (layers.roads) {
          const hitRoad = hitTestRoadPolyline(
            sx,
            sy,
            data.overlays.roads,
            boardToScreen,
            camera.scale,
            selectedRoadCode
          );
          if (hitRoad) {
            onSelectRoad(hitRoad);
            return;
          }
        }

        if (layers.railways) {
          const hitRail = hitTestRailPolyline(
            sx,
            sy,
            data.overlays.railways,
            boardToScreen,
            camera.scale,
            selectedRailId
          );
          if (hitRail) {
            onSelectRail(hitRail);
            return;
          }
        }

        if (layers.rivers) {
          const hitRiverCourse = hitTestRiverPolyline(
            sx,
            sy,
            data.overlays.rivers,
            boardToScreen,
            camera.scale,
            selectedRiverName
          );
          if (hitRiverCourse) {
            onSelectRiver(hitRiverCourse);
            return;
          }
        }
      }

      if (hex && hex[HEX_IDX.KIND] === 4) {
        onSelectHex(hex);
      } else {
        onSelectHex(null);
      }
    };

    const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
      e.preventDefault();
      const rect = e.currentTarget.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const [beforeGx, beforeGy] = screenToBoard(sx, sy);

      const factor = e.deltaY < 0 ? 1.16 : 1 / 1.16;
      const nextScale = Math.max(4.8, Math.min(48, camera.scale * factor));
      const nextGx = beforeGx - (sx - size.w * 0.5) / nextScale;
      const nextGy = beforeGy - (sy - size.h * 0.5) / nextScale;
      onCameraChange(clampCamera({ gx: nextGx, gy: nextGy, scale: nextScale }));
    };

    const handleMinimapClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const mw = 210;
      const mh = 122;
      const ms = Math.min((mw - 12) / boardMaxX, (mh - 12) / boardMaxY);
      const ox = (mw - boardMaxX * ms) * 0.5;
      const oy = (mh - boardMaxY * ms) * 0.5;
      const gx = (mx - ox) / ms;
      const gy = (my - oy) / ms;
      animateCameraTo({ ...camera, gx, gy });
    };

    // Contenuto Tooltip
    const hoveredHex = hoverState?.hex;
    const hoveredCom =
      hoveredHex && hoveredHex[HEX_IDX.KIND] === 4
        ? data.comuni[hoveredHex[HEX_IDX.COM_IDX]]
        : null;
    const hoveredSll =
      hoveredHex && hoveredHex[HEX_IDX.KIND] === 4
        ? data.slls[hoveredHex[HEX_IDX.SLL_IDX]]
        : null;
    const hoveredParkIdx =
      hoveredHex &&
      hoveredHex[HEX_IDX.KIND] === 4 &&
      hoveredHex[HEX_IDX.PARK_IDX] !== undefined &&
      hoveredHex[HEX_IDX.PARK_IDX]! >= 0
        ? hoveredHex[HEX_IDX.PARK_IDX]!
        : null;
    const hoveredPark =
      hoveredParkIdx !== null ? (data.parks ?? [])[hoveredParkIdx] ?? null : null;
    const hoveredCtxReg =
      hoveredHex && hoveredHex[HEX_IDX.KIND] === 3
        ? data.contextRegions[hoveredHex[HEX_IDX.COM_IDX]] ?? "Oltre confine"
        : null;

    return (
      <div ref={wrapRef} className="civ-canvas-wrap">
        <canvas
          ref={canvasRef}
          className="civ-main-canvas"
          style={{
            touchAction: "none",
            cursor: dragRef.current.active
              ? "grabbing"
              : (hoverState?.hoverSllIdx !== null &&
                  hoverState?.hoverSllIdx !== undefined) ||
                (hoverState?.hoverParkIdx !== null &&
                  hoverState?.hoverParkIdx !== undefined) ||
                (hoverState?.hoverRiverName !== null &&
                  hoverState?.hoverRiverName !== undefined) ||
                (hoverState?.hoverRoadCode !== null &&
                  hoverState?.hoverRoadCode !== undefined) ||
                (hoverState?.hoverRailId !== null &&
                  hoverState?.hoverRailId !== undefined) ||
                (hoverState?.hoverHub !== null &&
                  hoverState?.hoverHub !== undefined) ||
                (hoverState?.hoverWonder !== null &&
                  hoverState?.hoverWonder !== undefined)
              ? "pointer"
              : hoveredHex && hoveredHex[HEX_IDX.KIND] === 4
              ? "pointer"
              : "grab",
          }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerCancel}
          onPointerLeave={() => {
            activePointersRef.current.clear();
            pinchRef.current = null;
            setHoverState(null);
          }}
          onWheel={handleWheel}
          onDoubleClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const [gx, gy] = screenToBoard(
              e.clientX - rect.left,
              e.clientY - rect.top
            );
            animateCameraTo({ gx, gy, scale: camera.scale * 1.45 });
          }}
        />
        <canvas ref={hoverCanvasRef} className="civ-hover-canvas" />

        {/* MINIMAPPA IN BASSO A SINISTRA */}
        <div className="civ-minimap-frame" title="Clicca per spostare la visuale">
          <canvas
            ref={miniRef}
            width={210}
            height={122}
            onClick={handleMinimapClick}
          />
        </div>

        {/* TOOLTIP ESAGONO IN STILE ITALIACIV */}
        {hoverState &&
          (hoverState.hoverRiverName ||
            hoverState.hoverRoadCode ||
            hoverState.hoverRailId ||
            hoverState.hoverHub ||
            hoverState.hoverPeak ||
            hoverState.hoverWonder ||
            hoverState.hoverResource ||
            (hoveredHex && hoveredHex[2] >= 3)) && (
            <div
              className="civ-hex-tooltip"
              style={{
                left: Math.min(hoverState.sx + 16, size.w - 280),
                top: Math.max(12, hoverState.sy - 18),
              }}
            >
              {hoverState.hoverHub && (() => {
                const hp = getHubProfile(hoverState.hoverHub.id);
                return (
                  <div className="tt-special" style={{ color: "#8ad4ff", marginBottom: "4px" }}>
                    <div>
                      {hoverState.hoverHub.kind === "port" ? "⚓" : "✈"}{" "}
                      {hp?.shortName ?? hoverState.hoverHub.name} ({hoverState.hoverHub.code}) · Clicca per aprire
                    </div>
                    <div
                      style={{
                        fontWeight: 400,
                        fontSize: "11px",
                        color: "#cfe7f6",
                        marginTop: "2px",
                      }}
                    >
                      {hoverState.hoverHub.metric}
                    </div>
                  </div>
                );
              })()}
              {hoverState.hoverRoadCode && (() => {
                const rd = getRoadProfile(hoverState.hoverRoadCode);
                return (
                  <div className="tt-special" style={{ color: "#ffd66b", marginBottom: "4px" }}>
                    <div>
                      🛣 {rd?.displayTitle ?? hoverState.hoverRoadCode}
                      {rd ? ` (${rd.lengthErKm} km in ER)` : ""} · Clicca per aprire
                    </div>
                    {rd && (
                      <div
                        style={{
                          fontWeight: 400,
                          fontSize: "11px",
                          color: "#f2e2b8",
                          marginTop: "2px",
                        }}
                      >
                        {rd.route}
                      </div>
                    )}
                  </div>
                );
              })()}
              {hoverState.hoverRailId && (() => {
                const rw = getRailProfile(hoverState.hoverRailId);
                return (
                  <div
                    className="tt-special"
                    style={{
                      color: rw?.kind === "av" ? "#ff9b8a" : "#ccb8ff",
                      marginBottom: "4px",
                    }}
                  >
                    <div>
                      {rw?.kind === "av" ? "🚄" : "🚆"}{" "}
                      {rw?.shortName ?? hoverState.hoverRailId}
                      {rw ? ` · max ${rw.maxSpeedKmh} km/h` : ""} · Clicca per aprire
                    </div>
                    {rw && (
                      <div
                        style={{
                          fontWeight: 400,
                          fontSize: "11px",
                          color: "#e6dcf8",
                          marginTop: "2px",
                        }}
                      >
                        {rw.route}
                      </div>
                    )}
                  </div>
                );
              })()}
              {hoverState.hoverRiverName && (() => {
                const rp = getRiverProfile(hoverState.hoverRiverName);
                return (
                  <div className="tt-special" style={{ color: "#7ce4ff", marginBottom: "4px" }}>
                    <div>
                      🌊 {rp?.displayTitle ?? hoverState.hoverRiverName}
                      {rp ? ` (${rp.lengthKm} km)` : ""} · Clicca per aprire la scheda
                    </div>
                    {rp && (
                      <div
                        style={{
                          fontWeight: 400,
                          fontSize: "11px",
                          color: "#cfe7f6",
                          marginTop: "2px",
                        }}
                      >
                        {rp.source} → {rp.mouth}
                      </div>
                    )}
                  </div>
                );
              })()}
              {hoverState.hoverPeak && (
                <div className="tt-special" style={{ color: "#fde68a", marginBottom: "4px" }}>
                  <div>
                    {hoverState.hoverPeak.kind === "peak" ? "⛰" : "⧗"}{" "}
                    {hoverState.hoverPeak.name} ({hoverState.hoverPeak.elevM.toLocaleString("it-IT")} m s.l.m.)
                  </div>
                  <div
                    style={{
                      fontWeight: 400,
                      fontSize: "11px",
                      color: "#e6dec8",
                      marginTop: "2px",
                    }}
                  >
                    {hoverState.hoverPeak.kind === "peak"
                      ? "Vetta appenninica"
                      : "Passo appenninico"}{" "}
                    · {hoverState.hoverPeak.prov}
                  </div>
                </div>
              )}
              {hoverState.hoverWonder && (
                <div className="tt-special">
                  <div>
                    🏛 {hoverState.hoverWonder.name} ({hoverState.hoverWonder.year}) · Clicca per aprire la scheda
                  </div>
                  {(() => {
                    const info = getWonderInfo(hoverState.hoverWonder.id);
                    if (!info) return null;
                    return (
                      <div
                        style={{
                          fontWeight: 400,
                          fontSize: "11px",
                          color: "#ddd2b8",
                          marginTop: "3px",
                          lineHeight: 1.38,
                        }}
                      >
                        {info.desc}
                      </div>
                    );
                  })()}
                </div>
              )}
              {hoverState.hoverResource && (
                <div className="tt-special">⚡ {hoverState.hoverResource}</div>
              )}
              {hoveredHex && hoveredHex[HEX_IDX.KIND] === 4 && hoveredCom && (
                <>
                  {hoveredHex[HEX_IDX.PLACE_NAME] && (
                    <div className="tt-frazione">
                      <strong>{hoveredHex[HEX_IDX.PLACE_NAME]}</strong>
                      <span>
                        {PLACE_KIND_LABELS[hoveredHex[HEX_IDX.PLACE_KIND] ?? 5] ?? "Località"}
                      </span>
                    </div>
                  )}
                  <div className="tt-place">
                    <strong>{hoveredCom.name}</strong> ({hoveredCom.sigla})
                    {hoveredSll && (
                      <span className="tt-sll">
                        {" "}
                        · SLL {hoveredSll.name}
                        {!hoveredSll.isERLead
                          ? ` (${hoveredSll.regLabel} · fuori ER)`
                          : ""}
                      </span>
                    )}
                  </div>
                  <div className="tt-terrain">
                    {BIOME_NAMES[hoveredHex[HEX_IDX.BIOME]]} · {RELIEF_NAMES[hoveredHex[HEX_IDX.RELIEF]]} ·{" "}
                    {hoveredHex[HEX_IDX.ELEV]} m
                  </div>
                  {hoveredPark && (
                    <div className="tt-park">
                      🌲 {hoveredPark.shortName} ·{" "}
                      {hoveredPark.kind === "nazionale"
                        ? "Parco Nazionale"
                        : hoveredPark.kind === "interregionale"
                        ? "Parco Interregionale"
                        : "Parco Regionale"}{" "}
                      ({hoveredHex[HEX_IDX.PARK_SHARE] ?? 0}%)
                    </div>
                  )}
                  {lensId !== "terrain" && (
                    <div className="tt-metric">
                      <span>{activeLens.name}:</span>
                      <strong>
                        {activeLens.format(
                          Number(hoveredHex[activeLens.tupleIndex] ?? 0)
                        )}
                      </strong>
                    </div>
                  )}
                  <div className="tt-pop-sub">
                    ≈ {(hoveredHex[HEX_IDX.POP] ?? 0).toLocaleString("it-IT")} residenti · Clicca per aprire Comune
                  </div>
                </>
              )}
              {hoveredHex && hoveredHex[HEX_IDX.KIND] === 3 && (
                <>
                  <div className="tt-place">
                    <strong>{hoveredCtxReg}</strong>{" "}
                    <span className="tt-sll">(contesto fuori regione)</span>
                  </div>
                  <div className="tt-terrain">
                    {BIOME_NAMES[hoveredHex[HEX_IDX.BIOME]]} · {RELIEF_NAMES[hoveredHex[HEX_IDX.RELIEF]]} ·{" "}
                    {hoveredHex[HEX_IDX.ELEV]} m
                  </div>
                  {hoveredPark && (
                    <div className="tt-park">
                      🌲 {hoveredPark.shortName} ·{" "}
                      {hoveredPark.kind === "nazionale"
                        ? "Parco Nazionale"
                        : hoveredPark.kind === "interregionale"
                        ? "Parco Interregionale"
                        : "Parco Regionale"}{" "}
                      ({hoveredHex[HEX_IDX.PARK_SHARE] ?? 0}%)
                    </div>
                  )}
                </>
              )}
            </div>
          )}
      </div>
    );
  }
);
