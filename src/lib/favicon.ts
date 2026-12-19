// Draws the CRT-favicon on a canvas so the tab can follow the channel colour.

const ACCENT_HEX: Record<string, string> = {
  "var(--color-cyan)": "#22d3ee",
  "var(--color-green)": "#4ade80",
  "var(--color-amber)": "#fbbf24",
  "var(--color-violet)": "#a78bfa",
  "var(--color-warn)": "#fb923c",
};

const cache = new Map<string, string>();
let current = "";

function mix(hex: string, target: number, amount: number) {
  const n = Number.parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const ch = (v: number) => Math.round(v + (target - v) * amount);
  return `rgb(${ch(r)}, ${ch(g)}, ${ch(b)})`;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function crtFaviconUrl(accent: string | null): string {
  const base = accent ? (ACCENT_HEX[accent] ?? null) : null;
  const key = base ?? "off";
  const hit = cache.get(key);
  if (hit) return hit;
  if (typeof document === "undefined") return "/favicon.png";
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "/favicon.png";

  // casing: rounded tube, no buttons or details
  const casing = ctx.createLinearGradient(0, 8, 0, 56);
  casing.addColorStop(0, "#2c3542");
  casing.addColorStop(0.45, "#1a212b");
  casing.addColorStop(1, "#0e131a");
  roundRect(ctx, 4, 8, 56, 48, 10);
  ctx.fillStyle = casing;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "rgba(255,255,255,0.14)";
  ctx.stroke();

  // screen: tinted to the live channel colour, or dark when the set is off
  roundRect(ctx, 9.5, 13.5, 45, 34, 4.5);
  const screen = ctx.createRadialGradient(32, 26.5, 1.5, 32, 30.5, 30);
  if (base) {
    screen.addColorStop(0, mix(base, 255, 0.55));
    screen.addColorStop(0.55, base);
    screen.addColorStop(1, mix(base, 0, 0.32));
  } else {
    screen.addColorStop(0, "#101a26");
    screen.addColorStop(0.6, "#070b10");
    screen.addColorStop(1, "#030508");
  }
  ctx.fillStyle = screen;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "rgba(0,0,0,0.7)";
  ctx.stroke();

  const url = canvas.toDataURL("image/png");
  cache.set(key, url);
  return url;
}

export function setCrtFavicon(accent: string | null) {
  if (typeof document === "undefined") return;
  const url = crtFaviconUrl(accent);
  if (url === current) return;
  current = url;
  const next = document.createElement("link");
  next.rel = "icon";
  next.type = "image/png";
  next.href = url;
  document.head.appendChild(next);
  for (const other of document.head.querySelectorAll('link[rel~="icon"]')) {
    if (other !== next) other.remove();
  }
}
