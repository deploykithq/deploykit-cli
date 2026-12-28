import type { Command } from "commander";

import { installedInstanceAt } from "../deploykit/instance.js";
import { log } from "../shared/ui.js";
import { ensureLinux, ensureRoot } from "../system/host.js";
import { dirOption, type IDirOptions } from "./shared-options.js";

const runRestart = async ({ dir }: IDirOptions): Promise<void> => {
  ensureLinux();
  ensureRoot();
  const { compose } = installedInstanceAt(dir);
  await compose.restart();
  log("Restarted.");
};

export const registerRestart = (program: Command): void => {
  program
    .command("restart")
    .description("Restart all DeployKit services")
    .addOption(dirOption())
    .action(runRestart);
};
