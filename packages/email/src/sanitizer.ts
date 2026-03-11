const MAX_CHARS = 16000;

const HTML_ENTITIES: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&apos;": "'",
  "&nbsp;": " ",
  "&ndash;": "–",
  "&mdash;": "—",
  "&laquo;": "«",
  "&raquo;": "»",
  "&bull;": "•",
  "&hellip;": "…",
  "&copy;": "©",
  "&reg;": "®",
  "&trade;": "™",
};

function decodeHtmlEntities(text: string): string {
  let result = text;

  // Named entities
  for (const [entity, char] of Object.entries(HTML_ENTITIES)) {
    result = result.replaceAll(entity, char);
  }

  // Numeric decimal entities: &#123;
  result = result.replace(/&#(\d+);/g, (_match, dec: string) =>
    String.fromCharCode(Number(dec)),
  );

  // Numeric hex entities: &#x1A;
  result = result.replace(/&#x([0-9a-fA-F]+);/g, (_match, hex: string) =>
    String.fromCharCode(parseInt(hex, 16)),
  );

  return result;
}

export function sanitizeEmailBody(html: string): string {
  let text = html;

  // Remove <img> tags and their attributes
  text = text.replace(/<img[^>]*>/gi, "");

  // Remove <style> and <script> blocks entirely
  text = text.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "");
  text = text.replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "");

  // Replace <br>, <br/>, <br /> with newlines
  text = text.replace(/<br\s*\/?>/gi, "\n");

  // Replace block-level closing tags with newlines
  text = text.replace(/<\/(p|div|tr|li|h[1-6]|blockquote|td)>/gi, "\n");

  // Strip all remaining HTML tags
  text = text.replace(/<[^>]+>/g, "");

  // Decode HTML entities
  text = decodeHtmlEntities(text);

  // Collapse multiple whitespace (but preserve newlines)
  text = text.replace(/[^\S\n]+/g, " ");

  // Collapse multiple newlines to max 2
  text = text.replace(/\n{3,}/g, "\n\n");

  // Trim each line
  text = text
    .split("\n")
    .map((line) => line.trim())
    .join("\n");

  // Trim overall
  text = text.trim();

  // Truncate to max chars
  if (text.length > MAX_CHARS) {
    text = text.slice(0, MAX_CHARS);
  }

  return text;
}
