# Changelog

All notable changes to this project will be documented in this file.

## 0.1.0 - 2026-12-28

- Initial release of `tokencheck`: W3C Design Tokens (`$value` / `$type`) and plain nested JSON loading, `{alias}` resolution with missing-target and cycle detection, and token-path to CSS custom property mapping.
- Contrast pairs measured with WCAG 2.x maths, compositing translucent backgrounds over white and translucent text over the effective background.
- CSS drift checks (`css-missing`, `css-extra`), opt-in unused-token detection from `var(--...)` references, and colour parsing for hex, rgb(), and hsl().
- CLI with `check` and `contrast` commands, Markdown and JSON reports, configurable `--fail-on`, and a typed library surface.
