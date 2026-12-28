import type { ResolvedToken, Token } from './types.js';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Read tokens from a design token document.
 * Supports W3C Design Tokens ($value / $type) and plain nested JSON whose
 * leaves are strings or numbers.
 */
export function loadTokens(doc: unknown, source = 'tokens'): Token[] {
  const tokens: Token[] = [];

  const walk = (node: unknown, path: string[]): void => {
    if (!isRecord(node)) {
      if (path.length > 0 && (typeof node === 'string' || typeof node === 'number')) {
        tokens.push({ path: path.join('.'), value: node, source });
      }
      return;
    }
    if ('$value' in node) {
      const value = node.$value;
      if ((typeof value === 'string' || typeof value === 'number') && path.length > 0) {
        const type = typeof node.$type === 'string' ? node.$type : undefined;
        const token: Token = { path: path.join('.'), value, source };
        if (type !== undefined) token.type = type;
        tokens.push(token);
      }
      return;
    }
    for (const [key, child] of Object.entries(node)) {
      if (key.startsWith('$')) continue;
      walk(child, [...path, key]);
    }
  };

  walk(doc, []);
  return tokens;
}

const ALIAS = /^\{([^{}]+)\}$/;

/** Follow `{token.path}` aliases for every token, reporting missing targets and cycles. */
export function resolveTokens(tokens: Token[]): ResolvedToken[] {
  const byPath = new Map<string, Token>();
  for (const token of tokens) byPath.set(token.path, token);

  return tokens.map((token) => {
    const chain: string[] = [];
    const visited = new Set<string>([token.path]);
    let current: Token = token;
    let error: string | undefined;

    while (typeof current.value === 'string') {
      const alias = ALIAS.exec(current.value.trim());
      if (!alias) break;
      const target = alias[1]!.trim();
      chain.push(target);
      if (visited.has(target)) {
        error = `Alias cycle at {${target}}`;
        break;
      }
      const next = byPath.get(target);
      if (!next) {
        error = `Unknown token reference {${target}}`;
        break;
      }
      visited.add(target);
      current = next;
    }

    const resolved: ResolvedToken = {
      ...token,
      resolved: current.value,
      aliasChain: chain,
    };
    if (error !== undefined) resolved.error = error;
    return resolved;
  });
}

/** CSS custom property name derived from a token path, for example color.text.primary -> --color-text-primary. */
export function tokenCssVar(path: string): string {
  const name = path
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/[._/\s]+/g, '-')
    .replace(/[^a-zA-Z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase();
  return `--${name}`;
}
