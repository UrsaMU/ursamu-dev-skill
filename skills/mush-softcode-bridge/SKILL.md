---
name: mush-softcode-bridge
description: Maps TinyMUX/PennMUSH softcode and database access structures to UrsaMU TypeScript engine APIs.
category: framework
risk: low
source: local
date_added: "2026-07-11"
---

# MUSH Softcode Bridge

Use this skill when integrating or parsing MUSH softcode within the UrsaMU engine, or wiring player-triggered commands back into TypeScript logic.

## Softcode Integration Guidelines

1.  **Engine Accessors:**
    *   Use `softcodeService` and `ObjectAccessor` to execute softcode functions or inspect object properties.
    *   Example invocation pattern:
        ```typescript
        const value = await softcodeService.eval(executorId, expression, contextObj);
        ```

2.  **Formatting Attribute Values:**
    *   Always use `u.util.resolveFormat` to expand color tokens, variables, or inline functions within attribute strings.
    *   Do not parse brackets or parentheses manually; let the formatter pipeline handle it.

3.  **Command Translation Rules:**
    *   Map custom softcode commands (e.g. `&CMD_FOO obj=$foo: @pemit %#=bar`) by wrapping them in Deno command hooks or registering plugins with matching match expressions.
