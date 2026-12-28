import { readdir, rm } from "node:fs/promises";
import { join } from "node:path";
import type { Command } from "commander";
import prompts from "prompts";

import {
  BACKUP_DIR,
  DATA_VOLUMES,
  IMAGE_PREFIX,
} from "../deploykit/constants.js";
import { envExists } from "../deploykit/env-file.js";
import {
  instanceAt,
  isInstalled,
  type IInstance,
} from "../deploykit/instance.js";
import { CliError } from "../shared/errors.js";
import { bold, info, log, warn } from "../shared/ui.js";
import { removeImagesByPrefix, removeVolume } from "../system/docker.js";
import { ensureLinux, ensureRoot } from "../system/host.js";
import { dirOption, type IDirOptions } from "./shared-options.js";

interface IUninstallOptions extends IDirOptions {
  yes?: boolean;
  deleteData?: boolean;
}

const confirmUninstall = async (opts: IUninstallOptions): Promise<boolean> => {
  if (opts.yes) return true;
  if (!process.stdin.isTTY) {
    console.log("\n  Refusing to uninstall non-interactively without --yes.\n");
    return false;
  }
  const { confirm } = await prompts({
    type: "text",
    name: "confirm",
    message: "Type 'yes' to confirm:",
  });
  if (confirm === "yes") return true;
  console.log("\n  Cancelled.\n");
  return false;
};

const shouldDeleteData = async (opts: IUninstallOptions): Promise<boolean> => {
  if (opts.deleteData !== undefined) return opts.deleteData;
  if (opts.yes || !process.stdin.isTTY) return false;
  const { yn } = await prompts({
    type: "confirm",
    name: "yn",
    message: "Delete database and backups?",
    initial: false,
  });
  return Boolean(yn);
};

const stopServices = async (
  { compose }: IInstance,
  removeVolumes: boolean,
): Promise<void> => {
  info("Stopping services...");
  const stopped = await compose.down({
    removeVolumes,
    // Compose refuses to parse the file without this, even to stop the stack.
    // The value is never used by `down`.
    env: { REDIS_PASSWORD: "unused" },
  });
  if (!stopped) {
    throw new CliError("Could not stop the services. Nothing else was removed.");
  }
};

const removeEverything = async ({ dir, compose }: IInstance): Promise<void> => {
  // Already gone after `down -v`, unless a previous uninstall kept them.
  for (const volume of DATA_VOLUMES) {
    await removeVolume(compose.volumeName(volume));
  }
  await rm(BACKUP_DIR, { recursive: true, force: true });
  await rm(dir, { recursive: true, force: true });
  log("Data deleted.");
};

/** Keeps .env too: the database is unreadable without the secrets in it. */
const removeKeepingData = async ({
  dir,
  envPath,
}: IInstance): Promise<void> => {
  if (!envExists(envPath)) {
    await rm(dir, { recursive: true, force: true });
    return;
  }
  for (const entry of await readdir(dir)) {
    if (entry === ".env") continue;
    await rm(join(dir, entry), { recursive: true, force: true });
  }
  log(`Data volumes, backups and ${envPath} were kept.`);
  info("`deploykit install` will reuse them. To delete them, run:");
  info(`deploykit uninstall --yes --delete-data --dir ${dir}`);
};

const runUninstall = async (opts: IUninstallOptions): Promise<void> => {
  ensureLinux();
  ensureRoot();
  const instance = instanceAt(opts.dir);

  console.log(`\n${bold("Uninstalling DeployKit")}\n`);
  warn(
    opts.deleteData
      ? "This will remove DeployKit and all its data."
      : "This will remove DeployKit. Its data is kept unless you choose to delete it.",
  );
  warn("User-deployed containers will NOT be affected.");
  console.log("");

  if (!(await confirmUninstall(opts))) return;
  const deleteData = await shouldDeleteData(opts);

  if (isInstalled(instance)) await stopServices(instance, deleteData);

  info("Removing images...");
  await removeImagesByPrefix(IMAGE_PREFIX);

  if (deleteData) {
    await removeEverything(instance);
  } else {
    await removeKeepingData(instance);
  }
  log("DeployKit has been removed.");
  console.log(
    "\n  Note: Docker, user containers, and deploykit-network were left intact.\n",
  );
};

export const registerUninstall = (program: Command): void => {
  program
    .command("uninstall")
    .description("Stop services and remove DeployKit")
    .addOption(dirOption())
    .option("-y, --yes", "Skip confirmation prompt")
    .option(
      "--delete-data",
      "Also delete database volumes, backups, and .env",
    )
    .action(runUninstall);
};
