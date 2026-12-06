// Glifi vettoriali ad alto DPI per Canvas 2D (sostituiscono le emoji di sistema su mappa, badge e banner)

export function drawPortGlyph(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color = "#eaf5ff"
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(1.2, r * 0.22);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  // Anello superiore
  ctx.beginPath();
  ctx.arc(x, y - r * 0.62, r * 0.22, 0, Math.PI * 2);
  ctx.stroke();

  // Fusto verticale + traversa
  ctx.beginPath();
  ctx.moveTo(x, y - r * 0.4);
  ctx.lineTo(x, y + r * 0.65);
  ctx.moveTo(x - r * 0.42, y - r * 0.14);
  ctx.lineTo(x + r * 0.42, y - r * 0.14);
  ctx.stroke();

  // Marre ricurve inferiori
  ctx.beginPath();
  ctx.arc(x, y + r * 0.08, r * 0.62, 0.22 * Math.PI, 0.78 * Math.PI);
  ctx.stroke();
  ctx.restore();
}

export function drawAirportGlyph(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color = "#eaf5ff"
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-Math.PI / 6);
  ctx.fillStyle = color;
  ctx.beginPath();
  // Fusoliera e ali stilizzate
  ctx.moveTo(r * 0.88, 0);
  ctx.lineTo(r * 0.22, -r * 0.16);
  ctx.lineTo(-r * 0.14, -r * 0.85);
  ctx.lineTo(-r * 0.34, -r * 0.85);
  ctx.lineTo(-r * 0.14, -r * 0.16);
  ctx.lineTo(-r * 0.62, -r * 0.12);
  ctx.lineTo(-r * 0.82, -r * 0.42);
  ctx.lineTo(-r * 0.94, -r * 0.42);
  ctx.lineTo(-r * 0.80, 0);
  ctx.lineTo(-r * 0.94, r * 0.42);
  ctx.lineTo(-r * 0.82, r * 0.42);
  ctx.lineTo(-r * 0.62, r * 0.12);
  ctx.lineTo(-r * 0.14, r * 0.16);
  ctx.lineTo(-r * 0.34, r * 0.85);
  ctx.lineTo(-r * 0.14, r * 0.85);
  ctx.lineTo(r * 0.22, r * 0.16);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawHydroGlyph(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color = "#b4ecff"
): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - r * 0.85);
  ctx.quadraticCurveTo(x + r * 0.72, y + r * 0.05, x + r * 0.56, y + r * 0.42);
  ctx.arc(x, y + r * 0.28, r * 0.56, 0.22, Math.PI - 0.22);
  ctx.quadraticCurveTo(x - r * 0.72, y + r * 0.05, x, y - r * 0.85);
  ctx.closePath();
  ctx.fill();

  // Riflesso chiaro interno
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = Math.max(0.9, r * 0.16);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(x - r * 0.14, y + r * 0.24, r * 0.24, Math.PI * 0.75, Math.PI * 1.15);
  ctx.stroke();
  ctx.restore();
}

export function drawThermalGlyph(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color = "#ffd088"
): void {
  ctx.save();
  ctx.fillStyle = color;
  // Fulmine/energia nitido ad alto contrasto
  ctx.beginPath();
  ctx.moveTo(x + r * 0.12, y - r * 0.88);
  ctx.lineTo(x - r * 0.48, y + r * 0.08);
  ctx.lineTo(x - r * 0.04, y + r * 0.08);
  ctx.lineTo(x - r * 0.16, y + r * 0.88);
  ctx.lineTo(x + r * 0.48, y - r * 0.08);
  ctx.lineTo(x + r * 0.04, y - r * 0.08);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawParkTreeGlyph(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color = "#96f2b4"
): void {
  ctx.save();
  ctx.fillStyle = color;
  // Chioma a due palchi
  ctx.beginPath();
  ctx.moveTo(x, y - r * 0.88);
  ctx.lineTo(x + r * 0.56, y - r * 0.06);
  ctx.lineTo(x + r * 0.26, y - r * 0.06);
  ctx.lineTo(x + r * 0.72, y + r * 0.54);
  ctx.lineTo(x - r * 0.72, y + r * 0.54);
  ctx.lineTo(x - r * 0.26, y - r * 0.06);
  ctx.lineTo(x - r * 0.56, y - r * 0.06);
  ctx.closePath();
  ctx.fill();

  // Fusto
  ctx.fillRect(x - r * 0.13, y + r * 0.52, r * 0.26, r * 0.34);
  ctx.restore();
}

function drawGearGlyph(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string
): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  const teeth = 8;
  for (let i = 0; i < teeth * 2; i++) {
    const rad = i % 2 === 0 ? r * 0.82 : r * 0.58;
    const ang = (i * Math.PI) / teeth;
    const px = x + Math.cos(ang) * rad;
    const py = y + Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.arc(x, y, r * 0.28, 0, Math.PI * 2, true);
  ctx.fill("evenodd");
  ctx.restore();
}

function drawWheatGlyph(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(1.1, r * 0.18);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x, y + r * 0.8);
  ctx.lineTo(x, y - r * 0.65);
  ctx.stroke();

  for (const dy of [-0.42, -0.05, 0.32]) {
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(
        x + side * r * 0.28,
        y + dy * r,
        r * 0.24,
        r * 0.13,
        side * -0.55,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawSunGlyph(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string
): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.0, r * 0.18);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(x, y, r * 0.40, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r * 0.56, y + Math.sin(a) * r * 0.56);
    ctx.lineTo(x + Math.cos(a) * r * 0.82, y + Math.sin(a) * r * 0.82);
    ctx.stroke();
  }
  ctx.restore();
}

function drawTempleGlyph(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string
): void {
  ctx.save();
  ctx.fillStyle = color;
  // Frontone triangolare
  ctx.beginPath();
  ctx.moveTo(x, y - r * 0.82);
  ctx.lineTo(x + r * 0.78, y - r * 0.30);
  ctx.lineTo(x - r * 0.78, y - r * 0.30);
  ctx.closePath();
  ctx.fill();
  // Colonne + stilobate
  for (const cx of [-0.46, 0, 0.46]) {
    ctx.fillRect(x + cx * r - r * 0.11, y - r * 0.22, r * 0.22, r * 0.72);
  }
  ctx.fillRect(x - r * 0.74, y + r * 0.54, r * 1.48, r * 0.22);
  ctx.restore();
}

function drawStarGlyph(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string
): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r * 0.84 : r * 0.36;
    const ang = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = x + Math.cos(ang) * rad;
    const py = y + Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawCampusGlyph(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string
): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.0, r * 0.16);
  ctx.beginPath();
  ctx.moveTo(x, y - r * 0.65);
  ctx.lineTo(x + r * 0.85, y - r * 0.18);
  ctx.lineTo(x, y + r * 0.28);
  ctx.lineTo(x - r * 0.85, y - r * 0.18);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(x - r * 0.48, y + r * 0.08);
  ctx.lineTo(x - r * 0.48, y + r * 0.52);
  ctx.quadraticCurveTo(x, y + r * 0.75, x + r * 0.48, y + r * 0.52);
  ctx.lineTo(x + r * 0.48, y + r * 0.08);
  ctx.stroke();
  ctx.restore();
}

function drawTheaterGlyph(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(1.1, r * 0.18);
  ctx.beginPath();
  ctx.moveTo(x - r * 0.62, y - r * 0.58);
  ctx.lineTo(x + r * 0.62, y - r * 0.58);
  ctx.lineTo(x + r * 0.54, y + r * 0.22);
  ctx.quadraticCurveTo(x, y + r * 0.78, x - r * 0.54, y + r * 0.22);
  ctx.closePath();
  ctx.stroke();
  // Occhi e sorriso della maschera
  ctx.beginPath();
  ctx.arc(x - r * 0.22, y - r * 0.14, r * 0.11, 0, Math.PI * 2);
  ctx.arc(x + r * 0.22, y - r * 0.14, r * 0.11, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y + r * 0.10, r * 0.24, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  ctx.restore();
}

function drawCoinGlyph(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.2, r * 0.2);
  ctx.beginPath();
  ctx.arc(x, y, r * 0.72, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x, y - r * 0.36);
  ctx.lineTo(x, y + r * 0.36);
  ctx.moveTo(x - r * 0.24, y - r * 0.18);
  ctx.lineTo(x + r * 0.24, y - r * 0.18);
  ctx.moveTo(x - r * 0.24, y + r * 0.18);
  ctx.lineTo(x + r * 0.24, y + r * 0.18);
  ctx.stroke();
  ctx.restore();
}

function drawFlaskGlyph(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.1, r * 0.18);
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(x - r * 0.22, y - r * 0.74);
  ctx.lineTo(x + r * 0.22, y - r * 0.74);
  ctx.moveTo(x - r * 0.16, y - r * 0.74);
  ctx.lineTo(x - r * 0.16, y - r * 0.20);
  ctx.lineTo(x - r * 0.60, y + r * 0.56);
  ctx.lineTo(x + r * 0.60, y + r * 0.56);
  ctx.lineTo(x + r * 0.16, y - r * 0.20);
  ctx.lineTo(x + r * 0.16, y - r * 0.74);
  ctx.stroke();
  ctx.restore();
}

function drawScaleGlyph(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.1, r * 0.18);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x, y - r * 0.70);
  ctx.lineTo(x, y + r * 0.64);
  ctx.moveTo(x - r * 0.42, y + r * 0.64);
  ctx.lineTo(x + r * 0.42, y + r * 0.64);
  ctx.moveTo(x - r * 0.65, y - r * 0.36);
  ctx.lineTo(x + r * 0.65, y - r * 0.36);
  ctx.moveTo(x - r * 0.65, y - r * 0.36);
  ctx.lineTo(x - r * 0.80, y + r * 0.12);
  ctx.lineTo(x - r * 0.48, y + r * 0.12);
  ctx.closePath();
  ctx.moveTo(x + r * 0.65, y - r * 0.36);
  ctx.lineTo(x + r * 0.48, y + r * 0.12);
  ctx.lineTo(x + r * 0.80, y + r * 0.12);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

function drawPotteryGlyph(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string
): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x - r * 0.34, y - r * 0.72);
  ctx.lineTo(x + r * 0.34, y - r * 0.72);
  ctx.lineTo(x + r * 0.22, y - r * 0.42);
  ctx.quadraticCurveTo(x + r * 0.68, y + r * 0.04, x + r * 0.34, y + r * 0.72);
  ctx.lineTo(x - r * 0.34, y + r * 0.72);
  ctx.quadraticCurveTo(x - r * 0.68, y + r * 0.04, x - r * 0.22, y - r * 0.42);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawDistrictGlyph(
  ctx: CanvasRenderingContext2D,
  districtId: string,
  x: number,
  y: number,
  r: number,
  color = "#ffffff"
): void {
  if (districtId === "industrial") return drawGearGlyph(ctx, x, y, r, color);
  if (districtId === "campus") return drawCampusGlyph(ctx, x, y, r, color);
  if (districtId === "harbor") return drawPortGlyph(ctx, x, y, r, color);
  if (districtId === "tourism") return drawSunGlyph(ctx, x, y, r, color);
  if (districtId === "theater") return drawTheaterGlyph(ctx, x, y, r, color);
  if (districtId === "finance") return drawCoinGlyph(ctx, x, y, r, color);
  return drawThermalGlyph(ctx, x, y, r, color);
}

export function drawSpecGlyph(
  ctx: CanvasRenderingContext2D,
  specTitle: string,
  x: number,
  y: number,
  r: number,
  color = "#f2dca6"
): void {
  if (specTitle.includes("Metropoli")) return drawTempleGlyph(ctx, x, y, r, color);
  if (specTitle.includes("macchine") || specTitle.includes("motori")) {
    return drawGearGlyph(ctx, x, y, r, color);
  }
  if (specTitle.includes("ceramica")) return drawPotteryGlyph(ctx, x, y, r, color);
  if (specTitle.includes("cibo")) return drawWheatGlyph(ctx, x, y, r, color);
  if (specTitle.includes("turistica")) return drawSunGlyph(ctx, x, y, r, color);
  if (specTitle.includes("portuale")) return drawPortGlyph(ctx, x, y, r, color);
  if (specTitle.includes("scarpa") || specTitle.includes("moda")) {
    return drawTheaterGlyph(ctx, x, y, r, color);
  }
  if (specTitle.includes("mobile")) return drawTempleGlyph(ctx, x, y, r, color);
  if (specTitle.includes("chimica")) return drawFlaskGlyph(ctx, x, y, r, color);
  if (specTitle.includes("servizi")) return drawScaleGlyph(ctx, x, y, r, color);
  return drawStarGlyph(ctx, x, y, r, color);
}
