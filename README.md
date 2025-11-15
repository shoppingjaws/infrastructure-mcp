# Infrastructure MCP Server

A Model Context Protocol (MCP) server for safely executing Terraform commands.

## Features

- **Terraform**: Execute Terraform commands for infrastructure as code management
- **Security**: Command validation with allowlist and dangerous pattern detection
- **Logging**: Comprehensive logging for debugging and audit trails

## Installation

Install dependencies using Bun:

```bash
bun install
```

## Configuration

The server uses `config/allowed-commands.yaml` to define which commands and flags are allowed. Edit this file to customize the security policy.

Example configuration:

```yaml
- command: terraform
  description: Terraform CLI for managing infrastructure as code
  requiresConfirmation: true
  allowedSubcommands:
    - init
    - plan
    - apply
  allowedFlags:
    - -var-file
    - -auto-approve
```

## Usage

### Start the server

```bash
bun start
```

Or for development with auto-reload:

```bash
bun dev
```

### Configure with Claude Desktop

Add to your Claude Desktop configuration (`~/Library/Application Support/Claude/claude_desktop_config.json` on macOS):

```json
{
  "mcpServers": {
    "infrastructure": {
      "command": "bun",
      "args": ["run", "/path/to/infrastructure-mcp/src/index.ts"],
      "env": {
        "LOG_LEVEL": "info"
      }
    }
  }
}
```

### Available Tools

#### Terraform (`terraform`)

Manage infrastructure as code:

```json
{
  "subcommand": "plan",
  "workingDir": "/path/to/terraform",
  "varFile": "production.tfvars"
}
```

```json
{
  "subcommand": "apply",
  "workingDir": "/path/to/terraform",
  "autoApprove": false,
  "target": ["aws_instance.example"]
}
```

## Security

The server implements multiple security layers:

1. **Command Allowlist**: Only explicitly allowed commands can be executed
2. **Subcommand Validation**: Only specified subcommands are permitted
3. **Flag Validation**: Only allowed flags can be used
4. **Pattern Detection**: Blocks dangerous patterns (command injection, etc.)
5. **Confirmation Requirements**: Certain commands require user confirmation

## Development

### Project Structure

```
infrastructure-mcp/
├── src/
│   ├── index.ts              # Main entry point
│   ├── server.ts             # MCP server implementation
│   ├── tools/                # Tool implementations
│   │   ├── terraform.ts      # Terraform tool
│   │   └── index.ts
│   ├── utils/                # Utility functions
│   │   ├── security.ts       # Security validation
│   │   ├── command.ts        # Command execution
│   │   └── logger.ts         # Logging
│   └── types/                # Type definitions
│       └── index.ts
├── config/                   # Configuration files
│   └── allowed-commands.yaml # Allowed commands config
└── tests/                    # Test files
```

### Running Tests

```bash
bun test
```

### Building

```bash
bun run build
```

## Environment Variables

- `LOG_LEVEL`: Set logging level (`debug`, `info`, `warn`, `error`). Default: `info`

## License

MIT

## Contributing

Contributions are welcome! Please read the contributing guidelines before submitting PRs.

---

This project was created using [Bun](https://bun.com).
