import { execa } from "execa";

export interface IRunOptions {
  cwd?: string;
  env?: Record<string, string>;
  /** "inherit" shows the command's output to the user as it runs. */
  stdio?: "inherit" | "pipe";
  input?: string;
}

export interface IRunResult {
  stdout: string;
  stderr: string;
  exitCode: number;
}

/** Runs a command. It never throws: check `exitCode`. */
export const run = async (
  command: string,
  args: readonly string[] = [],
  opts: IRunOptions = {},
): Promise<IRunResult> => {
  const result = await execa(command, [...args], {
    cwd: opts.cwd,
    env: opts.env,
    stdio: opts.stdio ?? "pipe",
    reject: false,
    ...(opts.input === undefined ? {} : { input: opts.input }),
  });
  return {
    stdout: typeof result.stdout === "string" ? result.stdout : "",
    stderr: typeof result.stderr === "string" ? result.stderr : "",
    // Undefined when the command could not be spawned or was killed.
    exitCode: result.exitCode ?? 1,
  };
};

export const exists = async (command: string): Promise<boolean> => {
  const result = await run("sh", ["-c", `command -v ${command}`]);
  return result.exitCode === 0 && result.stdout.trim().length > 0;
};
