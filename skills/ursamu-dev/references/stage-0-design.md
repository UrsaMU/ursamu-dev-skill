# Stage 0 — Design

_Next: [stage-1-generate.md](stage-1-generate.md)_

---

This stage is design-only — code lands in Stage 1 once invariants are agreed. The plan you produce here is the contract that Stage 2 audits against, so a bad plan wastes audit tokens.

Your role: design facilitator. Slow down just enough to get it right.

### 0a. Understand context first

**Prefer MCP tools when connected** (fallback: open the files by hand):

| Step | MCP tool | Fallback |
|------|----------|----------|
| Project shape / engine version | `project_info` | read `deno.json`, list `src/plugins/` |
| Official package catalog | `list_official_packages` | `official-packages.md` |
| API / types / patterns | `lookup_api` | `api-reference.md` |
| Existing plugins/commands | `project_scan` | walk `src/` |
| Stage marker (optional gate) | `stage_init` with `feature` | `ursamu-stage init --feature …` |

Before asking any questions:
1. Call `project_info` (or equivalent) so you know engine target and existing plugins.
2. Call `list_official_packages` — if mail, bbs, jobs, channels, help, builder, wiki, combat, events, scene, discord, vendor, lang, map, or a TTRPG system already covers the request, design *install / configure / extend that package*, not a greenfield plugin.
3. Call `lookup_api` for the SDK surfaces you will use (methods, events, locks, plugin patterns).
4. Call `project_scan` / read `src/commands/`, `src/plugins/`, monorepo `packages/*`, `system/scripts/`.
5. Note implicit constraints (lock levels, sandbox restrictions, existing DB schemas, package peer deps and load order).

### 0b. Clarify requirements (one question at a time)

Ask one targeted question per message — prefer multiple-choice. Resolve all of the following before designing:

| Question | Why it matters |
|----------|---------------|
| What is the feature? | Shapes command name, pattern, lock |
| Does an **official package** already do this? | Avoid reinventing mail/bbs/jobs/combat/… — see `official-packages.md` |
| Native command, thin adapter plugin, full new plugin, or system script? | Determines available APIs and whether to `registerCombatPorts` / hooks vs. scaffold |
| What inputs? (args, switches) | Drives the regex pattern |
| What lock level? | `connected`, `builder+`, `admin+`, `wizard` |
| Which DB collections? | Plan DBO schemas upfront — reuse package collections when extending |
| Which `gameHooks` / package hooks? | Plugin `init`/`remove` wiring (`jobHooks`, `eventHooks`, `combat:decide`, …) |
| Which REST routes? | Auth requirement, method, path |
| Side-effects on other objects? | Requires `canEdit` + null guards |
| Performance / scale expectations? | Informs whether to cache, paginate, or batch |
| Package load order / peers? | e.g. help → mail → jobs → bbs; combat before TTRPG system |

### 0c. Identify domain invariants (DDD lens)

Before designing data structures, identify the rules that must always hold:
- What state transitions are valid? (e.g. a scene cannot be closed if it has no poses)
- What constraints belong on the game object vs. the command?
- Are there value objects that should be validated at creation (e.g. a gold amount must be > 0)?
- Keep domain behavior in domain objects and commands — not in DB queries or REST handlers

Design aggregate boundaries around invariants, not around convenience.

### 0d. Explore approaches (2–3 options)

Propose 2–3 viable approaches. Lead with your recommendation. For each, state:
- Complexity (low / medium / high)
- Extensibility trade-offs
- Risk
- YAGNI check — reject any feature not explicitly needed right now

### 0e. Confirm the plan before Stage 1

Stage 1 writes files that Stage 2 then attacks; if the plan is wrong, both stages waste tokens. Output this block in AAAK compact notation and pause for user confirmation:

```
## Design Plan: <feature name>

PKG:   <reuse @ursamu/… | extend @ursamu/… via <API> | new plugin <name>>  (required)
CMD:   <+name>(<lock>) | <+name/switch>(<lock>) | args:[<sw>,<rest>]
DB:    <plugin>.<collection>.<field> | <$set,$inc,$unset>  (or: none)
HOOKS: <event>→<handlerName>(<purpose>)  (or: none)
REST:  <METHOD> /api/v1/<path>(auth:<yes|no>)  (or: none)
INV:   <invariant> | <invariant>  (rules that must always hold)
DEC:   <chosen>><alt>(<rationale> ★N) | ...
```

`PKG` must cite `official-packages.md`. If the answer is a new plugin, state why no official package fits.

AAAK key: `conn`=connected · `build+`=builder+ · `adm+`=admin+ · `wiz`=wizard · `★1`=minor · `★★★`=important · `★★★★★`=critical

Pause for confirmation. If a PreToolUse stage-gate hook is installed (see `../hooks/`), Write/Edit calls into `src/plugins/**`, `src/commands/**`, etc. are blocked until design is confirmed:

1. Prefer MCP `stage_confirm_design` (or CLI `ursamu-stage confirm`).
2. Fallback: `bash …/hooks/advance-stage.sh --confirm-design`.

Initialize the marker at the start of Stage 0 with MCP `stage_init` / `ursamu-stage init --feature <name>` if it does not already exist.
