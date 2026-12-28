import { parseColor } from './color.js';
import { checkContrastPairs } from './contrast.js';
import { collectVarUsage, scanCss } from './css.js';
import { resolveTokens, tokenCssVar } from './tokens.js';
import type { ContrastPair, ContrastResult, Finding, ResolvedToken, Token } from './types.js';

export interface CheckInput {
  tokens: Token[];
  /** Stylesheet contents to scan for custom property drift and var() usage. */
  css?: string[];
  /** Contrast pairs to test against WCAG minimums. */
  pairs?: ContrastPair[];
  /**
   * Source text (CSS, HTML, TSX, ...) scanned for var(--...) references.
   * Passing this property enables the unused-token check, even when empty.
   */
  usage?: string[];
}

export interface CheckResult {
  tokens: ResolvedToken[];
  contrasts: ContrastResult[];
  findings: Finding[];
}

function summarizePair(label: string, ratio: number, min: number): string {
  return `${label}: ${ratio.toFixed(2)}:1 below the required ${min.toFixed(2)}:1`;
}

/** Run every token check and return findings plus contrast results. */
export function runChecks(input: CheckInput): CheckResult {
  const tokens = resolveTokens(input.tokens);
  const findings: Finding[] = [];
  const contrasts = input.pairs ? checkContrastPairs(tokens, input.pairs) : [];

  for (const token of tokens) {
    if (token.error) {
      findings.push({
        rule: 'broken-alias',
        severity: 'error',
        message: `Token ${token.path}: ${token.error}`,
        token: token.path,
      });
      continue;
    }
    if (token.type === 'color' && parseColor(String(token.resolved)) === null) {
      findings.push({
        rule: 'invalid-color',
        severity: 'warning',
        message: `Token ${token.path} is typed as a colour but "${String(token.resolved)}" is not a supported colour value`,
        token: token.path,
      });
    }
  }

  for (const result of contrasts) {
    const label = result.pair.label ?? `${result.pair.fg} on ${result.pair.bg}`;
    const min = result.pair.min ?? 4.5;
    if (result.error) {
      findings.push({
        rule: 'contrast-error',
        severity: 'error',
        message: `${label}: ${result.error}`,
        token: result.pair.fg,
      });
    } else if (!result.pass && typeof result.ratio === 'number') {
      findings.push({
        rule: 'contrast-failure',
        severity: 'error',
        message: summarizePair(label, result.ratio, min),
        token: result.pair.fg,
      });
    }
  }

  const aliasTargets = new Set<string>();
  for (const token of tokens) {
    for (const target of token.aliasChain) aliasTargets.add(target);
  }

  if (input.css) {
    const vars = new Map<string, string>();
    const cssUsage = new Set<string>();
    for (const stylesheet of input.css) {
      const scan = scanCss(stylesheet);
      for (const [name, value] of scan.vars) vars.set(name, value);
      for (const name of scan.usage) cssUsage.add(name);
    }

    const tokenVars = new Map<string, ResolvedToken>();
    for (const token of tokens) tokenVars.set(tokenCssVar(token.path), token);

    for (const [name, token] of tokenVars) {
      if (!vars.has(name)) {
        findings.push({
          rule: 'css-missing',
          severity: 'warning',
          message: `Token ${token.path} has no CSS custom property ${name}`,
          token: token.path,
        });
      }
    }

    for (const name of vars.keys()) {
      if (!tokenVars.has(name)) {
        findings.push({
          rule: 'css-extra',
          severity: 'warning',
          message: `CSS custom property ${name} is not defined by any token`,
        });
      }
    }

    if (input.usage) {
      const used = new Set<string>(cssUsage);
      for (const text of input.usage) {
        for (const name of collectVarUsage(text)) used.add(name);
      }
      for (const [name, token] of tokenVars) {
        if (used.has(name) || aliasTargets.has(token.path)) continue;
        findings.push({
          rule: 'unused-token',
          severity: 'warning',
          message: `Token ${token.path} is never referenced through var(${name}) or an alias`,
          token: token.path,
        });
      }
    }
  }

  return { tokens, contrasts, findings };
}
