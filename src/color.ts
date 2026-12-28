export interface Rgba {
  /** Red, 0-255. */
  r: number;
  /** Green, 0-255. */
  g: number;
  /** Blue, 0-255. */
  b: number;
  /** Alpha, 0-1. */
  a: number;
}

const WHITE: Rgba = { r: 255, g: 255, b: 255, a: 1 };

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function parseHex(value: string): Rgba | null {
  const match = /^#([0-9a-f]+)$/i.exec(value);
  if (!match) return null;
  const hex = match[1]!;
  if (hex.length === 3 || hex.length === 4) {
    const r = parseInt(hex[0]! + hex[0]!, 16);
    const g = parseInt(hex[1]! + hex[1]!, 16);
    const b = parseInt(hex[2]! + hex[2]!, 16);
    const a = hex.length === 4 ? parseInt(hex[3]! + hex[3]!, 16) / 255 : 1;
    return { r, g, b, a };
  }
  if (hex.length === 6 || hex.length === 8) {
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    const a = hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1;
    return { r, g, b, a };
  }
  return null;
}

function splitArgs(body: string): string[] {
  return body
    .trim()
    .split(/[\s,/]+/)
    .filter((part) => part.length > 0);
}

function parseChannel(part: string): number | null {
  const text = part.trim();
  if (text.endsWith('%')) {
    const n = Number(text.slice(0, -1));
    return Number.isFinite(n) ? clamp((n / 100) * 255, 0, 255) : null;
  }
  const n = Number(text);
  return Number.isFinite(n) ? clamp(n, 0, 255) : null;
}

function parsePercent(part: string, fallbackIfBare: boolean): number | null {
  const text = part.trim();
  if (text.endsWith('%')) {
    const n = Number(text.slice(0, -1));
    return Number.isFinite(n) ? clamp(n / 100, 0, 1) : null;
  }
  const n = Number(text);
  if (!Number.isFinite(n)) return null;
  if (fallbackIfBare) return clamp(n, 0, 1);
  return clamp(n / 100, 0, 1);
}

function parseHue(part: string): number | null {
  const match = /^(-?[0-9.]+)(deg|grad|rad|turn)?$/i.exec(part.trim());
  if (!match) return null;
  const n = Number(match[1]);
  if (!Number.isFinite(n)) return null;
  const unit = (match[2] ?? 'deg').toLowerCase();
  switch (unit) {
    case 'turn':
      return n * 360;
    case 'grad':
      return n * 0.9;
    case 'rad':
      return (n * 180) / Math.PI;
    default:
      return n;
  }
}

function hslToRgb(hue: number, saturation: number, lightness: number): { r: number; g: number; b: number } {
  const h = ((hue % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * lightness - 1)) * saturation;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = lightness - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) {
    r = c;
    g = x;
  } else if (h < 120) {
    r = x;
    g = c;
  } else if (h < 180) {
    g = c;
    b = x;
  } else if (h < 240) {
    g = x;
    b = c;
  } else if (h < 300) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }
  return {
    r: Math.round((r + m) * 255),
    g: Math.round((g + m) * 255),
    b: Math.round((b + m) * 255),
  };
}

function parseRgbFunction(body: string): Rgba | null {
  const parts = splitArgs(body);
  if (parts.length < 3 || parts.length > 4) return null;
  const r = parseChannel(parts[0]!);
  const g = parseChannel(parts[1]!);
  const b = parseChannel(parts[2]!);
  const a = parts.length === 4 ? parsePercent(parts[3]!, true) : 1;
  if (r === null || g === null || b === null || a === null) return null;
  return { r, g, b, a };
}

function parseHslFunction(body: string): Rgba | null {
  const parts = splitArgs(body);
  if (parts.length < 3 || parts.length > 4) return null;
  const h = parseHue(parts[0]!);
  const s = parsePercent(parts[1]!, false);
  const l = parsePercent(parts[2]!, false);
  const a = parts.length === 4 ? parsePercent(parts[3]!, true) : 1;
  if (h === null || s === null || l === null || a === null) return null;
  const rgb = hslToRgb(h, s, l);
  return { r: rgb.r, g: rgb.g, b: rgb.b, a };
}

/** Parse a CSS colour written as hex, rgb()/rgba(), hsl()/hsla(), or transparent. */
export function parseColor(input: string): Rgba | null {
  const text = input.trim().toLowerCase();
  if (text === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };
  if (text.startsWith('#')) return parseHex(text);
  const rgb = /^rgba?\(([^)]+)\)$/.exec(text);
  if (rgb) return parseRgbFunction(rgb[1]!);
  const hsl = /^hsla?\(([^)]+)\)$/.exec(text);
  if (hsl) return parseHslFunction(hsl[1]!);
  return null;
}

/** Composite a possibly translucent foreground over an opaque background. */
export function composite(fg: Rgba, bg: Rgba): Rgba {
  const alpha = clamp(fg.a, 0, 1);
  return {
    r: Math.round(fg.r * alpha + bg.r * (1 - alpha)),
    g: Math.round(fg.g * alpha + bg.g * (1 - alpha)),
    b: Math.round(fg.b * alpha + bg.b * (1 - alpha)),
    a: 1,
  };
}

/** WCAG 2.x relative luminance. */
export function relativeLuminance(color: Rgba): number {
  const channel = (value: number): number => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(color.r) + 0.7152 * channel(color.g) + 0.0722 * channel(color.b);
}

/**
 * WCAG 2.x contrast ratio between two colours.
 * Translucent colours are composited first: a translucent background over white,
 * then a translucent foreground over that result.
 */
export function contrastRatio(foreground: Rgba, background: Rgba): number {
  const opaqueBackground = background.a < 1 ? composite(background, WHITE) : background;
  const fg = foreground.a < 1 ? composite(foreground, opaqueBackground) : foreground;
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(opaqueBackground);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}
