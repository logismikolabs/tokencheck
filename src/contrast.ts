import { contrastRatio, parseColor } from './color.js';
import type { ContrastPair, ContrastResult, ResolvedToken } from './types.js';

/** Check every foreground/background pair against its WCAG contrast minimum. */
export function checkContrastPairs(tokens: ResolvedToken[], pairs: ContrastPair[]): ContrastResult[] {
  const byPath = new Map<string, ResolvedToken>();
  for (const token of tokens) byPath.set(token.path, token);

  return pairs.map((pair) => {
    const min = pair.min ?? 4.5;
    const normalized: ContrastPair = { ...pair, min };
    const fgToken = byPath.get(pair.fg);
    const bgToken = byPath.get(pair.bg);

    if (!fgToken || !bgToken) {
      const missing = !fgToken ? pair.fg : pair.bg;
      return { pair: normalized, pass: false, error: `Unknown token ${missing}` };
    }

    const fgValue = String(fgToken.resolved);
    const bgValue = String(bgToken.resolved);
    if (fgToken.error) {
      return { pair: normalized, fgValue, bgValue, pass: false, error: fgToken.error };
    }
    if (bgToken.error) {
      return { pair: normalized, fgValue, bgValue, pass: false, error: bgToken.error };
    }

    const fgColor = parseColor(fgValue);
    const bgColor = parseColor(bgValue);
    if (!fgColor || !bgColor) {
      const which = !fgColor ? pair.fg : pair.bg;
      return { pair: normalized, fgValue, bgValue, pass: false, error: `Token ${which} is not a supported colour value` };
    }

    const ratio = contrastRatio(fgColor, bgColor);
    return {
      pair: normalized,
      fgValue,
      bgValue,
      ratio,
      pass: ratio + 1e-9 >= min,
    };
  });
}
