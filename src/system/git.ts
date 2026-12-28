import { CliError } from "../shared/errors.js";
import { info, log } from "../shared/ui.js";
import { exists, run } from "./exec.js";

export const ensureGit = async (): Promise<void> => {
  if (await exists("git")) {
    const v = await run("git", ["--version"]);
    log(`Git already installed: ${v.stdout.trim().split(" ")[2] ?? ""}`);
    return;
  }

  info("Installing Git...");
  if (await exists("apt-get")) {
    await run("sh", ["-c", "apt-get update -qq && apt-get install -y -qq git"]);
  } else if (await exists("yum")) {
    await run("yum", ["install", "-y", "git"]);
  } else if (await exists("apk")) {
    await run("apk", ["add", "--quiet", "git"]);
  }

  if (!(await exists("git"))) {
    throw new CliError("Git install failed. Install manually.");
  }
  log("Git installed");
};

export interface IGitRef {
  ref: string;
  isTag: boolean;
}

/** Shallow-clones `ref` into `dir`. Resolves to false on failure. */
export const cloneRef = async (
  repo: string,
  { ref }: IGitRef,
  dir: string,
): Promise<boolean> => {
  const args = ["clone", "--depth", "1", "--branch", ref, repo, dir];
  return (await run("git", args)).exitCode === 0;
};

/**
 * Moves an existing checkout onto `ref`, discarding local changes. Resolves to
 * false on failure. Tags need an explicit refspec so a moved or re-cut tag
 * overwrites the stale local one instead of being kept.
 */
export const checkoutRef = async (
  dir: string,
  { ref, isTag }: IGitRef,
): Promise<boolean> => {
  const tagRef = `refs/tags/${ref}`;
  const fetchArgs = isTag
    ? ["fetch", "--depth", "1", "--force", "origin", `${tagRef}:${tagRef}`]
    : ["fetch", "origin", ref];
  if ((await run("git", fetchArgs, { cwd: dir })).exitCode !== 0) return false;

  const revision = isTag ? tagRef : `origin/${ref}`;
  const reset = await run("git", ["reset", "--hard", revision], { cwd: dir });
  return reset.exitCode === 0;
};
