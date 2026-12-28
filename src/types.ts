export type Severity = 'error' | 'warning' | 'info';

export interface Token {
  /** Dot-separated token path, for example "color.text.primary". */
  path: string;
  value: string | number;
  /** Design Tokens $type when the source declares one. */
  type?: string;
  /** File the token was loaded from. */
  source: string;
}

export interface ResolvedToken extends Token {
  /** Value after following every alias. */
  resolved: string | number;
  /** Alias targets in the order they were followed. */
  aliasChain: string[];
  error?: string;
}

export interface ContrastPair {
  /** Token path used as the foreground. */
  fg: string;
  /** Token path used as the background. */
  bg: string;
  /** Minimum WCAG contrast ratio, defaults to 4.5. */
  min?: number;
  label?: string;
}

export interface ContrastResult {
  pair: ContrastPair;
  fgValue?: string;
  bgValue?: string;
  ratio?: number;
  pass: boolean;
  error?: string;
}

export interface Finding {
  rule: string;
  severity: Severity;
  message: string;
  token?: string;
}
