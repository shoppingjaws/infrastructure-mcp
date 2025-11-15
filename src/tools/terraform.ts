import type { MCPTool, ToolHandler } from "../types/index.js";
import { executeCommand } from "../utils/command.js";
import { logger } from "../utils/logger.js";

/**
 * Terraform tool definition
 */
export const terraformTool: MCPTool = {
  name: "terraform",
  description: "Execute Terraform commands safely to manage infrastructure as code",
  inputSchema: {
    type: "object",
    properties: {
      subcommand: {
        type: "string",
        description: "Terraform subcommand",
        enum: ["init", "plan", "apply", "destroy", "validate", "fmt", "show", "output", "state", "workspace"],
      },
      workingDir: {
        type: "string",
        description: "Working directory containing Terraform configuration",
      },
      args: {
        type: "array",
        description: "Additional arguments for the command",
        items: {
          type: "string",
        },
      },
      autoApprove: {
        type: "boolean",
        description: "Auto-approve apply/destroy commands (use with caution)",
        default: false,
      },
      varFile: {
        type: "string",
        description: "Path to variable file",
      },
      vars: {
        type: "object",
        description: "Variables to pass to Terraform as key-value pairs",
        additionalProperties: {
          type: "string",
        },
      },
      target: {
        type: "array",
        description: "Resource targets for plan/apply/destroy",
        items: {
          type: "string",
        },
      },
    },
    required: ["subcommand"],
  },
};

/**
 * Terraform tool handler
 */
export const terraformHandler: ToolHandler = async (args) => {
  const {
    subcommand,
    workingDir,
    args: additionalArgs = [],
    autoApprove = false,
    varFile,
    vars,
    target,
  } = args;

  logger.info("Executing Terraform command", { subcommand, workingDir, autoApprove });

  const cmdArgs: string[] = [subcommand];

  // Add auto-approve flag for apply/destroy if specified
  if ((subcommand === "apply" || subcommand === "destroy") && autoApprove) {
    cmdArgs.push("-auto-approve");
  }

  // Add var-file if specified
  if (varFile) {
    cmdArgs.push(`-var-file=${varFile}`);
  }

  // Add individual variables
  if (vars) {
    for (const [key, value] of Object.entries(vars)) {
      cmdArgs.push(`-var`);
      cmdArgs.push(`${key}=${value}`);
    }
  }

  // Add target resources
  if (target && target.length > 0) {
    for (const t of target) {
      cmdArgs.push(`-target=${t}`);
    }
  }

  // Add additional arguments
  cmdArgs.push(...additionalArgs);

  // Execute the command
  const result = await executeCommand("terraform", cmdArgs, {
    cwd: workingDir,
    timeout: 600000, // 10 minutes timeout for Terraform operations
  });

  // Check for specific Terraform warnings/errors
  if (result.stderr.includes("Error:")) {
    result.success = false;
  }

  return result;
};
