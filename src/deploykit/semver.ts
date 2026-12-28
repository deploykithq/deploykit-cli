interface ISemver {
  major: number;
  minor: number;
  patch: number;
  prerelease: string[];
}

const SEMVER_RE =
  /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/;

const parseSemver = (tag: string): ISemver | null => {
  const m = SEMVER_RE.exec(tag.trim());
  if (!m) return null;
  return {
    major: Number(m[1]),
    minor: Number(m[2]),
    patch: Number(m[3]),
    prerelease: m[4] ? m[4].split(".") : [],
  };
};

const comparePrereleaseIds = (a: string, b: string): number => {
  const aNum = /^\d+$/.test(a);
  const bNum = /^\d+$/.test(b);
  if (aNum && bNum) return Number(a) - Number(b);
  // Per semver: numeric identifiers always rank lower than alphanumeric ones.
  if (aNum) return -1;
  if (bNum) return 1;
  return a < b ? -1 : a > b ? 1 : 0;
};

const comparePrerelease = (a: string[], b: string[]): number => {
  // No prerelease outranks any prerelease of the same version.
  if (a.length === 0 && b.length === 0) return 0;
  if (a.length === 0) return 1;
  if (b.length === 0) return -1;

  for (let i = 0; i < Math.min(a.length, b.length); i += 1) {
    const diff = comparePrereleaseIds(a[i] as string, b[i] as string);
    if (diff !== 0) return diff;
  }
  return a.length - b.length;
};

export const compareSemver = (a: string, b: string): number => {
  const left = parseSemver(a);
  const right = parseSemver(b);
  if (!left && !right) return 0;
  if (!left) return -1;
  if (!right) return 1;

  if (left.major !== right.major) return left.major - right.major;
  if (left.minor !== right.minor) return left.minor - right.minor;
  if (left.patch !== right.patch) return left.patch - right.patch;
  return comparePrerelease(left.prerelease, right.prerelease);
};

export const pickLatestTag = (tags: readonly string[]): string | null => {
  const stable = tags.filter((tag) => {
    const parsed = parseSemver(tag);
    return parsed !== null && parsed.prerelease.length === 0;
  });
  if (stable.length === 0) return null;
  return [...stable].sort(compareSemver).at(-1) ?? null;
};

export const matchTag = (
  requested: string,
  tags: readonly string[],
): string | null => {
  const bare = (value: string): string => value.trim().replace(/^v/i, "");
  const target = bare(requested);
  return tags.find((tag) => bare(tag) === target) ?? null;
};
