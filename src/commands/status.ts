import type { Command } from "commander";

import { installedInstanceAt } from "../deploykit/instance.js";
import { ensureLinux } from "../system/host.js";
import { dirOption, type IDirOptions } from "./shared-options.js";

const runStatus = async ({ dir }: IDirOptions): Promise<void> => {
  ensureLinux();
  const { compose } = installedInstanceAt(dir);
  process.stdout.write(await compose.ps());
};

export const registerStatus = (program: Command): void => {
  program
    .command("status")
    .description("Show container status")
    .addOption(dirOption())
    .action(runStatus);
};
