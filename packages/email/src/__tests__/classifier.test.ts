import { describe, it, expect, vi, beforeEach } from "vitest";
import { isLikelyBankEmail, classifyEmail } from "../classifier";

describe("isLikelyBankEmail (heuristic)", () => {
  it("should flag email from bank sender with financial subject", () => {
    const result = isLikelyBankEmail(
      "Your Account Statement is Ready",
      "alerts@chase.com",
    );
    expect(result.likely).toBe(true);
    expect(result.confidence).toBeGreaterThanOrEqual(0.9);
  });

  it("should flag email with bank keyword in sender", () => {
    const result = isLikelyBankEmail(
      "Important Update",
      "noreply@wellsfargo.com",
    );
    expect(result.likely).toBe(true);
    expect(result.confidence).toBeGreaterThanOrEqual(0.6);
  });

  it("should flag email with financial keyword in subject", () => {
    const result = isLikelyBankEmail(
      "Your monthly statement is available",
      "info@somecompany.com",
    );
    expect(result.likely).toBe(true);
    expect(result.confidence).toBeGreaterThanOrEqual(0.6);
  });

  it("should not flag clearly non-financial email", () => {
    const result = isLikelyBankEmail(
      "Your order has shipped!",
      "shipping@amazon.com",
    );
    expect(result.likely).toBe(false);
    expect(result.confidence).toBeLessThanOrEqual(0.1);
  });

  it("should not flag newsletter emails", () => {
    const result = isLikelyBankEmail(
      "Top 10 JavaScript Frameworks",
      "newsletter@techblog.com",
    );
    expect(result.likely).toBe(false);
  });
});

describe("classifyEmail (LLM)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("should return high confidence for clear bank emails without LLM call", async () => {
    const result = await classifyEmail(
      "Your Balance Alert",
      "alerts@chase.com",
      "Your checking account...",
      "test-api-key",
    );
    expect(result.isFinancial).toBe(true);
    expect(result.confidence).toBeGreaterThanOrEqual(0.9);
  });

  it("should return low confidence for clearly non-financial emails without LLM call", async () => {
    const result = await classifyEmail(
      "Flash Sale - 50% Off!",
      "promo@retailstore.com",
      "Shop now for amazing deals...",
      "test-api-key",
    );
    expect(result.isFinancial).toBe(false);
    expect(result.confidence).toBeLessThanOrEqual(0.1);
  });

  it("should call LLM for ambiguous emails", async () => {
    const mockResponse = {
      choices: [
        {
          message: {
            content: JSON.stringify({ isFinancial: true, confidence: 0.85 }),
          },
        },
      ],
    };

    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify(mockResponse), { status: 200 }),
    );

    // Use a sender that has one keyword match to trigger the ambiguous path (score=2, confidence=0.6)
    const result = await classifyEmail(
      "Important update about your records",
      "noreply@randomservice.org",
      "Your records have been updated...",
      "test-api-key",
    );

    expect(result.isFinancial).toBe(true);
    expect(result.confidence).toBe(0.85);
    expect(globalThis.fetch).toHaveBeenCalledTimes(1);
  });

  it("should handle LLM API errors gracefully", async () => {
    // Force ambiguous heuristic to trigger LLM path
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response("Server error", { status: 500 }),
    );

    await expect(
      classifyEmail(
        "Your deposit notification",
        "updates@randomsite.org",
        "Something about deposit...",
        "test-api-key",
      ),
    ).rejects.toThrow("OpenAI classification failed");
  });

  it("should handle malformed LLM responses", async () => {
    const mockResponse = {
      choices: [{ message: { content: "not json" } }],
    };

    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify(mockResponse), { status: 200 }),
    );

    const result = await classifyEmail(
      "Your deposit notification",
      "updates@randomsite.org",
      "Something about deposit...",
      "test-api-key",
    );

    expect(result.isFinancial).toBe(false);
    expect(result.confidence).toBe(0);
  });
});
