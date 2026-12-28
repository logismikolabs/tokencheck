export type FlagKind = 'boolean' | 'string' | 'list';

export interface ParsedCli {
  command?: string;
  flags: Record<string, string | boolean | string[]>;
  /** Positional arguments after the command. */
  positional: string[];
}

/**
 * Small argument parser for the CLI: supports --flag value, --flag=value,
 * repeatable list flags, boolean flags, and "--" to end option parsing.
 */
export function parseCli(argv: string[], spec: Record<string, FlagKind>): ParsedCli {
  const flags: Record<string, string | boolean | string[]> = {};
  const positional: string[] = [];

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]!;
    if (arg === '--') {
      positional.push(...argv.slice(i + 1));
      break;
    }
    if (!arg.startsWith('--')) {
      positional.push(arg);
      continue;
    }
    const eq = arg.indexOf('=');
    const name = eq === -1 ? arg.slice(2) : arg.slice(2, eq);
    const inline = eq === -1 ? undefined : arg.slice(eq + 1);
    const kind = spec[name];
    if (!kind) throw new Error(`Unknown option --${name}`);

    if (kind === 'boolean') {
      flags[name] = true;
      continue;
    }

    const next = inline ?? argv[i + 1];
    if (next === undefined || (inline === undefined && next.startsWith('--'))) {
      throw new Error(`Option --${name} needs a value`);
    }
    if (inline === undefined) i += 1;

    if (kind === 'list') {
      const list = (flags[name] as string[] | undefined) ?? [];
      list.push(next);
      flags[name] = list;
    } else {
      flags[name] = next;
    }
  }

  const [command, ...rest] = positional;
  const parsed: ParsedCli = { flags, positional: rest };
  if (command !== undefined) parsed.command = command;
  return parsed;
}

export function listFlag(flags: ParsedCli['flags'], name: string): string[] {
  const value = flags[name];
  return Array.isArray(value) ? value : [];
}

export function stringFlag(flags: ParsedCli['flags'], name: string): string | undefined {
  const value = flags[name];
  return typeof value === 'string' ? value : undefined;
}
