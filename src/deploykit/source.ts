import { existsSync } from "node:fs";
import { copyFile, rename, rm } from "node:fs/promises";
import { join, resolve } from "node:path";

import { CliError } from "../shared/errors.js";
import { info, log, warn } from "../shared/ui.js";
import { run } from "../system/exec.js";
import { checkoutRef, cloneRef, type IGitRef } from "../system/git.js";
import { DEPLOYKIT_REPO } from "./constants.js";

/** A Windows-made commit can carry CRLF, which breaks scripts in the images. */
const stripCrlf = async (dir: string): Promise<void> => {
  await run(
    "sh",
    [
      "-c",
      `find . -name "*.sh" -exec sed -i 's/\\r$//' {} + 2>/dev/null; find . -name "Dockerfile" -exec sed -i 's/\\r$//' {} + 2>/dev/null; true`,
    ],
    { cwd: dir },
  );
};

/**
 * Clones next to the target and swaps at the end: the target may hold the .env
 * kept by `uninstall`, which must survive a failed clone.
 */
const cloneKeepingEnv = async (dir: string, ref: IGitRef): Promise<void> => {
  const target = resolve(dir);
  const staging = `${target}.new`;
  await rm(staging, { recursive: true, force: true });
  if (!(await cloneRef(DEPLOYKIT_REPO, ref, staging))) {
    throw new CliError("Clone failed. Check your internet connection.");
  }
  const keptEnv = join(target, ".env");
  if (existsSync(keptEnv)) await copyFile(keptEnv, join(staging, ".env"));
  await rm(target, { recursive: true, force: true });
  await rename(staging, target);
};

/** Used by `install`: clones, or moves an existing checkout if it can. */
export const downloadSource = async (
  dir: string,
  ref: IGitRef,
): Promise<void> => {
  if (existsSync(join(dir, ".git"))) {
    info("Existing installation found — updating...");
    if (await checkoutRef(dir, ref)) {
      log(`Updated to ${ref.ref}`);
    } else {
      warn("Git update failed — using existing code.");
    }
  } else {
    info("Cloning repository...");
    await cloneKeepingEnv(dir, ref);
    log(`Downloaded ${ref.ref} to ${dir}`);
  }
  await stripCrlf(dir);
};

/** Used by `update`: unlike `downloadSource`, failing to move is an error. */
export const updateSource = async (
  dir: string,
  ref: IGitRef,
): Promise<void> => {
  info(`Fetching ${ref.ref}...`);
  if (!(await checkoutRef(dir, ref))) throw new CliError("Pull failed.");
  await stripCrlf(dir);
};
