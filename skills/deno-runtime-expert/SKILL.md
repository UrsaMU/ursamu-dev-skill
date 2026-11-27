---
name: deno-runtime-expert
description: TypeScript/Deno runtime environment, module resolution, runtime permission flags, and testing conventions.
category: language
risk: low
source: local
date_added: "2026-07-11"
---

# Deno Runtime Expert

Use this skill when writing, running, or debugging code and test suites that execute inside the Deno runtime environment for UrsaMU projects.

## Module Resolution & Imports

1.  **JSR and Standard Libraries:**
    *   Prefer `jsr:` imports for first-party modules and standard libraries, or pinned `https://deno.land/std@<version>/` imports matching the project's existing dependencies.
    *   Do not mix Deno imports with Node-specific `require` or standard Node resolution paths unless working with Node compatibility packages.
2.  **No Extensionless Imports:**
    *   Deno requires explicit extensions for local file imports (e.g., `import { foo } from "./foo.ts"` instead of `./foo`).

## Deno Configuration & Task Runners

*   Review `deno.json` or `deno.jsonc` in the project root to check defined tasks, imports, and compiler configurations.
*   Prefer `deno task <task_name>` for launching development servers, tests, or build steps over raw commands.

## Permissions Guidelines

Always use the narrowest permission sets for Deno execution:
*   Use `--allow-read` / `--allow-write` constrained to specific directories when possible.
*   Use `--allow-net` for database hosts or API connections, never wildcard unless explicitly required.
*   Ensure test runners use consistent flags (e.g. `deno test --allow-env --allow-read`).
