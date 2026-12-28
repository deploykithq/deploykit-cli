import type { Command } from "commander";

import { installedInstanceAt } from "../deploykit/instance.js";
import { ensureLinux } from "../system/host.js";
import { dirOption, type IDirOptions } from "./shared-options.js";

const runLogs = async ({ dir }: IDirOptions): Promise<void> => {
  ensureLinux();
  const { compose } = installedInstanceAt(dir);
  await compose.followLogs();
};

export const registerLogs = (program: Command): void => {
  program
    .command("logs")
    .description("Stream live logs from all services")
    .addOption(dirOption())
    .action(runLogs);
};
