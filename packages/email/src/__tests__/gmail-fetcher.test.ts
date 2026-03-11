import { describe, it, expect, vi, beforeEach } from "vitest";
import { fetchGmailMessages } from "../fetchers/gmail-fetcher";

function createGmailMessageResponse(
  id: string,
  subject: string,
  from: string,
  date: string,
  textBody: string,
  htmlBody: string,
) {
  const textPart = {
    mimeType: "text/plain",
    body: {
      data: Buffer.from(textBody).toString("base64url"),
      size: textBody.length,
    },
  };
  const htmlPart = {
    mimeType: "text/html",
    body: {
      data: Buffer.from(htmlBody).toString("base64url"),
      size: htmlBody.length,
    },
  };

  return {
    id,
    threadId: `thread-${id}`,
    payload: {
      mimeType: "multipart/alternative",
      body: { data: "", size: 0 },
      parts: [textPart, htmlPart],
      headers: [
        { name: "Subject", value: subject },
        { name: "From", value: from },
        { name: "Date", value: date },
      ],
    },
    internalDate: String(new Date(date).getTime()),
  };
}

describe("fetchGmailMessages", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("should fetch and parse Gmail messages", async () => {
    const msgData = createGmailMessageResponse(
      "msg-001",
      "Your Account Statement",
      "alerts@chase.com",
      "2024-03-01T10:00:00Z",
      "Your balance is $1,500.00",
      "<p>Your balance is <b>$1,500.00</b></p>",
    );

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes("/messages?")) {
        return new Response(
          JSON.stringify({
            messages: [{ id: "msg-001", threadId: "thread-001" }],
          }),
          { status: 200 },
        );
      }
      if (url.includes("/messages/msg-001")) {
        return new Response(JSON.stringify(msgData), { status: 200 });
      }
      return new Response("Not found", { status: 404 });
    });

    const messages = await fetchGmailMessages({
      accessToken: "test-token",
    });

    expect(messages).toHaveLength(1);
    expect(messages[0]!.messageId).toBe("msg-001");
    expect(messages[0]!.subject).toBe("Your Account Statement");
    expect(messages[0]!.from).toBe("alerts@chase.com");
    expect(messages[0]!.textBody).toBe("Your balance is $1,500.00");
    expect(messages[0]!.htmlBody).toContain("$1,500.00");
  });

  it("should return empty array when no messages", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ messages: [] }), { status: 200 }),
    );

    const messages = await fetchGmailMessages({
      accessToken: "test-token",
    });

    expect(messages).toHaveLength(0);
  });

  it("should handle missing messages field", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({}), { status: 200 }),
    );

    const messages = await fetchGmailMessages({
      accessToken: "test-token",
    });

    expect(messages).toHaveLength(0);
  });

  it("should build query with after date", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ messages: [] }), { status: 200 }),
    );

    await fetchGmailMessages({
      accessToken: "test-token",
      after: new Date("2024-03-01"),
    });

    const callUrl = fetchSpy.mock.calls[0]![0];
    const url = typeof callUrl === "string" ? callUrl : "";
    expect(url).toContain("after%3A2024%2F03%2F01");
  });

  it("should build query with custom search query", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ messages: [] }), { status: 200 }),
    );

    await fetchGmailMessages({
      accessToken: "test-token",
      query: "from:chase.com",
    });

    const callUrl = fetchSpy.mock.calls[0]![0];
    const url = typeof callUrl === "string" ? callUrl : "";
    expect(url).toContain("from%3Achase.com");
  });

  it("should respect maxResults limit", async () => {
    const messageList = Array.from({ length: 200 }, (_, i) => ({
      id: `msg-${i}`,
      threadId: `thread-${i}`,
    }));

    let fetchCount = 0;
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes("/messages?")) {
        return new Response(
          JSON.stringify({ messages: messageList }),
          { status: 200 },
        );
      }
      fetchCount++;
      const msgData = createGmailMessageResponse(
        `msg-${fetchCount}`,
        "Subject",
        "from@test.com",
        "2024-03-01T10:00:00Z",
        "body",
        "<p>body</p>",
      );
      return new Response(JSON.stringify(msgData), { status: 200 });
    });

    const messages = await fetchGmailMessages({
      accessToken: "test-token",
      maxResults: 10,
    });

    expect(messages).toHaveLength(10);
  });

  it("should throw on API error", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response("Unauthorized", { status: 401 }),
    );

    await expect(
      fetchGmailMessages({ accessToken: "bad-token" }),
    ).rejects.toThrow("Gmail API error 401");
  });

  it("should handle messages with only text body", async () => {
    const msg = {
      id: "msg-text",
      threadId: "thread-text",
      payload: {
        mimeType: "text/plain",
        body: {
          data: Buffer.from("Plain text only").toString("base64url"),
          size: 15,
        },
        headers: [
          { name: "Subject", value: "Plain Email" },
          { name: "From", value: "sender@test.com" },
          { name: "Date", value: "2024-03-01T10:00:00Z" },
        ],
      },
      internalDate: String(new Date("2024-03-01").getTime()),
    };

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes("/messages?")) {
        return new Response(
          JSON.stringify({ messages: [{ id: "msg-text", threadId: "thread-text" }] }),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify(msg), { status: 200 });
    });

    const messages = await fetchGmailMessages({ accessToken: "test-token" });
    expect(messages).toHaveLength(1);
    expect(messages[0]!.textBody).toBe("Plain text only");
    expect(messages[0]!.htmlBody).toBe("");
  });
});
