import { Command } from "commander";

import { registerInstall } from "./commands/install/index.js";
import { registerLogs } from "./commands/logs.js";
import { registerRestart } from "./commands/restart.js";
import { registerStatus } from "./commands/status.js";
import { registerUninstall } from "./commands/uninstall.js";
import { registerUpdate } from "./commands/update.js";

// In the order `deploykit --help` lists them.
const COMMANDS = [
  registerInstall,
  registerUpdate,
  registerUninstall,
  registerStatus,
  registerLogs,
  registerRestart,
];

export const createProgram = (version: string): Command => {
  const program = new Command()
    .name("deploykit")
    .description(
      "Install and manage a self-hosted DeployKit instance on a Linux VPS.",
    )
    .version(version);
  for (const register of COMMANDS) register(program);
  return program;
};
