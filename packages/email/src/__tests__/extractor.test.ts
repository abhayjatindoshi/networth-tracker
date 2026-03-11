import { describe, it, expect, vi, beforeEach } from "vitest";
import { extractFinancialData } from "../extractor";

describe("extractFinancialData", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("should extract valid financial data from LLM response", async () => {
    const mockExtraction = {
      type: "balance_update",
      institutionName: "Chase Bank",
      accountIdentifier: "chase-1234",
      accountType: "checking",
      balances: { current: 1500.0, available: 1450.0 },
      transactions: [],
      metadata: { accountNumberLast4: "1234" },
      confidence: 0.95,
    };

    const mockResponse = {
      choices: [{ message: { content: JSON.stringify(mockExtraction) } }],
    };

    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify(mockResponse), { status: 200 }),
    );

    const result = await extractFinancialData(
      "Your Chase checking account ending in 1234 has a balance of $1,500.00",
      "Account Balance Update",
      "alerts@chase.com",
      "test-api-key",
    );

    expect(result).not.toBeNull();
    expect(result!.type).toBe("balance_update");
    expect(result!.institutionName).toBe("Chase Bank");
    expect(result!.accountIdentifier).toBe("chase-1234");
    expect(result!.balances?.current).toBe(1500.0);
    expect(result!.confidence).toBe(0.95);
  });

  it("should extract transactions from statement emails", async () => {
    const mockExtraction = {
      type: "transaction_alert",
      institutionName: "Wells Fargo",
      accountIdentifier: "wf-5678",
      accountType: "checking",
      transactions: [
        {
          date: "2024-03-01",
          description: "Grocery Store",
          amount: 45.67,
          type: "debit",
        },
        {
          date: "2024-03-02",
          description: "Direct Deposit",
          amount: 2000.0,
          type: "credit",
        },
      ],
      metadata: { accountNumberLast4: "5678" },
      confidence: 0.88,
    };

    const mockResponse = {
      choices: [{ message: { content: JSON.stringify(mockExtraction) } }],
    };

    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify(mockResponse), { status: 200 }),
    );

    const result = await extractFinancialData(
      "Transaction alert for your account",
      "Transaction Alert",
      "alerts@wellsfargo.com",
      "test-api-key",
    );

    expect(result).not.toBeNull();
    expect(result!.transactions).toHaveLength(2);
    expect(result!.transactions[0]!.type).toBe("debit");
    expect(result!.transactions[1]!.amount).toBe(2000.0);
  });

  it("should return null for low confidence extractions", async () => {
    const mockExtraction = {
      type: "unknown",
      institutionName: "Unknown",
      accountIdentifier: "unknown",
      accountType: "other",
      confidence: 0.2,
    };

    const mockResponse = {
      choices: [{ message: { content: JSON.stringify(mockExtraction) } }],
    };

    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify(mockResponse), { status: 200 }),
    );

    const result = await extractFinancialData(
      "Some email body",
      "Subject",
      "from@example.com",
      "test-api-key",
    );

    expect(result).toBeNull();
  });

  it("should return null for invalid schema response", async () => {
    const invalidResponse = {
      type: "invalid_type",
      accountType: "not_valid",
    };

    const mockResponse = {
      choices: [{ message: { content: JSON.stringify(invalidResponse) } }],
    };

    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify(mockResponse), { status: 200 }),
    );

    const result = await extractFinancialData(
      "Some email body",
      "Subject",
      "from@example.com",
      "test-api-key",
    );

    expect(result).toBeNull();
  });

  it("should return null when LLM returns empty content", async () => {
    const mockResponse = {
      choices: [{ message: { content: "" } }],
    };

    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify(mockResponse), { status: 200 }),
    );

    const result = await extractFinancialData(
      "Some email body",
      "Subject",
      "from@example.com",
      "test-api-key",
    );

    expect(result).toBeNull();
  });

  it("should throw on API failure", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response("Rate limited", { status: 429 }),
    );

    await expect(
      extractFinancialData(
        "Some email body",
        "Subject",
        "from@example.com",
        "test-api-key",
      ),
    ).rejects.toThrow("OpenAI extraction failed");
  });

  it("should handle malformed JSON from LLM", async () => {
    const mockResponse = {
      choices: [{ message: { content: "not json {{{" } }],
    };

    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify(mockResponse), { status: 200 }),
    );

    const result = await extractFinancialData(
      "Some email body",
      "Subject",
      "from@example.com",
      "test-api-key",
    );

    expect(result).toBeNull();
  });
});
