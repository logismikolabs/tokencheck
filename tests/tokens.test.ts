import { describe, expect, it } from 'vitest';
import { loadTokens, resolveTokens, tokenCssVar } from '../src/tokens.js';
import { runChecks } from '../src/checks.js';
import { formatMarkdown, formatText, hasFindingAtOrAbove } from '../src/report.js';

const tokenDoc = {
  color: {
    bg: { $type: 'color', $value: '#080d17' },
    text: { $type: 'color', $value: '#f8fafc' },
    muted: { $type: 'color', $value: '#1b2536' },
  },
};

describe('loadTokens and resolveTokens', () => {
  it('flattens DTCG and plain nested documents', () => {
    const tokens = loadTokens(
      {
        color: {
          text: { $type: 'color', $value: '#f8fafc' },
          brand: { $value: '{color.text}' },
        },
        spacing: { md: '16px' },
      },
      'tokens.json',
    );
    expect(tokens.map((token) => token.path)).toEqual(['color.text', 'color.brand', 'spacing.md']);
    expect(tokens[0]?.type).toBe('color');
    expect(tokens[0]?.source).toBe('tokens.json');

    const resolved = resolveTokens(tokens);
    const brand = resolved.find((token) => token.path === 'color.brand');
    expect(brand?.resolved).toBe('#f8fafc');
    expect(brand?.aliasChain).toEqual(['color.text']);
  });

  it('reports unknown references and cycles', () => {
    const resolved = resolveTokens(loadTokens({ a: '{b}', b: '{a}', c: '{missing}' }, 'tokens.json'));
    expect(resolved.find((token) => token.path === 'a')?.error).toContain('cycle');
    expect(resolved.find((token) => token.path === 'c')?.error).toContain('Unknown token reference');
  });

  it('derives CSS custom property names from token paths', () => {
    expect(tokenCssVar('color.text.primary')).toBe('--color-text-primary');
    expect(tokenCssVar('color.brandAccent')).toBe('--color-brand-accent');
    expect(tokenCssVar('space/4')).toBe('--space-4');
  });
});

describe('runChecks', () => {
  const tokens = loadTokens(tokenDoc, 'tokens.json');

  it('passes a readable foreground on a dark surface', () => {
    const result = runChecks({ tokens, pairs: [{ fg: 'color.text', bg: 'color.bg', label: 'Body text' }] });
    expect(result.contrasts[0]?.pass).toBe(true);
    expect(result.contrasts[0]?.ratio).toBeGreaterThan(15);
    expect(result.findings).toEqual([]);
  });

  it('fails a low-contrast pair', () => {
    const result = runChecks({ tokens, pairs: [{ fg: 'color.muted', bg: 'color.bg', min: 4.5, label: 'Muted text' }] });
    expect(result.contrasts[0]?.pass).toBe(false);
    const failure = result.findings.find((finding) => finding.rule === 'contrast-failure');
    expect(failure?.severity).toBe('error');
    expect(failure?.message).toContain('Muted text');
    expect(hasFindingAtOrAbove(result.findings, 'error')).toBe(true);
    expect(hasFindingAtOrAbove(result.findings, 'warning')).toBe(true);
  });

  it('reports contrast errors for unknown tokens', () => {
    const result = runChecks({ tokens, pairs: [{ fg: 'color.nope', bg: 'color.bg' }] });
    expect(result.findings.some((finding) => finding.rule === 'contrast-error')).toBe(true);
  });

  it('reports broken aliases and typed colour values it cannot parse', () => {
    const doc = loadTokens({ color: { broken: '{color.missing}', gradient: { $type: 'color', $value: 'linear-gradient(red, blue)' } } });
    const result = runChecks({ tokens: doc });
    expect(result.findings.some((finding) => finding.rule === 'broken-alias')).toBe(true);
    expect(result.findings.some((finding) => finding.rule === 'invalid-color')).toBe(true);
  });

  it('detects CSS custom property drift and unused tokens', () => {
    const css = ':root { --color-bg: #080d17; --layout-gutter: 24px; }\n.a { color: var(--color-bg); }';
    const result = runChecks({ tokens, css: [css], usage: [] });
    expect(result.findings.some((finding) => finding.rule === 'css-missing' && finding.token === 'color.text')).toBe(true);
    expect(result.findings.some((finding) => finding.rule === 'css-extra' && finding.message.includes('--layout-gutter'))).toBe(true);
    expect(result.findings.some((finding) => finding.rule === 'unused-token' && finding.message.includes('color.text'))).toBe(true);
    expect(result.findings.some((finding) => finding.rule === 'unused-token' && finding.message.includes('color.bg'))).toBe(false);
  });

  it('treats alias targets as used', () => {
    const aliasDoc = loadTokens({ color: { base: '#080d17', surface: '{color.base}' } });
    const css = ':root { --color-base: #080d17; --color-surface: var(--color-base); }';
    const result = runChecks({ tokens: aliasDoc, css: [css], usage: [] });
    expect(result.findings.some((finding) => finding.rule === 'unused-token' && finding.message.includes('color.base'))).toBe(false);
  });
});

describe('reports', () => {
  it('renders text and markdown summaries', () => {
    const tokens = loadTokens(tokenDoc, 'tokens.json');
    const result = runChecks({ tokens, pairs: [{ fg: 'color.muted', bg: 'color.bg', label: 'Muted text' }] });

    const text = formatText(result);
    expect(text).toContain('3 tokens');
    expect(text).toContain('contrast-failure');

    const markdown = formatMarkdown(result);
    expect(markdown).toContain('# tokencheck report');
    expect(markdown).toContain('| Pair | Foreground | Background | Ratio | Minimum | Result |');
    expect(markdown).toContain('Muted text');
    expect(markdown).toContain('### Errors (1)');
    expect(markdown).toContain('`contrast-failure`');
  });
});
