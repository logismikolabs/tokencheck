<p align="center">
  <img src="./assets/social-preview.svg" alt="tokencheck by Logismiko Labs: design-token and contrast checks for CI" width="100%" />
</p>

# tokencheck

> Design-token and contrast checks for CI: validate aliases, catch CSS custom property drift, flag unused tokens, and test WCAG contrast pairs.

<p align="center">
  <img src="https://img.shields.io/badge/TypeScript-7.0-3178C6?logo=typescript&logoColor=white" alt="TypeScript 7.0" />
  <img src="https://img.shields.io/badge/Dependencies-0-0D9488" alt="Zero dependencies" />
  <img src="https://img.shields.io/badge/Node.js-%E2%89%A520-339933?logo=node.js&logoColor=white" alt="Node.js >= 20" />
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-0D9488" alt="License: MIT" /></a>
  <a href="https://github.com/logismikolabs"><img src="https://img.shields.io/badge/by-Logismiko_Labs-0B1220?logo=github&logoColor=2DD4BF" alt="by Logismiko Labs" /></a>
  <a href="https://github.com/logismikolabs/tokencheck/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/logismikolabs/tokencheck/ci.yml?branch=main" alt="CI" /></a>
  <a href="https://www.npmjs.com/package/@logismikolabs/tokencheck"><img src="https://img.shields.io/npm/v/@logismikolabs/tokencheck?label=npm" alt="npm version" /></a>
  <a href="https://github.com/logismikolabs/tokencheck/releases"><img src="https://img.shields.io/github/v/release/logismikolabs/tokencheck" alt="Latest release" /></a>
</p>

<p align="center">
  <a href="https://logismikolabs.github.io/tokencheck/"><img src="https://img.shields.io/badge/Documentation-334155?style=for-the-badge" alt="Documentation" /></a>
  <a href="#quick-start"><img src="https://img.shields.io/badge/Quick_Start-0F766E?style=for-the-badge" alt="Quick Start" /></a>
  <a href="#what-it-checks"><img src="https://img.shields.io/badge/Rules-334155?style=for-the-badge" alt="Rules" /></a>
  <a href="#library"><img src="https://img.shields.io/badge/Library-334155?style=for-the-badge" alt="Library" /></a>
</p>

`tokencheck` is a small, dependency-free TypeScript CLI and library for keeping design tokens honest. It reads W3C Design Tokens (`$value` / `$type`) or plain nested JSON token files, resolves `{alias}` references, checks `var(--...)` usage in stylesheets, and measures foreground/background pairs against WCAG 2.x contrast minimums.

## What it checks

| Rule | Severity | Meaning |
| --- | --- | --- |
| `broken-alias` | error | A `{token.path}` reference is missing or forms a cycle |
| `invalid-color` | warning | A token typed `color` is not a supported colour value |
| `contrast-error` | error | A contrast pair references an unknown token or an unparseable colour |
| `contrast-failure` | error | A pair measures below its minimum ratio (default 4.5:1) |
| `css-missing` | warning | A token has no matching CSS custom property in the stylesheet you passed |
| `css-extra` | warning | A CSS custom property is not defined by any token |
| `unused-token` | warning | A token is never referenced through `var(--...)` or an alias (only when `--usage` is passed) |

## Installation

Install from npm:

```bash
npm install -D @logismikolabs/tokencheck
```

Or run it without installing it first:

```bash
npx @logismikolabs/tokencheck --help
```

Or run directly from source:

```bash
git clone https://github.com/logismikolabs/tokencheck.git
cd tokencheck
npm install
npm run build
node dist/cli.js --help
```

The package publishes a `tokencheck` bin when installed.

## GitHub Actions

```yaml
- uses: logismikolabs/tokencheck@v0.1.0
  with:
    args: check --tokens tokens.json --css styles.css --pairs pairs.json --report tokencheck-report.md
```

`args` is passed straight to the `tokencheck` CLI, and `version` selects the npm release to run (default `latest`).

## Quick start

```bash
tokencheck check \
  --tokens tokens.json \
  --css styles.css \
  --pairs pairs.json \
  --report tokencheck-report.md
```

`tokens.json` can use either format:

```json
{
  "color": {
    "bg": { "$type": "color", "$value": "#080d17" },
    "text": { "$type": "color", "$value": "#f8fafc" },
    "muted": { "$value": "{color.text}" }
  },
  "space": { "md": "16px" }
}
```

`pairs.json` lists foreground and background token paths with the minimum ratio each pair must clear:

```json
{
  "pairs": [
    { "fg": "color.text", "bg": "color.bg", "min": 4.5, "label": "Body text on page" },
    { "fg": "color.muted", "bg": "color.bg", "min": 4.5, "label": "Muted text" }
  ]
}
```

Check a single colour pair without a token file:

```bash
tokencheck contrast "#f8fafc" "#080d17"
```

The command exits `1` when any error-level finding exists, and `0` otherwise. Pass `--fail-on warning` to fail on warnings too, or `--fail-on info` for every finding.

## How tokens map to CSS custom properties

A token path becomes a custom property name by kebab-casing every segment and joining with `-`:

- `color.text.primary` -> `--color-text-primary`
- `color.brandAccent` -> `--color-brand-accent`

When `--css` is passed, each token is expected to have that custom property declared, and each declared custom property is expected to come from a token. When `--usage` is passed with source files (CSS, HTML, TSX, anything that contains `var(--...)`), tokens that no rule references and that no other token aliases are reported as unused.

## Library

```ts
import { loadTokens, runChecks, formatMarkdown } from '@logismikolabs/tokencheck';

const tokens = loadTokens(JSON.parse(tokenJson), 'tokens.json');
const result = runChecks({ tokens, pairs: [{ fg: 'color.text', bg: 'color.bg' }] });
console.log(formatMarkdown(result));
```

Exports: `loadTokens`, `resolveTokens`, `tokenCssVar`, `scanCss`, `collectVarUsage`, `checkContrastPairs`, `runChecks`, `formatText`, `formatMarkdown`, `countBySeverity`, `hasFindingAtOrAbove`, `parseColor`, `contrastRatio`, `relativeLuminance`, `composite`, plus the `Token`, `ResolvedToken`, `ContrastPair`, `ContrastResult`, `Finding`, `CheckResult`, `Severity` types.

## Limits, stated plainly

- Colour values support `#rgb`, `#rgba`, `#rrggbb`, `#rrggbbaa`, `rgb()`/`rgba()`, `hsl()`/`hsla()` with comma or space syntax, and `transparent`. Named colours, `color-mix()`, gradients, and `oklch()` are reported as unsupported rather than guessed.
- A translucent background is composited over white before measuring, and a translucent foreground over that background. A translucent background over an unknown photo or gradient cannot be measured statically.
- The CSS scan is textual: `/* ... */` comments are stripped, and custom properties declared inside `@media` blocks are read like any other declaration.
- Unused-token detection follows `var(--...)` references and token aliases only. Tokens imported in TypeScript or generated by scripts are not traced.
- Token values that are arrays (for example font stacks) are skipped by `loadTokens`.

## Ecosystem

- [Documentation site](https://logismikolabs.github.io/tokencheck/): features, workflow, and quick start.
- [Web Design System](https://github.com/logismikolabs/web-design-system): framework-free Custom Elements on shared brand tokens.
- Writing: [The zero-dependency web design system](https://logismikolabs.com/writing/web-design-system-zero-dependencies.html) and [Visual testing dark mode](https://logismikolabs.com/writing/visual-testing-dark-mode.html).
- [Logismiko Labs](https://github.com/logismikolabs): the other open-source tools and standards from this studio.
- Need help fixing what these checks find? See [Logismiko Labs services](https://logismikolabs.com/#services).

## Development

```bash
npm run typecheck
npm run typecheck:tests
npm run build
npm test
```

## Changelog

See [CHANGELOG.md](./CHANGELOG.md) for release history.

## License

MIT © [logismikolabs](https://github.com/logismikolabs)

---

<p align="center">
  <a href="https://github.com/logismikolabs">
    <img src="./assets/logismikolabs.jpg" alt="Logismiko Labs: Measured tools for shipping software." width="560" />
  </a>
</p>
<p align="center">
  Built and maintained by <a href="https://github.com/logismikolabs"><strong>Logismiko Labs</strong></a> · <a href="mailto:logismikolabs@gmail.com">logismikolabs@gmail.com</a>
</p>
