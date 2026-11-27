[![Ursamu AI Dev](https://img.shields.io/badge/Ursamu_AI_Dev-passing-brightgreen)](https://github.com/UrsaMU/ursamu-dev-skill) ![Tests](https://img.shields.io/badge/tests-316_passing-brightgreen) <!-- tdd-audit-badge -->

# @lhi/ursamu-dev

OpenCode V2 plugin + CLI toolkit for UrsaMU plugin and command development. Registers the six-stage workflow, static audit, scaffold, and offline API lookup as an agent skill and MCP server.

Add it in `opencode.json(c)`:

```json
{ "plugins": ["@lhi/ursamu-dev"] }
```

> Targets **`@ursamu/ursamu` ≥ 2.3.4**. Older v1.9.x users should pin `@lhi/ursamu-dev@^1`.

## What's new in 2.2.0

- OpenCode V2 plugin entry (`opencode.js` + `plugin.json` + `mcp.json`).
- MCP tools (`ursamu-mcp`) — `audit_scan`, `scaffold_plugin`, `lookup_api`, `list_official_packages`, `project_scan`, stage management.
- Skills live under `skills/ursamu-dev/` (portable Agent Plugins layout).
- CLI commands still work for humans and CI.

See [CHANGELOG.md](CHANGELOG.md) for 2.1.0 / 2.0.0 history.

## Tools

| Tool | What it does | Needs LLM? |
|------|-------------|-----------|
| `ursamu-dev` | Install the skill into your AI agent | No |
| `ursamu-mcp` | MCP stdio server (audit, scaffold, API lookup, stage) | No |
| `ursamu-audit` | Static analysis — catch violations before CI does | No |
| `ursamu-scaffold` | Generate correct plugin boilerplate — including help files and version wiring | No |
| `ursamu-docs` | Run any skill stage against your source to produce docs | Yes |
| `skills/ursamu-dev/hooks/` | Optional Claude Code PreToolUse stage-gate (opt-in) | No |
| `skills/ursamu-dev/evals/` | Trigger evals — paste mode + programmatic Haiku judge runner | Optional |

## Quick Start

OpenCode V2 registers the plugin from `opencode.json(c)`. CLI and MCP still work for humans and other agents.

```bash
# One-time install (any agent)
npx @lhi/ursamu-dev

# Git pre-commit hook (blocks commits that fail audit)
ursamu-dev --install-hooks

# Claude Code PreToolUse stage-gate (opt-in, see below)
ursamu-dev --install-claude-hooks

# Live repair / watch
ursamu-audit --fix
ursamu-audit --watch

# MCP clients
ursamu-mcp --list-tools
```

Activate in OpenCode:

```
/ursamu-dev
```

## Claude Code stage-gate hook (opt-in)

Blocks Write/Edit into the plugin tree until a Stage-0 design plan exists.

```bash
ursamu-dev --install-claude-hooks
ursamu-dev --uninstall-claude-hooks
```

Uses `.ursamu-stage` marker (git-ignored). Only fires in repos that contain a `deno.json` referencing `@ursamu/ursamu`. See `skills/ursamu-dev/hooks/README.md`.

## Trigger evals

Evals live under `skills/ursamu-dev/evals/`: 10 should-trigger + 10 should-not-trigger near-miss prompts, each naming the sibling skill it should route to. Run modes:

```bash
# Paste mode — copies prompts to your clipboard, you paste into Claude
bash skills/ursamu-dev/evals/run.sh

# Programmatic — Claude Haiku as judge model over a curated 15-skill catalog
ANTHROPIC_API_KEY=... node skills/ursamu-dev/evals/run-programmatic.js
```

> **Honest caveat:** the programmatic runner is a proxy. It asks Haiku to choose from a hand-curated skill catalog — it does **not** invoke the real Claude Code skill loader. Treat the score as a regression signal for description/trigger drift, not a ground-truth pass/fail.

## Documentation

- [Installation & Setup](docs/install.md) — platforms, companion skills, pre-commit hook, activating the skill
- [MCP tools](docs/mcp.md) — `ursamu-mcp` tool list, Agent Plugins wiring, security model
- [ursamu-audit](docs/audit.md) — checks reference, auto-fix, watch mode, JSON output, CI integration
- [ursamu-scaffold](docs/scaffold.md) — options, name rules, generated files, adding commands
- [ursamu-docs](docs/docs-generator.md) — provider setup, options, output layout, CI integration
- [Six-Stage Pipeline](docs/pipeline.md) — how the agent works through Design → Docs
- [Architecture](docs/architecture.md) — directory structure, module map
- [Security Model](docs/security.md) — path traversal, SSRF, DoS limits, input validation
- [Contributing](docs/contributing.md) — adding checks, testing locally, test suite layout
- [Changelog](CHANGELOG.md) — release history

## Skill structure (2.2.0+)

Agent Plugins layout — thin router loads stage references on demand:

```
plugin.json / mcp.json
skills/
├── ursamu-dev/
│   ├── SKILL.md                   # router + MCP tool table
│   ├── references/                # stages, api-reference, official-packages
│   ├── hooks/                     # optional PreToolUse stage-gate
│   └── evals/
└── <companion skills>/
bin/mcp.js                         # ursamu-mcp
```

## Requirements

- **Node.js 18+** (ESM required)
- Git (for `--install-hooks`)
- An LLM API key — Anthropic, Google, or OpenAI (for `ursamu-docs`, and optionally for `skills/ursamu-dev/evals/run-programmatic.js`)
- UrsaMU engine target: **`@ursamu/ursamu` ≥ 2.3.4**

## License

MIT — Lemuel Lee Canady, Jr.
