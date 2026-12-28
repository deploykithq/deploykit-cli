import type { Command } from "commander";

import { instanceAt } from "../../deploykit/instance.js";
import { selectRelease } from "../../deploykit/release.js";
import { downloadSource } from "../../deploykit/source.js";
import { banner, createStepper } from "../../shared/ui.js";
import { ensureCompose, ensureDocker } from "../../system/docker.js";
import { ensureGit } from "../../system/git.js";
import { ensureLinux, ensureRoot } from "../../system/host.js";
import { dirOption } from "../shared-options.js";
import { resolveOptions, type IInstallFlags } from "./options.js";
import {
  configureEnv,
  printSummary,
  reportPreflight,
  setUpAdmin,
  startServices,
} from "./steps.js";

const TOTAL_STEPS = 7;

const runInstall = async (flags: IInstallFlags): Promise<void> => {
  ensureLinux();
  ensureRoot();

  banner();
  const opts = await resolveOptions(flags);
  const instance = instanceAt(opts.dir);
  const step = createStepper(TOTAL_STEPS);

  step("Pre-flight checks");
  await reportPreflight(opts);

  // Git comes before Docker: resolving the version needs it, and a bad --tag
  // should fail before the multi-minute Docker install rather than after it.
  step("Git");
  await ensureGit();
  const release = await selectRelease(opts);

  step("Docker");
  await ensureDocker();
  await ensureCompose();

  step("Downloading DeployKit");
  await downloadSource(opts.dir, release);

  step("Configuration");
  await configureEnv(instance, opts);

  step("Starting DeployKit");
  await startServices(instance);

  step("Admin account");
  await setUpAdmin(opts);

  printSummary(opts);
};

export const registerInstall = (program: Command): void => {
  program
    .command("install")
    .description("Install DeployKit on this machine")
    .option("--domain <domain>", "Dashboard domain (e.g. deploy.example.com)")
    .option("--email <email>", "Let's Encrypt email")
    .option("--admin-email <email>", "Pre-create admin account")
    .option("--admin-password <password>", "Admin password (min 8 chars)")
    .addOption(dirOption())
    .option(
      "--tag <tag>",
      "Install a specific release (default: latest release)",
    )
    .option(
      "--branch <branch>",
      "Install from a Git branch instead of a release",
    )
    .action(runInstall);
};
