---
name: websocket-protocol-expert
description: Socket connections, TCP/Telnet negotiations, event dispatchers, and session event wiring patterns.
category: network
risk: low
source: local
date_added: "2026-07-11"
---

# WebSocket Protocol Expert

Use this skill when developing or debugging networking middleware, real-time message loops, or game events that rely on WebSockets or raw TCP/Telnet channels.

## WebSocket Management Rules

1.  **Post-Login Room Joining:**
    *   Use `joinSocketToRoom(socketId, roomName)` on a successful login or session upgrade.
    *   Do not store reference to socket instances globally; interact with them via room events or the session event bus.

2.  **Broadcast Invariants:**
    *   Always exclude the sender from a room-wide broadcast unless the command expects immediate reflection/echo.
    *   Handle client disconnects gracefully; clear socket references and triggers to avoid memory leaks.

3.  **Telnet Option Negotiation:**
    *   Understand and parse basic Telnet negotiations (e.g. IAC, WILL, WONT, DO, DONT) for traditional MUSH clients, ensuring they don't corrupt incoming WebSocket streams or command buffers.
