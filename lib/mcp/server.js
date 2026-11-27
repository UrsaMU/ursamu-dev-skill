/**
 * lib/mcp/server.js
 *
 * Minimal MCP stdio server (JSON-RPC 2.0) implementing tools/list and tools/call.
 * Avoids a heavy SDK dependency while remaining Agent Plugins / MCP-client compatible.
 *
 * Spec subset: initialize, notifications/initialized, tools/list, tools/call, ping.
 */

import { TOOL_DEFINITIONS, callTool } from "./tools.js";

const PROTOCOL_VERSION = "2024-11-05";
const SERVER_INFO = { name: "ursamu-dev", version: "2.2.0" };

/**
 * Handle a single JSON-RPC request object. Returns a response object or null for notifications.
 *
 * @param {object} msg
 * @returns {Promise<object|null>}
 */
export async function handleMessage(msg) {
  if (!msg || typeof msg !== "object") {
    return rpcError(null, -32600, "Invalid Request");
  }

  // Notifications have no id
  const isNotification = !("id" in msg) || msg.id === undefined;
  const { method, params, id } = msg;

  if (typeof method !== "string") {
    return isNotification ? null : rpcError(id ?? null, -32600, "Invalid Request");
  }

  try {
    switch (method) {
      case "initialize": {
        return rpcResult(id, {
          protocolVersion: PROTOCOL_VERSION,
          capabilities: { tools: { listChanged: false } },
          serverInfo: SERVER_INFO,
        });
      }
      case "notifications/initialized":
      case "initialized":
        return null;
      case "ping":
        return isNotification ? null : rpcResult(id, {});
      case "tools/list": {
        return rpcResult(id, {
          tools: TOOL_DEFINITIONS.map((t) => ({
            name: t.name,
            description: t.description,
            inputSchema: t.inputSchema,
          })),
        });
      }
      case "tools/call": {
        const name = params?.name;
        const args = params?.arguments ?? {};
        if (typeof name !== "string") {
          return rpcError(id, -32602, "tools/call requires params.name");
        }
        try {
          const result = await callTool(name, args);
          return rpcResult(id, {
            content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
            structuredContent: result,
            isError: false,
          });
        } catch (e) {
          const message = e instanceof Error ? e.message : String(e);
          return rpcResult(id, {
            content: [{ type: "text", text: message }],
            isError: true,
          });
        }
      }
      default:
        if (isNotification) return null;
        return rpcError(id, -32601, `Method not found: ${method}`);
    }
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    if (isNotification) return null;
    return rpcError(id ?? null, -32603, message);
  }
}

function rpcResult(id, result) {
  return { jsonrpc: "2.0", id, result };
}

function rpcError(id, code, message) {
  return { jsonrpc: "2.0", id, error: { code, message } };
}

/**
 * Run stdio framing loop: newline-delimited JSON-RPC (common MCP stdio mode).
 * Also accepts Content-Length framed messages.
 *
 * @param {{ input?: NodeJS.ReadableStream, output?: NodeJS.WritableStream }} [opts]
 * @returns {Promise<void>}
 */
export async function runStdioServer(opts = {}) {
  const input = opts.input ?? process.stdin;
  const output = opts.output ?? process.stdout;

  let buffer = Buffer.alloc(0);
  let mode = null; // "line" | "cl" once detected

  const writeMessage = (obj) => {
    if (!obj) return;
    const body = Buffer.from(JSON.stringify(obj), "utf8");
    if (mode === "cl") {
      output.write(`Content-Length: ${body.length}\r\n\r\n`);
      output.write(body);
    } else {
      // line-delimited (and default before first request)
      output.write(body);
      output.write("\n");
    }
  };

  const processRaw = async (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw.toString("utf8"));
    } catch {
      writeMessage(rpcError(null, -32700, "Parse error"));
      return;
    }
    // Detect Content-Length mode from client if headers were used
    const res = await handleMessage(msg);
    writeMessage(res);
  };

  await new Promise((resolve, reject) => {
    input.on("error", reject);
    input.on("end", resolve);
    input.on("close", resolve);

    input.on("data", async (chunk) => {
      buffer = Buffer.concat([buffer, chunk]);

      // Prefer Content-Length framing if present
      while (true) {
        const headerEnd = buffer.indexOf("\r\n\r\n");
        if (headerEnd !== -1 && buffer.slice(0, Math.min(headerEnd, 64)).toString().toLowerCase().includes("content-length")) {
          mode = "cl";
          const header = buffer.slice(0, headerEnd).toString("utf8");
          const m = /content-length:\s*(\d+)/i.exec(header);
          if (!m) {
            buffer = buffer.slice(headerEnd + 4);
            continue;
          }
          const len = Number(m[1]);
          const start = headerEnd + 4;
          if (buffer.length < start + len) return; // wait for more
          const body = buffer.slice(start, start + len);
          buffer = buffer.slice(start + len);
          await processRaw(body);
          continue;
        }

        // Line-delimited JSON
        const nl = buffer.indexOf("\n");
        if (nl === -1) return;
        // If it looks like a bare JSON line
        const line = buffer.slice(0, nl).toString("utf8").replace(/\r$/, "");
        buffer = buffer.slice(nl + 1);
        if (line.trim() === "") continue;
        if (line.toLowerCase().startsWith("content-length:")) {
          // partial header without full \r\n\r\n yet — put back and wait
          buffer = Buffer.concat([Buffer.from(line + "\n"), buffer]);
          return;
        }
        if (mode !== "cl") mode = "line";
        await processRaw(Buffer.from(line, "utf8"));
      }
    });
  });
}

/**
 * In-process helper for tests: one request → one response.
 * @param {object} request
 * @returns {Promise<object|null>}
 */
export async function handleRequest(request) {
  return handleMessage(request);
}
