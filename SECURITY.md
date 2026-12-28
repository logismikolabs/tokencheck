# Security Policy

## Supported versions

Only the latest release receives security fixes.

| Version | Supported |
| --- | --- |
| 0.1.0 | Yes |
| < 0.1.0 | No |

## Reporting a vulnerability

Please **do not** open a public issue for security problems. Use
[GitHub private vulnerability reporting](https://github.com/logismikolabs/tokencheck/security/advisories/new),
or email logismikolabs@gmail.com if you cannot use GitHub reporting.
You get an acknowledgement, and fixes are coordinated before any
public disclosure.

## Scope notes

`tokencheck` reads token JSON, stylesheets, and source files you point
it at, and writes only the report files you ask for. Reports are welcome
for issues such as path handling in report output, runaway CPU or memory
from hostile token documents, and crashes triggered by malformed input.

Out of scope: vulnerabilities in Node.js itself, and the accuracy of the
contrast of designs you are checking.
