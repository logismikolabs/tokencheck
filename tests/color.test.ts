import { describe, expect, it } from 'vitest';
import { composite, contrastRatio, parseColor, relativeLuminance } from '../src/color.js';
import { scanCss, collectVarUsage } from '../src/css.js';
import { parseCli, listFlag, stringFlag } from '../src/args.js';

describe('parseColor', () => {
  it('parses 3, 4, 6 and 8 digit hex colours', () => {
    expect(parseColor('#fff')).toEqual({ r: 255, g: 255, b: 255, a: 1 });
    expect(parseColor('#2dd4bf')).toEqual({ r: 45, g: 212, b: 191, a: 1 });
    expect(parseColor('#f008')?.a).toBeCloseTo(0x88 / 255, 5);
    expect(parseColor('#00000080')?.a).toBeCloseTo(128 / 255, 5);
  });

  it('parses rgb and hsl functions with comma or space syntax', () => {
    expect(parseColor('rgb(45, 212, 191)')).toEqual({ r: 45, g: 212, b: 191, a: 1 });
    expect(parseColor('rgb(45 212 191 / 50%)')?.a).toBeCloseTo(0.5, 5);
    expect(parseColor('rgba(0, 0, 0, 0.25)')?.a).toBeCloseTo(0.25, 5);
    expect(parseColor('hsl(0 100% 50%)')).toEqual({ r: 255, g: 0, b: 0, a: 1 });
    expect(parseColor('hsl(120deg, 100%, 50%)')).toEqual({ r: 0, g: 255, b: 0, a: 1 });
    expect(parseColor('transparent')).toEqual({ r: 0, g: 0, b: 0, a: 0 });
    expect(parseColor('TRANSPARENT')).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  });

  it('returns null for unsupported formats', () => {
    expect(parseColor('rebeccapurple')).toBeNull();
    expect(parseColor('color-mix(in srgb, red, blue)')).toBeNull();
    expect(parseColor('#12')).toBeNull();
    expect(parseColor('rgb(1, 2)')).toBeNull();
  });
});

describe('contrastRatio', () => {
  it('returns 21:1 for black on white', () => {
    const black = { r: 0, g: 0, b: 0, a: 1 };
    const white = { r: 255, g: 255, b: 255, a: 1 };
    expect(contrastRatio(black, white)).toBeCloseTo(21, 5);
    expect(contrastRatio(white, black)).toBeCloseTo(21, 5);
  });

  it('composites translucent colours before measuring', () => {
    const halfWhite = { r: 255, g: 255, b: 255, a: 0.5 };
    const black = { r: 0, g: 0, b: 0, a: 1 };
    expect(composite(halfWhite, black)).toEqual({ r: 128, g: 128, b: 128, a: 1 });
    const ratio = contrastRatio(halfWhite, black);
    expect(ratio).toBeGreaterThan(1);
    expect(ratio).toBeLessThan(21);
  });

  it('uses relative luminance per WCAG', () => {
    expect(relativeLuminance({ r: 0, g: 0, b: 0, a: 1 })).toBe(0);
    expect(relativeLuminance({ r: 255, g: 255, b: 255, a: 1 })).toBeCloseTo(1, 5);
  });
});

describe('css scanning', () => {
  it('reads declarations and var() usage', () => {
    const scan = scanCss(':root { --color-bg: #080d17; --space: 4px; } .a { color: var(--color-bg); margin: var(--space, 8px); }');
    expect(scan.vars.get('--color-bg')).toBe('#080d17');
    expect(scan.vars.get('--space')).toBe('4px');
    expect([...scan.usage].sort()).toEqual(['--color-bg', '--space']);
  });

  it('collects var() references from arbitrary source text', () => {
    const usage = collectVarUsage('style="color: var(--color-text)"');
    expect(usage.has('--color-text')).toBe(true);
  });

  it('ignores declarations and references inside comments', () => {
    const scan = scanCss(
      ':root { /* --old-bg: #000; */ --color-bg: #080d17; /* var(--retired) */ } .a { color: var(--color-bg); }',
    );
    expect(scan.vars.get('--color-bg')).toBe('#080d17');
    expect(scan.vars.has('--old-bg')).toBe(false);
    expect([...scan.usage]).toEqual(['--color-bg']);
    expect(collectVarUsage('/* var(--old) */ color: var(--live);').has('--old')).toBe(false);
    expect(collectVarUsage('/* var(--old) */ color: var(--live);').has('--live')).toBe(true);
  });
});

describe('parseCli', () => {
  const spec = { tokens: 'list', report: 'string', help: 'boolean' } as const;

  it('parses repeatable, inline and boolean flags', () => {
    const parsed = parseCli(['check', '--tokens', 'a.json', '--tokens=b.json', '--report', 'out.md', '--help', 'extra'], spec);
    expect(parsed.command).toBe('check');
    expect(listFlag(parsed.flags, 'tokens')).toEqual(['a.json', 'b.json']);
    expect(stringFlag(parsed.flags, 'report')).toBe('out.md');
    expect(parsed.flags.help).toBe(true);
    expect(parsed.positional).toEqual(['extra']);
  });

  it('rejects unknown options and missing values', () => {
    expect(() => parseCli(['check', '--nope'], spec)).toThrow('Unknown option --nope');
    expect(() => parseCli(['check', '--report'], spec)).toThrow('needs a value');
    expect(() => parseCli(['check', '--report', '--help'], spec)).toThrow('needs a value');
  });
});
