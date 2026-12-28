import { describe, expect, it } from "vitest";

import { compareSemver, matchTag, pickLatestTag } from "./semver.js";

describe("compareSemver", () => {
  it("orders by major version", () => {
    expect(compareSemver("v1.0.0", "v2.0.0")).toBeLessThan(0);
  });

  it("compares numerically, not lexicographically", () => {
    expect(compareSemver("v1.10.0", "v1.9.0")).toBeGreaterThan(0);
    expect(compareSemver("v0.2.0", "v0.10.0")).toBeLessThan(0);
  });

  it("orders by patch when major and minor match", () => {
    expect(compareSemver("v1.2.3", "v1.2.10")).toBeLessThan(0);
  });

  it("treats a missing v prefix as equivalent", () => {
    expect(compareSemver("1.2.3", "v1.2.3")).toBe(0);
  });

  it("ranks a prerelease below its stable release", () => {
    expect(compareSemver("v1.0.0-rc.1", "v1.0.0")).toBeLessThan(0);
  });

  it("orders prereleases of the same version against each other", () => {
    expect(compareSemver("v1.0.0-rc.1", "v1.0.0-rc.2")).toBeLessThan(0);
  });
});

describe("pickLatestTag", () => {
  it("returns the highest stable tag", () => {
    expect(pickLatestTag(["v0.1.0", "v0.10.0", "v0.9.0"])).toBe("v0.10.0");
  });

  it("preserves the original tag string", () => {
    expect(pickLatestTag(["1.0.0", "0.9.0"])).toBe("1.0.0");
  });

  it("ignores prereleases when a stable release exists", () => {
    expect(pickLatestTag(["v1.0.0", "v1.1.0-rc.1"])).toBe("v1.0.0");
  });

  it("returns null when every tag is a prerelease", () => {
    expect(pickLatestTag(["v1.0.0-rc.1", "v1.0.0-beta"])).toBeNull();
  });

  it("ignores tags that are not semver", () => {
    expect(pickLatestTag(["nightly", "latest", "v0.2.0"])).toBe("v0.2.0");
  });

  it("returns null when there are no tags", () => {
    expect(pickLatestTag([])).toBeNull();
  });
});

describe("matchTag", () => {
  it("finds a tag requested with its v prefix", () => {
    expect(matchTag("v0.2.0", ["v0.1.0", "v0.2.0"])).toBe("v0.2.0");
  });

  it("finds a v-prefixed tag requested without the prefix", () => {
    expect(matchTag("0.2.0", ["v0.1.0", "v0.2.0"])).toBe("v0.2.0");
  });

  it("finds an unprefixed tag requested with a v prefix", () => {
    expect(matchTag("v0.2.0", ["0.2.0"])).toBe("0.2.0");
  });

  it("returns null when the tag does not exist", () => {
    expect(matchTag("v9.9.9", ["v0.2.0"])).toBeNull();
  });
});
