import { tools, toolHandlers } from "./tools/index.js";
import { SecurityValidator } from "./utils/security.js";
import { logger } from "./utils/logger.js";
import type { AllowedCommand } from "./types/index.js";

/**
 * MCP Server implementation
 */
export class MCPServer {
  private securityValidator: SecurityValidator;
  private allowedCommands: AllowedCommand[];

  constructor(allowedCommands: AllowedCommand[]) {
    this.allowedCommands = allowedCommands;
    this.securityValidator = new SecurityValidator(allowedCommands);
    logger.info("MCP Server initialized", { toolCount: tools.length });
  }

  /**
   * Handle incoming MCP requests
   */
  async handleRequest(request: any): Promise<any> {
    try {
      const { method, params, id } = request;

      logger.debug("Received request", { method, id });

      switch (method) {
        case "tools/list":
          return this.handleToolsList(id);

        case "tools/call":
          return await this.handleToolCall(id, params);

        case "initialize":
          return this.handleInitialize(id, params);

        default:
          return this.createErrorResponse(id, -32601, `Method not found: ${method}`);
      }
    } catch (error) {
      logger.error("Error handling request", { error });
      return this.createErrorResponse(
        request.id,
        -32603,
        error instanceof Error ? error.message : "Internal error"
      );
    }
  }

  /**
   * Handle initialize request
   */
  private handleInitialize(id: string | number, params: any) {
    logger.info("Initialize request received", { params });
    return {
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: "2024-11-05",
        capabilities: {
          tools: {},
        },
        serverInfo: {
          name: "infrastructure-mcp",
          version: "0.1.0",
        },
      },
    };
  }

  /**
   * Handle tools/list request
   */
  private handleToolsList(id: string | number) {
    return {
      jsonrpc: "2.0",
      id,
      result: {
        tools: tools.map((tool) => ({
          name: tool.name,
          description: tool.description,
          inputSchema: tool.inputSchema,
        })),
      },
    };
  }

  /**
   * Handle tools/call request
   */
  private async handleToolCall(id: string | number, params: any) {
    const { name, arguments: args } = params;

    logger.info("Tool call received", { name, args });

    // Check if tool exists
    const handler = toolHandlers.get(name);
    if (!handler) {
      return this.createErrorResponse(id, -32602, `Tool not found: ${name}`);
    }

    // Validate command security
    const baseCommand = this.getBaseCommand(name);
    const validation = this.securityValidator.validateCommand(baseCommand, this.extractArgs(args));

    if (!validation.valid) {
      logger.warn("Command validation failed", { name, reason: validation.reason });
      return this.createErrorResponse(id, -32602, validation.reason || "Command not allowed");
    }

    try {
      // Execute the tool
      const result = await handler(args);

      // Format response
      return {
        jsonrpc: "2.0",
        id,
        result: {
          content: [
            {
              type: "text",
              text: this.formatCommandResult(result),
            },
          ],
        },
      };
    } catch (error) {
      logger.error("Tool execution failed", { name, error });
      return this.createErrorResponse(
        id,
        -32603,
        error instanceof Error ? error.message : "Tool execution failed"
      );
    }
  }

  /**
   * Get base command from tool name
   */
  private getBaseCommand(toolName: string): string {
    // Map tool names to actual commands
    const commandMap: Record<string, string> = {
      bigquery: "bq",
      kubectl: "kubectl",
      terraform: "terraform",
    };
    return commandMap[toolName] || toolName;
  }

  /**
   * Extract command arguments from tool args
   */
  private extractArgs(args: any): string[] {
    const extractedArgs: string[] = [];

    if (args.subcommand) {
      extractedArgs.push(args.subcommand);
    }

    if (args.args && Array.isArray(args.args)) {
      extractedArgs.push(...args.args);
    }

    if (args.flags && Array.isArray(args.flags)) {
      extractedArgs.push(...args.flags);
    }

    return extractedArgs;
  }

  /**
   * Format command result for output
   */
  private formatCommandResult(result: any): string {
    const parts: string[] = [];

    if (result.success) {
      parts.push("✓ Command executed successfully\n");
    } else {
      parts.push("✗ Command failed\n");
    }

    if (result.stdout) {
      parts.push("\n--- Output ---\n");
      parts.push(result.stdout);
    }

    if (result.stderr) {
      parts.push("\n--- Errors ---\n");
      parts.push(result.stderr);
    }

    if (result.error) {
      parts.push("\n--- Error Details ---\n");
      parts.push(result.error);
    }

    parts.push(`\n--- Exit Code: ${result.exitCode} ---`);

    return parts.join("");
  }

  /**
   * Create error response
   */
  private createErrorResponse(id: string | number, code: number, message: string) {
    return {
      jsonrpc: "2.0",
      id,
      error: {
        code,
        message,
      },
    };
  }

  /**
   * Start the server (stdio mode)
   */
  async start() {
    logger.info("Starting MCP server in stdio mode");

    const decoder = new TextDecoder();
    const reader = Bun.stdin.stream().getReader();

    let buffer = "";

    try {
      while (true) {
        const { done, value } = await reader.read();

        if (done) {
          logger.info("Input stream closed");
          break;
        }

        buffer += decoder.decode(value, { stream: true });

        // Process complete JSON-RPC messages (separated by newlines)
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (line.trim()) {
            try {
              const request = JSON.parse(line);
              const response = await this.handleRequest(request);
              console.log(JSON.stringify(response));
            } catch (error) {
              logger.error("Error parsing request", { error, line });
            }
          }
        }
      }
    } catch (error) {
      logger.error("Server error", { error });
    } finally {
      reader.releaseLock();
    }
  }
}
