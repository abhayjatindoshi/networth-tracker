const OPENAI_CHAT_URL = "https://api.openai.com/v1/chat/completions";
const MODEL = "gpt-4o-mini";

const BANK_SENDER_KEYWORDS = [
  "bank", "chase", "citi", "wells fargo", "bofa", "capital one",
  "american express", "amex", "discover", "ally", "usaa", "navy federal",
  "pnc", "td bank", "hsbc", "barclays", "schwab", "fidelity", "vanguard",
  "goldman", "morgan stanley", "merrill", "e-trade", "etrade",
  "paypal", "venmo", "zelle", "ach", "wire transfer",
  "statement", "alert", "notification", "noreply", "no-reply",
  "alerts@", "notify@", "statements@",
];

const SUBJECT_KEYWORDS = [
  "statement", "balance", "transaction", "payment", "deposit",
  "withdrawal", "transfer", "alert", "account summary",
  "credit card", "debit", "overdraft", "direct deposit",
  "monthly statement", "e-statement", "your account",
  "payment received", "payment due", "minimum payment",
  "available balance", "current balance",
];

export function isLikelyBankEmail(
  subject: string,
  from: string,
): { likely: boolean; confidence: number } {
  const fromLower = from.toLowerCase();
  const subjectLower = subject.toLowerCase();

  let score = 0;

  for (const keyword of BANK_SENDER_KEYWORDS) {
    if (fromLower.includes(keyword)) {
      score += 2;
      break;
    }
  }

  for (const keyword of SUBJECT_KEYWORDS) {
    if (subjectLower.includes(keyword)) {
      score += 2;
      break;
    }
  }

  // Strong indicator: both sender and subject match
  if (score >= 4) {
    return { likely: true, confidence: 0.9 };
  }
  // Moderate indicator: one matches
  if (score >= 2) {
    return { likely: true, confidence: 0.6 };
  }
  return { likely: false, confidence: 0.1 };
}

interface ClassificationResult {
  isFinancial: boolean;
  confidence: number;
}

export async function classifyEmail(
  subject: string,
  from: string,
  bodyPreview: string,
  apiKey: string,
): Promise<ClassificationResult> {
  // Fast heuristic pre-filter
  const heuristic = isLikelyBankEmail(subject, from);
  if (heuristic.confidence >= 0.9) {
    return { isFinancial: true, confidence: heuristic.confidence };
  }
  if (heuristic.confidence <= 0.1) {
    return { isFinancial: false, confidence: heuristic.confidence };
  }

  // Ambiguous — call LLM
  const res = await fetch(OPENAI_CHAT_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: MODEL,
      messages: [
        {
          role: "system",
          content:
            "You are a classifier. Determine if this email is a financial/banking email (account statement, transaction alert, balance update, payment notification). Respond with JSON only: { \"isFinancial\": boolean, \"confidence\": number } where confidence is 0-1.",
        },
        {
          role: "user",
          content: `Subject: ${subject}\nFrom: ${from}\n\nBody preview:\n${bodyPreview.slice(0, 500)}`,
        },
      ],
      temperature: 0,
      max_tokens: 50,
      response_format: { type: "json_object" },
    }),
  });

  if (!res.ok) {
    const error = await res.text();
    throw new Error(`OpenAI classification failed: ${res.status} ${error}`);
  }

  const data = (await res.json()) as {
    choices: { message: { content: string } }[];
  };

  const content = data.choices[0]?.message?.content;
  if (!content) {
    return { isFinancial: false, confidence: 0 };
  }

  try {
    const parsed = JSON.parse(content) as ClassificationResult;
    return {
      isFinancial: Boolean(parsed.isFinancial),
      confidence: typeof parsed.confidence === "number" ? parsed.confidence : 0.5,
    };
  } catch {
    return { isFinancial: false, confidence: 0 };
  }
}
