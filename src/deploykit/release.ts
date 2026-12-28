import { CliError } from "../shared/errors.js";
import { log, warn } from "../shared/ui.js";
import { run } from "../system/exec.js";
import { DEPLOYKIT_FALLBACK_BRANCH, DEPLOYKIT_REPO } from "./constants.js";
import { matchTag, pickLatestTag } from "./semver.js";

export type TRefSource = "pinned" | "branch" | "latest" | "fallback";

export interface IResolvedRef {
  ref: string;
  isTag: boolean;
  source: TRefSource;
}

export interface IRefRequest {
  tag?: string;
  branch?: string;
}

const TAG_REF_RE = /^\S+\s+refs\/tags\/(.+)$/;

export const parseRemoteTags = (stdout: string): string[] =>
  stdout
    .split("\n")
    .map((line) => TAG_REF_RE.exec(line.trim())?.[1]?.trim())
    .filter((name): name is string => Boolean(name) && !name!.endsWith("^{}"));

export const resolveRefFrom = (
  tags: readonly string[],
  req: IRefRequest,
): IResolvedRef => {
  if (req.tag) {
    if (tags.length === 0) {
      throw new Error(
        `Cannot install ${req.tag}: the repository has no tags. Use --branch to install from a branch instead.`,
      );
    }
    const matched = matchTag(req.tag, tags);
    if (!matched) {
      throw new Error(
        `Tag "${req.tag}" not found. Available tags: ${tags.join(", ")}`,
      );
    }
    return { ref: matched, isTag: true, source: "pinned" };
  }

  if (req.branch) {
    return { ref: req.branch, isTag: false, source: "branch" };
  }

  const latest = pickLatestTag(tags);
  if (latest) return { ref: latest, isTag: true, source: "latest" };

  return {
    ref: DEPLOYKIT_FALLBACK_BRANCH,
    isTag: false,
    source: "fallback",
  };
};

const listRemoteTags = async (): Promise<string[]> => {
  const result = await run("git", [
    "ls-remote",
    "--tags",
    "--refs",
    DEPLOYKIT_REPO,
  ]);
  if (result.exitCode !== 0) {
    throw new CliError(
      `Could not read versions from ${DEPLOYKIT_REPO}. Check your internet connection.`,
    );
  }
  return parseRemoteTags(result.stdout);
};

const resolveRef = async (req: IRefRequest): Promise<IResolvedRef> => {
  // An explicit branch never needs the tag list — skip the network round-trip.
  if (!req.tag && req.branch) {
    return { ref: req.branch, isTag: false, source: "branch" };
  }
  return resolveRefFrom(await listRemoteTags(), req);
};

const describeRef = (resolved: IResolvedRef): string => {
  switch (resolved.source) {
    case "pinned":
      return `Version: ${resolved.ref} (pinned via --tag)`;
    case "branch":
      return `Version: branch ${resolved.ref} (unreleased code)`;
    case "latest":
      return `Version: ${resolved.ref} (latest release)`;
    case "fallback":
      return `Version: branch ${resolved.ref} (no released version found)`;
  }
};

/** Decides which version to use and tells the user. */
export const selectRelease = async (
  req: IRefRequest,
): Promise<IResolvedRef> => {
  const release = await resolveRef(req);
  if (release.source === "fallback") {
    warn("No released version found — falling back to the default branch.");
  }
  log(describeRef(release));
  return release;
};
