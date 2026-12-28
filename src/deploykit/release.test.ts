import { describe, expect, it } from "vitest";

import { parseRemoteTags, resolveRefFrom } from "./release.js";

describe("parseRemoteTags", () => {
  it("extracts tag names from git ls-remote output", () => {
    const stdout = [
      "a40b149d5c13f4af2065db246adf5d0d4130f5bc\trefs/tags/v0.1.0",
      "b51c250e6d24e5bf3176ec357bef6e1e5241f6cd\trefs/tags/v0.2.0",
    ].join("\n");

    expect(parseRemoteTags(stdout)).toEqual(["v0.1.0", "v0.2.0"]);
  });

  it("ignores peeled annotated-tag refs ending in ^{}", () => {
    const stdout = [
      "a40b149\trefs/tags/v0.2.0",
      "c62d361\trefs/tags/v0.2.0^{}",
    ].join("\n");

    expect(parseRemoteTags(stdout)).toEqual(["v0.2.0"]);
  });

  it("ignores blank and malformed lines", () => {
    const stdout = "\na40b149\trefs/tags/v0.2.0\ngarbage line\n\n";

    expect(parseRemoteTags(stdout)).toEqual(["v0.2.0"]);
  });

  it("returns an empty list for empty output", () => {
    expect(parseRemoteTags("")).toEqual([]);
  });
});

describe("resolveRefFrom", () => {
  const tags = ["v0.1.0", "v0.2.0"];

  it("defaults to the latest tag", () => {
    expect(resolveRefFrom(tags, {})).toEqual({
      ref: "v0.2.0",
      isTag: true,
      source: "latest",
    });
  });

  it("pins an explicitly requested tag", () => {
    expect(resolveRefFrom(tags, { tag: "0.1.0" })).toEqual({
      ref: "v0.1.0",
      isTag: true,
      source: "pinned",
    });
  });

  it("prefers an explicit tag over an explicit branch", () => {
    expect(resolveRefFrom(tags, { tag: "v0.1.0", branch: "master" })).toEqual({
      ref: "v0.1.0",
      isTag: true,
      source: "pinned",
    });
  });

  it("uses an explicit branch when no tag is requested", () => {
    expect(resolveRefFrom(tags, { branch: "feature/x" })).toEqual({
      ref: "feature/x",
      isTag: false,
      source: "branch",
    });
  });

  it("falls back to the default branch when the repo has no stable tags", () => {
    expect(resolveRefFrom([], {})).toEqual({
      ref: "master",
      isTag: false,
      source: "fallback",
    });
  });

  it("throws listing the available tags when the requested tag is unknown", () => {
    expect(() => resolveRefFrom(tags, { tag: "v9.9.9" })).toThrow(
      /v9\.9\.9.*v0\.1\.0.*v0\.2\.0/s,
    );
  });

  it("throws a clear error when a tag is requested but none exist", () => {
    expect(() => resolveRefFrom([], { tag: "v1.0.0" })).toThrow(
      /no tags/i,
    );
  });
});
