import { CliError } from "../shared/errors.js";
import { info, log } from "../shared/ui.js";
import { exists, run } from "./exec.js";

export const ensureDocker = async (): Promise<void> => {
  if (await exists("docker")) {
    const v = await run("docker", ["--version"]);
    log(
      `Docker already installed: ${v.stdout.trim().split(" ")[2]?.replace(",", "") ?? ""}`,
    );
    return;
  }

  info("Installing Docker...");
  const installer = await run("sh", [
    "-c",
    "curl -fsSL https://get.docker.com | sh",
  ]);
  if (installer.exitCode !== 0) {
    throw new CliError(
      "Docker install failed. Install manually: https://docs.docker.com/engine/install/",
    );
  }
  await run("systemctl", ["enable", "docker"]);
  await run("systemctl", ["start", "docker"]);
  log("Docker installed");
};

export const ensureCompose = async (): Promise<void> => {
  const probe = await run("docker", ["compose", "version"]);
  if (probe.exitCode === 0) {
    const short = await run("docker", ["compose", "version", "--short"]);
    log(`Docker Compose: ${short.stdout.trim() || "available"}`);
    return;
  }

  info("Installing Docker Compose plugin...");
  if (await exists("apt-get")) {
    await run("sh", ["-c", "apt-get update -qq"]);
    await run("sh", ["-c", "apt-get install -y -qq docker-compose-plugin"]);
  } else if (await exists("yum")) {
    await run("yum", ["install", "-y", "docker-compose-plugin"]);
  }

  const verify = await run("docker", ["compose", "version"]);
  if (verify.exitCode !== 0) {
    throw new CliError(
      "Docker Compose install failed. See: https://docs.docker.com/compose/install/",
    );
  }
  log("Docker Compose installed");
};

/** Creates the network. Does nothing when it already exists. */
export const ensureNetwork = async (name: string): Promise<void> => {
  await run("docker", ["network", "create", name]);
};

export const volumeExists = async (name: string): Promise<boolean> =>
  (await run("docker", ["volume", "inspect", name])).exitCode === 0;

export const removeVolume = async (name: string): Promise<void> => {
  await run("docker", ["volume", "rm", name]);
};

export const removeImagesByPrefix = async (prefix: string): Promise<void> => {
  const ids = await run("sh", ["-c", `docker images -q "${prefix}*"`]);
  const list = ids.stdout.split("\n").filter(Boolean);
  if (list.length === 0) return;
  await run("docker", ["rmi", ...list]);
};

export interface IExecResult {
  ok: boolean;
  stdout: string;
}

export const containerExec = async (
  container: string,
  command: string,
): Promise<IExecResult> => {
  const result = await run("docker", ["exec", container, "sh", "-c", command]);
  return { ok: result.exitCode === 0, stdout: result.stdout };
};

/**
 * POSTs JSON from inside a container. The body goes through stdin, so nothing
 * in it is interpreted by a shell or shows up in the process list.
 */
export const containerPostJson = async (
  container: string,
  url: string,
  body: unknown,
): Promise<IExecResult> => {
  const curl = [
    "curl",
    "-sf",
    "-H",
    "Content-Type: application/json",
    "--data-binary",
    "@-",
    url,
  ];
  const result = await run("docker", ["exec", "-i", container, ...curl], {
    input: JSON.stringify(body),
  });
  return { ok: result.exitCode === 0, stdout: result.stdout };
};
