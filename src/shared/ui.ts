import chalk from "chalk";

export const banner = (): void => {
  const title = chalk.cyan.bold;
  process.stdout.write("\n");
  process.stdout.write(title("  ╔══════════════════════════════════════════╗\n"));
  process.stdout.write(title("  ║         ⚡  DeployKit                    ║\n"));
  process.stdout.write(title("  ║      Self-hosted PaaS installer          ║\n"));
  process.stdout.write(title("  ╚══════════════════════════════════════════╝\n"));
  process.stdout.write("\n");
};

export const successBanner = (): void => {
  const title = chalk.green.bold;
  process.stdout.write("\n");
  process.stdout.write(title("  ╔══════════════════════════════════════════╗\n"));
  process.stdout.write(title("  ║      ✓  DeployKit is ready!              ║\n"));
  process.stdout.write(title("  ╚══════════════════════════════════════════╝\n"));
  process.stdout.write("\n");
};

export const log = (msg: string): void => {
  console.log(`  ${chalk.green("✓")} ${msg}`);
};

export const warn = (msg: string): void => {
  console.log(`  ${chalk.yellow("⚠")}  ${msg}`);
};

export const info = (msg: string): void => {
  console.log(`  ${chalk.blue("→")} ${msg}`);
};

export const printError = (msg: string): void => {
  console.error(`\n  ${chalk.red("✗ Error:")} ${msg}\n`);
};

/** Returns a function that prints "[n/total] label", counting by itself. */
export const createStepper = (total: number): ((label: string) => void) => {
  let current = 0;
  return (label) => {
    current += 1;
    console.log(`\n${chalk.bold(`[${current}/${total}] ${label}`)}`);
  };
};

export const bold = (msg: string): string => chalk.bold(msg);
