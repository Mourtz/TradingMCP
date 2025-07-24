import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import yahooFinance from "yahoo-finance2";
yahooFinance.suppressNotices(['ripHistorical']);

// Simple in-memory cache with TTL
type CacheEntry = { value: any; expires: number };
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const cache = new Map<string, CacheEntry>();
import * as fs from "fs";
import * as path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const CACHE_SNAPSHOT_PATH = path.resolve(__dirname, "..", "cache_snapshot.json");

function loadCacheFromDisk() {
  try {
    if (fs.existsSync(CACHE_SNAPSHOT_PATH)) {
      const raw = fs.readFileSync(CACHE_SNAPSHOT_PATH, "utf8");
      const obj = JSON.parse(raw);
      for (const [key, entry] of Object.entries(obj)) {
        // Type guard for CacheEntry
        if (
          typeof entry === "object" && entry !== null &&
          "expires" in entry && typeof (entry as any).expires === "number" &&
          "value" in entry
        ) {
          const cacheEntry = entry as CacheEntry;
          if (cacheEntry.expires > Date.now()) {
            cache.set(key, cacheEntry);
          }
        }
      }
    }
  } catch (e) {
    console.warn("Failed to load cache snapshot:", e);
  }
}

function saveCacheToDisk() {
  try {
    // Only save non-expired entries
    const obj: Record<string, CacheEntry> = {};
    for (const [key, entry] of cache.entries()) {
      if (entry.expires > Date.now()) {
        obj[key] = entry;
      }
    }
    fs.writeFileSync(CACHE_SNAPSHOT_PATH, JSON.stringify(obj, null, 2), "utf8");
  } catch (e) {
    console.warn("Failed to save cache snapshot:", e);
  }
}

function getCache(key: string): any | undefined {
  const entry = cache.get(key);
  if (entry && entry.expires > Date.now()) {
    return entry.value;
  }
  cache.delete(key);
  return undefined;
}

function setCache(key: string, value: any) {
  cache.set(key, { value, expires: Date.now() + CACHE_TTL_MS });
}

yahooFinance.suppressNotices(['ripHistorical']);

// Fetch price series for a stock index between start and end dates using yahoo-finance2
async function getPrice(
  stock: string,
  start: string,
  end: string,
  timeframe: "1d" | "1wk" | "1mo" = "1d"
): Promise<{ date: string[]; close: number[] }> {
  const cacheKey = `price:${stock}:${start}:${end}:${timeframe}`;
  const cached = getCache(cacheKey);
  if (cached) return cached;
  const result = await yahooFinance.historical(stock, {
    period1: start,
    period2: end,
    interval: timeframe
  });
  const value = {
    date: result.map((entry: any) => (entry.date instanceof Date ? entry.date.toISOString() : entry.date)),
    close: result.map((entry: any) => entry.close)
  };
  setCache(cacheKey, value);
  return value;
}

// Fetch OHLCV data for a stock index between start and end dates using yahoo-finance2
async function getOHLCV(
  index: string,
  start: string,
  end: string,
  timeframe: "1d" | "1wk" | "1mo" = "1d"
): Promise<{ date: string[]; open: number[]; high: number[]; low: number[]; close: number[]; volume: number[] }> {
  const cacheKey = `ohlcv:${index}:${start}:${end}:${timeframe}`;
  const cached = getCache(cacheKey);
  if (cached) return cached;
  const result = await yahooFinance.historical(index, {
    period1: start,
    period2: end,
    interval: timeframe
  });
  const value = {
    date: result.map((entry: any) => (entry.date instanceof Date ? entry.date.toISOString() : entry.date)),
    open: result.map((entry: any) => entry.open),
    high: result.map((entry: any) => entry.high),
    low: result.map((entry: any) => entry.low),
    close: result.map((entry: any) => entry.close),
    volume: result.map((entry: any) => entry.volume)
  };
  setCache(cacheKey, value);
  return value;
}

// Fetch all available tickers (yahoo-finance2 does not provide a full list, so return a static example or implement as needed)
async function getAllTickers(): Promise<string[]> {
  const cacheKey = `all_tickers`;
  const cached = getCache(cacheKey);
  if (cached) return cached;
  // Example: return a static list or fetch from a maintained list
  const value = ["AAPL", "MSFT", "GOOG", "AMZN", "TSLA"];
  setCache(cacheKey, value);
  return value;
}

// Fetch company info for a given ticker using yahoo-finance2
async function getCompanyInfo(ticker: string): Promise<any> {
  const cacheKey = `company_info:${ticker}`;
  const cached = getCache(cacheKey);
  if (cached) return cached;
  const value = await yahooFinance.quoteSummary(ticker, { modules: ["assetProfile", "summaryProfile", "price"] });
  setCache(cacheKey, value);
  return value;
}

// Fetch dividend history for a given ticker using yahoo-finance2
async function getDividends(ticker: string, start: string, end: string): Promise<any[]> {
  const cacheKey = `dividends:${ticker}:${start}:${end}`;
  const cached = getCache(cacheKey);
  if (cached) return cached;
  const result = await yahooFinance.historical(ticker, {
    period1: start,
    period2: end,
    events: "dividends"
  });
  setCache(cacheKey, result);
  return result;
}

// Fetch earnings history and upcoming earnings for a given ticker using yahoo-finance2
async function getEarnings(ticker: string): Promise<any> {
  const cacheKey = `earnings:${ticker}`;
  const cached = getCache(cacheKey);
  if (cached) return cached;
  const value = await yahooFinance.quoteSummary(ticker, { modules: ["earnings"] });
  setCache(cacheKey, value);
  return value;
}

// Fetch P/E ratio for a given ticker using yahoo-finance2
async function getPERatio(ticker: string): Promise<any> {
  const cacheKey = `pe_ratio:${ticker}`;
  const cached = getCache(cacheKey);
  if (cached) return cached;
  const quote = await yahooFinance.quoteSummary(ticker, { modules: ["summaryDetail"] });
  const value = quote.summaryDetail?.trailingPE ?? null;
  setCache(cacheKey, value);
  return value;
}

// Fetch analyst recommendations for a given ticker using yahoo-finance2
async function getAnalystRecommendations(ticker: string): Promise<any> {
  const cacheKey = `analyst_recommendations:${ticker}`;
  const cached = getCache(cacheKey);
  if (cached) return cached;
  const value = await yahooFinance.quoteSummary(ticker, { modules: ["recommendationTrend"] });
  setCache(cacheKey, value);
  return value;
}

// Fetch financials (income statement, balance sheet, cash flow) for a given ticker using yahoo-finance2
async function getFinancials(ticker: string): Promise<any> {
  const cacheKey = `financials:${ticker}`;
  const cached = getCache(cacheKey);
  if (cached) return cached;
  const value = await yahooFinance.quoteSummary(ticker, { modules: ["incomeStatementHistory", "balanceSheetHistory", "cashflowStatementHistory"] });
  setCache(cacheKey, value);
  return value;
}

// Fetch recent news headlines for a given ticker using yahoo-finance2
// Now uses X (formerly Twitter) API v2 to fetch relevant posts
// See https://docs.x.com/overview for API documentation
async function getNews(ticker: string): Promise<any> {
  const cacheKey = `news:${ticker}`;
  const cached = getCache(cacheKey);
  if (cached) return cached;
  // Use Reddit's free API to fetch recent posts about the ticker
  const endpointUrl = `https://www.reddit.com/search.json?q=${encodeURIComponent(ticker)}&limit=10&sort=new`;
  // Simple sentiment analysis based on keywords
  function analyzeSentiment(text: string): "buy" | "sell" | "hold" | "neutral" {
    const lower = text.toLowerCase();
    if (/(buy|bull|long|upside|strong buy|accumulate)/.test(lower)) return "buy";
    if (/(sell|bear|short|downside|reduce|exit)/.test(lower)) return "sell";
    if (/(hold|wait|neutral|sideways)/.test(lower)) return "hold";
    return "neutral";
  }
  // Finance-focused subreddits for extra relevance
  const financeSubs = ["stocks", "investing", "wallstreetbets", "StockMarket", "NvidiaStock", "AI_Stocks", "ETFs", "quantfinance", "portfolios", "fintech"];
  try {
    const response = await fetch(endpointUrl);
    if (!response.ok) {
      throw new Error(`Reddit API error: ${response.status} ${response.statusText}`);
    }
    const data = await response.json();
    // Format Reddit posts as news items with sentiment and relevance
    let news = (data.data.children || []).map((item: any) => {
      const post = item.data;
      const sentiment = analyzeSentiment(post.title);
      const isFinance = financeSubs.includes(post.subreddit);
      return {
        headline: post.title,
        content: post.selftext || "",
        date: new Date(post.created_utc * 1000).toISOString(),
        author: post.author,
        subreddit: post.subreddit,
        url: `https://www.reddit.com${post.permalink}`,
        score: post.score,
        sentiment,
        isFinance
      };
    });
    // Filter for actionable posts (buy/sell/hold or finance subreddits)
    news = news.filter((n: any) => n.sentiment !== "neutral" || n.isFinance);
    // Sort by score and recency
    news.sort((a: any, b: any) => b.score - a.score || (new Date(b.date).getTime() - new Date(a.date).getTime()));
    const value = { ticker, news };
    setCache(cacheKey, value);
    return value;
  } catch (e: any) {
    const value = { ticker, news: [], error: e.message || String(e) };
    setCache(cacheKey, value);
    return value;
  }
}

const server = new McpServer({
  name: "quant-stock-server",
  version: "1.0.0",
  capabilities: {
    resources: {},
    tools: {},
  },
});

// Register tools using the correct MCP SDK API
server.tool(
  "get_price",
  {
    stock_index: z.string().describe("Stock ticker or index symbol"),
    start: z.string().describe("Start date (YYYY-MM-DD)"),
    end: z.string().describe("End date (YYYY-MM-DD)"),
    timeframe: z.enum(["1d", "1wk", "1mo"]).optional().default("1d").describe("Timeframe interval: 1d (daily), 1wk (weekly), or 1mo (monthly). Intraday candles like 5m/30m are not supported.")
  },
  {
    title: "Get price series for a stock index between start and end dates.",
    description: "Returns an array of closing prices for the given stock/index symbol between start and end dates. Timeframe must be one of: 1d, 1wk, 1mo."
  },
  async ({ stock_index, start, end, timeframe = "1d" }) => {
    console.log(`[MCP LOG] get_price called with: ${JSON.stringify({ stock_index, start, end, timeframe })}`);
    const prices = await getPrice(stock_index, start, end, timeframe);
    console.log(`[MCP LOG] get_price result: ${JSON.stringify(prices)}`);
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(prices)
        }
      ]
    };
  }
);
server.tool(
  "get_current_date",
  {},
  {
    title: "Get the current date.",
    description: "Returns the current date in YYYY-MM-DD format."
  },
  async () => {
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const dateStr = `${yyyy}-${mm}-${dd}`;
    return {
      content: [
        {
          type: "text",
          text: dateStr
        }
      ]
    };
  }
);


server.tool(
  "getOHLCV",
  {
    index: z.string().describe("Stock ticker or index symbol"),
    start: z.string().describe("Start date (YYYY-MM-DD)"),
    end: z.string().describe("End date (YYYY-MM-DD)"),
    timeframe: z.enum(["1d", "1wk", "1mo"]).optional().default("1d").describe("Timeframe interval: 1d (daily), 1wk (weekly), or 1mo (monthly). Intraday candles like 5m/30m are not supported.")
  },
  {
    title: "Get OHLCV data for a stock index between start and end dates.",
    description: "Returns an array of OHLCV objects for the given stock/index symbol between start and end dates. Timeframe must be one of: 1d, 1wk, 1mo."
  },
  async ({ index, start, end, timeframe = "1d" }) => {
    console.log(`[MCP LOG] getOHLCV called with: ${JSON.stringify({ index, start, end, timeframe })}`);
    const ohlcv = await getOHLCV(index, start, end, timeframe);
    console.log(`[MCP LOG] getOHLCV result: ${JSON.stringify(ohlcv)}`);
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(ohlcv)
        }
      ]
    };
  }
);

server.tool(
  "get_all_tickers",
  {},
  {
    title: "Get all available stock tickers.",
    description: "Returns a list of all available stock tickers."
  },
  async () => {
    console.log(`[MCP LOG] get_all_tickers called`);
    const tickers = await getAllTickers();
    console.log(`[MCP LOG] get_all_tickers result: ${JSON.stringify(tickers)}`);
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(tickers)
        }
      ]
    };
  }
);

server.tool(
  "get_company_info",
  {
    ticker: z.string().describe("Stock ticker symbol")
  },
  {
    title: "Get company info for a stock ticker.",
    description: "Returns company profile and summary for the given ticker."
  },
  async ({ ticker }) => {
    console.log(`[MCP LOG] get_company_info called with: ${ticker}`);
    const info = await getCompanyInfo(ticker);
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(info)
        }
      ]
    };
  }
);

server.tool(
  "get_dividends",
  {
    ticker: z.string().describe("Stock ticker symbol"),
    start: z.string().describe("Start date (YYYY-MM-DD)"),
    end: z.string().describe("End date (YYYY-MM-DD)")
  },
  {
    title: "Get dividend history for a stock ticker.",
    description: "Returns dividend history for the given ticker between start and end dates."
  },
  async ({ ticker, start, end }) => {
    console.log(`[MCP LOG] get_dividends called with: ${ticker}, ${start}, ${end}`);
    const dividends = await getDividends(ticker, start, end);
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(dividends)
        }
      ]
    };
  }
);

server.tool(
  "get_earnings",
  {
    ticker: z.string().describe("Stock ticker symbol")
  },
  {
    title: "Get earnings history and upcoming earnings for a stock ticker.",
    description: "Returns earnings history and upcoming earnings for the given ticker."
  },
  async ({ ticker }) => {
    console.log(`[MCP LOG] get_earnings called with: ${ticker}`);
    const earnings = await getEarnings(ticker);
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(earnings)
        }
      ]
    };
  }
);

server.tool(
  "get_pe_ratio",
  {
    ticker: z.string().describe("Stock ticker symbol")
  },
  {
    title: "Get P/E ratio for a stock ticker.",
    description: "Returns the current price-to-earnings (P/E) ratio for the given ticker."
  },
  async ({ ticker }) => {
    console.log(`[MCP LOG] get_pe_ratio called with: ${ticker}`);
    const pe = await getPERatio(ticker);
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(pe)
        }
      ]
    };
  }
);

server.tool(
  "get_analyst_recommendations",
  {
    ticker: z.string().describe("Stock ticker symbol")
  },
  {
    title: "Get analyst recommendations for a stock ticker.",
    description: "Returns analyst recommendations for the given ticker."
  },
  async ({ ticker }) => {
    console.log(`[MCP LOG] get_analyst_recommendations called with: ${ticker}`);
    const recs = await getAnalystRecommendations(ticker);
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(recs)
        }
      ]
    };
  }
);

server.tool(
  "get_financials",
  {
    ticker: z.string().describe("Stock ticker symbol")
  },
  {
    title: "Get financials for a stock ticker.",
    description: "Returns key financials (income statement, balance sheet, cash flow) for the given ticker."
  },
  async ({ ticker }) => {
    console.log(`[MCP LOG] get_financials called with: ${ticker}`);
    const fin = await getFinancials(ticker);
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(fin)
        }
      ]
    };
  }
);

server.tool(
  "get_news",
  {
    ticker: z.string().describe("Stock ticker symbol")
  },
  {
    title: "Get recent news for a stock ticker.",
    description: "Returns recent posts from X (formerly Twitter) for the given ticker."
  },
  async ({ ticker }) => {
    console.log(`[MCP LOG] get_news called with: ${ticker}`);
    const news = await getNews(ticker);
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(news)
        }
      ]
    };
  }
);

// Remove registerMethod and capabilities usage

// Add more tools as needed for quant/stock analysis

// Helper: send MCP protocol response
function sendMcpResponse(id: string, result: any) {
  const json = JSON.stringify({ id, ...result });
  const msg = `Content-Length: ${Buffer.byteLength(json, "utf8")}\r\n\r\n${json}`;
  process.stdout.write(msg);
}

// MCP protocol handler
async function handleMcpRequest(req: any) {
  if (req.method === "initialize") {
    sendMcpResponse(req.id, {
      jsonrpc: "2.0",
      result: {
        server: {
          name: "quant-stock-server",
          version: "1.0.0"
        },
        capabilities: {}
      }
    });
    return;
  }
  if (req.tool) {
    let toolResult;
    try {
      if (req.tool === "get_price") {
        toolResult = await getPrice(
          req.input.stock_index,
          req.input.start,
          req.input.end,
          req.input.timeframe || "1d"
        );
        sendMcpResponse(req.id, { content: [{ type: "text", text: JSON.stringify(toolResult) }] });
        return;
      }
      if (req.tool === "getOHLCV") {
        toolResult = await getOHLCV(
          req.input.index,
          req.input.start,
          req.input.end,
          req.input.timeframe || "1d"
        );
        sendMcpResponse(req.id, { content: [{ type: "text", text: JSON.stringify(toolResult) }] });
        return;
      }
      if (req.tool === "get_all_tickers") {
        toolResult = await getAllTickers();
        sendMcpResponse(req.id, { content: [{ type: "text", text: JSON.stringify(toolResult) }] });
        return;
      }
      if (req.tool === "get_company_info") {
        toolResult = await getCompanyInfo(req.input.ticker);
        sendMcpResponse(req.id, { content: [{ type: "text", text: JSON.stringify(toolResult) }] });
        return;
      }
      if (req.tool === "get_dividends") {
        toolResult = await getDividends(req.input.ticker, req.input.start, req.input.end);
        sendMcpResponse(req.id, { content: [{ type: "text", text: JSON.stringify(toolResult) }] });
        return;
      }
      if (req.tool === "get_earnings") {
        toolResult = await getEarnings(req.input.ticker);
        sendMcpResponse(req.id, { content: [{ type: "text", text: JSON.stringify(toolResult) }] });
        return;
      }
      if (req.tool === "get_pe_ratio") {
        toolResult = await getPERatio(req.input.ticker);
        sendMcpResponse(req.id, { content: [{ type: "text", text: JSON.stringify(toolResult) }] });
        return;
      }
      if (req.tool === "get_analyst_recommendations") {
        toolResult = await getAnalystRecommendations(req.input.ticker);
        sendMcpResponse(req.id, { content: [{ type: "text", text: JSON.stringify(toolResult) }] });
        return;
      }
      if (req.tool === "get_financials") {
        toolResult = await getFinancials(req.input.ticker);
        sendMcpResponse(req.id, { content: [{ type: "text", text: JSON.stringify(toolResult) }] });
        return;
      }
      if (req.tool === "get_news") {
        toolResult = await getNews(req.input.ticker);
        sendMcpResponse(req.id, { content: [{ type: "text", text: JSON.stringify(toolResult) }] });
        return;
      }
      if (req.tool === "get_current_date") {
        const now = new Date();
        const yyyy = now.getFullYear();
        const mm = String(now.getMonth() + 1).padStart(2, '0');
        const dd = String(now.getDate()).padStart(2, '0');
        const dateStr = `${yyyy}-${mm}-${dd}`;
        sendMcpResponse(req.id, { content: [{ type: "text", text: dateStr }] });
        return;
      }
      sendMcpResponse(req.id, { error: { code: -32601, message: "Unknown tool" } });
    } catch (e: any) {
      sendMcpResponse(req.id, { error: { code: -32000, message: e.message || String(e) } });
    }
    return;
  }
  sendMcpResponse(req.id, { error: { code: -32600, message: "Invalid request" } });
}

async function main() {
  // Load cache snapshot from disk before starting server
  loadCacheFromDisk();

  // Save cache snapshot every n minutes
  const SNAPSHOT_INTERVAL_MINUTES = 5; // Change this value as needed
  setInterval(saveCacheToDisk, SNAPSHOT_INTERVAL_MINUTES * 60 * 1000);

  const transport = new StdioServerTransport();
  console.log("Quant Stock MCP Server running on stdio");

  // MCP protocol: read requests from stdin and process
  let buffer = "";
  process.stdin.on("data", (chunk) => {
    buffer += chunk.toString();
    while (true) {
      const headerEnd = buffer.indexOf("\r\n\r\n");
      if (headerEnd === -1) break;
      const header = buffer.slice(0, headerEnd);
      const match = header.match(/Content-Length: (\d+)/);
      if (!match) break;
      const length = parseInt(match[1], 10);
      const start = headerEnd + 4;
      if (buffer.length < start + length) break;
      const body = buffer.slice(start, start + length);
      buffer = buffer.slice(start + length);
      let req;
      try {
        req = JSON.parse(body);
      } catch (e) {
        continue;
      }
      handleMcpRequest(req);
    }
  });

  await server.connect(transport);
}

main().catch((error) => {
  console.error("Fatal error in main():", error);
  process.exit(1);
});
