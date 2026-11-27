#!/usr/bin/env node

/**
 * bin/stage.js — manage .ursamu-stage pipeline marker
 *
 * Usage:
 *   ursamu-stage init [--feature <name>]
 *   ursamu-stage confirm
 *   ursamu-stage show
 *   ursamu-stage to <0..5>
 *   ursamu-stage reset
 *   ursamu-stage clear
 *   ursamu-stage --help
 */

import { realpathSync } from "fs";
import { fileURLToPath } from "url";
import { dirname } from "path";
import {
  stageInit,
  stageShow,
  stageConfirmDesign,
  stageSet,
  stageReset,
  stageClear,
} from "../lib/stage.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const isMain = (() => {
  try {
    return realpathSync(process.argv[1]) === realpathSync(__filename);
  } catch {
    return false;
  }
})();

const HELP = `
ursamu-stage — manage the .ursamu-stage design/pipeline marker

Usage:
  ursamu-stage init [--feature <name>]   Create marker at stage 0 (unconfirmed)
  ursamu-stage confirm                   Set design_confirmed=true
  ursamu-stage show                      Print marker JSON
  ursamu-stage to <0..5>                 Set stage number
  ursamu-stage reset                     Stage 0 + design_confirmed=false
  ursamu-stage clear                     Delete marker
  ursamu-stage --help

Env:
  URSAMU_STAGE_FILE   Override marker path (must stay inside cwd)

Same API as MCP stage_* tools and hooks/advance-stage.sh.
`;

if (isMain) {
  const args = process.argv.slice(2);
  const cmd = args[0];

  if (!cmd || cmd === "--help" || cmd === "-h") {
    process.stdout.write(HELP + "\n");
    process.exit(0);
  }

  try {
    let result;
    switch (cmd) {
      case "init": {
        let feature = "";
        const fi = args.indexOf("--feature");
        if (fi !== -1) feature = args[fi + 1] ?? "";
        result = stageInit({ feature });
        break;
      }
      case "confirm":
      case "confirm-design":
        result = stageConfirmDesign();
        break;
      case "show":
        result = stageShow();
        process.stdout.write(JSON.stringify(result.marker, null, 2) + "\n");
        process.exit(0);
        break;
      case "to":
      case "set": {
        if (args[1] === undefined) throw new Error("to requires a stage 0..5");
        result = stageSet(args[1]);
        break;
      }
      case "reset":
        result = stageReset();
        break;
      case "clear":
        result = stageClear();
        break;
      default:
        throw new Error(`Unknown command: ${cmd}\n${HELP}`);
    }
    if (result.message) process.stdout.write(result.message + "\n");
    else process.stdout.write(JSON.stringify(result, null, 2) + "\n");
    process.exit(0);
  } catch (e) {
    process.stderr.write(`Error: ${e.message}\n`);
    process.exit(1);
  }
}
