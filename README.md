# Quant Stock MCP Server

This project implements a cross-platform Model Context Protocol (MCP) server in TypeScript using the [@modelcontextprotocol/sdk](https://github.com/modelcontextprotocol/typescript-sdk).

## Features
- Endpoints for:
  - `get_price(stock_index, start, end)`
  - `getOHLCV(index, start, end)`
  - `get_all_tickers()`
  - Extendable for other quant/stock data tools
- TypeScript, zod schema validation
- Easily integrates with Claude for Desktop, LM Studio, Ollama, and other MCP clients

## Getting Started

1. **Install dependencies:**
   ```sh
   npm install
   ```
2. **Build the project:**
   ```sh
   npm run build
   ```
3. **Run the server (with npx):**
   ```sh
   npx ./build/index.js
   ```

## Testing

To run the test suite (requires build):
```sh
npm test
```

## MCP Integration

To use with Claude for Desktop, LM Studio, Ollama, or other MCP-compatible AI agents, configure your client with a JSON like this:

```json
{
  "mcpServers": {
    "quant-stock-server": {
      "command": "npx",
      "args": [
        "<absolute-path-to>/build/index.js"
      ]
    }
  }
}
```

Replace `<absolute-path-to>` with the full path to your build directory. This configuration works for Claude for Desktop, LM Studio, Ollama, and any other AI agent that supports the MCP protocol via the `mcpServers` tag.

## References
- MCP SDK: https://github.com/modelcontextprotocol/typescript-sdk
- MCP Protocol: https://modelcontextprotocol.io/llms-full.txt

---

*The MCP server now uses a real yfinance backend via FastAPI. You can extend endpoints in both the Python and TypeScript code as needed.*
