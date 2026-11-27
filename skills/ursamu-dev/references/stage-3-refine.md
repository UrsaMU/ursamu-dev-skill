# Stage 3 — Refine

_Prev: [stage-2-audit.md](stage-2-audit.md) · Next: [stage-4-test.md](stage-4-test.md)_

---


If the audit found any FAILED items, rewrite **only** the affected sections.

### Tools

1. **Mechanical fixes only** via MCP `audit_fix` (or `ursamu-audit --fix`) — currently check-09 (`jsr:` imports) and check-15 (`init` returns true). Do not treat auto-fix as a full Stage 3.
2. Manually fix everything else from the Stage 2 FAIL list.
3. Re-run MCP `audit_scan` (or `ursamu-audit`) and re-walk the Stage 2 checklist before presenting corrected code.

Output either the corrected code or: `Stage 3: No issues found.`
