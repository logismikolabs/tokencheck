export interface CssScan {
  /** Custom properties declared in the stylesheet, name -> raw value. */
  vars: Map<string, string>;
  /** Custom properties referenced through var(--name). */
  usage: Set<string>;
}

function stripComments(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, ' ');
}

/** Extract custom property declarations and var() references from CSS text. */
export function scanCss(css: string): CssScan {
  const source = stripComments(css);
  const vars = new Map<string, string>();
  const usage = new Set<string>();

  const declaration = /(--[a-zA-Z0-9_-]+)\s*:\s*([^;{}]+)/g;
  let match: RegExpExecArray | null;
  while ((match = declaration.exec(source)) !== null) {
    vars.set(match[1]!, match[2]!.trim());
  }

  const reference = /var\(\s*(--[a-zA-Z0-9_-]+)/g;
  while ((match = reference.exec(source)) !== null) {
    usage.add(match[1]!);
  }

  return { vars, usage };
}

/** Collect var(--name) references from arbitrary source text, such as CSS, HTML, or TSX. */
export function collectVarUsage(text: string): Set<string> {
  const source = stripComments(text);
  const usage = new Set<string>();
  const reference = /var\(\s*(--[a-zA-Z0-9_-]+)/g;
  let match: RegExpExecArray | null;
  while ((match = reference.exec(source)) !== null) {
    usage.add(match[1]!);
  }
  return usage;
}
