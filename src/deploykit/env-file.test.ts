import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { backfillEnv, updateEnvDomain, writeFreshEnv } from "./env-file.js";

const cfg = { domain: "deploy.example.com", acmeEmail: "you@example.com" };

let dir: string;
let path: string;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "deploykit-env-"));
  path = join(dir, ".env");
});

afterEach(() => rm(dir, { recursive: true, force: true }));

const read = () => readFile(path, "utf8");

describe("writeFreshEnv", () => {
  it("writes every variable the production compose file needs", async () => {
    await writeFreshEnv(path, cfg);
    const env = await read();
    expect(env).toMatch(/^DOMAIN=deploy\.example\.com$/m);
    expect(env).toMatch(/^ACME_EMAIL=you@example\.com$/m);
    expect(env).toMatch(/^DB_PASSWORD=[0-9a-f]{48}$/m);
    for (const key of [
      "REDIS_PASSWORD",
      "JWT_SECRET",
      "JWT_REFRESH_SECRET",
      "ENCRYPTION_KEY",
      "WEBHOOK_SECRET",
    ]) {
      expect(env).toMatch(new RegExp(`^${key}=[0-9a-f]{64}$`, "m"));
    }
    expect(env).toMatch(/^TRUST_PROXY=true$/m);
  });

  it("does not indent lines", async () => {
    await writeFreshEnv(path, cfg);
    expect(await read()).not.toMatch(/^[ \t]/m);
  });

  it("leaves nothing to backfill", async () => {
    await writeFreshEnv(path, cfg);
    expect(await backfillEnv(path)).toEqual([]);
  });
});

describe("updateEnvDomain", () => {
  it("updates the indented files written by CLI 0.2.0", async () => {
    await writeFile(path, "# x\n    DOMAIN=old\n    ACME_EMAIL=old@x.com\n    DB_USER=a\n");
    await updateEnvDomain(path, cfg);
    expect(await read()).toBe(
      "# x\nDOMAIN=deploy.example.com\nACME_EMAIL=you@example.com\n    DB_USER=a\n",
    );
  });

  it("leaves commented and similarly named variables alone", async () => {
    await writeFile(path, "# DOMAIN=c\nTEMPLATES_BASE_DOMAIN=apps.x\nDOMAIN=old\n");
    await updateEnvDomain(path, cfg);
    const env = await read();
    expect(env).toContain("# DOMAIN=c\nTEMPLATES_BASE_DOMAIN=apps.x\nDOMAIN=deploy.example.com\n");
  });
});

describe("backfillEnv", () => {
  it("adds what a pre-0.6.0 file lacks and keeps the rest", async () => {
    const before = "DOMAIN=a\n    ENCRYPTION_KEY=keep";
    await writeFile(path, before);
    expect(await backfillEnv(path)).toEqual(["REDIS_PASSWORD", "TRUST_PROXY"]);
    const env = await read();
    expect(env.startsWith(`${before}\n`)).toBe(true);
    expect(env).toMatch(/^REDIS_PASSWORD=[0-9a-f]{64}$/m);
    expect(env).toMatch(/^TRUST_PROXY=true$/m);
  });

  it("fills an empty REDIS_PASSWORD, which compose rejects", async () => {
    await writeFile(path, "REDIS_PASSWORD=\nTRUST_PROXY=true\n");
    expect(await backfillEnv(path)).toEqual(["REDIS_PASSWORD"]);
    expect(await read()).toMatch(/^REDIS_PASSWORD=[0-9a-f]{64}\nTRUST_PROXY=true\n$/);
  });

  it("never overwrites existing values", async () => {
    const before = "  REDIS_PASSWORD=mine\nTRUST_PROXY=false\n";
    await writeFile(path, before);
    expect(await backfillEnv(path)).toEqual([]);
    expect(await read()).toBe(before);
  });
});
