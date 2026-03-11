import { emailExtractionSchema } from "@myapp/shared-types";
import type { EmailExtraction } from "@myapp/shared-types";

const OPENAI_CHAT_URL = "https://api.openai.com/v1/chat/completions";
const MODEL = "gpt-4o-mini";
const MIN_CONFIDENCE = 0.3;

const SYSTEM_PROMPT = `You are a financial email data extractor. Given the contents of a bank/financial email, extract structured data.

Return a JSON object with this exact structure:
{
  "type": one of "balance_update", "transaction_alert", "statement", "unknown",
  "institutionName": string (bank/institution name),
  "accountIdentifier": string (unique identifier like last 4 digits, account name, or hash for dedup),
  "accountType": one of "checking", "savings", "credit_card", "loan", "investment", "other",
  "balances": { "current": number, "available": number (optional) } or null if not present,
  "transactions": [{ "date": "YYYY-MM-DD", "description": string, "amount": number (positive), "type": "debit" or "credit" }] or empty array,
  "metadata": { "accountNumberLast4": string or null, "micr": string or null, "swift": string or null },
  "confidence": number 0-1 (your confidence in the extraction accuracy)
}

Rules:
- Amounts should always be positive numbers. Use the "type" field to indicate debit/credit.
- Dates should be ISO format (YYYY-MM-DD).
- If you cannot determine a field, use reasonable defaults or omit optional fields.
- accountIdentifier should be consistent for the same account across different emails (e.g., last 4 digits + institution).
- Set confidence lower if the email is ambiguous or data is incomplete.`;

export async function extractFinancialData(
  emailBody: string,
  subject: string,
  from: string,
  apiKey: string,
): Promise<EmailExtraction | null> {
  const res = await fetch(OPENAI_CHAT_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: MODEL,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        {
          role: "user",
          content: `Subject: ${subject}\nFrom: ${from}\n\nEmail body:\n${emailBody}`,
        },
      ],
      temperature: 0,
      response_format: { type: "json_object" },
    }),
  });

  if (!res.ok) {
    const error = await res.text();
    throw new Error(`OpenAI extraction failed: ${res.status} ${error}`);
  }

  const data = (await res.json()) as {
    choices: { message: { content: string } }[];
  };

  const content = data.choices[0]?.message?.content;
  if (!content) {
    return null;
  }

  try {
    const raw = JSON.parse(content) as unknown;
    const parsed = emailExtractionSchema.safeParse(raw);

    if (!parsed.success) {
      return null;
    }

    if (parsed.data.confidence < MIN_CONFIDENCE) {
      return null;
    }

    return parsed.data;
  } catch {
    return null;
  }
}
