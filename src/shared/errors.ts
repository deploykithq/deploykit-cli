/**
 * A failure the user can act on. Throw it from anywhere; the entry point prints
 * the message and exits with code 1.
 */
export class CliError extends Error {
  override name = "CliError";
}
