import { readFile } from "node:fs/promises";
import { platform } from "node:os";

import { CliError } from "../shared/errors.js";
import { log, warn } from "../shared/ui.js";
import { run } from "./exec.js";

interface ISystemInfo {
  prettyName: string;
  totalMemMb: number | null;
  freeDiskGb: number | null;
}

export const ensureLinux = (): void => {
  if (platform() !== "linux") {
    throw new CliError(
      "DeployKit CLI only runs on Linux. Connect to your VPS via SSH and run it there.",
    );
  }
};

export const ensureRoot = (): void => {
  if (process.getuid?.() !== 0) {
    throw new CliError("Please run as root or with sudo.");
  }
};

const readOsRelease = async (): Promise<string> => {
  try {
    const raw = await readFile("/etc/os-release", "utf8");
    const match = raw.match(/PRETTY_NAME="?([^"\n]+)"?/);
    return match?.[1] ?? "Unknown Linux";
  } catch {
    return "Unknown Linux";
  }
};

const readTotalMemMb = async (): Promise<number | null> => {
  const result = await run("sh", ["-c", "free -m | awk '/Mem:/{print $2}'"]);
  const value = Number.parseInt(result.stdout.trim(), 10);
  return Number.isFinite(value) ? value : null;
};

const readFreeDiskGb = async (): Promise<number | null> => {
  const result = await run("sh", [
    "-c",
    'df -BG / | awk \'NR==2{gsub("G","",$4); print $4}\'',
  ]);
  const value = Number.parseInt(result.stdout.trim(), 10);
  return Number.isFinite(value) ? value : null;
};

const collectSystemInfo = async (): Promise<ISystemInfo> => {
  const [prettyName, totalMemMb, freeDiskGb] = await Promise.all([
    readOsRelease(),
    readTotalMemMb(),
    readFreeDiskGb(),
  ]);
  return { prettyName, totalMemMb, freeDiskGb };
};

export const reportSystemInfo = async (): Promise<void> => {
  const sys = await collectSystemInfo();
  log(`OS: ${sys.prettyName}`);
  const ram = sys.totalMemMb !== null ? `${sys.totalMemMb}MB` : "unknown";
  const disk = sys.freeDiskGb !== null ? `${sys.freeDiskGb}GB free` : "unknown";
  log(`RAM: ${ram}  |  Disk: ${disk}`);
  if (sys.totalMemMb !== null && sys.totalMemMb < 512) {
    warn("Less than 512MB RAM — DeployKit may be slow to start.");
  }
};
