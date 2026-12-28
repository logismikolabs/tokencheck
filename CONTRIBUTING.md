# Contributing to tokencheck

Thank you for your interest in contributing to `tokencheck`!

## Development Setup

1. Ensure Node.js `>= 20.0.0` is installed.
2. Run:

```bash
npm install
npm run typecheck
npm run typecheck:tests
npm run build
npm test
```

## Adding a Feature or Fix

- **Colour handling:** parsing and contrast maths live in `src/color.ts` with tests in `tests/color.test.ts`; unsupported CSS colour syntaxes should be reported, not guessed at.
- **Token and CSS checks:** implement in `src/tokens.ts`, `src/css.ts`, and `src/checks.ts`, and document any new rule in the README rules table and in `docs/index.html`.
- **Docs site:** update `docs/index.html` when behaviour changes; keep version strings and install commands in sync with `package.json` and the latest GitHub Release.
- **Style:** never use em dashes (`U+2014`) in prose, comments, or documentation. Always run `npm run typecheck`, `npm run build`, and `npm test` before opening a PR.
