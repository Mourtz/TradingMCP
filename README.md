# Quant Stock MCP Server

This project implements a cross-platform Model Context Protocol (MCP) server in TypeScript using the [@modelcontextprotocol/sdk](https://github.com/modelcontextprotocol/typescript-sdk).

## Features
Endpoints (tools):

- `get_price(stock_index, start, end, timeframe="1d")`
  - Returns closing price series for a stock/index between start and end dates. Timeframe: "1d", "1wk", "1mo".
- `getOHLCV(index, start, end, timeframe="1d")`
  - Returns OHLCV (open, high, low, close, volume) data for a stock/index between start and end dates. Timeframe: "1d", "1wk", "1mo".
- `get_all_tickers()`
  - Returns a list of available stock tickers (static example).
- `get_company_info(ticker)`
  - Returns company profile and summary for the given ticker.
- `get_dividends(ticker, start, end)`
  - Returns dividend history for the given ticker between start and end dates.
- `get_earnings(ticker)`
  - Returns earnings history and upcoming earnings for the given ticker.
- `get_pe_ratio(ticker)`
  - Returns the current price-to-earnings (P/E) ratio for the given ticker.
- `get_analyst_recommendations(ticker)`
  - Returns analyst recommendations for the given ticker.
- `get_financials(ticker)`
  - Returns key financials (income statement, balance sheet, cash flow) for the given ticker.
- `get_news(ticker)`
  - Returns recent news/posts for the given ticker (Reddit sentiment analysis).
- `get_current_date()`
  - Returns the current date in YYYY-MM-DD format.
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
