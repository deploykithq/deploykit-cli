import prompts from "prompts";

import type { IRefRequest } from "../../deploykit/release.js";
import { CliError } from "../../shared/errors.js";
import { bold } from "../../shared/ui.js";
import type { IDirOptions } from "../shared-options.js";

/** The flags as typed by the user. */
export interface IInstallFlags extends IDirOptions, IRefRequest {
  domain?: string;
  email?: string;
  adminEmail?: string;
  adminPassword?: string;
}

/** The flags once completed with the prompts and checked. */
export interface IInstallOptions extends IInstallFlags {
  domain: string;
  email: string;
}

type TAnswers = Pick<
  IInstallFlags,
  "domain" | "email" | "adminEmail" | "adminPassword"
>;

const promptMissing = async (flags: IInstallFlags): Promise<TAnswers> => {
  console.log(
    `  ${bold("No required arguments — entering interactive mode.")}\n`,
  );
  return prompts([
    {
      type: flags.domain ? null : "text",
      name: "domain",
      message: "Dashboard domain (e.g. deploy.example.com):",
      validate: (v: string) =>
        v.trim().length > 0 ? true : "domain is required",
    },
    {
      type: flags.email ? null : "text",
      name: "email",
      message: "Email for SSL certificates:",
      validate: (v: string) =>
        v.includes("@") ? true : "must be a valid email",
    },
    {
      type: "text",
      name: "adminEmail",
      message: "Admin email (leave blank to register via UI):",
    },
    {
      type: (prev: string) => (prev && prev.length > 0 ? "password" : null),
      name: "adminPassword",
      message: "Admin password (min 8 chars):",
      validate: (v: string) => (v.length >= 8 ? true : "min 8 chars"),
    },
  ]);
};

export const resolveOptions = async (
  flags: IInstallFlags,
): Promise<IInstallOptions> => {
  const incomplete = !flags.domain || !flags.email;
  const answers =
    incomplete && process.stdin.isTTY ? await promptMissing(flags) : {};
  const { domain, email, ...rest } = { ...flags, ...answers };

  if (!domain) {
    throw new CliError(
      "--domain is required. Run `deploykit install --help` for usage.",
    );
  }
  if (!email) {
    throw new CliError(
      "--email is required. Run `deploykit install --help` for usage.",
    );
  }
  return { ...rest, domain, email };
};
