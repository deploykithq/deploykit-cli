import { basename, resolve } from "node:path";

import { CliError } from "../shared/errors.js";
import { run, type IRunOptions, type IRunResult } from "./exec.js";

export interface IDownOptions {
  removeVolumes?: boolean;
  env?: Record<string, string>;
}

export interface ICompose {
  build: () => Promise<void>;
  up: () => Promise<void>;
  /** Resolves to false when the stack could not be stopped. */
  down: (opts?: IDownOptions) => Promise<boolean>;
  restart: () => Promise<void>;
  followLogs: () => Promise<void>;
  ps: () => Promise<string>;
  countServices: () => Promise<number>;
  countRunning: () => Promise<number>;
  /** The real name of a volume declared in the compose file. */
  volumeName: (volume: string) => string;
}

/** Compose names the project after its directory. */
const projectName = (dir: string): string =>
  basename(resolve(dir))
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "")
    .replace(/^[_-]+/, "");

/** `docker compose` bound to one compose file. */
export const createCompose = (dir: string, file: string): ICompose => {
  const compose = (
    args: readonly string[],
    opts: Omit<IRunOptions, "cwd"> = {},
  ): Promise<IRunResult> =>
    run("docker", ["compose", "-f", file, ...args], { ...opts, cwd: dir });

  const ps = async (): Promise<string> => (await compose(["ps"])).stdout;

  return {
    build: async () => {
      const result = await compose(["build"], { stdio: "inherit" });
      if (result.exitCode !== 0) {
        throw new CliError(
          `Build failed. Check the output above.\n  Debug: cd ${dir} && docker compose -f ${file} build`,
        );
      }
    },

    up: async () => {
      const result = await compose(["up", "-d"], { stdio: "inherit" });
      if (result.exitCode !== 0) {
        throw new CliError("docker compose up failed.");
      }
    },

    down: async ({ removeVolumes = false, env } = {}) => {
      const args = removeVolumes ? ["down", "-v"] : ["down"];
      const result = await compose(args, { stdio: "inherit", env });
      return result.exitCode === 0;
    },

    restart: async () => {
      await compose(["restart"], { stdio: "inherit" });
    },

    followLogs: async () => {
      await compose(["logs", "-f"], { stdio: "inherit" });
    },

    ps,

    countServices: async () => {
      const { stdout } = await compose(["config", "--services"]);
      return stdout.split("\n").filter(Boolean).length;
    },

    countRunning: async () =>
      (await ps()).split("\n").filter((line) => /\bUp\b/.test(line)).length,

    volumeName: (volume) => `${projectName(dir)}_${volume}`,
  };
};
