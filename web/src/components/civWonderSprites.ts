// Sprite 2.5D unici in stile Civilization VI per i 5 Siti Patrimonio UNESCO dell'Emilia-Romagna (160x160).
// Ogni monumento adotta illuminazione da nord-ovest, ombra morbida verso sud-est, inchiostro caldo e piedistallo dorato.

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  return [c, ctx];
}

function drawWonderPlinth(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx = 48,
  ry = 22
): void {
  // Bagliore dorato morbido da Meraviglia integrato col terreno
  const aura = ctx.createRadialGradient(cx, cy, rx * 0.18, cx, cy, rx * 1.35);
  aura.addColorStop(0, "rgba(255, 224, 130, 0.36)");
  aura.addColorStop(0.55, "rgba(235, 185, 80, 0.16)");
  aura.addColorStop(1, "rgba(215, 160, 60, 0)");
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx * 1.35, ry * 1.42, 0, 0, Math.PI * 2);
  ctx.fill();

  // Ombra portata morbida verso sud-est
  ctx.fillStyle = "rgba(14, 18, 28, 0.32)";
  ctx.beginPath();
  ctx.ellipse(cx + 6, cy + 5, rx * 0.94, ry * 0.88, 0.08, 0, Math.PI * 2);
  ctx.fill();

  // Doppio anello oro raffinato da Meraviglia Civ
  ctx.strokeStyle = "rgba(246, 210, 108, 0.82)";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 2, rx * 0.94, ry * 0.86, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255, 242, 188, 0.36)";
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 2, rx * 0.88, ry * 0.79, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function drawWonderStarBadge(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.45)";
  ctx.shadowBlur = 4;
  ctx.shadowOffsetY = 1.5;
  ctx.fillStyle = "#142030";
  ctx.strokeStyle = "#f4cd68";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(cx, cy, 7.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.shadowColor = "transparent";
  ctx.strokeStyle = "rgba(255, 240, 182, 0.45)";
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.arc(cx, cy, 5.8, 0, Math.PI * 2);
  ctx.stroke();

  // Stella a 5 punte oro
  ctx.fillStyle = "#ffe588";
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 4.5 : 2.0;
    const ang = -Math.PI / 2 + (i * Math.PI) / 5;
    const x = cx + Math.cos(ang) * r;
    const y = cy + Math.sin(ang) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawMiniCypress(
  ctx: CanvasRenderingContext2D,
  bx: number,
  by: number,
  h: number
): void {
  ctx.save();
  ctx.fillStyle = "rgba(18, 28, 14, 0.32)";
  ctx.beginPath();
  ctx.ellipse(bx + 2, by + 1, 4.2, 2.0, 0.15, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#4c3620";
  ctx.fillRect(bx - 1.0, by - 4, 2.0, 4.5);

  ctx.fillStyle = "#2b5226";
  ctx.strokeStyle = "#172c14";
  ctx.lineWidth = 1.05;
  ctx.beginPath();
  ctx.moveTo(bx, by - h);
  ctx.quadraticCurveTo(bx + 5.2, by - h * 0.45, bx + 3.2, by - 2.5);
  ctx.quadraticCurveTo(bx, by - 0.8, bx - 3.2, by - 2.5);
  ctx.quadraticCurveTo(bx - 5.2, by - h * 0.45, bx, by - h);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#487c38";
  ctx.beginPath();
  ctx.moveTo(bx - 0.4, by - h + 2.5);
  ctx.quadraticCurveTo(bx - 3.4, by - h * 0.46, bx - 1.5, by - 3.5);
  ctx.lineTo(bx + 0.3, by - 3.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// 1. PORTICI DI BOLOGNA — Salita ad arcate del Portico di San Luca + Cupola barocca sul colle
function buildWonderPorticiBologna(): HTMLCanvasElement {
  const S = 160;
  const [c, ctx] = makeCanvas(S, S);
  const cx = 80;
  const cy = 110;
  const ink = "#3a2517";

  drawWonderPlinth(ctx, cx, cy + 4, 52, 22);

  // Colline morbide del Colle della Guardia
  const hillGrad = ctx.createLinearGradient(cx - 46, cy - 34, cx + 44, cy + 16);
  hillGrad.addColorStop(0, "#8eb658");
  hillGrad.addColorStop(0.55, "#749c45");
  hillGrad.addColorStop(1, "#577b34");
  ctx.fillStyle = hillGrad;
  ctx.strokeStyle = "#31481e";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx - 48, cy + 8);
  ctx.quadraticCurveTo(cx - 18, cy - 30, cx + 16, cy - 28);
  ctx.quadraticCurveTo(cx + 42, cy - 26, cx + 48, cy + 6);
  ctx.quadraticCurveTo(cx, cy + 20, cx - 48, cy + 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Santuario di San Luca in vetta (facciata laterale + pronao + grande cupola ellittica in cotto)
  const sx = cx + 18;
  const sy = cy - 26;

  // Tamburo e corpo in mattoni caldi
  ctx.fillStyle = "#d9925c";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.3;
  ctx.fillRect(sx - 18, sy - 16, 36, 17);
  ctx.strokeRect(sx - 18, sy - 16, 36, 17);
  ctx.fillStyle = "#b56c3c";
  ctx.fillRect(sx + 4, sy - 16, 14, 17);
  ctx.strokeRect(sx + 4, sy - 16, 14, 17);

  // Tamburo della cupola con micro-ombreggiatura sotto gronda e finestrelle
  ctx.fillStyle = "#e8bc84";
  ctx.beginPath();
  ctx.roundRect(sx - 13, sy - 27, 26, 12, 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "rgba(58, 37, 23, 0.25)";
  ctx.fillRect(sx - 12, sy - 26.5, 24, 2.2);
  ctx.fillStyle = "#4d2f1e";
  for (const fx of [-7, 0, 7]) {
    ctx.fillRect(sx + fx - 1.2, sy - 23.5, 2.4, 4.2);
  }

  // Cupola ellittica ramata / terracotta
  const domeGrad = ctx.createLinearGradient(sx - 13, sy - 42, sx + 13, sy - 26);
  domeGrad.addColorStop(0, "#5ba492");
  domeGrad.addColorStop(0.5, "#428575");
  domeGrad.addColorStop(1, "#2a5d52");
  ctx.fillStyle = domeGrad;
  ctx.beginPath();
  ctx.moveTo(sx - 13, sy - 26);
  ctx.quadraticCurveTo(sx - 12, sy - 42, sx, sy - 44);
  ctx.quadraticCurveTo(sx + 12, sy - 42, sx + 13, sy - 26);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Lanternino + croce
  ctx.fillStyle = "#f2dfb8";
  ctx.fillRect(sx - 2.6, sy - 50, 5.2, 6);
  ctx.strokeRect(sx - 2.6, sy - 50, 5.2, 6);
  ctx.beginPath();
  ctx.moveTo(sx, sy - 50);
  ctx.lineTo(sx, sy - 56);
  ctx.moveTo(sx - 2.5, sy - 53.5);
  ctx.lineTo(sx + 2.5, sy - 53.5);
  ctx.stroke();

  // Lunga teoria di arcate in prospettiva ascendente (il celebre Portico di San Luca!)
  const bays = 7;
  const x0 = cx - 41;
  const y0 = cy + 6;
  const x1 = sx - 13;
  const y1 = sy - 1;
  const bayH = 14;

  // Tetto continuo in coppi rossi sopra il portico
  ctx.fillStyle = "#b84f34";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.35;
  ctx.beginPath();
  ctx.moveTo(x0 - 2, y0 - bayH);
  ctx.quadraticCurveTo(cx - 12, cy - 22, x1, y1 - bayH);
  ctx.lineTo(x1 + 3, y1 - bayH + 4.5);
  ctx.quadraticCurveTo(cx - 10, cy - 17, x0 + 1, y0 - bayH + 4.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  for (let i = 0; i < bays; i++) {
    const tA = i / bays;
    const tB = (i + 1) / bays;
    const ax = x0 + (x1 - x0) * tA;
    const ay = y0 + (y1 - y0) * tA - Math.sin(tA * Math.PI) * 5;
    const bx = x0 + (x1 - x0) * tB;
    const by = y0 + (y1 - y0) * tB - Math.sin(tB * Math.PI) * 5;
    const mx = (ax + bx) * 0.5;
    const my = (ay + by) * 0.5;

    // Parete di sfondo scura sotto il portico
    ctx.fillStyle = "#5c3424";
    ctx.beginPath();
    ctx.moveTo(ax, ay + 1);
    ctx.lineTo(ax, ay - bayH + 4);
    ctx.lineTo(bx, by - bayH + 4);
    ctx.lineTo(bx, by + 1);
    ctx.closePath();
    ctx.fill();

    // Arco in terracotta/crema frontale
    ctx.fillStyle = "#e8c494";
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(ax, ay - bayH + 4);
    ctx.lineTo(bx, by - bayH + 4);
    ctx.lineTo(bx, by);
    ctx.lineTo(bx - 2.1, by);
    ctx.lineTo(bx - 2.1, by - 5.5);
    ctx.arc(mx, my - 5.5, Math.max(2.2, (bx - ax) * 0.34), 0, Math.PI, true);
    ctx.lineTo(ax + 2.1, ay);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  drawMiniCypress(ctx, sx + 22, sy + 2, 22);
  drawMiniCypress(ctx, cx - 22, cy + 12, 16);
  drawWonderStarBadge(ctx, cx + 38, cy + 16);
  return c;
}

// 2. MONUMENTI PALEOCRISTIANI DI RAVENNA — Basilica ottagonale di San Vitale + Galla Placidia
function buildWonderRavenna(): HTMLCanvasElement {
  const S = 160;
  const [c, ctx] = makeCanvas(S, S);
  const cx = 78;
  const cy = 108;
  const ink = "#3a2216";

  drawWonderPlinth(ctx, cx, cy + 4, 50, 22);

  // Sagrato caldo
  ctx.fillStyle = "#d9c49e";
  ctx.strokeStyle = "#7a5e3c";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 2, 42, 17, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Mausoleo di Galla Placidia in primo piano a sinistra (piccolo edificio cruciforme laterizio)
  const gx = cx - 28;
  const gy = cy + 3;
  ctx.fillStyle = "#c9744d";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.2;
  ctx.fillRect(gx - 10, gy - 14, 20, 14);
  ctx.strokeRect(gx - 10, gy - 14, 20, 14);
  ctx.fillStyle = "#9d5034";
  ctx.fillRect(gx + 1, gy - 14, 9, 14);
  ctx.strokeRect(gx + 1, gy - 14, 9, 14);
  ctx.fillStyle = "#a8442a";
  ctx.beginPath();
  ctx.moveTo(gx - 12, gy - 14);
  ctx.lineTo(gx, gy - 23);
  ctx.lineTo(gx + 12, gy - 14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Corpo ottagonale inferiore di San Vitale (mattoni sottili ravennati)
  const bx = cx + 6;
  const by = cy - 2;
  const drawOctPrism = (
    px: number,
    py: number,
    rx: number,
    ry: number,
    h: number,
    faces: [string, string, string]
  ) => {
    const pts = [
      px - rx, py - ry * 0.2,
      px - rx * 0.42, py + ry * 0.72,
      px + rx * 0.42, py + ry * 0.72,
      px + rx, py - ry * 0.2,
    ];
    for (let i = 0; i < 3; i++) {
      const xA = pts[i * 2];
      const yA = pts[i * 2 + 1];
      const xB = pts[(i + 1) * 2];
      const yB = pts[(i + 1) * 2 + 1];
      ctx.fillStyle = faces[i];
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(xA, yA);
      ctx.lineTo(xA, yA - h);
      ctx.lineTo(xB, yB - h);
      ctx.lineTo(xB, yB);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  };

  // Livello 1: ambulacro ottagonale
  drawOctPrism(bx, by, 28, 12, 24, ["#d8885c", "#c67248", "#9c5232"]);

  // Trifore e archetti con bagliore d'oro/turchese dei mosaici bizantini
  for (const ox of [-16, 0, 15]) {
    ctx.fillStyle = ox === 0 ? "#4fd1c5" : "#f4c856";
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.roundRect(bx + ox - 3.5, by - 13, 7, 10, [3.5, 3.5, 0, 0]);
    ctx.fill();
    ctx.stroke();
  }

  // Tetto spiovente dell'ambulacro
  ctx.fillStyle = "#aa462a";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(bx - 30, by - 24);
  ctx.lineTo(bx - 16, by - 33);
  ctx.lineTo(bx + 16, by - 33);
  ctx.lineTo(bx + 30, by - 24);
  ctx.lineTo(bx + 12, by - 16);
  ctx.lineTo(bx - 12, by - 16);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Livello 2: alto tiburio ottagonale
  drawOctPrism(bx, by - 28, 17, 7.5, 22, ["#df9668", "#cc7b4e", "#a25937"]);
  for (const ox of [-9, 0, 9]) {
    ctx.fillStyle = "#f9d668";
    ctx.strokeStyle = ink;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.roundRect(bx + ox - 2.3, by - 45, 4.6, 8, [2.3, 2.3, 0, 0]);
    ctx.fill();
    ctx.stroke();
  }

  // Tetto piramidale del tiburio + croce bizantina
  ctx.fillStyle = "#b84e30";
  ctx.beginPath();
  ctx.moveTo(bx - 19, by - 50);
  ctx.lineTo(bx, by - 66);
  ctx.lineTo(bx + 19, by - 50);
  ctx.lineTo(bx + 7, by - 44);
  ctx.lineTo(bx - 7, by - 44);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#8f341c";
  ctx.beginPath();
  ctx.moveTo(bx, by - 66);
  ctx.lineTo(bx + 19, by - 50);
  ctx.lineTo(bx + 7, by - 44);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = "#f7d778";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(bx, by - 66);
  ctx.lineTo(bx, by - 73);
  ctx.moveTo(bx - 2.5, by - 70);
  ctx.lineTo(bx + 2.5, by - 70);
  ctx.stroke();

  drawMiniCypress(ctx, cx + 38, cy + 4, 24);
  drawMiniCypress(ctx, cx - 42, cy - 2, 18);
  drawWonderStarBadge(ctx, cx + 36, cy + 16);
  return c;
}

// 3. DUOMO DI MODENA E TORRE GHIRLANDINA — Pietra d'Istria chiara, rosone, protiro e guglia ottagonale
function buildWonderModena(): HTMLCanvasElement {
  const S = 160;
  const [c, ctx] = makeCanvas(S, S);
  const cx = 80;
  const cy = 110;
  const ink = "#3a2e22";

  drawWonderPlinth(ctx, cx, cy + 4, 50, 22);

  // Piazza Grande lastricata chiara
  ctx.fillStyle = "#dfd4bc";
  ctx.strokeStyle = "#7a684c";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 2, 42, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // DUOMO ROMANICO DI WILIGELMO (a sinistra, marmo bianco-avorio)
  const dx = cx - 14;
  const dy = cy + 2;

  // Navata laterale destra in profondità
  ctx.fillStyle = "#d5ccb6";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(dx + 14, dy);
  ctx.lineTo(dx + 28, dy - 7);
  ctx.lineTo(dx + 28, dy - 31);
  ctx.lineTo(dx + 14, dy - 26);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Tetto in cotto della navata
  ctx.fillStyle = "#b85538";
  ctx.beginPath();
  ctx.moveTo(dx + 12, dy - 28);
  ctx.lineTo(dx + 28, dy - 35);
  ctx.lineTo(dx + 28, dy - 29);
  ctx.lineTo(dx + 14, dy - 24);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Facciata a salienti in marmo bianco-avorio
  ctx.fillStyle = "#f6f0e2";
  ctx.beginPath();
  ctx.moveTo(dx - 17, dy);
  ctx.lineTo(dx - 17, dy - 22);
  ctx.lineTo(dx - 8, dy - 26);
  ctx.lineTo(dx - 8, dy - 34);
  ctx.lineTo(dx, dy - 42);
  ctx.lineTo(dx + 8, dy - 34);
  ctx.lineTo(dx + 8, dy - 26);
  ctx.lineTo(dx + 15, dy - 22);
  ctx.lineTo(dx + 15, dy);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Rosone centrale scuro con raggiera
  ctx.fillStyle = "#483c2e";
  ctx.beginPath();
  ctx.arc(dx, dy - 26, 5.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#f4ebd6";
  ctx.lineWidth = 1.0;
  ctx.stroke();

  // Loggetta ad archetti e Protiro sporgente
  ctx.fillStyle = "#e8dec8";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.1;
  ctx.fillRect(dx - 5.5, dy - 13, 11, 13);
  ctx.strokeRect(dx - 5.5, dy - 13, 11, 13);
  ctx.fillStyle = "#b95638";
  ctx.beginPath();
  ctx.moveTo(dx - 6.8, dy - 13);
  ctx.lineTo(dx, dy - 18.5);
  ctx.lineTo(dx + 6.8, dy - 13);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#3a281c";
  ctx.beginPath();
  ctx.roundRect(dx - 2.6, dy - 8.5, 5.2, 8.5, [2.6, 2.6, 0, 0]);
  ctx.fill();

  // TORRE GHIRLANDINA (a destra, slanciatissima in marmo chiaro + guglia ottagonale!)
  const tx = cx + 22;
  const ty = cy + 1;

  // Fusto quadrato in marmo crema (lato illuminato + lato in ombra)
  ctx.fillStyle = "#f3ecda";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.3;
  ctx.fillRect(tx - 8, ty - 58, 10, 58);
  ctx.strokeRect(tx - 8, ty - 58, 10, 58);
  ctx.fillStyle = "#cfc4ac";
  ctx.fillRect(tx + 2, ty - 58, 7, 58);
  ctx.strokeRect(tx + 2, ty - 58, 7, 58);

  // Bifore della cella campanaria
  ctx.fillStyle = "#3e3226";
  ctx.beginPath();
  ctx.roundRect(tx - 5.2, ty - 53, 4.4, 8, [2, 2, 0, 0]);
  ctx.roundRect(tx + 3.4, ty - 53, 3.6, 8, [1.8, 1.8, 0, 0]);
  ctx.fill();

  // Doppia cornice delle "ghirlande" con micro-ombra di contatto + lanterna ottagonale
  ctx.fillStyle = "rgba(42, 32, 22, 0.24)";
  ctx.fillRect(tx - 8, ty - 57.5, 17, 2.5);
  ctx.fillStyle = "#fff8e8";
  ctx.fillRect(tx - 9.5, ty - 61, 20, 4);
  ctx.strokeRect(tx - 9.5, ty - 61, 20, 4);

  ctx.fillStyle = "#ece2cb";
  ctx.fillRect(tx - 6.5, ty - 72, 14, 11);
  ctx.strokeRect(tx - 6.5, ty - 72, 14, 11);

  // Alta guglia piramidale iconica
  ctx.fillStyle = "#e8ddc6";
  ctx.beginPath();
  ctx.moveTo(tx - 7, ty - 72);
  ctx.lineTo(tx + 0.5, ty - 98);
  ctx.lineTo(tx + 7.5, ty - 72);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#bfb298";
  ctx.beginPath();
  ctx.moveTo(tx + 0.5, ty - 98);
  ctx.lineTo(tx + 7.5, ty - 72);
  ctx.lineTo(tx + 1.5, ty - 72);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Palla dorata sulla punta
  ctx.fillStyle = "#f4c852";
  ctx.beginPath();
  ctx.arc(tx + 0.5, ty - 100, 2.2, 0, Math.PI * 2);
  ctx.fill();

  drawWonderStarBadge(ctx, cx + 38, cy + 15);
  return c;
}

// 4. FERRARA ESTENSE — Castello Estense in mattoni rossi con 4 torri angolari e fossato azzurro
function buildWonderFerrara(): HTMLCanvasElement {
  const S = 160;
  const [c, ctx] = makeCanvas(S, S);
  const cx = 80;
  const cy = 104;
  const ink = "#3a1e14";

  drawWonderPlinth(ctx, cx, cy + 8, 54, 24);

  // Fossato d'acqua turchese intorno al Castello
  const moatGrad = ctx.createLinearGradient(cx - 50, cy - 16, cx + 50, cy + 28);
  moatGrad.addColorStop(0, "#4ca9cf");
  moatGrad.addColorStop(0.5, "#2f86b0");
  moatGrad.addColorStop(1, "#1e5c82");
  ctx.fillStyle = moatGrad;
  ctx.strokeStyle = "#163b54";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 4, 50, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Riflessi chiari morbidi sull'acqua del fossato
  ctx.strokeStyle = "rgba(210, 245, 255, 0.45)";
  ctx.lineWidth = 1.15;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(cx, cy + 5, 41, 0.22, 1.12);
  ctx.moveTo(cx - 32, cy + 14);
  ctx.lineTo(cx - 18, cy + 16);
  ctx.moveTo(cx + 18, cy - 10);
  ctx.lineTo(cx + 31, cy - 7);
  ctx.stroke();

  const drawCornerTower = (tx: number, ty: number, scale: number) => {
    const w = 13 * scale;
    const h = 30 * scale;
    ctx.fillStyle = "#c95b3e";
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.25;
    ctx.fillRect(tx - w * 0.5, ty - h, w, h);
    ctx.strokeRect(tx - w * 0.5, ty - h, w, h);
    ctx.fillStyle = "#943b26";
    ctx.fillRect(tx + 1, ty - h, w * 0.5 - 1, h);
    ctx.strokeRect(tx + 1, ty - h, w * 0.5 - 1, h);

    // Merlatura bianca superiore (beccatelli estensi) + ombra di contatto sotto cornice
    ctx.fillStyle = "rgba(38, 20, 14, 0.26)";
    ctx.fillRect(tx - w * 0.5, ty - h, w, 3.0);
    ctx.fillStyle = "#efe0c4";
    ctx.fillRect(tx - w * 0.62, ty - h - 4, w * 1.24, 5);
    ctx.strokeRect(tx - w * 0.62, ty - h - 4, w * 1.24, 5);

    // Tetto a padiglione piramidale in coppi
    ctx.fillStyle = "#a33c26";
    ctx.beginPath();
    ctx.moveTo(tx - w * 0.65, ty - h - 4);
    ctx.lineTo(tx, ty - h - 14 * scale);
    ctx.lineTo(tx + w * 0.65, ty - h - 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  };

  // Due torri posteriori
  drawCornerTower(cx - 21, cy - 10, 0.88);
  drawCornerTower(cx + 21, cy - 10, 0.88);

  // Cortina centrale merlata del Castello Estense
  ctx.fillStyle = "#c4563a";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.3;
  ctx.fillRect(cx - 26, cy - 26, 52, 26);
  ctx.strokeRect(cx - 26, cy - 26, 52, 26);

  // Rivellino d'ingresso con ponte levatoio sull'acqua
  ctx.fillStyle = "#e0c898";
  ctx.fillRect(cx - 5, cy - 6, 10, 14);
  ctx.strokeRect(cx - 5, cy - 6, 10, 14);
  ctx.fillStyle = "#362018";
  ctx.beginPath();
  ctx.roundRect(cx - 4, cy - 12, 8, 9, [4, 4, 0, 0]);
  ctx.fill();

  // Due torri anteriori principali (Leoni e Santa Caterina)
  drawCornerTower(cx - 25, cy + 4, 1.0);
  drawCornerTower(cx + 25, cy + 4, 1.0);

  drawWonderStarBadge(ctx, cx + 38, cy + 16);
  return c;
}

// 5. CARSISMO NELLE EVAPORITI E GROTTE — Rupi argentee di selenite + Grotta carsica con risorgiva
function buildWonderGessi(): HTMLCanvasElement {
  const S = 160;
  const [c, ctx] = makeCanvas(S, S);
  const cx = 80;
  const cy = 108;
  const ink = "#302b24";

  drawWonderPlinth(ctx, cx, cy + 4, 50, 22);

  // Basamento verde appenninico intorno alla rupe gessosa
  ctx.fillStyle = "#5f8c3a";
  ctx.strokeStyle = "#2b4218";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 3, 44, 17, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Creste e strati inclinati di gesso cristallino argento-perla / ocra chiara
  const facets: [number[][], string][] = [
    [
      [
        [cx - 38, cy + 2],
        [cx - 22, cy - 42],
        [cx - 4, cy - 46],
        [cx - 8, cy + 4],
      ],
      "#e8eef2",
    ],
    [
      [
        [cx - 4, cy - 46],
        [cx + 18, cy - 56],
        [cx + 30, cy - 12],
        [cx - 8, cy + 4],
      ],
      "#cdd6dc",
    ],
    [
      [
        [cx + 18, cy - 56],
        [cx + 38, cy - 28],
        [cx + 41, cy + 4],
        [cx + 22, cy + 6],
      ],
      "#8d98a1",
    ],
    [
      [
        [cx - 22, cy - 42],
        [cx - 10, cy - 26],
        [cx - 18, cy + 4],
        [cx - 38, cy + 2],
      ],
      "#b7c0c6",
    ],
  ];

  for (const [pts, col] of facets) {
    ctx.fillStyle = col;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.35;
    ctx.beginPath();
    pts.forEach(([x, y], idx) => {
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Venature cristalline brillanti sulla selenite
  ctx.strokeStyle = "rgba(255, 255, 255, 0.72)";
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(cx - 16, cy - 35);
  ctx.lineTo(cx - 6, cy - 14);
  ctx.moveTo(cx + 6, cy - 45);
  ctx.lineTo(cx + 18, cy - 24);
  ctx.stroke();

  // Bocca scura della grotta carsica alla base
  ctx.fillStyle = "#161d24";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(cx - 10, cy + 5);
  ctx.quadraticCurveTo(cx - 9, cy - 17, cx + 2, cy - 17);
  ctx.quadraticCurveTo(cx + 13, cy - 17, cx + 14, cy + 5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Risorgiva sotterranea turchese che esce dalla grotta
  const streamGrad = ctx.createLinearGradient(cx, cy, cx + 8, cy + 20);
  streamGrad.addColorStop(0, "#5fe0eb");
  streamGrad.addColorStop(1, "#2a8cb8");
  ctx.fillStyle = streamGrad;
  ctx.beginPath();
  ctx.moveTo(cx - 5, cy + 4);
  ctx.quadraticCurveTo(cx + 2, cy + 2, cx + 9, cy + 5);
  ctx.quadraticCurveTo(cx + 14, cy + 13, cx + 2, cy + 16);
  ctx.quadraticCurveTo(cx - 10, cy + 14, cx - 5, cy + 4);
  ctx.closePath();
  ctx.fill();

  // Ciuffi di bosco appenninico sul crinale roccioso
  const bushes: [number, number, number, string][] = [
    [cx - 28, cy - 12, 6.2, "#467527"],
    [cx + 30, cy - 10, 6.8, "#52862e"],
    [cx - 12, cy - 46, 5.8, "#629c38"],
    [cx + 14, cy - 56, 6.0, "#599132"],
  ];
  for (const [bx, by, r, col] of bushes) {
    ctx.fillStyle = col;
    ctx.strokeStyle = "#263f14";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  drawWonderStarBadge(ctx, cx + 38, cy + 15);
  return c;
}

export function createWonderSprites(): Record<string, HTMLCanvasElement> {
  return {
    unesco_bo: buildWonderPorticiBologna(),
    unesco_ra: buildWonderRavenna(),
    unesco_mo: buildWonderModena(),
    unesco_fe: buildWonderFerrara(),
    unesco_gessi: buildWonderGessi(),
  };
}
