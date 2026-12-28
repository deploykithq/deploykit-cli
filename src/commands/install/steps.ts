import { mkdir } from "node:fs/promises";

import { registerUser, waitForApi } from "../../deploykit/api.js";
import {
  BACKUP_DIR,
  DB_VOLUME,
  NETWORK_NAME,
  POLL_INTERVAL_MS,
  SERVICES_READY_ATTEMPTS,
} from "../../deploykit/constants.js";
import {
  backfillEnv,
  envExists,
  updateEnvDomain,
  writeFreshEnv,
} from "../../deploykit/env-file.js";
import type { IInstance } from "../../deploykit/instance.js";
import { CliError } from "../../shared/errors.js";
import { bold, info, log, successBanner, warn } from "../../shared/ui.js";
import { pollUntil } from "../../shared/wait.js";
import { ensureNetwork, volumeExists } from "../../system/docker.js";
import { reportSystemInfo } from "../../system/host.js";
import type { IInstallOptions } from "./options.js";

export const reportPreflight = async (opts: IInstallOptions): Promise<void> => {
  log("Running as root");
  await reportSystemInfo();
  log(`Domain: ${opts.domain}`);
  log(`Email:  ${opts.email}`);
};

export const configureEnv = async (
  { dir, envPath, compose }: IInstance,
  opts: IInstallOptions,
): Promise<void> => {
  const config = { domain: opts.domain, acmeEmail: opts.email };

  if (envExists(envPath)) {
    log("Existing .env found — keeping secrets, updating domain if changed.");
    await updateEnvDomain(envPath, config);
    await backfillEnv(envPath);
    return;
  }

  // Fresh secrets cannot open an existing database, so do not go on (nor wipe
  // it) when the .env that belongs to it is missing.
  const dbVolume = compose.volumeName(DB_VOLUME);
  if (await volumeExists(dbVolume)) {
    throw new CliError(
      `Found data from a previous installation (volume ${dbVolume}) but no ${envPath}.\n` +
        "  Restore that .env to keep the data, or delete the data with:\n" +
        `  deploykit uninstall --yes --delete-data --dir ${dir}`,
    );
  }
  info("Generating secrets...");
  await writeFreshEnv(envPath, config);
  log(`Secrets generated and saved to ${envPath}`);
};

export const startServices = async ({ compose }: IInstance): Promise<void> => {
  await mkdir(BACKUP_DIR, { recursive: true });
  await ensureNetwork(NETWORK_NAME);

  info("Building images (this takes 2–4 minutes on first run)...");
  await compose.build();
  log("Images built");

  info("Starting services...");
  await compose.up();
  log("Services started");

  info("Waiting for services to start...");
  const expected = await compose.countServices();
  const allRunning = await pollUntil(
    async () => (await compose.countRunning()) >= expected,
    { attempts: SERVICES_READY_ATTEMPTS, intervalMs: POLL_INTERVAL_MS },
  );
  if (allRunning) {
    log(`All services running (${await compose.countRunning()} containers)`);
  } else {
    warn("Some services may still be starting.");
    process.stdout.write(await compose.ps());
  }
};

export const setUpAdmin = async (opts: IInstallOptions): Promise<void> => {
  const dashboard = `https://${opts.domain}`;

  info("Waiting for API...");
  if (!(await waitForApi())) {
    warn("API not responding yet.");
    info("Check logs: docker logs deploykit-api");
    info(`Once running, open ${dashboard} to register.`);
    return;
  }
  if (!opts.adminEmail || !opts.adminPassword) {
    info(
      "No --admin-email provided. Open the dashboard to create your admin account.",
    );
    info("The first user to register becomes admin.");
    return;
  }
  if (await registerUser(opts.adminEmail, opts.adminPassword)) {
    log(`Admin account created: ${opts.adminEmail}`);
  } else {
    warn("Admin account could not be created automatically.");
    info(`Open ${dashboard} to register — first user becomes admin.`);
  }
};

export const printSummary = ({ domain, dir }: IInstallOptions): void => {
  successBanner();
  console.log(`  ${bold("Dashboard:")}  https://${domain}`);
  console.log(`  ${bold("Directory:")}  ${dir}`);
  console.log("");
  console.log(`  ${bold("Useful commands:")}`);
  console.log(`    deploykit status`);
  console.log(`    deploykit logs`);
  console.log(`    deploykit restart`);
  console.log("");
  console.log(`  ${bold("Update later:")}`);
  console.log(`    deploykit update`);
  console.log("");
  warn(
    `DNS: make sure an A record points ${domain} → this server's public IP.`,
  );
  console.log("");
};
