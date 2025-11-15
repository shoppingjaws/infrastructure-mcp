/**
 * MCP Tool types
 */
export interface MCPTool {
  name: string;
  description: string;
  inputSchema: {
    type: "object";
    properties: Record<string, any>;
    required?: string[];
  };
}

/**
 * Command execution result
 */
export interface CommandResult {
  success: boolean;
  stdout: string;
  stderr: string;
  exitCode: number;
  error?: string;
}

/**
 * Security validation result
 */
export interface ValidationResult {
  valid: boolean;
  reason?: string;
}

/**
 * Allowed command configuration
 */
export interface AllowedCommand {
  command: string;
  allowedFlags?: string[];
  allowedSubcommands?: string[];
  requiresConfirmation?: boolean;
  description?: string;
}

/**
 * Tool handler function type
 */
export type ToolHandler = (args: Record<string, any>) => Promise<CommandResult>;

/**
 * Logger level
 */
export type LogLevel = "debug" | "info" | "warn" | "error";
