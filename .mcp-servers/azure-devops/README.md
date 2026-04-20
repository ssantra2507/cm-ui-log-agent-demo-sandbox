# Azure DevOps MCP Server

This is a Model Context Protocol (MCP) server that enables Claude Code to interact with Azure DevOps work items.

## Features

- 🔍 Get bug details by ID
- 🔎 Search bugs with filters
- 📝 Update bug status
- 💬 Add comments to bugs
- 👤 Get your assigned bugs

## Setup

This server is automatically configured for the project. Team members only need to:

1. **Install dependencies** (one-time):
   ```bash
   cd .mcp-servers/azure-devops
   npm install
   ```

2. **Set up authentication** (see [TEAM_SETUP_ADO.md](../../TEAM_SETUP_ADO.md))

## Files

- `index.js` - MCP server implementation
- `package.json` - Node.js dependencies
- `.env.example` - Environment variable template (for reference only)

## Security

**Never commit:**
- `.env` files with tokens
- `node_modules/` directory (managed by npm)
- Personal Access Tokens in any form

Your ADO token should be stored as an environment variable on your machine, not in this repository.

## Troubleshooting

See the main [TEAM_SETUP_ADO.md](../../TEAM_SETUP_ADO.md) documentation for setup help.
