import type { EmailMessage, FetchEmailsOptions } from "./types";

const GRAPH_API_BASE = "https://graph.microsoft.com/v1.0/me/messages";

interface OutlookMessage {
  id: string;
  subject: string;
  from: { emailAddress: { address: string; name: string } };
  receivedDateTime: string;
  body: { contentType: string; content: string };
  bodyPreview: string;
}

interface OutlookMessageListResponse {
  value: OutlookMessage[];
  "@odata.nextLink"?: string;
}

export async function fetchOutlookMessages(
  options: FetchEmailsOptions,
): Promise<EmailMessage[]> {
  const maxResults = options.maxResults ?? 100;
  const params = new URLSearchParams({
    $top: String(maxResults),
    $select: "id,subject,from,receivedDateTime,body,bodyPreview",
    $orderby: "receivedDateTime desc",
  });

  const filterParts: string[] = [];
  if (options.after) {
    filterParts.push(
      `receivedDateTime ge ${options.after.toISOString()}`,
    );
  }
  if (options.query) {
    params.set("$search", `"${options.query}"`);
  }
  if (filterParts.length > 0) {
    params.set("$filter", filterParts.join(" and "));
  }

  const url = `${GRAPH_API_BASE}?${params.toString()}`;
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${options.accessToken}`,
      "Content-Type": "application/json",
    },
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Outlook API error ${res.status}: ${body}`);
  }

  const data = (await res.json()) as OutlookMessageListResponse;

  return data.value.map((msg): EmailMessage => {
    const isHtml = msg.body.contentType === "html";
    return {
      messageId: msg.id,
      subject: msg.subject ?? "",
      from: msg.from?.emailAddress?.address ?? "",
      date: new Date(msg.receivedDateTime),
      textBody: isHtml ? "" : msg.body.content,
      htmlBody: isHtml ? msg.body.content : "",
    };
  });
}
