import { $ } from "bun";
import type { CommandResult } from "../types/index.js";
import { logger } from "./logger.js";

/**
 * Execute a shell command safely
 */
export async function executeCommand(
  command: string,
  args: string[] = [],
  options: {
    cwd?: string;
    timeout?: number;
    env?: Record<string, string>;
  } = {}
): Promise<CommandResult> {
  try {
    logger.info("Executing command", { command, args, options });

    const fullCommand = [command, ...args].join(" ");

    // Execute using Bun's shell
    const proc = Bun.spawn(fullCommand.split(" "), {
      cwd: options.cwd,
      env: { ...process.env, ...options.env },
      stdout: "pipe",
      stderr: "pipe",
    });

    // Handle timeout if specified
    let timeoutId: Timer | undefined;
    if (options.timeout) {
      timeoutId = setTimeout(() => {
        proc.kill();
      }, options.timeout);
    }

    const [stdout, stderr] = await Promise.all([
      new Response(proc.stdout).text(),
      new Response(proc.stderr).text(),
    ]);

    const exitCode = await proc.exited;

    if (timeoutId) {
      clearTimeout(timeoutId);
    }

    const result: CommandResult = {
      success: exitCode === 0,
      stdout: stdout.trim(),
      stderr: stderr.trim(),
      exitCode,
    };

    if (!result.success) {
      logger.warn("Command failed", { command, exitCode, stderr });
    } else {
      logger.debug("Command succeeded", { command, stdout });
    }

    return result;
  } catch (error) {
    logger.error("Command execution error", { command, error });
    return {
      success: false,
      stdout: "",
      stderr: "",
      exitCode: -1,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

/**
 * Execute command with streaming output
 */
export async function* executeCommandStreaming(
  command: string,
  args: string[] = [],
  options: {
    cwd?: string;
    env?: Record<string, string>;
  } = {}
): AsyncGenerator<{ type: "stdout" | "stderr"; data: string }> {
  logger.info("Executing command with streaming", { command, args });

  const fullCommand = [command, ...args].join(" ");
  const proc = Bun.spawn(fullCommand.split(" "), {
    cwd: options.cwd,
    env: { ...process.env, ...options.env },
    stdout: "pipe",
    stderr: "pipe",
  });

  // Read stdout
  const stdoutReader = proc.stdout.getReader();
  const stderrReader = proc.stderr.getReader();

  const readStream = async (
    reader: ReadableStreamDefaultReader<Uint8Array>,
    type: "stdout" | "stderr"
  ) => {
    const decoder = new TextDecoder();
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const text = decoder.decode(value);
        return { type, data: text };
      }
    } finally {
      reader.releaseLock();
    }
  };

  // Race between stdout and stderr
  let stdoutDone = false;
  let stderrDone = false;

  while (!stdoutDone || !stderrDone) {
    const promises: Promise<any>[] = [];

    if (!stdoutDone) {
      promises.push(readStream(stdoutReader, "stdout"));
    }
    if (!stderrDone) {
      promises.push(readStream(stderrReader, "stderr"));
    }

    const result = await Promise.race(promises);
    if (result) {
      yield result;
    } else {
      if (!stdoutDone) stdoutDone = true;
      if (!stderrDone) stderrDone = true;
    }
  }

  await proc.exited;
}
