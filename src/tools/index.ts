import { terraformTool, terraformHandler } from "./terraform.js";
import type { MCPTool, ToolHandler } from "../types/index.js";

/**
 * All available tools
 */
export const tools: MCPTool[] = [
  terraformTool,
];

/**
 * Tool handlers map
 */
export const toolHandlers: Map<string, ToolHandler> = new Map([
  ["terraform", terraformHandler],
]);

export { terraformTool, terraformHandler } from "./terraform.js";
