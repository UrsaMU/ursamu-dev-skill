[![Ursamu AI Dev](https://img.shields.io/badge/Ursamu_AI_Dev-passing-brightgreen)](https://github.com/UrsaMU/ursamu-dev-skill) ![Tests](https://img.shields.io/badge/tests-316_passing-brightgreen) <!-- tdd-audit-badge -->

# @lhi/ursamu-dev

A complete development toolkit for writing UrsaMU plugins and commands with an AI coding agent. Install the skill once and your agent knows the full UrsaMU development pipeline — correct import paths, plugin architecture, security patterns, and the six-stage **Design → Generate → Audit → Refine → Test → Docs** workflow.

> Targets **`@ursamu/ursamu` ≥ 2.3.4** (engine v2.x). Plugin authors still on v1.9.x should pin `@lhi/ursamu-dev@^1` until upgrading.

## What's new in 2.2.0

- **MCP tools (`ursamu-mcp`)** — agents can `audit_scan`, `scaffold_plugin`, `lookup_api`, `list_official_packages`, `project_scan`, and manage `.ursamu-stage` without inventing shell commands. See [docs/mcp.md](docs/mcp.md).
- **Agent Plugins 1.0** — root `plugin.json` + `mcp.json`; content under `skills/` (portable package format).
- **Skill prefers tools** when MCP is connected; CLIs remain the human/CI path.
- Layout: `skill/` → `skills/ursamu-dev/`; companions live under `skills/` too.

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

```bash
# Install the skill (Claude Code by default)
npx @lhi/ursamu-dev

# Recommended setup commands:
ursamu-dev --install-hooks          # git pre-commit hook: blocks commits that fail ursamu-audit
ursamu-dev --install-claude-hooks   # Claude Code PreToolUse stage-gate (different hook — see below)
ursamu-audit --fix                  # auto-repair the two most common violations
ursamu-audit --watch                # live violation diff on every file save

# MCP (Agent Plugins / MCP-capable clients): point at ursamu-mcp or ./bin/mcp.js
ursamu-mcp --list-tools
```

Then activate the skill in your agent:

```
/ursamu-dev
```

### Two different "install-hooks" flags — don't conflate them

| Flag | Target | What it does |
|------|--------|--------------|
| `--install-hooks` | `.git/hooks/pre-commit` | Installs a **git pre-commit** hook that runs `npx ursamu-audit --no-hints` before every commit. Idempotent. |
| `--install-claude-hooks` | `~/.claude/settings.json` | Merges the **Claude Code PreToolUse** stage-gate entry. Idempotent, makes a `.bak` on first modify, preserves unrelated keys, removable via `--uninstall-claude-hooks`. |

## Claude Code stage-gate hook (opt-in)

The stage-gate blocks Write/Edit into your plugin tree until you've confirmed a Stage-0 design plan. It enforces the six-stage workflow at the tool layer rather than relying on the agent to remember.

```bash
# Install (idempotent, opt-in only — not bundled with --claude / --all)
ursamu-dev --install-claude-hooks

# Opt out
ursamu-dev --uninstall-claude-hooks
```

How it works:

- Marker file: `.ursamu-stage` (per-project, git-ignored). Run `skills/ursamu-dev/hooks/advance-stage.sh` to move forward through the pipeline.
- **Sibling-repo safety**: the hook only fires when a co-located `deno.json` references `@ursamu/ursamu`, so unrelated repos are unaffected.
- **Fails open**: if neither `jq` nor `python3` is available, the hook does not block.

See `skills/ursamu-dev/hooks/README.md` for details.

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
