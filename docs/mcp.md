# ursamu-mcp — MCP tools for UrsaMU development

Stdio MCP server that exposes the same audit/scaffold/stage logic as the CLIs,
for Agent Plugins clients and any MCP-capable agent.

## Quick start

```bash
# After npm install -g @lhi/ursamu-dev (or from this repo):
ursamu-mcp --list-tools
ursamu-mcp                  # stdio server (client-spawned)
```

### Agent Plugins `mcp.json`

```json
{
  "$schema": "https://agent-plugins.org/schemas/1.0.0/mcp.schema.json",
  "mcpServers": {
    "ursamu-dev": {
      "type": "stdio",
      "command": "./bin/mcp.js"
    }
  }
}
```

Or with a global install, use bare `ursamu-mcp` as `command` (client PATH-dependent).

## Tools

| Tool | Purpose |
|------|---------|
| `audit_scan` | Static Stage-2 audit on a directory (default `./src`) |
| `audit_fix` | Auto-fix check-09 / check-15, then re-scan |
| `audit_explain` | Explain a check ID (or `all`) |
| `scaffold_plugin` | Create plugin boilerplate (`dry_run` supported) |
| `scaffold_add_command` | Append `addCmd` skeleton |
| `list_official_packages` | First-party `@ursamu/*` catalog |
| `lookup_api` | Offline search of `api-reference.md` |
| `project_scan` | List plugins/commands (metadata only by default) |
| `project_info` | Stage 0 snapshot: ursamu detection, plugins, stage marker |
| `stage_init` / `stage_show` / `stage_confirm_design` / `stage_set` / `stage_reset` / `stage_clear` | `.ursamu-stage` marker |

Paste-ready client config: `ursamu-dev --print-mcp-config`.

## Security model

- **No network tools.** No live engine / DB / socket control.
- **All paths** must resolve inside the client process `cwd` (same rules as `ursamu-audit` / `ursamu-scaffold`).
- **`project_scan`** does not return file contents unless `include_content: true`.
- Write tools (`scaffold_*`, `audit_fix`, `stage_*`) only touch cwd-contained paths.
- API keys are never accepted as tool arguments.

## Skill integration

When MCP is available, the `ursamu-dev` skill should prefer tools:

| Stage | Tools |
|-------|--------|
| 0 Design | `list_official_packages`, `lookup_api`, `stage_init` |
| 1 Generate (new plugin) | `scaffold_plugin` |
| 2 Audit | `audit_scan`, `audit_explain` |
| 3 Refine | `audit_fix` (mechanical only), then re-`audit_scan` |
| Gate | `stage_confirm_design` after plan approval |

Fallback without MCP: `npx ursamu-audit`, `npx ursamu-scaffold`, `bash …/advance-stage.sh`.

## Not in v1

- Live UrsaMU engine introspection
- `ursamu-docs` LLM generation
- Audit `--watch` streaming

## Implementation

| Path | Role |
|------|------|
| `bin/mcp.js` | Stdio entry |
| `lib/mcp/server.js` | JSON-RPC subset |
| `lib/mcp/tools.js` | Tool registry + handlers |
| `lib/audit/service.js` | Structured audit API |
| `lib/scaffold/service.js` | Structured scaffold API |
| `lib/stage.js` | Stage marker API |
| `lib/api-index.js` | Offline API lookup |
