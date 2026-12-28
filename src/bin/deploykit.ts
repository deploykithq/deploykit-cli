#!/usr/bin/env node
import { createProgram } from "../program.js";
import { CliError } from "../shared/errors.js";
import { printError } from "../shared/ui.js";

// Bumped by release-please on every release — keep the trailing annotation,
// it is what holds this in sync with package.json. Do not edit by hand.
const VERSION = "0.2.1"; // x-release-please-version

createProgram(VERSION)
  .parseAsync(process.argv)
  .catch((err: unknown) => {
    if (err instanceof CliError) {
      printError(err.message);
    } else {
      const message = err instanceof Error ? err.message : String(err);
      console.error(`\n  ✗ ${message}\n`);
    }
    process.exit(1);
  });
