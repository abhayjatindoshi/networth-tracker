import type { EmailMessage, FetchEmailsOptions } from "./types";

const GMAIL_API_BASE = "https://gmail.googleapis.com/gmail/v1/users/me";

interface GmailMessageListResponse {
  messages?: { id: string; threadId: string }[];
  nextPageToken?: string;
  resultSizeEstimate?: number;
}

interface GmailMessagePart {
  mimeType: string;
  body: { data?: string; size: number };
  parts?: GmailMessagePart[];
}

interface GmailMessageResponse {
  id: string;
  threadId: string;
  payload: GmailMessagePart & {
    headers: { name: string; value: string }[];
  };
  internalDate: string;
}

function decodeBase64Url(data: string): string {
  const base64 = data.replace(/-/g, "+").replace(/_/g, "/");
  return Buffer.from(base64, "base64").toString("utf-8");
}

function extractBody(
  part: GmailMessagePart,
  mimeType: string,
): string | null {
  if (part.mimeType === mimeType && part.body.data) {
    return decodeBase64Url(part.body.data);
  }
  if (part.parts) {
    for (const sub of part.parts) {
      const result = extractBody(sub, mimeType);
      if (result) return result;
    }
  }
  return null;
}

function getHeader(
  headers: { name: string; value: string }[],
  name: string,
): string {
  return headers.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value ?? "";
}

function buildQuery(options: FetchEmailsOptions): string {
  const parts: string[] = [];
  if (options.after) {
    const y = options.after.getFullYear();
    const m = String(options.after.getMonth() + 1).padStart(2, "0");
    const d = String(options.after.getDate()).padStart(2, "0");
    parts.push(`after:${y}/${m}/${d}`);
  }
  if (options.query) {
    parts.push(options.query);
  }
  return parts.join(" ");
}

async function fetchJson<T>(url: string, accessToken: string): Promise<T> {
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Gmail API error ${res.status}: ${body}`);
  }
  return res.json() as Promise<T>;
}

export async function fetchGmailMessages(
  options: FetchEmailsOptions,
): Promise<EmailMessage[]> {
  const maxResults = options.maxResults ?? 100;
  const query = buildQuery(options);

  const params = new URLSearchParams({
    maxResults: String(maxResults),
  });
  if (query) {
    params.set("q", query);
  }

  const listUrl = `${GMAIL_API_BASE}/messages?${params.toString()}`;
  const list = await fetchJson<GmailMessageListResponse>(
    listUrl,
    options.accessToken,
  );

  if (!list.messages || list.messages.length === 0) {
    return [];
  }

  const messageIds = list.messages.slice(0, maxResults);
  const messages: EmailMessage[] = [];

  for (const { id } of messageIds) {
    const msgUrl = `${GMAIL_API_BASE}/messages/${id}?format=full`;
    const msg = await fetchJson<GmailMessageResponse>(
      msgUrl,
      options.accessToken,
    );

    const subject = getHeader(msg.payload.headers, "Subject");
    const from = getHeader(msg.payload.headers, "From");
    const dateStr = getHeader(msg.payload.headers, "Date");
    const date = dateStr ? new Date(dateStr) : new Date(Number(msg.internalDate));

    const textBody = extractBody(msg.payload, "text/plain") ?? "";
    const htmlBody = extractBody(msg.payload, "text/html") ?? "";

    messages.push({
      messageId: msg.id,
      subject,
      from,
      date,
      textBody,
      htmlBody,
    });
  }

  return messages;
}
