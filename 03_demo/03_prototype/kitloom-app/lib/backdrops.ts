/**
 * Venue backdrops for the 3D view, painted in code (no image files needed) and shown blurred,
 * like a shallow depth-of-field product photo. One per sport.
 * Swap any of them for a real licensed photo later by returning an image instead.
 */

export type Sport = "Football" | "Cricket" | "Kabaddi" | "Volleyball" | "Esports" | "Corporate";

export const SPORTS: Sport[] = ["Football", "Cricket", "Kabaddi", "Volleyball", "Esports", "Corporate"];

const W = 1600;
const H = 1000;

/** Deterministic pseudo-random numbers, so a backdrop looks the same on every render. */
function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function crowd(ctx: CanvasRenderingContext2D, y0: number, y1: number, colours: string[], seed: number, density = 1) {
  const r = rng(seed);
  const rows = Math.round((y1 - y0) / 9);
  for (let i = 0; i < rows; i++) {
    const y = y0 + i * ((y1 - y0) / rows);
    const step = 7 + i * 0.15;
    for (let x = 0; x < W; x += step) {
      if (r() > 0.82 * density) continue;
      ctx.fillStyle = colours[Math.floor(r() * colours.length)];
      ctx.fillRect(x + r() * 3, y + r() * 3, 4 + r() * 2, 5 + r() * 2);
    }
  }
}

function floodlight(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, size);
  g.addColorStop(0, "rgba(255,255,240,1)");
  g.addColorStop(0.15, "rgba(255,250,220,0.85)");
  g.addColorStop(1, "rgba(255,250,220,0)");
  ctx.fillStyle = g;
  ctx.fillRect(x - size, y - size, size * 2, size * 2);
  ctx.fillStyle = "rgba(30,34,44,0.9)";
  ctx.fillRect(x - 3, y + 20, 6, 260);
}

/** Perspective trapezoid for a playing surface: far edge at yFar, near edge off the bottom. */
function surface(ctx: CanvasRenderingContext2D, yFar: number, farInset: number, fill: string | CanvasGradient) {
  ctx.beginPath();
  ctx.moveTo(farInset, yFar);
  ctx.lineTo(W - farInset, yFar);
  ctx.lineTo(W + 400, H);
  ctx.lineTo(-400, H);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function stands(ctx: CanvasRenderingContext2D, top: number, bottom: number, base: string, crowdColours: string[], seed: number) {
  ctx.fillStyle = base;
  ctx.fillRect(0, top, W, bottom - top);
  crowd(ctx, top + 10, bottom - 8, crowdColours, seed);
  // tier lines
  ctx.fillStyle = "rgba(0,0,0,0.25)";
  for (let y = top + 60; y < bottom; y += 70) ctx.fillRect(0, y, W, 5);
}

const CROWD = ["#e5e7eb", "#1d4ed8", "#dc2626", "#facc15", "#111827", "#f97316", "#16a34a", "#f3f4f6", "#6b7280"];

function football(ctx: CanvasRenderingContext2D) {
  const sky = ctx.createLinearGradient(0, 0, 0, 380);
  sky.addColorStop(0, "#0b1530");
  sky.addColorStop(1, "#24375f");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  stands(ctx, 170, 520, "#1f2937", CROWD, 7);
  // advertising boards
  const ads = ["#0e7c7b", "#ff6b2c", "#1d4ed8", "#c6f432", "#dc2626"];
  for (let x = 0, i = 0; x < W; x += 180, i++) {
    ctx.fillStyle = ads[i % ads.length];
    ctx.fillRect(x, 520, 176, 26);
  }
  // pitch with mowing stripes
  surface(ctx, 546, 0, "#2f8f3a");
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, 546);
  ctx.lineTo(W, 546);
  ctx.lineTo(W + 400, H);
  ctx.lineTo(-400, H);
  ctx.clip();
  for (let i = -8; i < 16; i += 2) {
    ctx.fillStyle = "rgba(255,255,255,0.07)";
    ctx.beginPath();
    const x0 = (i * W) / 10;
    ctx.moveTo(x0, 546);
    ctx.lineTo(x0 + W / 10, 546);
    ctx.lineTo(x0 * 1.5 + W / 7 - 200, H);
    ctx.lineTo(x0 * 1.5 - 200, H);
    ctx.fill();
  }
  ctx.strokeStyle = "rgba(255,255,255,0.85)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(W / 2, 700, 260, 70, 0, 0, Math.PI * 2);
  ctx.moveTo(W / 2, 546);
  ctx.lineTo(W / 2, H);
  ctx.stroke();
  ctx.restore();
  floodlight(ctx, 160, 90, 170);
  floodlight(ctx, W - 160, 90, 170);
  floodlight(ctx, W / 2 - 380, 60, 120);
  floodlight(ctx, W / 2 + 380, 60, 120);
}

function cricket(ctx: CanvasRenderingContext2D) {
  const sky = ctx.createLinearGradient(0, 0, 0, 420);
  sky.addColorStop(0, "#5aa7e8");
  sky.addColorStop(1, "#cfe8f7");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  // clouds
  ctx.fillStyle = "rgba(255,255,255,0.8)";
  [[260, 120, 90], [340, 110, 70], [1180, 90, 100], [1270, 100, 70]].forEach(([x, y, r]) => {
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
  });
  stands(ctx, 260, 500, "#cbd5e1", ["#f8fafc", "#1d4ed8", "#facc15", "#f97316", "#e5e7eb", "#0e7c7b"], 11);
  // sight screen
  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(W / 2 - 140, 300, 280, 200);
  // outfield oval
  surface(ctx, 500, 0, "#5fae4b");
  ctx.fillStyle = "rgba(255,255,255,0.08)";
  for (let r = 1; r < 8; r += 2) {
    ctx.beginPath();
    ctx.ellipse(W / 2, 900, 220 * r, 70 * r, 0, Math.PI, Math.PI * 2);
    ctx.lineTo(W / 2 - 220 * (r + 1), 900);
    ctx.ellipse(W / 2, 900, 220 * (r + 1), 70 * (r + 1), 0, Math.PI * 2, Math.PI, true);
    ctx.fill();
  }
  // pitch strip
  ctx.fillStyle = "#c8a878";
  ctx.beginPath();
  ctx.moveTo(W / 2 - 40, 560);
  ctx.lineTo(W / 2 + 40, 560);
  ctx.lineTo(W / 2 + 120, H);
  ctx.lineTo(W / 2 - 120, H);
  ctx.fill();
  // boundary rope
  ctx.strokeStyle = "rgba(255,255,255,0.8)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(W / 2, 1150, 1100, 630, 0, Math.PI * 1.05, Math.PI * 1.95);
  ctx.stroke();
}

function indoor(ctx: CanvasRenderingContext2D, floor: string, inner: string, border: string, line: string, seed: number) {
  const g = ctx.createLinearGradient(0, 0, 0, 500);
  g.addColorStop(0, "#07080d");
  g.addColorStop(1, "#1a1f2b");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  stands(ctx, 230, 530, "#141821", ["#374151", "#6b7280", "#d1d5db", "#f97316", "#facc15", "#1d4ed8"], seed);
  // spotlights from the roof
  for (const x of [250, 650, 950, 1350]) {
    const beam = ctx.createLinearGradient(x, 0, x, 700);
    beam.addColorStop(0, "rgba(255,255,230,0.55)");
    beam.addColorStop(1, "rgba(255,255,230,0)");
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(x - 20, 0);
    ctx.lineTo(x + 20, 0);
    ctx.lineTo(x + 220, 700);
    ctx.lineTo(x - 220, 700);
    ctx.fill();
    floodlight(ctx, x, 30, 80);
  }
  surface(ctx, 560, 0, floor);
  surface(ctx, 600, 240, border);
  surface(ctx, 630, 330, inner);
  ctx.strokeStyle = line;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(W / 2, 630);
  ctx.lineTo(W / 2, H);
  ctx.stroke();
}

function kabaddi(ctx: CanvasRenderingContext2D) {
  indoor(ctx, "#0f172a", "#2563eb", "#f59e0b", "rgba(255,255,255,0.85)", 21);
}

function volleyball(ctx: CanvasRenderingContext2D) {
  indoor(ctx, "#b45309", "#ea580c", "#1d4ed8", "rgba(255,255,255,0.9)", 31);
  // net
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.fillRect(220, 470, W - 440, 8);
  ctx.strokeStyle = "rgba(20,20,20,0.5)";
  ctx.lineWidth = 1;
  for (let x = 220; x < W - 220; x += 14) {
    ctx.beginPath();
    ctx.moveTo(x, 478);
    ctx.lineTo(x, 560);
    ctx.stroke();
  }
}

function esports(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = "#06040f";
  ctx.fillRect(0, 0, W, H);
  // big LED screen
  const s = ctx.createLinearGradient(400, 120, 1200, 460);
  s.addColorStop(0, "#6d28d9");
  s.addColorStop(0.5, "#0ea5e9");
  s.addColorStop(1, "#c6f432");
  ctx.fillStyle = s;
  ctx.fillRect(380, 120, 840, 360);
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  for (let y = 120; y < 480; y += 6) ctx.fillRect(380, y, 840, 2);
  // neon strips
  const neon = (x: number, c: string) => {
    const g = ctx.createLinearGradient(x - 40, 0, x + 40, 0);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(0.5, c);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - 40, 0, 80, 700);
  };
  neon(140, "#ec4899");
  neon(W - 140, "#22d3ee");
  // stage + desks
  surface(ctx, 560, 0, "#111827");
  ctx.fillStyle = "#1f2937";
  ctx.fillRect(300, 560, 360, 70);
  ctx.fillRect(W - 660, 560, 360, 70);
  ctx.fillStyle = "#22d3ee";
  ctx.fillRect(300, 560, 360, 6);
  ctx.fillStyle = "#ec4899";
  ctx.fillRect(W - 660, 560, 360, 6);
  crowd(ctx, 760, H, ["#a78bfa", "#22d3ee", "#f472b6", "#e5e7eb"], 41, 0.6);
}

function corporate(ctx: CanvasRenderingContext2D) {
  const sky = ctx.createLinearGradient(0, 0, 0, 520);
  sky.addColorStop(0, "#f59e0b");
  sky.addColorStop(0.55, "#fcd9a8");
  sky.addColorStop(1, "#e2e8f0");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  // office towers
  const r = rng(51);
  for (let x = -20; x < W; x += 90 + r() * 60) {
    const h = 180 + r() * 300;
    const w = 70 + r() * 60;
    ctx.fillStyle = `rgba(${40 + r() * 30},${55 + r() * 30},${80 + r() * 30},0.95)`;
    ctx.fillRect(x, 520 - h, w, h);
    ctx.fillStyle = "rgba(255,220,150,0.55)";
    for (let wy = 530 - h; wy < 510; wy += 18)
      for (let wx = x + 8; wx < x + w - 8; wx += 14) if (r() > 0.45) ctx.fillRect(wx, wy, 7, 9);
  }
  // turf with fence
  surface(ctx, 520, 0, "#3f9f4a");
  ctx.fillStyle = "rgba(20,30,40,0.55)";
  ctx.fillRect(0, 500, W, 22);
  ctx.strokeStyle = "rgba(255,255,255,0.7)";
  ctx.lineWidth = 4;
  ctx.strokeRect(200, 600, W - 400, 600);
  floodlight(ctx, 120, 260, 110);
  floodlight(ctx, W - 120, 260, 110);
}

const PAINTERS: Record<Sport, (ctx: CanvasRenderingContext2D) => void> = {
  Football: football,
  Cricket: cricket,
  Kabaddi: kabaddi,
  Volleyball: volleyball,
  Esports: esports,
  Corporate: corporate,
};

const cache = new Map<Sport, HTMLCanvasElement>();

/** Returns the backdrop for a sport, already blurred. */
export function sportBackdrop(sport: Sport) {
  const hit = cache.get(sport);
  if (hit) return hit;
  const raw = document.createElement("canvas");
  raw.width = W;
  raw.height = H;
  PAINTERS[sport](raw.getContext("2d")!);
  const out = document.createElement("canvas");
  out.width = W;
  out.height = H;
  const ctx = out.getContext("2d")!;
  ctx.filter = "blur(14px) saturate(1.05)";
  ctx.drawImage(raw, -40, -40, W + 80, H + 80);
  ctx.filter = "none";
  // soft vignette keeps the jersey the brightest thing in frame
  const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.25, W / 2, H / 2, H * 0.9);
  v.addColorStop(0, "rgba(0,0,0,0)");
  v.addColorStop(1, "rgba(0,0,0,0.35)");
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
  cache.set(sport, out);
  return out;
}
