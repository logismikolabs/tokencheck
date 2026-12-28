#!/usr/bin/env node
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { listFlag, parseCli, stringFlag } from './args.js';
import type { FlagKind } from './args.js';
import { runChecks } from './checks.js';
import { contrastRatio, parseColor } from './color.js';
import { formatMarkdown, formatText, hasFindingAtOrAbove } from './report.js';
import { loadTokens } from './tokens.js';
import type { ContrastPair, Severity, Token } from './types.js';

const USAGE = `tokencheck <command> [options]

Commands:
  check      Validate token files, contrast pairs, CSS custom properties and usage
  contrast   Print the WCAG contrast ratio of two colours

check options:
  --tokens <file>    Token JSON file (repeatable, required)
  --pairs <file>     Contrast pairs JSON file
  --css <file>       Stylesheet with custom properties (repeatable)
  --usage <file>     Source file to scan for var(--...) usage (repeatable, enables unused-token)
  --report <file>    Write a Markdown report
  --json <file>      Write machine-readable results
  --fail-on <level>  error (default), warning, or info

contrast usage:
  tokencheck contrast <foreground> <background>`;

const SPEC: Record<string, FlagKind> = {
  help: 'boolean',
  tokens: 'list',
  pairs: 'string',
  css: 'list',
  usage: 'list',
  report: 'string',
  json: 'string',
  'fail-on': 'string',
};

async function readText(file: string): Promise<string> {
  return readFile(resolve(process.cwd(), file), 'utf8');
}

async function readJson(file: string): Promise<unknown> {
  const text = await readText(file);
  try {
    return JSON.parse(text) as unknown;
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`Cannot parse ${file} as JSON: ${reason}`);
  }
}

function toPairs(doc: unknown): ContrastPair[] {
  const container = Array.isArray(doc) ? doc : (doc as { pairs?: unknown } | null)?.pairs;
  if (!Array.isArray(container)) {
    throw new Error('Pairs file must be an array or an object with a "pairs" array');
  }
  return container.map((entry, index) => {
    if (typeof entry !== 'object' || entry === null) throw new Error(`Invalid pair at index ${index}`);
    const record = entry as Record<string, unknown>;
    const fg = record.fg;
    const bg = record.bg;
    if (typeof fg !== 'string' || typeof bg !== 'string') {
      throw new Error(`Pair ${index} needs string "fg" and "bg" token paths`);
    }
    const pair: ContrastPair = { fg, bg };
    if (typeof record.min === 'number') pair.min = record.min;
    if (typeof record.label === 'string') pair.label = record.label;
    return pair;
  });
}

function runContrast(positional: string[]): number {
  const [fgRaw, bgRaw] = positional;
  if (!fgRaw || !bgRaw) throw new Error('usage: tokencheck contrast <foreground> <background>');
  const fg = parseColor(fgRaw);
  const bg = parseColor(bgRaw);
  if (!fg) throw new Error(`Cannot parse colour ${fgRaw}`);
  if (!bg) throw new Error(`Cannot parse colour ${bgRaw}`);
  const ratio = contrastRatio(fg, bg);
  console.log(`contrast ratio: ${ratio.toFixed(2)}:1`);
  console.log(`AA normal text (4.5:1): ${ratio + 1e-9 >= 4.5 ? 'pass' : 'fail'}`);
  console.log(`AA large text (3:1): ${ratio + 1e-9 >= 3 ? 'pass' : 'fail'}`);
  return 0;
}

export async function main(argv: string[]): Promise<number> {
  const parsed = parseCli(argv, SPEC);
  const command = parsed.command;
  if (!command || parsed.flags.help === true) {
    console.log(USAGE);
    return 0;
  }
  if (command === 'contrast') return runContrast(parsed.positional);
  if (command !== 'check') throw new Error(`Unknown command ${command}. Run tokencheck --help for usage.`);

  const tokenFiles = listFlag(parsed.flags, 'tokens');
  if (tokenFiles.length === 0) throw new Error('check needs at least one --tokens <file>');

  const tokens: Token[] = [];
  for (const file of tokenFiles) {
    tokens.push(...loadTokens(await readJson(file), file));
  }

  const css: string[] = [];
  for (const file of listFlag(parsed.flags, 'css')) {
    css.push(await readText(file));
  }

  const pairsFile = stringFlag(parsed.flags, 'pairs');
  const pairs = pairsFile ? toPairs(await readJson(pairsFile)) : undefined;

  const usageFlag = parsed.flags.usage;
  let usage: string[] | undefined;
  if (Array.isArray(usageFlag)) {
    usage = [];
    for (const file of usageFlag) usage.push(await readText(file));
  }

  const result = runChecks({
    tokens,
    ...(css.length > 0 ? { css } : {}),
    ...(pairs ? { pairs } : {}),
    ...(usage !== undefined ? { usage } : {}),
  });

  console.log(formatText(result));

  const report = stringFlag(parsed.flags, 'report');
  if (report) {
    await writeFile(resolve(process.cwd(), report), formatMarkdown(result), 'utf8');
    console.log(`report written to ${report}`);
  }

  const jsonFile = stringFlag(parsed.flags, 'json');
  if (jsonFile) {
    const payload = {
      tokens: result.tokens.length,
      contrasts: result.contrasts,
      findings: result.findings,
    };
    await writeFile(resolve(process.cwd(), jsonFile), `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  }

  const failOnRaw = stringFlag(parsed.flags, 'fail-on') ?? 'error';
  if (failOnRaw !== 'error' && failOnRaw !== 'warning' && failOnRaw !== 'info') {
    throw new Error(`--fail-on must be error, warning, or info (got ${failOnRaw})`);
  }
  const level: Severity = failOnRaw;
  return hasFindingAtOrAbove(result.findings, level) ? 1 : 0;
}

main(process.argv.slice(2))
  .then((code) => {
    process.exitCode = code;
  })
  .catch((error: unknown) => {
    console.error(`tokencheck: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 2;
  });
