import { sportBackdrop } from "./backdrops";
import { sportOf, type DesignSpec } from "./design";
import { renderJerseyStills } from "./render3d";

/**
 * Team lineup poster: the kit's front as the hero, then every player's back with their
 * own name and number, over the venue for the sport. Sized for Instagram and WhatsApp.
 */

export const POSTER_FORMATS = {
  square: { w: 1080, h: 1080, label: "Square post (1080 × 1080)" },
  portrait: { w: 1080, h: 1350, label: "Instagram portrait (1080 × 1350)" },
  story: { w: 1080, h: 1920, label: "Story / WhatsApp status (1080 × 1920)" },
} as const;
export type PosterFormat = keyof typeof POSTER_FORMATS;

export const POSTER_THEMES = {
  venue: { label: "Venue", ink: "#FFFFFF", sub: "rgba(255,255,255,0.8)", panel: "rgba(15,23,42,0.45)" },
  night: { label: "Night", ink: "#FFFFFF", sub: "rgba(255,255,255,0.75)", panel: "rgba(255,255,255,0.06)" },
  chalk: { label: "Light", ink: "#0F172A", sub: "rgba(15,23,42,0.65)", panel: "rgba(15,23,42,0.05)" },
} as const;
export type PosterTheme = keyof typeof POSTER_THEMES;

export type PosterOptions = {
  format: PosterFormat;
  theme: PosterTheme;
  title: string;
  subtitle: string;
  footer: string;
  showHero: boolean;
};

function fitText(ctx: CanvasRenderingContext2D, text: string, maxW: number, size: number, weight = 800, family = "'Space Grotesk', Sora, Inter, sans-serif") {
  let s = size;
  do {
    ctx.font = `${weight} ${s}px ${family}`;
    if (ctx.measureText(text).width <= maxW) break;
    s -= 2;
  } while (s > 14);
  return s;
}

export async function renderPoster(spec: DesignSpec, o: PosterOptions) {
  const { w: W, h: H } = POSTER_FORMATS[o.format];
  const theme = POSTER_THEMES[o.theme];
  const players = spec.roster.length ? spec.roster : [{ id: "p", name: spec.previewName, number: spec.previewNumber, size: "" as const, phone: "", paid: false }];

  const shots = [
    ...(o.showHero ? [{ player: { name: "", number: spec.previewNumber }, view: "front" as const }] : []),
    ...players.map((p) => ({ player: { name: p.name, number: p.number }, view: "back" as const })),
  ];
  const stills = await renderJerseyStills(spec, shots, 720);
  const hero = o.showHero ? stills.shift()! : null;

  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;

  // background
  if (o.theme === "venue") {
    const bg = sportBackdrop(sportOf(spec.productId));
    const k = Math.max(W / bg.width, H / bg.height);
    ctx.drawImage(bg, (W - bg.width * k) / 2, (H - bg.height * k) / 2, bg.width * k, bg.height * k);
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "rgba(10,15,30,0.55)");
    g.addColorStop(0.45, "rgba(10,15,30,0.15)");
    g.addColorStop(1, "rgba(10,15,30,0.8)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  } else if (o.theme === "night") {
    const g = ctx.createRadialGradient(W / 2, H * 0.3, 50, W / 2, H * 0.4, H);
    g.addColorStop(0, "#1e2a44");
    g.addColorStop(1, "#070a12");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  } else {
    ctx.fillStyle = "#FAFAF7";
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "rgba(15,23,42,0.05)";
    for (let x = 0; x < W; x += 40) ctx.strokeRect(x, 0, 0.5, H);
    for (let y = 0; y < H; y += 40) ctx.strokeRect(0, y, W, 0.5);
  }

  const pad = 64;
  // title block
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#FF6B2C";
  ctx.fillRect(pad, pad, 56, 8);
  let s = fitText(ctx, o.subtitle.toUpperCase(), W - pad * 2, 26, 700, "Inter, sans-serif");
  ctx.fillStyle = theme.sub;
  ctx.fillText(o.subtitle.toUpperCase(), pad, pad + 50);
  s = fitText(ctx, o.title, W - pad * 2, o.format === "story" ? 104 : 88);
  ctx.fillStyle = theme.ink;
  ctx.fillText(o.title, pad, pad + 50 + s * 1.02);
  let y = pad + 50 + s * 1.02 + 28;

  const footerH = 70;
  const avail = H - y - footerH - pad / 2;

  // hero front jersey
  if (hero) {
    const heroH = Math.min(avail * (players.length > 1 ? 0.45 : 0.9), W * 0.62);
    ctx.drawImage(hero, (W - heroH) / 2, y - heroH * 0.06, heroH, heroH);
    y += heroH * 0.9;
  }

  // squad grid
  if (players.length > 1 || !hero) {
    const gridTop = y + 8;
    const gridH = H - gridTop - footerH - pad / 2;
    const gridW = W - pad * 2;
    let cols = 1;
    for (let cc = 1; cc <= 8; cc++) {
      const rows = Math.ceil(players.length / cc);
      const cell = Math.min(gridW / cc, gridH / rows);
      const best = Math.min(gridW / cols, gridH / Math.ceil(players.length / cols));
      if (cell > best) cols = cc;
    }
    const rows = Math.ceil(players.length / cols);
    const cell = Math.min(gridW / cols, gridH / rows);
    const ox = (W - cell * cols) / 2;
    ctx.fillStyle = theme.panel;
    roundRect(ctx, pad / 2, gridTop - 12, W - pad, cell * rows + 24, 28);
    ctx.fill();
    players.forEach((p, i) => {
      const col = i % cols, row = Math.floor(i / cols);
      // centre a short last row
      const inRow = row === rows - 1 ? players.length - row * cols : cols;
      const rx = ox + (cols - inRow) * cell * 0.5 + col * cell;
      const ry = gridTop + row * cell;
      const img = stills[i];
      const js = cell * 0.98;
      ctx.drawImage(img, rx + (cell - js) / 2, ry - cell * 0.04, js, js);
      const label = p.size ? `${p.name || "PLAYER"} · ${p.size}` : p.name || "PLAYER";
      const ls = fitText(ctx, label, cell * 0.9, Math.max(14, cell * 0.075), 700, "Inter, sans-serif");
      ctx.textAlign = "center";
      ctx.fillStyle = theme.sub;
      ctx.fillText(label, rx + cell / 2, ry + cell - ls * 0.3);
      ctx.textAlign = "left";
    });
  }

  // footer
  ctx.fillStyle = theme.sub;
  ctx.font = "600 24px Inter, sans-serif";
  ctx.fillText(o.footer, pad, H - pad / 2 - 6);
  ctx.textAlign = "right";
  ctx.fillStyle = "#FF6B2C";
  ctx.font = "800 26px 'Space Grotesk', Sora, sans-serif";
  ctx.fillText("kitloom", W - pad, H - pad / 2 - 6);
  ctx.textAlign = "left";
  return c;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
