import type { Command } from "commander";

import { waitForApi } from "../deploykit/api.js";
import { backfillEnv, envExists } from "../deploykit/env-file.js";
import { installedInstanceAt } from "../deploykit/instance.js";
import { selectRelease, type IRefRequest } from "../deploykit/release.js";
import { updateSource } from "../deploykit/source.js";
import { CliError } from "../shared/errors.js";
import { bold, info, log, warn } from "../shared/ui.js";
import { ensureLinux, ensureRoot } from "../system/host.js";
import { dirOption, type IDirOptions } from "./shared-options.js";

type TUpdateOptions = IDirOptions & IRefRequest;

const runUpdate = async (opts: TUpdateOptions): Promise<void> => {
  ensureLinux();
  ensureRoot();
  const { dir, envPath, compose } = installedInstanceAt(opts.dir);
  if (!envExists(envPath)) {
    throw new CliError(`${envPath} is missing. Restore it before updating.`);
  }

  console.log(`\n${bold("Updating DeployKit...")}\n`);

  await updateSource(dir, await selectRelease(opts));
  await backfillEnv(envPath);

  info("Rebuilding images...");
  await compose.build();

  info("Restarting services...");
  await compose.up();

  info("Waiting for API (migrations run on startup)...");
  if (await waitForApi()) {
    log("DeployKit updated!");
  } else {
    warn(
      "Update applied. API may still be starting — check: docker logs deploykit-api",
    );
  }
  console.log("");
};

export const registerUpdate = (program: Command): void => {
  program
    .command("update")
    .description("Update to the latest release, rebuild, and restart")
    .addOption(dirOption())
    .option(
      "--tag <tag>",
      "Update to a specific release (default: latest release)",
    )
    .option("--branch <branch>", "Track a Git branch instead of a release")
    .action(runUpdate);
};
