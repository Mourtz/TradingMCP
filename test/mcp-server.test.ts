jest.setTimeout(20000); // 20 seconds for all tests

import { spawn } from "child_process";
import path from "path";

// Helper to run the MCP server as a child process and communicate via stdio
function startServer() {
  const serverPath = path.resolve(__dirname, "../build/index.js");
  console.log("[TEST] Starting MCP server at:", serverPath);
  const child = spawn("node", [serverPath], { stdio: ["pipe", "pipe", "pipe"] });
  child.stdout.on("data", (data) => {
    console.log("[SERVER STDOUT]", data.toString());
  });
  child.stderr.on("data", (data) => {
    console.error("[SERVER STDERR]", data.toString());
  });
  return child;
}

// Helper to send a MCP request and receive a response
function sendMcpRequest(child: any, request: any, timeoutMs = 10000) {
  return new Promise((resolve, reject) => {
    let buffer = "";
    const onData = (chunk: Buffer) => {
      buffer += chunk.toString();
      // MCP protocol: look for Content-Length header and parse message
      while (true) {
        const headerEnd = buffer.indexOf("\r\n\r\n");
        if (headerEnd === -1) break;
        const header = buffer.slice(0, headerEnd);
        const match = header.match(/Content-Length: (\d+)/i);
        if (!match) {
          buffer = buffer.slice(headerEnd + 4);
          continue;
        }
        const contentLength = parseInt(match[1], 10);
        const messageStart = headerEnd + 4;
        if (buffer.length < messageStart + contentLength) break;
        const jsonStr = buffer.slice(messageStart, messageStart + contentLength);
        buffer = buffer.slice(messageStart + contentLength);
        try {
          const json = JSON.parse(jsonStr);
          child.stdout.off("data", onData);
          clearTimeout(timeoutId);
          resolve(json);
          return;
        } catch (e) {
          // Not a valid JSON, skip
        }
      }
    };
    const timeoutId = setTimeout(() => {
      child.stdout.off("data", onData);
      reject(new Error("Timeout waiting for MCP response"));
    }, timeoutMs);
    child.stdout.on("data", onData);
    const json = JSON.stringify(request);
    const msg = `Content-Length: ${Buffer.byteLength(json, "utf8")}\r\n\r\n${json}`;
    console.log("[TEST] Sending request:", msg);
    child.stdin.write(msg);
  });
}

describe("MCP Server Endpoints", () => {
  let child: any;
  let reqId = 1;

  beforeAll(async () => {
    child = startServer();
    // Wait for server to be ready (increase to 3 seconds)
    await new Promise((resolve) => setTimeout(resolve, 3000));
    // Send MCP initialize message
    const initReq = {
      id: String(reqId++),
      jsonrpc: "2.0",
      method: "initialize",
      params: {
        client: { name: "test-client", version: "1.0.0" },
        capabilities: {}
      }
    };
    await sendMcpRequest(child, initReq);
  });

  afterAll(() => {
    child.kill();
  });

  it("should get price series for a stock index", async () => {
    const req = {
      id: String(reqId++),
      tool: "get_price",
      input: { stock_index: "AAPL", start: "2024-01-01", end: "2024-01-10" }
    };
    const res: any = await sendMcpRequest(child, req);
    if (res.error) throw new Error(res.error.message);
    expect(res.content[0].text).toMatch(/\[/);
  });

  it("should get OHLCV data for a stock index", async () => {
    const req = {
      id: String(reqId++),
      tool: "getOHLCV",
      input: { index: "AAPL", start: "2024-01-01", end: "2024-01-10" }
    };
    const res: any = await sendMcpRequest(child, req);
    if (res.error) throw new Error(res.error.message);
    expect(res.content[0].text).toMatch(/\[/);
  });

  it("should get all available stock tickers", async () => {
    const req = { id: String(reqId++), tool: "get_all_tickers", input: {} };
    const res: any = await sendMcpRequest(child, req);
    if (res.error) throw new Error(res.error.message);
    expect(res.content[0].text).toMatch(/AAPL/);
  });

  it("should get company info for a ticker", async () => {
    const req = { id: String(reqId++), tool: "get_company_info", input: { ticker: "AAPL" } };
    const res: any = await sendMcpRequest(child, req);
    if (res.error) throw new Error(res.error.message);
    expect(res.content[0].text).toMatch(/assetProfile|summaryProfile|price/);
  });

  it("should get dividend history for a ticker", async () => {
    const req = { id: String(reqId++), tool: "get_dividends", input: { ticker: "AAPL", start: "2023-01-01", end: "2024-01-01" } };
    const res: any = await sendMcpRequest(child, req);
    if (res.error) throw new Error(res.error.message);
    expect(res.content[0].text).toMatch(/\[/);
  });

  it("should get earnings for a ticker", async () => {
    const req = { id: String(reqId++), tool: "get_earnings", input: { ticker: "AAPL" } };
    const res: any = await sendMcpRequest(child, req);
    if (res.error) throw new Error(res.error.message);
    expect(res.content[0].text).toMatch(/earnings/);
  });

  it("should get P/E ratio for a ticker", async () => {
    const req = { id: String(reqId++), tool: "get_pe_ratio", input: { ticker: "AAPL" } };
    const res: any = await sendMcpRequest(child, req);
    if (res.error) throw new Error(res.error.message);
    // Should be a number or null
    expect(res.content[0].text).toMatch(/\d+|null/);
  });

  it("should get analyst recommendations for a ticker", async () => {
    const req = { id: String(reqId++), tool: "get_analyst_recommendations", input: { ticker: "AAPL" } };
    const res: any = await sendMcpRequest(child, req);
    if (res.error) throw new Error(res.error.message);
    expect(res.content[0].text).toMatch(/recommendationTrend/);
  });

  it("should get financials for a ticker", async () => {
    const req = { id: String(reqId++), tool: "get_financials", input: { ticker: "AAPL" } };
    const res: any = await sendMcpRequest(child, req);
    if (res.error) throw new Error(res.error.message);
    expect(res.content[0].text).toMatch(/incomeStatementHistory|balanceSheetHistory|cashflowStatementHistory/);
  });

  it("should get news for a ticker", async () => {
    const req = { id: String(reqId++), tool: "get_news", input: { ticker: "AAPL" } };
    const res: any = await sendMcpRequest(child, req, 20000); // Increase timeout to 20s for news
    if (res.error) throw new Error(res.error.message);
    expect(res.content[0].text).toMatch(/news|AAPL/i);
  });
});
