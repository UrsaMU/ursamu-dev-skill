---
name: owasp-game-security
description: Security guidelines targeting multiplayer games, command pipelines, permission checks, and socket channels.
category: security
risk: low
source: local
date_added: "2026-07-11"
---

# OWASP Game Security

Use this skill when auditing or implementing MUSH commands, channel logic, REST endpoints, or socket message handlers.

## Core Threats & Remediation

1.  **Command Injection:**
    *   Treat all player-entered text as untrusted. Ensure that parameters passed to `u.db` or command executions are sanitized.
    *   Never evaluate raw input inside `softcodeService` functions without explicit checks or escaping.

2.  **Authorization (Lock Expressions):**
    *   Verify player capabilities before performing commands or modifying database records.
    *   Do not rely on the client-side UI to hide buttons. Enforce lock expressions (e.g. `u.auth.check`) on the server.
    *   Example validation:
        ```typescript
        if (!u.auth.check(player, "admin")) {
          return u.ui.pemit(player, "Permission denied.");
        }
        ```

3.  **Socket Isolation:**
    *   Ensure that players cannot subscribe to room channels or private feeds they do not have permissions to read.
    *   Sanitize the target `socketId` and verify credentials before invoking `joinSocketToRoom`.
