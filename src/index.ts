#!/usr/bin/env bun

import { MCPServer } from "./server.js";
import { logger } from "./utils/logger.js";
import type { AllowedCommand } from "./types/index.js";
import { readFileSync } from "fs";
import { join } from "path";

/**
 * Load allowed commands configuration
 */
function loadAllowedCommands(): AllowedCommand[] {
  try {
    const configPath = join(process.cwd(), "config", "allowed-commands.yaml");
    const yaml = readFileSync(configPath, "utf-8");

    // Parse YAML manually (simple parser for our use case)
    const commands: AllowedCommand[] = [];
    const lines = yaml.split("\n");
    let currentCommand: Partial<AllowedCommand> | null = null;

    for (const line of lines) {
      const trimmed = line.trim();

      if (trimmed.startsWith("- command:")) {
        if (currentCommand && currentCommand.command) {
          commands.push(currentCommand as AllowedCommand);
        }
        currentCommand = {
          command: trimmed.replace("- command:", "").trim(),
        };
      } else if (currentCommand) {
        if (trimmed.startsWith("description:")) {
          currentCommand.description = trimmed.replace("description:", "").trim();
        } else if (trimmed.startsWith("requiresConfirmation:")) {
          currentCommand.requiresConfirmation = trimmed.includes("true");
        } else if (trimmed.startsWith("allowedSubcommands:")) {
          currentCommand.allowedSubcommands = [];
        } else if (trimmed.startsWith("-") && currentCommand.allowedSubcommands) {
          currentCommand.allowedSubcommands.push(trimmed.replace("-", "").trim());
        } else if (trimmed.startsWith("allowedFlags:")) {
          currentCommand.allowedFlags = [];
        } else if (trimmed.startsWith("-") && currentCommand.allowedFlags) {
          currentCommand.allowedFlags.push(trimmed.replace("-", "").trim());
        }
      }
    }

    if (currentCommand && currentCommand.command) {
      commands.push(currentCommand as AllowedCommand);
    }

    logger.info("Loaded allowed commands", { count: commands.length });
    return commands;
  } catch (error) {
    logger.warn("Could not load allowed commands, using defaults", { error });
    return getDefaultAllowedCommands();
  }
}

/**
 * Get default allowed commands
 */
function getDefaultAllowedCommands(): AllowedCommand[] {
  return [
    {
      command: "terraform",
      allowedSubcommands: ["init", "plan", "apply", "destroy", "validate", "fmt", "show", "output", "state", "workspace"],
      allowedFlags: ["-auto-approve", "-var", "-var-file", "-target", "-lock", "-input", "-out", "-json", "-compact-warnings", "-no-color", "-refresh", "-upgrade", "-reconfigure"],
      requiresConfirmation: true,
      description: "Terraform CLI",
    },
  ];
}

/**
 * Main entry point
 */
async function main() {
  // Set log level from environment
  const logLevel = (process.env.LOG_LEVEL as any) || "info";
  logger.setLogLevel(logLevel);

  logger.info("Starting Infrastructure MCP Server");

  // Load allowed commands
  const allowedCommands = loadAllowedCommands();

  // Create and start server
  const server = new MCPServer(allowedCommands);
  await server.start();
}

// Handle errors
process.on("uncaughtException", (error) => {
  logger.error("Uncaught exception", { error });
  process.exit(1);
});

process.on("unhandledRejection", (reason) => {
  logger.error("Unhandled rejection", { reason });
  process.exit(1);
});

// Start the server
main().catch((error) => {
  logger.error("Fatal error", { error });
  process.exit(1);
});
