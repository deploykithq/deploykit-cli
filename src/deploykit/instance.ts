import { existsSync } from "node:fs";
import { join } from "node:path";

import { CliError } from "../shared/errors.js";
import { createCompose, type ICompose } from "../system/compose.js";
import { COMPOSE_FILE } from "./constants.js";

/** One DeployKit installation on this machine, whether it exists yet or not. */
export interface IInstance {
  dir: string;
  envPath: string;
  compose: ICompose;
}

export const instanceAt = (dir: string): IInstance => ({
  dir,
  envPath: join(dir, ".env"),
  compose: createCompose(dir, COMPOSE_FILE),
});

export const isInstalled = ({ dir }: IInstance): boolean =>
  existsSync(join(dir, COMPOSE_FILE));

/** Like `instanceAt`, but fails when nothing is installed there. */
export const installedInstanceAt = (dir: string): IInstance => {
  const instance = instanceAt(dir);
  if (!isInstalled(instance)) {
    throw new CliError(
      `DeployKit not found at ${dir}. Run \`deploykit install\` first.`,
    );
  }
  return instance;
};
