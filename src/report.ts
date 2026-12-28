import type { CheckResult } from './checks.js';
import type { Severity } from './types.js';

const SEVERITY_ORDER: Record<Severity, number> = { info: 0, warning: 1, error: 2 };

export function countBySeverity(findings: { severity: Severity }[]): Record<Severity, number> {
  const counts: Record<Severity, number> = { error: 0, warning: 0, info: 0 };
  for (const finding of findings) counts[finding.severity] += 1;
  return counts;
}

export function hasFindingAtOrAbove(findings: { severity: Severity }[], level: Severity): boolean {
  const threshold = SEVERITY_ORDER[level];
  return findings.some((finding) => SEVERITY_ORDER[finding.severity] >= threshold);
}

export function formatText(result: CheckResult): string {
  const counts = countBySeverity(result.findings);
  const lines: string[] = [];
  lines.push(
    `tokencheck: ${result.tokens.length} tokens, ${result.contrasts.length} contrast pairs, ` +
      `${result.findings.length} findings (${counts.error} errors, ${counts.warning} warnings)`,
  );
  for (const finding of result.findings) {
    lines.push(`  ${finding.severity.toUpperCase().padEnd(7)} ${finding.rule}  ${finding.message}`);
  }
  if (result.findings.length === 0) lines.push('  No findings.');
  return lines.join('\n');
}

function escapeCell(value: string): string {
  return value.replace(/\|/g, '\\|');
}

export function formatMarkdown(result: CheckResult): string {
  const counts = countBySeverity(result.findings);
  const lines: string[] = [];
  lines.push('# tokencheck report', '');
  lines.push(`- Tokens: ${result.tokens.length}`);
  lines.push(`- Contrast pairs: ${result.contrasts.length}`);
  lines.push(
    `- Findings: ${result.findings.length} (${counts.error} errors, ${counts.warning} warnings, ${counts.info} info)`,
  );
  lines.push('');

  lines.push('## Contrast', '');
  if (result.contrasts.length === 0) {
    lines.push('No contrast pairs configured.');
  } else {
    lines.push('| Pair | Foreground | Background | Ratio | Minimum | Result |');
    lines.push('| --- | --- | --- | --- | --- | --- |');
    for (const contrast of result.contrasts) {
      const label = escapeCell(contrast.pair.label ?? `${contrast.pair.fg} on ${contrast.pair.bg}`);
      const fg = escapeCell(contrast.fgValue ?? contrast.pair.fg);
      const bg = escapeCell(contrast.bgValue ?? contrast.pair.bg);
      const ratio = typeof contrast.ratio === 'number' ? `${contrast.ratio.toFixed(2)}:1` : 'n/a';
      const min = `${(contrast.pair.min ?? 4.5).toFixed(2)}:1`;
      const status = contrast.pass ? 'pass' : contrast.error ? `error: ${escapeCell(contrast.error)}` : 'fail';
      lines.push(`| ${label} | \`${fg}\` | \`${bg}\` | ${ratio} | ${min} | ${status} |`);
    }
  }
  lines.push('');

  lines.push('## Findings', '');
  if (result.findings.length === 0) {
    lines.push('No findings.');
  } else {
    for (const severity of ['error', 'warning', 'info'] as const) {
      const group = result.findings.filter((finding) => finding.severity === severity);
      if (group.length === 0) continue;
      lines.push(`### ${severity === 'error' ? 'Errors' : severity === 'warning' ? 'Warnings' : 'Info'} (${group.length})`, '');
      for (const finding of group) {
        lines.push(`- \`${finding.rule}\` ${finding.message}`);
      }
      lines.push('');
    }
  }

  return lines.join('\n');
}
