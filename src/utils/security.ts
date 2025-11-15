import type { AllowedCommand, ValidationResult } from "../types/index.js";
import { logger } from "./logger.js";

/**
 * Security validator for command execution
 */
export class SecurityValidator {
  private allowedCommands: Map<string, AllowedCommand> = new Map();

  constructor(allowedCommands: AllowedCommand[]) {
    for (const cmd of allowedCommands) {
      this.allowedCommands.set(cmd.command, cmd);
    }
  }

  /**
   * Validate if a command is allowed to be executed
   */
  validateCommand(command: string, args: string[] = []): ValidationResult {
    // Parse the base command
    const baseCommand = command.split(" ")[0];

    if (!this.allowedCommands.has(baseCommand)) {
      logger.warn("Command not in allowlist", { command: baseCommand });
      return {
        valid: false,
        reason: `Command '${baseCommand}' is not allowed`,
      };
    }

    const allowedCmd = this.allowedCommands.get(baseCommand)!;

    // Check for dangerous patterns
    if (this.containsDangerousPatterns(command, args)) {
      logger.warn("Dangerous pattern detected", { command, args });
      return {
        valid: false,
        reason: "Command contains dangerous patterns (e.g., command injection)",
      };
    }

    // Validate subcommands if specified
    if (allowedCmd.allowedSubcommands && allowedCmd.allowedSubcommands.length > 0) {
      const hasValidSubcommand = allowedCmd.allowedSubcommands.some(
        (subCmd) => args.includes(subCmd)
      );
      if (!hasValidSubcommand) {
        return {
          valid: false,
          reason: `Subcommand not allowed. Allowed subcommands: ${allowedCmd.allowedSubcommands.join(", ")}`,
        };
      }
    }

    // Validate flags if specified
    if (allowedCmd.allowedFlags) {
      for (const arg of args) {
        if (arg.startsWith("-")) {
          const flag = arg.split("=")[0]; // Handle --flag=value format
          if (!allowedCmd.allowedFlags.includes(flag)) {
            return {
              valid: false,
              reason: `Flag '${flag}' is not allowed`,
            };
          }
        }
      }
    }

    return { valid: true };
  }

  /**
   * Check for dangerous patterns in commands
   */
  private containsDangerousPatterns(command: string, args: string[]): boolean {
    const dangerousPatterns = [
      /[;&|`$(){}]/,  // Command injection characters
      />\s*\/dev\//,  // Writing to device files
      /rm\s+-rf\s+\//,  // Dangerous rm commands
      /:\(\)\s*{\s*:\|:&\s*}/,  // Fork bombs
    ];

    const fullCommand = `${command} ${args.join(" ")}`;
    return dangerousPatterns.some((pattern) => pattern.test(fullCommand));
  }

  /**
   * Check if command requires user confirmation
   */
  requiresConfirmation(command: string): boolean {
    const baseCommand = command.split(" ")[0];
    const allowedCmd = this.allowedCommands.get(baseCommand);
    return allowedCmd?.requiresConfirmation ?? false;
  }
}
