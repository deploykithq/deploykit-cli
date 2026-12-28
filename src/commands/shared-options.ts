import { Option } from "commander";

import { DEPLOYKIT_DIR_DEFAULT } from "../deploykit/constants.js";

export interface IDirOptions {
  dir: string;
}

export const dirOption = (): Option =>
  new Option("--dir <path>", "Install directory").default(
    DEPLOYKIT_DIR_DEFAULT,
  );
