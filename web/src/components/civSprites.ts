// Atlante procedurale 2D Civilization / ItaliaCiv:
// genera una sola volta texture tileabili world-space e sprite 2.5D ad alta definizione (160x160).
import { createWonderSprites } from "./civWonderSprites";

export interface CivSpriteSet {
  broadleaf: HTMLCanvasElement[];
  mixedForest: HTMLCanvasElement[];
  conifer: HTMLCanvasElement[];
  hill: HTMLCanvasElement[];
  hillTreesBroadleaf: HTMLCanvasElement[];
  hillTreesMixed: HTMLCanvasElement[];
  hillTreesConifer: HTMLCanvasElement[];
  mountain: HTMLCanvasElement[];
  peak: HTMLCanvasElement[];
  farmstead: HTMLCanvasElement[];
  meadow: HTMLCanvasElement[];
  shrubland: HTMLCanvasElement[];
  wetland: HTMLCanvasElement[];
  cozyHouseBrick: HTMLCanvasElement[];
  cozyHouseStone: HTMLCanvasElement[];
  cozyBush: HTMLCanvasElement[];
  landmarkBologna: HTMLCanvasElement;
  landmarkHistoric: HTMLCanvasElement[];
  landmarkBorgoPlain: HTMLCanvasElement[];
  landmarkBorgoStone: HTMLCanvasElement[];
  wonderArch: HTMLCanvasElement;
  wonders: Record<string, HTMLCanvasElement>;
}

export interface CivArtAtlas {
  farmlandCanvas: HTMLCanvasElement;
  meadowCanvas: HTMLCanvasElement;
  mottleCanvas: HTMLCanvasElement;
  seaCanvas: HTMLCanvasElement;
  sprites: CivSpriteSet;
}

function makeRng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  return [c, ctx];
}

// 1. Patchwork agricolo padano tileabile senza cuciture (512x512)
function buildFarmlandTexture(): HTMLCanvasElement {
  const size = 512;
  const [c, ctx] = makeCanvas(size, size);
  const rng = makeRng(4207);

  ctx.fillStyle = "#b8b062";
  ctx.fillRect(0, 0, size, size);

  const cols = 8;
  const rows = 8;
  const cw = size / cols;
  const ch = size / rows;

  const palette = [
    { fill: "#d8be60", line: "rgba(154, 126, 38, 0.34)" }, // grano dorato
    { fill: "#94ad4c", line: "rgba(68, 92, 32, 0.32)" },  // campi verdi
    { fill: "#a4bc58", line: "rgba(74, 100, 34, 0.30)" }, // pascolo chiaro
    { fill: "#94724a", line: "rgba(72, 50, 28, 0.36)" },  // terra arata
    { fill: "#ccb76a", line: "rgba(142, 118, 46, 0.30)" }, // stoppie paglierine
    { fill: "#b4c066", line: "rgba(86, 100, 42, 0.28)" }, // maggese oliva
  ];

  // Costruisci blocchi 1x1, 2x1 o 1x2 con modulo tileabile su 8x8
  const used = Array.from({ length: rows }, () => new Array(cols).fill(false));
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      if (used[r][col]) continue;
      let spanC = 1;
      let spanR = 1;
      const roll = rng();
      if (roll < 0.32 && col + 1 < cols && !used[r][col + 1]) {
        spanC = 2;
      } else if (roll < 0.56 && r + 1 < rows && !used[r + 1][col]) {
        spanR = 2;
      }
      for (let dr = 0; dr < spanR; dr++) {
        for (let dc = 0; dc < spanC; dc++) {
          used[r + dr][col + dc] = true;
        }
      }

      const x = col * cw;
      const y = r * ch;
      const pw = spanC * cw;
      const ph = spanR * ch;
      const tone = palette[Math.floor(rng() * palette.length)];

      // Leggero gradiente interno caldo per evitare effetto rettangolo piatto
      const pGrad = ctx.createLinearGradient(x, y, x + pw, y + ph);
      pGrad.addColorStop(0, tone.fill);
      pGrad.addColorStop(1, "rgba(42, 48, 22, 0.14)");
      ctx.fillStyle = tone.fill;
      ctx.fillRect(x, y, pw, ph);
      ctx.fillStyle = pGrad;
      ctx.fillRect(x, y, pw, ph);

      // Solchi paralleli leggermente variati per spaziatura
      ctx.strokeStyle = tone.line;
      ctx.lineWidth = 1.05;
      const horiz = (col + r + (rng() > 0.5 ? 1 : 0)) % 2 === 0;
      const step = 5.0 + rng() * 1.8;
      ctx.beginPath();
      if (horiz) {
        for (let ly = y + 3; ly < y + ph - 1; ly += step) {
          ctx.moveTo(x + 1, ly);
          ctx.lineTo(x + pw - 1, ly + (rng() - 0.5) * 0.8);
        }
      } else {
        for (let lx = x + 3; lx < x + pw - 1; lx += step) {
          ctx.moveTo(lx, y + 1);
          ctx.lineTo(lx + (rng() - 0.5) * 0.8, y + ph - 1);
        }
      }
      ctx.stroke();

      // Confine di parcella morbido
      ctx.strokeStyle = "rgba(64, 72, 34, 0.30)";
      ctx.lineWidth = 1.35;
      ctx.strokeRect(x + 0.5, y + 0.5, pw - 1, ph - 1);

      // Micro-filari di alberelli punteggiati lungo alcuni bordi
      if (rng() < 0.45) {
        const alongTop = rng() > 0.5;
        const count = Math.max(3, Math.floor((alongTop ? pw : ph) / 11));
        for (let t = 0; t < count; t++) {
          const tx = alongTop ? x + 5 + t * 11 : x + 0.5;
          const ty = alongTop ? y + 0.5 : y + 5 + t * 11;
          ctx.fillStyle = "rgba(32, 48, 18, 0.36)";
          ctx.beginPath();
          ctx.arc(tx + 1.2, ty + 1.2, 2.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "rgba(74, 108, 42, 0.72)";
          ctx.beginPath();
          ctx.arc(tx, ty, 2.0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  // Leggera grana pittorica calda per evitare effetto vettoriale piatto
  for (let i = 0; i < 420; i++) {
    const px = rng() * size;
    const py = rng() * size;
    const rad = 4 + rng() * 14;
    ctx.fillStyle =
      rng() > 0.5 ? "rgba(255, 248, 210, 0.06)" : "rgba(46, 54, 24, 0.06)";
    for (const ox of [0, -size, size]) {
      for (const oy of [0, -size, size]) {
        ctx.beginPath();
        ctx.arc(px + ox, py + oy, rad, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  return c;
}

// 2. Texture acquerello chiazzata per terreno (256x256 tileabile)
function buildMottleTexture(): HTMLCanvasElement {
  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  const rng = makeRng(8813);

  for (let i = 0; i < 240; i++) {
    const px = rng() * size;
    const py = rng() * size;
    const rad = 5 + rng() * 18;
    const light = rng() > 0.48;
    const a = 0.045 + rng() * 0.075;
    ctx.fillStyle = light
      ? `rgba(248, 244, 214, ${a.toFixed(3)})`
      : `rgba(24, 34, 18, ${a.toFixed(3)})`;
    for (const ox of [0, -size, size]) {
      for (const oy of [0, -size, size]) {
        if (
          px + ox + rad < 0 ||
          px + ox - rad > size ||
          py + oy + rad < 0 ||
          py + oy - rad > size
        ) {
          continue;
        }
        ctx.beginPath();
        ctx.arc(px + ox, py + oy, rad, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Stipple fine carta strategica
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle =
      rng() > 0.5 ? "rgba(255,255,255,0.035)" : "rgba(0,0,0,0.045)";
    ctx.fillRect(rng() * size, rng() * size, 1.4, 1.4);
  }
  return c;
}

// 2b. Texture prateria pittorica stile Carcassonne tileabile senza cuciture (384x384)
function buildMeadowTexture(): HTMLCanvasElement {
  const size = 384;
  const [c, ctx] = makeCanvas(size, size);
  const rng = makeRng(6143);

  // Verde prateria caldo soleggiato alla Carcassonne
  ctx.fillStyle = "#95b450";
  ctx.fillRect(0, 0, size, size);

  // Ampie pennellate acquerello morbide wrappate ai bordi
  const washes: { n: number; col: string; minR: number; maxR: number }[] = [
    { n: 54, col: "rgba(184, 212, 102, 0.26)", minR: 22, maxR: 52 },
    { n: 48, col: "rgba(96, 134, 46, 0.24)", minR: 20, maxR: 48 },
    { n: 32, col: "rgba(212, 226, 134, 0.14)", minR: 18, maxR: 42 },
  ];
  for (const w of washes) {
    for (let i = 0; i < w.n; i++) {
      const px = rng() * size;
      const py = rng() * size;
      const rad = w.minR + rng() * (w.maxR - w.minR);
      const sx = 0.85 + rng() * 0.6;
      const sy = 0.65 + rng() * 0.45;
      for (const ox of [0, -size, size]) {
        for (const oy of [0, -size, size]) {
          const cx = px + ox;
          const cy = py + oy;
          if (
            cx + rad * sx < 0 ||
            cx - rad * sx > size ||
            cy + rad * sy < 0 ||
            cy - rad * sy > size
          ) {
            continue;
          }
          const grad = ctx.createRadialGradient(cx, cy, rad * 0.12, cx, cy, rad);
          grad.addColorStop(0, w.col);
          grad.addColorStop(1, "rgba(149, 180, 80, 0)");
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.ellipse(cx, cy, rad * sx, rad * sy, (rng() - 0.5) * 0.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  // Onde erbose pastello delicatissime che legano la campagna senza cuciture
  ctx.lineCap = "round";
  for (let i = 0; i < 65; i++) {
    const px = rng() * size;
    const py = rng() * size;
    const len = 18 + rng() * 26;
    const sag = (rng() - 0.5) * 6;
    ctx.strokeStyle =
      i % 2 === 0 ? "rgba(214, 232, 138, 0.13)" : "rgba(82, 118, 38, 0.12)";
    ctx.lineWidth = 2.2 + rng() * 2.0;
    for (const ox of [0, -size, size]) {
      for (const oy of [0, -size, size]) {
        const sx = px + ox;
        const sy = py + oy;
        if (sx + len < 0 || sx - len > size || sy + 12 < 0 || sy - 12 > size) {
          continue;
        }
        ctx.beginPath();
        ctx.moveTo(sx - len * 0.5, sy);
        ctx.quadraticCurveTo(sx, sy + sag, sx + len * 0.5, sy - sag * 0.4);
        ctx.stroke();
      }
    }
  }

  // Fine grana pittorica calda
  for (let i = 0; i < 520; i++) {
    const px = rng() * size;
    const py = rng() * size;
    const rad = 1.6 + rng() * 3.8;
    ctx.fillStyle =
      rng() > 0.5 ? "rgba(248, 244, 210, 0.05)" : "rgba(42, 60, 22, 0.05)";
    ctx.beginPath();
    ctx.arc(px, py, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  return c;
}

// 3. Texture onde sottili sul mare (256x256 tileabile)
function buildSeaTexture(): HTMLCanvasElement {
  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  const rng = makeRng(3319);

  // Macchie morbide di profondità marina
  for (let i = 0; i < 70; i++) {
    const px = rng() * size;
    const py = rng() * size;
    const rad = 12 + rng() * 24;
    ctx.fillStyle =
      rng() > 0.5 ? "rgba(86, 152, 206, 0.07)" : "rgba(12, 34, 58, 0.08)";
    for (const ox of [0, -size, size]) {
      for (const oy of [0, -size, size]) {
        ctx.beginPath();
        ctx.arc(px + ox, py + oy, rad, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Increspature/onde fluide doppie stile carta nautica
  ctx.lineCap = "round";
  for (let i = 0; i < 34; i++) {
    const wx = rng() * size;
    const wy = rng() * size;
    const wlen = 12 + rng() * 14;
    for (const ox of [0, -size, size]) {
      ctx.strokeStyle = "rgba(198, 232, 255, 0.24)";
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.moveTo(wx + ox - wlen * 0.5, wy);
      ctx.quadraticCurveTo(wx + ox - wlen * 0.18, wy - 2.6, wx + ox + wlen * 0.14, wy - 0.3);
      ctx.quadraticCurveTo(wx + ox + wlen * 0.34, wy + 1.2, wx + ox + wlen * 0.5, wy - 0.6);
      ctx.stroke();

      ctx.strokeStyle = "rgba(232, 248, 255, 0.14)";
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(wx + ox - wlen * 0.25, wy + 3.2);
      ctx.quadraticCurveTo(wx + ox + wlen * 0.08, wy + 1.8, wx + ox + wlen * 0.38, wy + 3.4);
      ctx.stroke();
    }
  }
  return c;
}

// Helper: disegna un albero latifoglia stile illustrato a mano (Carcassonne / europeo)
function drawBroadleafTree(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  tone: "bright" | "deep" | "autumn",
  variant = 0
) {
  const v = Math.abs(variant) % 3;

  // Ombra ellittica morbida a terra verso SE
  ctx.fillStyle = "rgba(16, 30, 14, 0.34)";
  ctx.beginPath();
  ctx.ellipse(x + r * 0.28, y + r * 0.72, r * 0.88, r * 0.35, 0.12, 0, Math.PI * 2);
  ctx.fill();

  // Tronco affusolato con leggero allargamento alle radici e piccola biforcazione a Y
  const barkGrad = ctx.createLinearGradient(x - r * 0.16, y, x + r * 0.16, y);
  barkGrad.addColorStop(0, "#6e4e30");
  barkGrad.addColorStop(1, "#3d2816");
  ctx.fillStyle = barkGrad;
  ctx.strokeStyle = "#28190d";
  ctx.lineWidth = Math.max(0.75, r * 0.06);
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(x - r * 0.17, y + r * 0.74);
  ctx.quadraticCurveTo(x - r * 0.11, y + r * 0.40, x - r * 0.09, y + r * 0.04);
  ctx.lineTo(x + r * 0.09, y + r * 0.04);
  ctx.quadraticCurveTo(x + r * 0.11, y + r * 0.40, x + r * 0.17, y + r * 0.74);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Rametto diagonale sotto la chioma
  ctx.strokeStyle = "#3d2816";
  ctx.lineWidth = Math.max(0.9, r * 0.09);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x, y + r * 0.20);
  ctx.lineTo(v === 1 ? x - r * 0.22 : x + r * 0.22, y + r * 0.01);
  ctx.stroke();

  // Palette botanica emiliano-appenninica [ink, shadow, mid, lit, highlight]
  const [ink, shadow, mid, lit, highlight] =
    tone === "autumn"
      ? ["#363d14", "#5c6620", "#8a9432", "#b5b848", "#dde084"]
      : tone === "bright"
      ? ["#243e16", "#3a6822", "#609934", "#88be48", "#c8e682"]
      : ["#1a3012", "#284c1b", "#417329", "#62973b", "#9ac964"];

  // 3 sagome organiche a 6 lobi (quercia ampia, faggio alto, castagno asimmetrico)
  const templates: [number, number, number][][] = [
    // 0: Quercia ampia
    [
      [-0.44, -0.06, 0.46],
      [0.44, -0.04, 0.44],
      [-0.30, -0.38, 0.50],
      [0.28, -0.34, 0.48],
      [0.02, -0.58, 0.50],
      [0.00, -0.14, 0.52],
    ],
    // 1: Faggio arrotondato
    [
      [-0.36, -0.06, 0.44],
      [0.36, -0.08, 0.42],
      [-0.24, -0.44, 0.48],
      [0.24, -0.42, 0.46],
      [0.00, -0.68, 0.44],
      [0.02, -0.18, 0.50],
    ],
    // 2: Castagno asimmetrico
    [
      [-0.46, -0.12, 0.46],
      [0.40, -0.02, 0.45],
      [-0.20, -0.48, 0.50],
      [0.30, -0.36, 0.44],
      [-0.02, -0.60, 0.46],
      [0.04, -0.14, 0.50],
    ],
  ];
  const puffs = templates[v];
  const outlinePad = Math.max(0.95, r * 0.085);

  // Pass A: contorno esterno continuo in inchiostro scuro
  ctx.fillStyle = ink;
  for (const [ox, oy, pr] of puffs) {
    ctx.beginPath();
    ctx.arc(x + ox * r, y + oy * r, pr * r + outlinePad, 0, Math.PI * 2);
    ctx.fill();
  }

  // Pass B: massa base in ombra
  ctx.fillStyle = shadow;
  for (const [ox, oy, pr] of puffs) {
    ctx.beginPath();
    ctx.arc(x + ox * r, y + oy * r, pr * r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Pass C: volume medio spostato leggermente a NO + tasche d'ombra SE
  ctx.fillStyle = mid;
  for (const [ox, oy, pr] of puffs) {
    ctx.beginPath();
    ctx.arc(
      x + (ox - 0.04) * r,
      y + (oy - 0.06) * r,
      pr * 0.90 * r,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }

  ctx.strokeStyle = "rgba(18, 36, 12, 0.22)";
  ctx.lineWidth = Math.max(0.8, r * 0.07);
  ctx.lineCap = "round";
  const crevices: [number, number, number][] = [
    [-0.12, -0.12, 0.24],
    [0.18, -0.14, 0.22],
    [0.04, -0.34, 0.20],
  ];
  for (const [cxOff, cyOff, cr] of crevices) {
    ctx.beginPath();
    ctx.arc(x + cxOff * r, y + cyOff * r, cr * r, 0.15, Math.PI * 0.85);
    ctx.stroke();
  }

  // Pass D: ciuffi illuminati a NO e punte fogliari brillanti
  const litIndices = [0, 2, 4, 5];
  ctx.fillStyle = lit;
  for (let i = 0; i < litIndices.length; i++) {
    const [ox, oy, pr] = puffs[litIndices[i]];
    const scale = i === 3 ? 0.56 : 0.64;
    ctx.beginPath();
    ctx.arc(
      x + (ox - 0.14) * r,
      y + (oy - 0.16) * r,
      pr * scale * r,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }

  ctx.save();
  ctx.globalAlpha = 0.72;
  ctx.fillStyle = highlight;
  const highlights: [number, number, number][] = [
    [puffs[2][0] - 0.18, puffs[2][1] - 0.22, 0.14],
    [puffs[4][0] - 0.14, puffs[4][1] - 0.20, 0.13],
    [puffs[0][0] - 0.16, puffs[0][1] - 0.16, 0.11],
  ];
  for (const [hx, hy, hr] of highlights) {
    ctx.beginPath();
    ctx.arc(x + hx * r, y + hy * r, hr * r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// Helper: disegna una conifera alpina a palchi ricurvi smerlati (abete/peccio)
function drawConiferTree(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  variant = 0
) {
  const v = Math.abs(variant);
  const lean = (v % 3) - 1; // -1, 0, +1 leggera inclinazione organica
  const widthMul = v % 3 === 1 ? 1.06 : v % 3 === 2 ? 0.94 : 1.0;

  // Ombra ellittica a terra verso SE
  ctx.fillStyle = "rgba(12, 24, 16, 0.34)";
  ctx.beginPath();
  ctx.ellipse(x + r * 0.24, y + r * 0.66, r * 0.72, r * 0.28, 0.1, 0, Math.PI * 2);
  ctx.fill();

  // Tronco affusolato scuro
  const trunkGrad = ctx.createLinearGradient(x - r * 0.12, y, x + r * 0.12, y);
  trunkGrad.addColorStop(0, "#4d3520");
  trunkGrad.addColorStop(1, "#2b1c10");
  ctx.fillStyle = trunkGrad;
  ctx.strokeStyle = "#1c120a";
  ctx.lineWidth = Math.max(0.7, r * 0.055);
  ctx.beginPath();
  ctx.moveTo(x - r * 0.13, y + r * 0.66);
  ctx.lineTo(x - r * 0.08, y + r * 0.18);
  ctx.lineTo(x + r * 0.08, y + r * 0.18);
  ctx.lineTo(x + r * 0.13, y + r * 0.66);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  const [ink, shade, mid, lit, tip] =
    v % 2 === 0
      ? ["#12261a", "#1b402a", "#2b5c3b", "#447e4e", "#76b26f"] // Abete rosso
      : ["#11241c", "#183a2c", "#24533c", "#3b7350", "#6ca878"]; // Abete bianco

  // 4 palchi sovrapposti dal basso verso la cima
  const tiers: [number, number, number][] = [
    [y + r * 0.30, r * 0.88 * widthMul, r * 0.66],
    [y - r * 0.04, r * 0.73 * widthMul, r * 0.64],
    [y - r * 0.37, r * 0.57 * widthMul, r * 0.62],
    [y - r * 0.68, r * 0.40 * widthMul, r * 0.66],
  ];

  ctx.lineWidth = Math.max(0.8, r * 0.065);
  ctx.lineJoin = "round";

  for (let ti = 0; ti < tiers.length; ti++) {
    const [baseY, halfW, h] = tiers[ti];
    const apexX = x + lean * r * (0.015 * (ti + 1));
    const topY = baseY - h;
    const lx = x - halfW;
    const rx = x + halfW;
    const dipOuter = r * 0.09;
    const dipInner = r * 0.13;

    // Punti lungo l'orlo inferiore smerlato (4 ciuffi pendenti)
    const p0x = lx;
    const p1x = lx + halfW * 0.5;
    const p2x = x;
    const p3x = x + halfW * 0.5;
    const p4x = rx;

    const grad = ctx.createLinearGradient(lx, topY, rx, baseY + dipInner);
    grad.addColorStop(0, mid);
    grad.addColorStop(1, shade);

    ctx.fillStyle = grad;
    ctx.strokeStyle = ink;
    ctx.beginPath();
    ctx.moveTo(apexX, topY);
    // Fianco sinistro leggermente concavo
    ctx.quadraticCurveTo(x - halfW * 0.42, topY + h * 0.56, p0x, baseY);
    // 4 archetti smerlati lungo il bordo inferiore
    ctx.quadraticCurveTo((p0x + p1x) * 0.5, baseY + dipOuter, p1x, baseY + r * 0.02);
    ctx.quadraticCurveTo((p1x + p2x) * 0.5, baseY + dipInner, p2x, baseY + r * 0.04);
    ctx.quadraticCurveTo((p2x + p3x) * 0.5, baseY + dipInner, p3x, baseY + r * 0.02);
    ctx.quadraticCurveTo((p3x + p4x) * 0.5, baseY + dipOuter, p4x, baseY);
    // Fianco destro leggermente concavo
    ctx.quadraticCurveTo(x + halfW * 0.42, topY + h * 0.56, apexX, topY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Metà sinistra illuminata da NO
    ctx.fillStyle = lit;
    ctx.beginPath();
    ctx.moveTo(apexX, topY + r * 0.02);
    ctx.quadraticCurveTo(x - halfW * 0.40, topY + h * 0.55, p0x + r * 0.02, baseY - r * 0.01);
    ctx.quadraticCurveTo((p0x + p1x) * 0.5, baseY + dipOuter * 0.85, p1x, baseY + r * 0.01);
    ctx.quadraticCurveTo((p1x + p2x) * 0.5, baseY + dipInner * 0.85, p2x, baseY + r * 0.02);
    ctx.quadraticCurveTo(x - halfW * 0.05, topY + h * 0.52, apexX, topY + r * 0.02);
    ctx.closePath();
    ctx.fill();

    // Riflessi chiari sugli aghi sul lato NO
    ctx.save();
    ctx.strokeStyle = tip;
    ctx.lineWidth = Math.max(0.7, r * 0.055);
    ctx.lineCap = "round";
    ctx.globalAlpha = 0.75;
    ctx.beginPath();
    ctx.moveTo(apexX - halfW * 0.14, topY + h * 0.30);
    ctx.lineTo(x - halfW * 0.54, baseY - h * 0.22);
    ctx.stroke();
    ctx.restore();
  }
}

function buildForestSprite(
  seed: number,
  mode: "broadleaf" | "mixed" | "conifer"
): HTMLCanvasElement {
  const S = 160;
  const [c, ctx] = makeCanvas(S, S);
  const rng = makeRng(seed);

  // Letto d'ombra muschioso sul sottobosco per raggruppare il bosco in modo organico
  ctx.save();
  ctx.translate(80, 88);
  ctx.scale(1.25, 1.0);
  const floorGrad = ctx.createRadialGradient(0, 0, 8, 0, 0, 42);
  floorGrad.addColorStop(0, "rgba(24, 46, 16, 0.28)");
  floorGrad.addColorStop(0.65, "rgba(24, 46, 16, 0.14)");
  floorGrad.addColorStop(1, "rgba(24, 46, 16, 0)");
  ctx.fillStyle = floorGrad;
  ctx.beginPath();
  ctx.arc(0, 0, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Piccoli cespugli/sottobosco punteggiati sul fondo
  for (let u = 0; u < 6; u++) {
    const uAng = rng() * Math.PI * 2;
    const uDist = 14 + rng() * 28;
    ctx.fillStyle = u % 2 === 0 ? "rgba(59, 101, 36, 0.35)" : "rgba(78, 124, 46, 0.35)";
    ctx.beginPath();
    ctx.arc(
      80 + Math.cos(uAng) * uDist,
      88 + Math.sin(uAng) * uDist * 0.78,
      2.6 + rng() * 2.2,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }

  const pts: { x: number; y: number; r: number; idx: number }[] = [];
  const heroCount = 3;
  const ringCount = mode === "conifer" ? 7 : 6;

  // 3 alberi principali al centro
  for (let i = 0; i < heroCount; i++) {
    const ang = (i / heroCount) * Math.PI * 2 + rng() * 0.9;
    const dist = 4 + rng() * 14;
    pts.push({
      x: 80 + Math.cos(ang) * dist,
      y: 86 + Math.sin(ang) * dist * 0.78,
      r:
        mode === "conifer"
          ? 12.5 + rng() * 2.7
          : 13.5 + rng() * 2.7,
      idx: i,
    });
  }

  // 6-7 alberi di contorno / sottobosco distribuiti in gruppo organico
  for (let i = 0; i < ringCount; i++) {
    const ang = (i / ringCount) * Math.PI * 2 + (rng() - 0.5) * 0.6;
    const dist = 22 + rng() * 22;
    pts.push({
      x: 80 + Math.cos(ang) * dist,
      y: 86 + Math.sin(ang) * dist * 0.78,
      r: 9.8 + rng() * 3.7,
      idx: heroCount + i,
    });
  }

  pts.sort((a, b) => a.y - b.y);

  for (const p of pts) {
    const variant = p.idx + seed;
    if (mode === "conifer" || (mode === "mixed" && rng() < 0.38)) {
      drawConiferTree(ctx, p.x, p.y, p.r, variant);
    } else {
      const rTone = rng();
      const tone =
        rTone < 0.12 ? "autumn" : rTone < 0.60 ? "bright" : "deep";
      drawBroadleafTree(ctx, p.x, p.y, p.r, tone, variant);
    }
  }
  return c;
}

// Helper: collina arrotondata hand-inked stile Civ con cresta morbida a S
function drawHillMound(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  hw: number,
  h: number
) {
  // Ombra morbida sotto/SE fredda
  ctx.fillStyle = "rgba(18, 28, 36, 0.30)";
  ctx.beginPath();
  ctx.ellipse(cx + hw * 0.16, baseY + h * 0.06, hw * 0.96, h * 0.22, 0.04, 0, Math.PI * 2);
  ctx.fill();

  const ridgeTopX = cx - hw * 0.05;
  const ridgeMidX = cx + hw * 0.08;
  const ridgeMidY = baseY - h * 0.48;
  const ridgeBaseX = cx - hw * 0.04;

  // Lato sinistro illuminato caldo NO
  const gLeft = ctx.createLinearGradient(cx - hw, baseY - h, ridgeMidX, baseY);
  gLeft.addColorStop(0, "#9fb874");
  gLeft.addColorStop(1, "#6e874c");
  ctx.fillStyle = gLeft;
  ctx.beginPath();
  ctx.moveTo(cx - hw, baseY);
  ctx.quadraticCurveTo(cx - hw * 0.42, baseY - h * 1.08, ridgeTopX, baseY - h);
  ctx.quadraticCurveTo(ridgeMidX, ridgeMidY, ridgeBaseX, baseY + h * 0.04);
  ctx.quadraticCurveTo(cx - hw * 0.5, baseY + h * 0.06, cx - hw, baseY);
  ctx.closePath();
  ctx.fill();

  // Lato destro in ombra SE con tono ardesia
  const gRight = ctx.createLinearGradient(ridgeTopX, baseY - h, cx + hw, baseY);
  gRight.addColorStop(0, "#4a5f42");
  gRight.addColorStop(1, "#2b3b2c");
  ctx.fillStyle = gRight;
  ctx.beginPath();
  ctx.moveTo(ridgeTopX, baseY - h);
  ctx.quadraticCurveTo(cx + hw * 0.42, baseY - h * 1.04, cx + hw, baseY);
  ctx.quadraticCurveTo(cx + hw * 0.48, baseY + h * 0.05, ridgeBaseX, baseY + h * 0.04);
  ctx.quadraticCurveTo(ridgeMidX, ridgeMidY, ridgeTopX, baseY - h);
  ctx.closePath();
  ctx.fill();

  // Luce radente dorata lungo il versante illuminato NO
  ctx.strokeStyle = "rgba(232, 240, 184, 0.44)";
  ctx.lineWidth = 1.45;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx - hw * 0.80, baseY - h * 0.16);
  ctx.quadraticCurveTo(cx - hw * 0.38, baseY - h * 0.98, ridgeTopX - 1.2, baseY - h + 1.0);
  ctx.stroke();

  // Sottile contorno inchiostrato morbido lungo il profilo superiore
  ctx.strokeStyle = "rgba(42, 54, 30, 0.55)";
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(cx - hw, baseY);
  ctx.quadraticCurveTo(cx - hw * 0.42, baseY - h * 1.08, ridgeTopX, baseY - h);
  ctx.quadraticCurveTo(cx + hw * 0.42, baseY - h * 1.04, cx + hw, baseY);
  ctx.stroke();
}

function buildHillSprite(seed: number): HTMLCanvasElement {
  const S = 160;
  const [c, ctx] = makeCanvas(S, S);
  const rng = makeRng(seed);

  drawHillMound(ctx, 56 + rng() * 10, 82, 34, 24);
  drawHillMound(ctx, 102 - rng() * 8, 92, 32, 22);
  drawHillMound(ctx, 78, 108, 42, 28);
  return c;
}

// Alberelli separati per i soli esagoni boschivi collinari (sovrapposti alle colline spoglie)
function buildHillTreesSprite(
  seed: number,
  mode: "broadleaf" | "mixed" | "conifer"
): HTMLCanvasElement {
  const S = 160;
  const [c, ctx] = makeCanvas(S, S);
  const rng = makeRng(seed);

  // Leggero letto d'ombra traslucido dietro i tre mini-boschetti collinari
  const groveCenters: [number, number][] = [
    [60, 75],
    [103, 85],
    [80, 97],
  ];
  for (const [gx, gy] of groveCenters) {
    ctx.fillStyle = "rgba(20, 38, 16, 0.16)";
    ctx.beginPath();
    ctx.ellipse(gx, gy + 3, 18, 9, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const anchors: [number, number][] =
    mode === "broadleaf"
      ? [
          [48, 72],
          [60, 76],
          [71, 74],
          [98, 82],
          [109, 86],
          [75, 94],
          [88, 97],
        ]
      : [
          [48, 72],
          [60, 76],
          [71, 74],
          [98, 82],
          [109, 86],
          [75, 94],
          [88, 97],
          [61, 98],
        ];

  const items = anchors
    .map(([ax, ay], idx) => ({
      x: ax + (rng() - 0.5) * 5.5,
      y: ay + (rng() - 0.5) * 4,
      r: 7.4 + rng() * 3.0,
      idx,
    }))
    .sort((a, b) => a.y - b.y);

  for (const p of items) {
    const variant = p.idx + seed;
    if (mode === "conifer" || (mode === "mixed" && rng() < 0.38)) {
      drawConiferTree(ctx, p.x, p.y, p.r, variant);
    } else {
      const rTone = rng();
      const tone =
        rTone < 0.12 ? "autumn" : rTone < 0.60 ? "bright" : "deep";
      drawBroadleafTree(ctx, p.x, p.y, p.r, tone, variant);
    }
  }
  return c;
}

// Helper: picco montuoso sfaccettato hand-inked 2.5D con spalla laterale e cappuccio nevoso
function drawMountainPeak(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  hw: number,
  h: number,
  snowy: boolean
) {
  // Ombra proiettata morbida blu-ardesia verso SE
  ctx.fillStyle = "rgba(18, 28, 42, 0.34)";
  ctx.beginPath();
  ctx.moveTo(cx, baseY - h);
  ctx.lineTo(cx + hw * 1.32, baseY + h * 0.08);
  ctx.lineTo(cx + hw * 0.36, baseY + h * 0.15);
  ctx.closePath();
  ctx.fill();

  const ridgeX = cx - hw * 0.07;
  const midY = baseY - h * 0.38;
  const shoulderX = cx - hw * 0.56;
  const shoulderY = baseY - h * 0.44;

  // Faccia illuminata NO caldo-pietra (con spalla secondaria)
  const gNW = ctx.createLinearGradient(cx - hw, baseY, cx, baseY - h);
  gNW.addColorStop(0, "#9c9684");
  gNW.addColorStop(1, "#bcb5a2");
  ctx.fillStyle = gNW;
  ctx.beginPath();
  ctx.moveTo(cx, baseY - h);
  ctx.lineTo(shoulderX, shoulderY);
  ctx.lineTo(cx - hw, baseY);
  ctx.lineTo(cx - hw * 0.24, baseY + h * 0.06);
  ctx.lineTo(ridgeX, midY);
  ctx.closePath();
  ctx.fill();

  // Sotto-faccia centrale intermedia
  ctx.fillStyle = "#8c8879";
  ctx.beginPath();
  ctx.moveTo(cx, baseY - h);
  ctx.lineTo(ridgeX, midY);
  ctx.lineTo(cx - hw * 0.24, baseY + h * 0.06);
  ctx.lineTo(cx + hw * 0.18, baseY + h * 0.08);
  ctx.closePath();
  ctx.fill();

  // Faccia in ombra SE virata su ardesia fredda
  const gSE = ctx.createLinearGradient(cx, baseY - h, cx + hw, baseY);
  gSE.addColorStop(0, "#4e5862");
  gSE.addColorStop(1, "#303842");
  ctx.fillStyle = gSE;
  ctx.beginPath();
  ctx.moveTo(cx, baseY - h);
  ctx.lineTo(ridgeX, midY);
  ctx.lineTo(cx + hw * 0.18, baseY + h * 0.08);
  ctx.lineTo(cx + hw, baseY);
  ctx.closePath();
  ctx.fill();

  // Venature rocciose sottili sui versanti
  ctx.strokeStyle = "rgba(38, 36, 32, 0.28)";
  ctx.lineWidth = 0.9;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(shoulderX, shoulderY);
  ctx.lineTo(cx - hw * 0.34, baseY - h * 0.18);
  ctx.moveTo(cx + hw * 0.24, baseY - h * 0.56);
  ctx.lineTo(cx + hw * 0.52, baseY - h * 0.22);
  ctx.stroke();

  // Cappuccio di neve frastagliato per le Vette (relief === 3)
  if (snowy) {
    ctx.fillStyle = "#f4f8fc";
    ctx.beginPath();
    ctx.moveTo(cx, baseY - h);
    ctx.lineTo(cx - hw * 0.42, baseY - h * 0.54);
    ctx.lineTo(cx - hw * 0.27, baseY - h * 0.48);
    ctx.lineTo(cx - hw * 0.16, baseY - h * 0.56);
    ctx.lineTo(ridgeX, baseY - h * 0.47);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#b2c7de";
    ctx.beginPath();
    ctx.moveTo(cx, baseY - h);
    ctx.lineTo(ridgeX, baseY - h * 0.47);
    ctx.lineTo(cx + hw * 0.10, baseY - h * 0.53);
    ctx.lineTo(cx + hw * 0.21, baseY - h * 0.45);
    ctx.lineTo(cx + hw * 0.38, baseY - h * 0.56);
    ctx.closePath();
    ctx.fill();
  }

  // Contorno inchiostrato selettivo + cresta illuminata
  ctx.strokeStyle = "#2e2a24";
  ctx.lineWidth = 1.2;
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(cx - hw, baseY);
  ctx.lineTo(shoulderX, shoulderY);
  ctx.lineTo(cx, baseY - h);
  ctx.lineTo(cx + hw, baseY);
  ctx.stroke();

  ctx.strokeStyle = snowy ? "rgba(255, 255, 255, 0.68)" : "rgba(232, 224, 202, 0.50)";
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  ctx.moveTo(cx, baseY - h + 0.8);
  ctx.lineTo(ridgeX, midY);
  ctx.lineTo(cx + hw * 0.14, baseY + h * 0.06);
  ctx.stroke();
}

function buildMountainSprite(seed: number, snowy: boolean): HTMLCanvasElement {
  const S = 160;
  const [c, ctx] = makeCanvas(S, S);
  const rng = makeRng(seed);

  drawMountainPeak(ctx, 50, 102, 26, 46, snowy && rng() > 0.4);
  drawMountainPeak(ctx, 112, 106, 25, 42, false);
  drawMountainPeak(ctx, 80, 114, 38, snowy ? 74 : 64, snowy);

  // Piccole conifere scure alla base del massiccio
  const baseTrees: [number, number][] = [
    [36, 112],
    [48, 116],
    [110, 115],
    [122, 112],
    [66, 118],
    [96, 118],
  ];
  for (const [tx, ty] of baseTrees) {
    drawConiferTree(ctx, tx + (rng() - 0.5) * 6, ty + (rng() - 0.5) * 4, 8.2);
  }
  return c;
}

// Cascina e corte emiliana hand-inked: casale in ocra/cotto con tetto in coppi, barchessa porticata, rotoballe e cipresso/latifoglia
function buildFarmsteadSprite(seed: number): HTMLCanvasElement {
  const S = 160;
  const [c, ctx] = makeCanvas(S, S);
  const flip = seed % 2 === 1;
  const ink = "#4b3120";
  ctx.save();
  if (flip) {
    ctx.translate(S, 0);
    ctx.scale(-1, 1);
  }

  // Aia sabbiosa calda + ombra morbida verso SE
  const aiaGrad = ctx.createRadialGradient(78, 92, 6, 78, 92, 34);
  aiaGrad.addColorStop(0, "rgba(218, 194, 144, 0.72)");
  aiaGrad.addColorStop(0.75, "rgba(196, 170, 120, 0.34)");
  aiaGrad.addColorStop(1, "rgba(186, 160, 110, 0)");
  ctx.fillStyle = aiaGrad;
  ctx.beginPath();
  ctx.ellipse(78, 93, 34, 15, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "rgba(26, 30, 18, 0.28)";
  ctx.beginPath();
  ctx.ellipse(82, 95, 29, 11.5, 0.08, 0, Math.PI * 2);
  ctx.fill();

  // Barchessa / stalla porticata adiacente a sinistra
  const bx = 56;
  const by = 92;
  ctx.fillStyle = "#d99d6a";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.15;
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(bx - 12, by);
  ctx.lineTo(bx + 10, by + 3);
  ctx.lineTo(bx + 10, by - 9);
  ctx.lineTo(bx - 12, by - 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Archetti del portico della barchessa
  ctx.fillStyle = "#3f2618";
  for (let a = 0; a < 2; a++) {
    const ax = bx - 7 + a * 8.5;
    const ay = by + a * 1.1;
    ctx.beginPath();
    ctx.moveTo(ax - 2.6, ay);
    ctx.lineTo(ax - 2.6, ay - 5.2);
    ctx.arc(ax, ay - 5.2, 2.6, Math.PI, 0);
    ctx.lineTo(ax + 2.6, ay);
    ctx.closePath();
    ctx.fill();
  }

  // Tetto in coppi della barchessa
  ctx.fillStyle = "#b84524";
  ctx.beginPath();
  ctx.moveTo(bx - 14, by - 11.5);
  ctx.lineTo(bx - 10, by - 17.5);
  ctx.lineTo(bx + 12, by - 14.5);
  ctx.lineTo(bx + 11, by - 8.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Casale padronale emiliano a 2 piani (a destra della corte)
  const cx = 82;
  const cy = 91;
  // Parete frontale chiara intonaco ocra-crema
  ctx.fillStyle = "#e8c796";
  ctx.beginPath();
  ctx.moveTo(cx - 12, cy + 2);
  ctx.lineTo(cx + 4, cy + 6);
  ctx.lineTo(cx + 4, cy - 13);
  ctx.lineTo(cx - 12, cy - 17);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Fianco destro in mattone cotto in ombra
  ctx.fillStyle = "#b86b46";
  ctx.beginPath();
  ctx.moveTo(cx + 4, cy + 6);
  ctx.lineTo(cx + 18, cy);
  ctx.lineTo(cx + 18, cy - 18);
  ctx.lineTo(cx + 11, cy - 24);
  ctx.lineTo(cx + 4, cy - 13);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Tetto a due falde in coppi rossi
  ctx.fillStyle = "#cc5530";
  ctx.beginPath();
  ctx.moveTo(cx - 14, cy - 16.5);
  ctx.lineTo(cx - 6, cy - 25.5);
  ctx.lineTo(cx + 11, cy - 24.5);
  ctx.lineTo(cx + 4.5, cy - 12.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#8f3118";
  ctx.beginPath();
  ctx.moveTo(cx + 4.5, cy - 12.5);
  ctx.lineTo(cx + 11, cy - 24.5);
  ctx.lineTo(cx + 19.5, cy - 17.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Comignolo in cotto
  ctx.fillStyle = "#e8c796";
  ctx.fillRect(cx - 4, cy - 29.5, 3.4, 5.2);
  ctx.strokeRect(cx - 4, cy - 29.5, 3.4, 5.2);

  // Porticina ad arco + finestrelle scure
  ctx.fillStyle = "#4d2c1a";
  ctx.beginPath();
  ctx.moveTo(cx - 6.5, cy + 3.5);
  ctx.lineTo(cx - 6.5, cy - 2.2);
  ctx.arc(cx - 4.3, cy - 2.2, 2.2, Math.PI, 0);
  ctx.lineTo(cx - 2.1, cy + 4.5);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(cx - 8.5, cy - 11.5, 2.8, 3.2);
  ctx.fillRect(cx - 2.2, cy - 10.2, 2.8, 3.2);
  ctx.fillRect(cx + 9.2, cy - 12.0, 2.6, 3.2);

  ctx.restore();

  // Rotoballa di fieno sull'aia + albero emiliano/cipresso a lato
  drawMiniHayBale(ctx, flip ? 94 : 64, 98, 0.84);
  if (flip) {
    drawCypress(ctx, 48, 92, 24);
  } else {
    drawBroadleafTree(ctx, 112, 87, 11.0, "bright", 1);
  }
  return c;
}

// Helper: piccolo cespuglio arrotondato da siepe / prateria stile Carcassonne
function drawMiniHedgerowBush(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  s: number,
  tone: "fresh" | "olive"
) {
  const [ink, shade, mid, lit, sun] =
    tone === "fresh"
      ? ["#264216", "#3b6822", "#5d9433", "#84bc48", "#c2e280"]
      : ["#243816", "#395624", "#557834", "#769a46", "#adc672"];

  // Ombra morbida verso SE
  ctx.fillStyle = "rgba(18, 32, 14, 0.26)";
  ctx.beginPath();
  ctx.ellipse(x + 1.8 * s, y + 3.2 * s, 9.2 * s, 3.8 * s, 0.1, 0, Math.PI * 2);
  ctx.fill();

  const puffs: [number, number, number][] = [
    [-4.8, 0.8, 4.3],
    [4.6, 0.9, 4.1],
    [-1.4, -2.1, 4.8],
    [2.6, -1.6, 4.4],
  ];
  const pad = Math.max(0.8, 0.85 * s);

  // Contorno esterno continuo in inchiostro
  ctx.fillStyle = ink;
  for (const [ox, oy, pr] of puffs) {
    ctx.beginPath();
    ctx.arc(x + ox * s, y + oy * s, pr * s + pad, 0, Math.PI * 2);
    ctx.fill();
  }

  // Corpo in ombra
  ctx.fillStyle = shade;
  for (const [ox, oy, pr] of puffs) {
    ctx.beginPath();
    ctx.arc(x + ox * s, y + oy * s, pr * s, 0, Math.PI * 2);
    ctx.fill();
  }

  // Massa intermedia spostata a NO
  ctx.fillStyle = mid;
  for (const [ox, oy, pr] of puffs) {
    ctx.beginPath();
    ctx.arc(x + (ox - 0.5) * s, y + (oy - 0.7) * s, pr * 0.86 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  // Ciuffi illuminati a NO
  ctx.fillStyle = lit;
  ctx.beginPath();
  ctx.arc(x - 2.3 * s, y - 2.9 * s, 2.9 * s, 0, Math.PI * 2);
  ctx.arc(x - 5.1 * s, y - 0.2 * s, 2.2 * s, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.globalAlpha = 0.7;
  ctx.fillStyle = sun;
  ctx.beginPath();
  ctx.arc(x - 2.9 * s, y - 3.6 * s, 1.15 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Helper: rotoballe di fieno dorato in miniatura stile campagna emiliana
function drawMiniHayBale(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  s: number
) {
  ctx.fillStyle = "rgba(28, 36, 14, 0.28)";
  ctx.beginPath();
  ctx.ellipse(x + 1.5 * s, y + 3.2 * s, 7.6 * s, 2.9 * s, 0.12, 0, Math.PI * 2);
  ctx.fill();

  const bodyGrad = ctx.createLinearGradient(x - 5 * s, y - 6 * s, x + 5 * s, y + 3 * s);
  bodyGrad.addColorStop(0, "#e4c86c");
  bodyGrad.addColorStop(1, "#b4903a");

  // Cilindro sdraiato in prospettiva
  ctx.fillStyle = bodyGrad;
  ctx.strokeStyle = "#5a421a";
  ctx.lineWidth = Math.max(0.85, 0.9 * s);
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.ellipse(x + 2.2 * s, y - 1.2 * s, 4.6 * s, 4.4 * s, 0, -Math.PI * 0.5, Math.PI * 0.5);
  ctx.lineTo(x - 2.2 * s, y + 3.2 * s);
  ctx.lineTo(x - 2.2 * s, y - 5.6 * s);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Faccia frontale arrotolata
  ctx.fillStyle = "#cfa94c";
  ctx.beginPath();
  ctx.ellipse(x - 2.2 * s, y - 1.2 * s, 4.1 * s, 4.4 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Spirale interna del fieno arrotolato
  ctx.strokeStyle = "#7a5b24";
  ctx.lineWidth = Math.max(0.65, 0.7 * s);
  ctx.beginPath();
  ctx.arc(x - 2.2 * s, y - 1.2 * s, 2.2 * s, 0.2, Math.PI * 1.65);
  ctx.stroke();
}

// Helper: chiazza morbida di trifoglio con sottili fili d'erba e micro-margherite
function drawDelicateCloverPatch(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  withDaisies: boolean,
  rng: () => number
) {
  ctx.fillStyle = "rgba(96, 134, 44, 0.18)";
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, (rng() - 0.5) * 0.35, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "rgba(196, 220, 114, 0.20)";
  ctx.beginPath();
  ctx.ellipse(x - rx * 0.14, y - ry * 0.12, rx * 0.62, ry * 0.58, 0, 0, Math.PI * 2);
  ctx.fill();

  // 2-3 fili d'erba sottili e bassi, mai spigolosi
  const blades = 2 + Math.floor(rng() * 2);
  ctx.strokeStyle = "#567a30";
  ctx.lineWidth = 0.95;
  ctx.lineCap = "round";
  for (let i = 0; i < blades; i++) {
    const bx = x + (i - (blades - 1) * 0.5) * 3.1 + (rng() - 0.5) * 1.4;
    const by = y + (rng() - 0.5) * 2.0;
    const h = 3.5 + rng() * 2.0;
    const lean = (rng() - 0.5) * 2.2;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.quadraticCurveTo(bx + lean * 0.4, by - h * 0.6, bx + lean, by - h);
    ctx.stroke();
  }

  if (withDaisies) {
    const flowers = 2 + Math.floor(rng() * 2);
    for (let f = 0; f < flowers; f++) {
      const fx = x + (rng() - 0.5) * rx * 0.95;
      const fy = y + (rng() - 0.5) * ry * 0.85 - 0.6;
      ctx.fillStyle = f % 2 === 0 ? "#fbf8ea" : "#f2da62";
      ctx.beginPath();
      ctx.arc(fx, fy, 0.9 + rng() * 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// Prateria dolce stile Carcassonne: chiazze di trifoglio, siepi basse e balle di fieno emiliane
function buildMeadowSprite(seed: number, variant = 0): HTMLCanvasElement {
  const S = 160;
  const [c, ctx] = makeCanvas(S, S);
  const rng = makeRng(seed);
  const kind = Math.abs(variant) % 3;

  if (kind === 0) {
    // Prato aperto e sereno con trifoglio e un piccolo cespuglio defilato
    const patches: [number, number, number, number, boolean][] = [
      [62 + (rng() - 0.5) * 10, 74 + (rng() - 0.5) * 8, 17, 9, true],
      [96 + (rng() - 0.5) * 10, 88 + (rng() - 0.5) * 8, 15, 8, false],
      [74 + (rng() - 0.5) * 10, 102 + (rng() - 0.5) * 8, 14, 7.5, true],
    ];
    for (const [px, py, rx, ry, daisies] of patches) {
      drawDelicateCloverPatch(ctx, px, py, rx, ry, daisies, rng);
    }
    drawMiniHedgerowBush(
      ctx,
      104 + (rng() - 0.5) * 8,
      70 + (rng() - 0.5) * 6,
      0.72,
      rng() > 0.4 ? "fresh" : "olive"
    );
  } else if (kind === 1) {
    // Pascolo con piccole rotoballe di fieno dorate e chiazze erbose
    drawDelicateCloverPatch(ctx, 64, 96, 18, 9, false, rng);
    drawDelicateCloverPatch(ctx, 102, 74, 14, 7.5, true, rng);

    const bales: { x: number; y: number; s: number }[] = [
      { x: 74 + (rng() - 0.5) * 6, y: 78 + (rng() - 0.5) * 5, s: 0.92 },
      { x: 92 + (rng() - 0.5) * 6, y: 88 + (rng() - 0.5) * 5, s: 1.02 },
    ];
    if (rng() > 0.35) {
      bales.push({ x: 80 + (rng() - 0.5) * 8, y: 98 + (rng() - 0.5) * 4, s: 0.86 });
    }
    bales.sort((a, b) => a.y - b.y);
    for (const b of bales) {
      drawMiniHayBale(ctx, b.x, b.y, b.s);
    }
    drawMiniHedgerowBush(ctx, 54 + (rng() - 0.5) * 6, 70, 0.68, "fresh");
  } else {
    // Siepe pastorale morbida + trifoglio e micro-margherite
    drawDelicateCloverPatch(ctx, 60, 96, 16, 8.5, true, rng);
    drawDelicateCloverPatch(ctx, 102, 92, 15, 8, true, rng);

    const hedge: { x: number; y: number; s: number; tone: "fresh" | "olive" }[] = [
      { x: 68 + (rng() - 0.5) * 5, y: 74, s: 0.78, tone: "olive" },
      { x: 82 + (rng() - 0.5) * 5, y: 78, s: 0.92, tone: "fresh" },
      { x: 95 + (rng() - 0.5) * 5, y: 81, s: 0.68, tone: "fresh" },
    ];
    hedge.sort((a, b) => a.y - b.y);
    for (const h of hedge) {
      drawMiniHedgerowBush(ctx, h.x, h.y, h.s, h.tone);
    }
  }

  return c;
}

// Arbusteto (biome 4): macchia mediterranea/appenninica con bassi cespugli arrotondati in due gruppi
function buildShrublandSprite(seed: number): HTMLCanvasElement {
  const S = 160;
  const [c, ctx] = makeCanvas(S, S);
  const rng = makeRng(seed);

  // Leggero letto d'ombra muschioso sotto i due gruppi di arbusti
  for (const [gx, gy] of [
    [66, 80],
    [96, 92],
  ]) {
    ctx.fillStyle = "rgba(22, 36, 16, 0.18)";
    ctx.beginPath();
    ctx.ellipse(gx, gy + 2, 21, 10, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const anchors: [number, number][] = [
    [56, 76],
    [68, 82],
    [79, 77],
    [90, 92],
    [102, 95],
    [110, 88],
  ];
  const bushes = anchors
    .slice(0, rng() > 0.45 ? 6 : 5)
    .map(([ax, ay], idx) => ({
      x: ax + (rng() - 0.5) * 6,
      y: ay + (rng() - 0.5) * 5,
      s: 0.66 + rng() * 0.34,
      tone: (idx % 2 === 0 ? "olive" : "fresh") as "fresh" | "olive",
    }))
    .sort((a, b) => a.y - b.y);

  for (const b of bushes) {
    drawMiniHedgerowBush(ctx, b.x, b.y, b.s, b.tone);
  }
  return c;
}

// Zona umida / Valli di Comacchio e Delta del Po hand-inked
function buildWetlandSprite(seed: number): HTMLCanvasElement {
  const S = 160;
  const [c, ctx] = makeCanvas(S, S);
  const rng = makeRng(seed);

  // Specchi d'acqua lagunare con gradiente turchese-ardesia e riflessi chiari
  for (let i = 0; i < 4; i++) {
    const px = 50 + rng() * 60;
    const py = 64 + rng() * 42;
    const rx = 18 + rng() * 11;
    const ry = 8 + rng() * 4.5;
    const rot = (rng() - 0.5) * 0.35;
    const wg = ctx.createLinearGradient(px - rx, py - ry, px + rx, py + ry);
    wg.addColorStop(0, "rgba(62, 134, 152, 0.80)");
    wg.addColorStop(1, "rgba(32, 78, 98, 0.80)");
    ctx.fillStyle = wg;
    ctx.beginPath();
    ctx.ellipse(px, py, rx, ry, rot, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(186, 232, 242, 0.42)";
    ctx.lineWidth = 1.0;
    ctx.stroke();

    // Micro-riflessi orizzontali sull'acqua
    ctx.strokeStyle = "rgba(220, 246, 255, 0.45)";
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(px - rx * 0.45, py - 1);
    ctx.lineTo(px + rx * 0.25, py - 1);
    ctx.stroke();
  }

  // Barenne / isolotti sabbioso-erbosi
  for (let i = 0; i < 2; i++) {
    const ix = 54 + i * 48 + (rng() - 0.5) * 10;
    const iy = 78 + (rng() - 0.5) * 18;
    ctx.fillStyle = i % 2 === 0 ? "#a4ad66" : "#c4b680";
    ctx.strokeStyle = "rgba(56, 62, 32, 0.5)";
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.ellipse(ix, iy, 12, 5.2, (rng() - 0.5) * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Micro-casone di valle su una delle varianti
  if (seed % 2 === 1) {
    const kx = 92;
    const ky = 78;
    ctx.fillStyle = "#c87e54";
    ctx.strokeStyle = "#3f2818";
    ctx.lineWidth = 1.0;
    ctx.fillRect(kx - 5, ky - 6, 10, 6);
    ctx.strokeRect(kx - 5, ky - 6, 10, 6);
    ctx.fillStyle = "#988254";
    ctx.beginPath();
    ctx.moveTo(kx - 6.5, ky - 6);
    ctx.lineTo(kx, ky - 11.5);
    ctx.lineTo(kx + 6.5, ky - 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Ciuffi di canne palustri a ventaglio con spighe brune
  ctx.lineCap = "round";
  for (let i = 0; i < 6; i++) {
    const rx = 46 + rng() * 68;
    const ry = 64 + rng() * 44;
    for (let b = -1; b <= 1; b++) {
      const tx = rx + b * 3.8;
      const ty = ry - 8.5 - Math.abs(b === 0 ? 2 : 0);
      ctx.strokeStyle = "#3f5d2b";
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(rx + b * 1.4, ry + 2);
      ctx.quadraticCurveTo(rx + b * 2.5, ry - 4, tx, ty);
      ctx.stroke();

      // Spiga bruna in cima alla canna
      ctx.fillStyle = "#6e4e2a";
      ctx.beginPath();
      ctx.ellipse(tx, ty - 0.8, 0.95, 1.9, b * 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return c;
}

type WallTone = "brick" | "ochre" | "cream" | "stone";

const WALL_PALETTE: Record<WallTone, { left: string; right: string; roofLit: string; roofDark: string }> = {
  brick: { left: "#d27958", right: "#944930", roofLit: "#c85234", roofDark: "#822d1a" },
  ochre: { left: "#e2ae64", right: "#a97736", roofLit: "#bf4e32", roofDark: "#7d2b18" },
  cream: { left: "#e8d6b2", right: "#b3a07c", roofLit: "#c45436", roofDark: "#85311c" },
  stone: { left: "#cdc4b0", right: "#8e8573", roofLit: "#7c7364", roofDark: "#4e483e" },
};

// Cipresso italiano snello con ombra a SE
function drawCypress(ctx: CanvasRenderingContext2D, x: number, y: number, h: number) {
  ctx.fillStyle = "rgba(14, 22, 12, 0.36)";
  ctx.beginPath();
  ctx.ellipse(x + h * 0.25, y + 1, h * 0.34, h * 0.14, 0.15, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#422f1d";
  ctx.fillRect(x - 0.9, y - 2, 1.8, 3);

  ctx.fillStyle = "#224621";
  ctx.beginPath();
  ctx.moveTo(x, y - h);
  ctx.quadraticCurveTo(x + h * 0.26, y - h * 0.35, x + h * 0.14, y - 1.5);
  ctx.lineTo(x, y - 1.5);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#356430";
  ctx.beginPath();
  ctx.moveTo(x, y - h);
  ctx.quadraticCurveTo(x - h * 0.26, y - h * 0.35, x - h * 0.14, y - 1.5);
  ctx.lineTo(x, y - 1.5);
  ctx.closePath();
  ctx.fill();
}

// Casa / palazzo italiano isometrico hand-inked in mattone, ocra o pietra
function drawPitchedHouse(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  d: number,
  h: number,
  tone: WallTone,
  altRoof?: { lit: string; dark: string }
) {
  const pal = WALL_PALETTE[tone];
  const rLit = altRoof?.lit ?? pal.roofLit;
  const rDark = altRoof?.dark ?? pal.roofDark;
  const ink = tone === "stone" ? "#423c32" : "#4a2f1e";

  // Ombra a terra SE
  ctx.fillStyle = "rgba(18, 20, 14, 0.30)";
  ctx.beginPath();
  ctx.moveTo(x, y + 2);
  ctx.lineTo(x + d * 0.8 + 4, y - d * 0.4 + 3);
  ctx.lineTo(x + 4, y - w * 0.5 - d * 0.4 + 3);
  ctx.lineTo(x - w * 0.8, y - w * 0.4 + 2);
  ctx.closePath();
  ctx.fill();

  const lx = x - w * 0.8;
  const ly = y - w * 0.4;
  const rx = x + d * 0.8;
  const ry = y - d * 0.4;
  const bx = x + (d - w) * 0.8;
  const by = y - (w + d) * 0.4;

  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.05;
  ctx.lineJoin = "round";

  // Parete sinistra illuminata da NO
  ctx.fillStyle = pal.left;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(lx, ly);
  ctx.lineTo(lx, ly - h);
  ctx.lineTo(x, y - h);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Parete destra in ombra SE
  ctx.fillStyle = pal.right;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(rx, ry);
  ctx.lineTo(rx, ry - h);
  ctx.lineTo(x, y - h);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Tetto a due falde (colmo orientato lungo d)
  const ridgeH = Math.max(3.2, Math.min(w, d) * 0.46);
  const g1x = (x + lx) * 0.5;
  const g1y = (y + ly) * 0.5 - h - ridgeH;
  const g2x = (rx + bx) * 0.5;
  const g2y = (ry + by) * 0.5 - h - ridgeH;

  // Timpano frontale sinistro
  ctx.fillStyle = pal.left;
  ctx.beginPath();
  ctx.moveTo(lx, ly - h);
  ctx.lineTo(x, y - h);
  ctx.lineTo(g1x, g1y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Falda posteriore NO illuminata
  ctx.fillStyle = rLit;
  ctx.beginPath();
  ctx.moveTo(lx - 0.8, ly - h + 0.3);
  ctx.lineTo(bx - 0.8, by - h);
  ctx.lineTo(g2x, g2y);
  ctx.lineTo(g1x, g1y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Falda anteriore SE più scura
  ctx.fillStyle = rDark;
  ctx.beginPath();
  ctx.moveTo(x + 0.8, y - h + 0.4);
  ctx.lineTo(rx + 0.8, ry - h);
  ctx.lineTo(g2x, g2y);
  ctx.lineTo(g1x, g1y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Linea del colmo nitida
  ctx.strokeStyle = "rgba(255, 224, 196, 0.42)";
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(g1x, g1y);
  ctx.lineTo(g2x, g2y);
  ctx.stroke();

  // Finestre o logge/portici accennati
  if (h >= 6.5) {
    ctx.fillStyle = "rgba(42, 28, 22, 0.58)";
    ctx.fillRect(x - w * 0.48, y - h * 0.62, 1.4, 1.8);
    ctx.fillRect(x + d * 0.24, y - h * 0.58, 1.4, 1.8);
    if (h >= 9) {
      ctx.fillRect(x - w * 0.25, y - h * 0.3, 1.4, 1.9);
      ctx.fillRect(x + d * 0.45, y - h * 0.7, 1.4, 1.7);
    }
  }
}

// Torre medievale hand-inked in mattone o pietra (supporta inclinazione per la Garisenda)
function drawMasonryTower(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  leanPx: number,
  material: "brick" | "stone"
) {
  const ink = material === "stone" ? "#423c32" : "#4a2f1e";

  // Ombra lunga proiettata verso SE
  ctx.fillStyle = "rgba(18, 16, 14, 0.34)";
  ctx.beginPath();
  ctx.moveTo(x, y + 1);
  ctx.lineTo(x + h * 0.65 + leanPx, y + h * 0.25);
  ctx.lineTo(x + h * 0.45 + leanPx, y + h * 0.32);
  ctx.lineTo(x - w * 0.7, y - w * 0.35);
  ctx.closePath();
  ctx.fill();

  const hw = w * 0.72;
  const wallL = material === "brick" ? "#ca6446" : "#c8bfa9";
  const wallR = material === "brick" ? "#873822" : "#877d6b";
  const topCol = material === "brick" ? "#e49d7a" : "#e2dbc8";

  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.05;
  ctx.lineJoin = "round";

  // Faccia sinistra NO
  ctx.fillStyle = wallL;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x - hw, y - hw * 0.48);
  ctx.lineTo(x - hw + leanPx, y - hw * 0.48 - h);
  ctx.lineTo(x + leanPx, y - h);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Faccia destra SE
  ctx.fillStyle = wallR;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + hw, y - hw * 0.48);
  ctx.lineTo(x + hw + leanPx, y - hw * 0.48 - h);
  ctx.lineTo(x + leanPx, y - h);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Sottili linee marcapiano lungo il fusto
  if (h >= 18) {
    ctx.strokeStyle = "rgba(42, 26, 18, 0.35)";
    ctx.lineWidth = 0.65;
    for (const frac of [0.35, 0.68]) {
      const ly = y - h * frac;
      const lx = x + leanPx * frac;
      ctx.beginPath();
      ctx.moveTo(lx - hw, ly - hw * 0.48);
      ctx.lineTo(lx, ly);
      ctx.lineTo(lx + hw, ly - hw * 0.48);
      ctx.stroke();
    }
  }

  // Cornicione sporgente / ballatoio merlato in cima
  const tx = x + leanPx;
  const ty = y - h;
  const cw = hw * 1.18;
  ctx.fillStyle = topCol;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.moveTo(tx, ty + 1.5);
  ctx.lineTo(tx + cw, ty - cw * 0.48 + 1.5);
  ctx.lineTo(tx, ty - cw * 0.96);
  ctx.lineTo(tx - cw, ty - cw * 0.48 + 1.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Micro-merlatura leggera sul coronamento
  ctx.fillStyle = topCol;
  for (const mx of [-cw * 0.55, 0, cw * 0.55]) {
    ctx.fillRect(tx + mx - 1.1, ty - cw * 0.56 - 1.4, 2.2, 1.8);
  }

  // Cellina campanaria / bifora scura sotto la cima
  ctx.fillStyle = "#2f1b14";
  ctx.fillRect(tx - hw * 0.42, ty + 3.2, 1.6, 2.8);
  ctx.fillRect(tx + hw * 0.25, ty + 2.8, 1.5, 2.6);
}

// Piccola rocca / castello quadrato con 4 torrette angolari in cotto o pietra
function drawRocca(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  material: "brick" | "stone"
) {
  const tone: WallTone = material === "brick" ? "brick" : "stone";
  drawPitchedHouse(ctx, x, y, 11 * scale, 10 * scale, 8 * scale, tone);
  const tOff: [number, number][] = [
    [-8 * scale, -4 * scale],
    [8 * scale, -4 * scale],
    [0, -9 * scale],
    [0, 1.5 * scale],
  ];
  for (const [ox, oy] of tOff) {
    drawMasonryTower(ctx, x + ox, y + oy, 3.6 * scale, 11 * scale, 0, material);
  }
}

// Basilica / Duomo in cotto emiliano con facciata a capanna, protiro e piccola cupola
function drawDuomo(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  material: "brick" | "stone"
) {
  const tone: WallTone = material === "brick" ? "brick" : "stone";
  const ink = material === "stone" ? "#423c32" : "#4a2f1e";
  drawPitchedHouse(ctx, x, y, 12 * scale, 16 * scale, 10 * scale, tone);
  // Cupola / tiburio sul retro della navata con nervature
  const cx = x + 3 * scale;
  const cy = y - 14.5 * scale;
  ctx.fillStyle = material === "brick" ? "#b64a30" : "#787062";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.arc(cx, cy, 4.4 * scale, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = "rgba(255, 232, 198, 0.35)";
  ctx.lineWidth = 0.65;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 4.4 * scale);
  ctx.quadraticCurveTo(cx - 1.8 * scale, cy - 2.2 * scale, cx - 2.0 * scale, cy);
  ctx.stroke();

  ctx.fillStyle = "#e8dac0";
  ctx.fillRect(cx - 0.8, cy - 5.8 * scale, 1.6, 2.2);
  // Rosone sulla facciata + piccolo portale ad arco
  ctx.fillStyle = "#3a241c";
  ctx.beginPath();
  ctx.arc(x - 4.2 * scale, y - 6.8 * scale, 1.8 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x - 4.2 * scale, y - 2.4 * scale, 1.4 * scale, Math.PI, 0);
  ctx.lineTo(x - 2.8 * scale, y - 0.6 * scale);
  ctx.lineTo(x - 5.6 * scale, y - 0.6 * scale);
  ctx.closePath();
  ctx.fill();
}

// 0. CASETTE CARCASSONNE HAND-INKED ("caine più carine" per centri storici, quartieri e borghi)
interface CozyHouseStyle {
  wallLit: string;
  wallShade: string;
  roofLit: string;
  roofShade: string;
  roofRidge: string;
  ink: string;
  door: string;
}

const BRICK_COZY_PALETTES: CozyHouseStyle[] = [
  {
    wallLit: "#f6ead1",
    wallShade: "#cfb894",
    roofLit: "#e4672c",
    roofShade: "#a93d16",
    roofRidge: "#f7a262",
    ink: "#4f3422",
    door: "#633820",
  },
  {
    wallLit: "#efd3a2",
    wallShade: "#c49c66",
    roofLit: "#d95729",
    roofShade: "#9b3315",
    roofRidge: "#f29257",
    ink: "#4f3422",
    door: "#5a321b",
  },
  {
    wallLit: "#e6a87a",
    wallShade: "#b8744c",
    roofLit: "#ea7332",
    roofShade: "#ad4618",
    roofRidge: "#fab06e",
    ink: "#4a2c1c",
    door: "#522a16",
  },
  {
    wallLit: "#faf0db",
    wallShade: "#d4c2a2",
    roofLit: "#cf4e28",
    roofShade: "#8f2c14",
    roofRidge: "#eb8a52",
    ink: "#4c3222",
    door: "#5e3620",
  },
];

const STONE_COZY_PALETTES: CozyHouseStyle[] = [
  {
    wallLit: "#f0e9d6",
    wallShade: "#c9bfa6",
    roofLit: "#d86432",
    roofShade: "#993d1b",
    roofRidge: "#f09964",
    ink: "#4b4337",
    door: "#573d28",
  },
  {
    wallLit: "#e5decb",
    wallShade: "#bab098",
    roofLit: "#8f8372",
    roofShade: "#63594c",
    roofRidge: "#b8ab98",
    ink: "#464035",
    door: "#4e3927",
  },
  {
    wallLit: "#f4eee0",
    wallShade: "#d1c7b0",
    roofLit: "#c95b31",
    roofShade: "#8d3719",
    roofRidge: "#e68e5d",
    ink: "#4c4438",
    door: "#573d28",
  },
];

function drawCozyCottageSprite(seed: number, material: "brick" | "stone"): HTMLCanvasElement {
  const S = 64;
  const [c, ctx] = makeCanvas(S, S);
  const rng = makeRng(seed);
  const palettes = material === "stone" ? STONE_COZY_PALETTES : BRICK_COZY_PALETTES;
  const pal = palettes[seed % palettes.length];
  const flip = seed % 2 === 1;

  const cx = 32;
  const cy = 40;
  const w = 13 + rng() * 3.5;
  const d = 10 + rng() * 2.5;
  const h = 10 + rng() * 3.5;
  const ridge = 7.5 + rng() * 2.2;

  ctx.save();
  if (flip) {
    ctx.translate(S, 0);
    ctx.scale(-1, 1);
  }

  // Ombra morbida sul terreno sabbioso
  ctx.fillStyle = "rgba(38, 26, 14, 0.28)";
  ctx.beginPath();
  ctx.ellipse(cx + 2, cy + 5.5, w * 0.88, d * 0.52, -0.15, 0, Math.PI * 2);
  ctx.fill();

  const lx = cx - w * 0.56;
  const mx = cx + w * 0.06;
  const rx = cx + w * 0.62;
  const ly = cy + 0.5;
  const my = cy + d * 0.44;
  const ry = cy - 1.5;

  // Parete frontale chiara (soleggiata)
  ctx.fillStyle = pal.wallLit;
  ctx.beginPath();
  ctx.moveTo(lx, ly);
  ctx.lineTo(mx, my);
  ctx.lineTo(mx, my - h);
  ctx.lineTo(lx, ly - h);
  ctx.closePath();
  ctx.fill();

  // Parete laterale destra con timpano (in ombra calda)
  const gableTipX = (mx + rx) * 0.5;
  const gableTipY = (my + ry) * 0.5 - h - ridge;
  ctx.fillStyle = pal.wallShade;
  ctx.beginPath();
  ctx.moveTo(mx, my);
  ctx.lineTo(rx, ry);
  ctx.lineTo(rx, ry - h);
  ctx.lineTo(gableTipX, gableTipY + 1.2);
  ctx.lineTo(mx, my - h);
  ctx.closePath();
  ctx.fill();

  // Contorni inchiostrati delle pareti
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 1.25;
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(lx, ly);
  ctx.lineTo(mx, my);
  ctx.lineTo(rx, ry);
  ctx.lineTo(rx, ry - h);
  ctx.lineTo(gableTipX, gableTipY + 1.2);
  ctx.lineTo(mx, my - h);
  ctx.lineTo(lx, ly - h);
  ctx.closePath();
  ctx.stroke();

  // Porticina ad arco + 2 finestrelle calde sulla facciata
  const doorX = (lx + mx) * 0.5 - 1.2;
  const doorY = (ly + my) * 0.5 - 0.3;
  ctx.fillStyle = pal.door;
  ctx.beginPath();
  ctx.moveTo(doorX - 2.1, doorY);
  ctx.lineTo(doorX - 2.1, doorY - 4.2);
  ctx.arc(doorX, doorY - 4.2, 2.1, Math.PI, 0);
  ctx.lineTo(doorX + 2.1, doorY);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#3a2518";
  const win1X = lx + (mx - lx) * 0.27;
  const win1Y = ly + (my - ly) * 0.27 - h * 0.58;
  const win2X = lx + (mx - lx) * 0.75;
  const win2Y = ly + (my - ly) * 0.75 - h * 0.58;
  ctx.fillRect(win1X - 1.4, win1Y - 1.5, 2.8, 2.9);
  ctx.fillRect(win2X - 1.4, win2Y - 1.5, 2.8, 2.9);
  // Finestrella alta nel timpano laterale
  ctx.fillRect(gableTipX - 1.3, gableTipY + ridge * 0.65, 2.5, 2.6);

  // Tetto spiovente colorato (stile Carcassonne con gronda sporgente)
  const ridgeBackX = lx + (rx - mx) * 0.52;
  const ridgeBackY = ly + (ry - my) * 0.52 - h - ridge;

  // Falda posteriore leggermente in ombra
  ctx.fillStyle = pal.roofShade;
  ctx.beginPath();
  ctx.moveTo(lx - 1.8, ly - h + 0.8);
  ctx.lineTo(ridgeBackX, ridgeBackY);
  ctx.lineTo(gableTipX, gableTipY);
  ctx.lineTo(mx + 0.6, my - h + 1.2);
  ctx.closePath();
  ctx.fill();

  // Falda anteriore luminosa
  ctx.fillStyle = pal.roofLit;
  ctx.beginPath();
  ctx.moveTo(lx - 2.0, ly - h + 1.3);
  ctx.lineTo(mx + 0.6, my - h + 1.5);
  ctx.lineTo(gableTipX, gableTipY);
  ctx.lineTo(ridgeBackX, ridgeBackY);
  ctx.closePath();
  ctx.fill();

  // Trave di colmo e linee coppi delicate
  ctx.strokeStyle = pal.roofRidge;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(ridgeBackX, ridgeBackY);
  ctx.lineTo(gableTipX, gableTipY);
  ctx.stroke();

  ctx.strokeStyle = pal.roofShade;
  ctx.lineWidth = 0.85;
  for (const t of [0.3, 0.55, 0.8]) {
    const sx = ridgeBackX + (gableTipX - ridgeBackX) * t;
    const sy = ridgeBackY + (gableTipY - ridgeBackY) * t;
    const bx = lx - 1.5 + (mx + 0.5 - (lx - 1.5)) * t;
    const by = ly - h + 1.2 + (my - ly) * t;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(bx, by);
    ctx.stroke();
  }

  // Bordo esterno inchiostrato del tetto + gronda destra
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 1.35;
  ctx.beginPath();
  ctx.moveTo(lx - 2.0, ly - h + 1.3);
  ctx.lineTo(mx + 0.6, my - h + 1.5);
  ctx.lineTo(gableTipX, gableTipY);
  ctx.lineTo(rx + 1.8, ry - h + 0.9);
  ctx.moveTo(gableTipX, gableTipY);
  ctx.lineTo(ridgeBackX, ridgeBackY);
  ctx.lineTo(lx - 2.0, ly - h + 1.3);
  ctx.stroke();

  // Comignolo + sbuffo di fumo bianco da favola
  const chimX = ridgeBackX + (gableTipX - ridgeBackX) * 0.34;
  const chimY = ridgeBackY + (gableTipY - ridgeBackY) * 0.34 - 0.5;
  ctx.fillStyle = pal.wallLit;
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 1.05;
  ctx.fillRect(chimX - 1.7, chimY - 4.8, 3.4, 5.0);
  ctx.strokeRect(chimX - 1.7, chimY - 4.8, 3.4, 5.0);

  ctx.fillStyle = "rgba(255, 252, 245, 0.78)";
  ctx.beginPath();
  ctx.arc(chimX + 0.5, chimY - 7.3, 1.9, 0, Math.PI * 2);
  ctx.arc(chimX + 2.3, chimY - 9.8, 2.3, 0, Math.PI * 2);
  ctx.arc(chimX + 4.4, chimY - 12.2, 1.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  return c;
}

function buildCozyBushSprite(seed: number): HTMLCanvasElement {
  const S = 40;
  const [c, ctx] = makeCanvas(S, S);
  const rng = makeRng(seed);
  const cx = 20;
  const cy = 24;

  // Ombra sotto il cespuglio
  ctx.fillStyle = "rgba(22, 34, 14, 0.26)";
  ctx.beginPath();
  ctx.ellipse(cx + 1.5, cy + 3.5, 11.5, 5.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Grappoli tondeggianti stile Carcassonne
  const puffs: [number, number, number, string][] = [
    [-6.5, 1.2, 6.0, "#4b7b29"],
    [6.5, 1.0, 5.8, "#53862d"],
    [-2.5, -2.8, 6.8, "#6ea83d"],
    [3.5, -2.2, 6.4, "#7ab744"],
    [0.2, 1.8, 5.8, "#5d9333"],
  ];
  for (const [ox, oy, rad, col] of puffs) {
    const px = cx + ox + (rng() - 0.5) * 1.4;
    const py = cy + oy + (rng() - 0.5) * 1.2;
    ctx.fillStyle = col;
    ctx.strokeStyle = "#2d4c18";
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.arc(px, py, rad, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Punto luce morbido
    ctx.fillStyle = "rgba(210, 236, 134, 0.35)";
    ctx.beginPath();
    ctx.arc(px - rad * 0.26, py - rad * 0.28, rad * 0.42, 0, Math.PI * 2);
    ctx.fill();
  }
  return c;
}

// 1. LANDMARK BOLOGNA (senza mura: Piazza Maggiore + San Petronio + Due Torri, circondata da casette Carcassonne)
function buildLandmarkBologna(): HTMLCanvasElement {
  const S = 160;
  const [c, ctx] = makeCanvas(S, S);
  const cx = 80;
  const cy = 94;

  // Piazza Maggiore lastricata con bordo morbido caldo
  const piazzaGrad = ctx.createRadialGradient(cx, cy, 8, cx, cy, 34);
  piazzaGrad.addColorStop(0, "rgba(232, 214, 178, 0.96)");
  piazzaGrad.addColorStop(0.72, "rgba(210, 184, 140, 0.72)");
  piazzaGrad.addColorStop(1, "rgba(196, 166, 120, 0)");
  ctx.fillStyle = piazzaGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, 34, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#e3d1ab";
  ctx.strokeStyle = "#7a5838";
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 11);
  ctx.lineTo(cx + 24, cy);
  ctx.lineTo(cx, cy + 11);
  ctx.lineTo(cx - 24, cy);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Accenno di porticato ad archetti sul bordo NO di Piazza Maggiore (Palazzo del Podestà)
  ctx.fillStyle = "#c98e5e";
  ctx.strokeStyle = "#4a2f1e";
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(cx - 19, cy - 3);
  ctx.lineTo(cx - 2, cy - 11);
  ctx.lineTo(cx - 2, cy - 14);
  ctx.lineTo(cx - 19, cy - 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Basilica di San Petronio
  drawDuomo(ctx, cx - 14, cy + 3, 1.12, "brick");
  drawCypress(ctx, cx - 30, cy + 7, 13);

  // LE DUE TORRI: Asinelli altissima + Garisenda pendente!
  drawMasonryTower(ctx, cx + 11, cy - 1, 7.2, 46, 0, "brick");
  drawMasonryTower(ctx, cx + 23, cy + 3, 6.2, 25, 4.6, "brick");
  // Pennone / cuspide simbolica sull'Asinelli
  ctx.strokeStyle = "#4a2f1e";
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.moveTo(cx + 11, cy - 51);
  ctx.lineTo(cx + 11, cy - 56);
  ctx.stroke();

  return c;
}

// 2. LANDMARK CITTÀ STORICA (senza mura: Duomo + Torre/Campanile o Rocca che emergono tra le casette)
function buildLandmarkHistoric(seed: number): HTMLCanvasElement {
  const S = 152;
  const [c, ctx] = makeCanvas(S, S);
  const cx = 76;
  const cy = 88;
  const variant = seed % 3;

  const piazzaGrad = ctx.createRadialGradient(cx, cy, 8, cx, cy, 30);
  piazzaGrad.addColorStop(0, "rgba(228, 210, 174, 0.94)");
  piazzaGrad.addColorStop(0.7, "rgba(202, 176, 134, 0.65)");
  piazzaGrad.addColorStop(1, "rgba(186, 158, 118, 0)");
  ctx.fillStyle = piazzaGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, 30, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#dfcca5";
  ctx.strokeStyle = "#7a5838";
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 9);
  ctx.lineTo(cx + 19, cy);
  ctx.lineTo(cx, cy + 9);
  ctx.lineTo(cx - 19, cy);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (variant === 1) {
    drawRocca(ctx, cx, cy + 2, 1.15, "brick");
  } else {
    drawDuomo(ctx, cx - 7, cy + 2, 1.05, "brick");
    drawMasonryTower(ctx, cx + 13, cy + 1, 6.2, 33, 0, "brick");
  }
  drawCypress(ctx, cx - 25, cy + 5, 11);
  return c;
}

// 3. LANDMARK BORGO DI PIANURA O APPENNINO (senza mura: pieve/rocchetta centrale intorno a cui si radunano le casette)
function buildLandmarkBorgo(seed: number, material: "brick" | "stone"): HTMLCanvasElement {
  const S = 120;
  const [c, ctx] = makeCanvas(S, S);
  const cx = 60;
  const cy = 68;
  const isStone = material === "stone";

  const piazzaGrad = ctx.createRadialGradient(cx, cy, 6, cx, cy, 22);
  piazzaGrad.addColorStop(
    0,
    isStone ? "rgba(232, 224, 204, 0.95)" : "rgba(226, 208, 172, 0.94)"
  );
  piazzaGrad.addColorStop(1, "rgba(196, 174, 138, 0)");
  ctx.fillStyle = piazzaGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, 22, 0, Math.PI * 2);
  ctx.fill();

  if (seed % 2 === 1) {
    drawRocca(ctx, cx, cy + 2, 0.92, material);
  } else {
    drawDuomo(ctx, cx - 5, cy + 2, 0.84, material);
    drawMasonryTower(ctx, cx + 10, cy + 1, 5.4, 25, 0, material);
  }
  drawCypress(ctx, cx - 20, cy + 5, 11);
  return c;
}

// Arco monumentale classico per Meraviglie UNESCO (stile ItaliaCiv)
function buildWonderArchSprite(): HTMLCanvasElement {
  const S = 64;
  const [c, ctx] = makeCanvas(S, S);
  const cx = 32;
  const cy = 34;

  // Piedistallo circolare scuro bordato oro
  ctx.fillStyle = "rgba(14, 22, 34, 0.9)";
  ctx.beginPath();
  ctx.arc(cx, cy + 4, 21, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#d9b45a";
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Arco di trionfo in pietra crema
  ctx.fillStyle = "#b8ae96";
  ctx.fillRect(cx - 11, cy - 11, 25, 22);
  ctx.fillStyle = "#eee6d2";
  ctx.fillRect(cx - 13, cy - 12, 24, 23);

  // Fornice ad arco scuro
  ctx.fillStyle = "#2b2418";
  ctx.beginPath();
  ctx.moveTo(cx - 6, cy + 11);
  ctx.lineTo(cx - 6, cy - 1);
  ctx.arc(cx - 1, cy - 1, 5, Math.PI, 0);
  ctx.lineTo(cx + 4, cy + 11);
  ctx.closePath();
  ctx.fill();

  // Cornicione superiore
  ctx.fillStyle = "#f7f0dc";
  ctx.fillRect(cx - 14.5, cy - 14, 27, 3.5);
  return c;
}

export function createCivArtAtlas(): CivArtAtlas {
  return {
    farmlandCanvas: buildFarmlandTexture(),
    meadowCanvas: buildMeadowTexture(),
    mottleCanvas: buildMottleTexture(),
    seaCanvas: buildSeaTexture(),
    sprites: {
      broadleaf: [
        buildForestSprite(101, "broadleaf"),
        buildForestSprite(202, "broadleaf"),
        buildForestSprite(303, "broadleaf"),
      ],
      mixedForest: [
        buildForestSprite(404, "mixed"),
        buildForestSprite(505, "mixed"),
        buildForestSprite(606, "mixed"),
      ],
      conifer: [
        buildForestSprite(707, "conifer"),
        buildForestSprite(808, "conifer"),
      ],
      hill: [
        buildHillSprite(909),
        buildHillSprite(1010),
        buildHillSprite(1111),
      ],
      hillTreesBroadleaf: [
        buildHillTreesSprite(921, "broadleaf"),
        buildHillTreesSprite(1021, "broadleaf"),
        buildHillTreesSprite(1121, "broadleaf"),
      ],
      hillTreesMixed: [
        buildHillTreesSprite(931, "mixed"),
        buildHillTreesSprite(1031, "mixed"),
        buildHillTreesSprite(1131, "mixed"),
      ],
      hillTreesConifer: [
        buildHillTreesSprite(941, "conifer"),
        buildHillTreesSprite(1041, "conifer"),
      ],
      mountain: [
        buildMountainSprite(1212, false),
        buildMountainSprite(1313, false),
        buildMountainSprite(1414, false),
      ],
      peak: [
        buildMountainSprite(1515, true),
        buildMountainSprite(1616, true),
      ],
      farmstead: [
        buildFarmsteadSprite(1717),
        buildFarmsteadSprite(1818),
      ],
      meadow: [
        buildMeadowSprite(1919, 0),
        buildMeadowSprite(2020, 1),
        buildMeadowSprite(2121, 2),
        buildMeadowSprite(2222, 3),
        buildMeadowSprite(2323, 4),
        buildMeadowSprite(2424, 5),
      ],
      shrubland: [
        buildShrublandSprite(2051),
        buildShrublandSprite(2083),
        buildShrublandSprite(2111),
      ],
      wetland: [
        buildWetlandSprite(2121),
        buildWetlandSprite(2222),
      ],
      cozyHouseBrick: [
        drawCozyCottageSprite(3100, "brick"),
        drawCozyCottageSprite(3101, "brick"),
        drawCozyCottageSprite(3102, "brick"),
        drawCozyCottageSprite(3103, "brick"),
        drawCozyCottageSprite(3104, "brick"),
        drawCozyCottageSprite(3105, "brick"),
      ],
      cozyHouseStone: [
        drawCozyCottageSprite(3200, "stone"),
        drawCozyCottageSprite(3201, "stone"),
        drawCozyCottageSprite(3202, "stone"),
        drawCozyCottageSprite(3203, "stone"),
      ],
      cozyBush: [
        buildCozyBushSprite(3301),
        buildCozyBushSprite(3302),
      ],
      landmarkBologna: buildLandmarkBologna(),
      landmarkHistoric: [
        buildLandmarkHistoric(2323),
        buildLandmarkHistoric(2424),
        buildLandmarkHistoric(2455),
      ],
      landmarkBorgoPlain: [
        buildLandmarkBorgo(2701, "brick"),
        buildLandmarkBorgo(2702, "brick"),
      ],
      landmarkBorgoStone: [
        buildLandmarkBorgo(2801, "stone"),
        buildLandmarkBorgo(2802, "stone"),
      ],
      wonderArch: buildWonderArchSprite(),
      wonders: createWonderSprites(),
    },
  };
}
