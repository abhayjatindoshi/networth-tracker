import { describe, it, expect } from "vitest";
import { sanitizeEmailBody } from "../sanitizer";

describe("sanitizeEmailBody", () => {
  it("should strip HTML tags and return plain text", () => {
    const html = "<p>Hello <b>world</b></p>";
    const result = sanitizeEmailBody(html);
    expect(result).toBe("Hello world");
  });

  it("should remove <img> tags", () => {
    const html = '<p>Check <img src="tracking.gif" alt="track" /> this</p>';
    const result = sanitizeEmailBody(html);
    expect(result).toBe("Check this");
  });

  it("should remove <style> blocks", () => {
    const html = "<style>.header { color: red; }</style><p>Hello</p>";
    const result = sanitizeEmailBody(html);
    expect(result).toBe("Hello");
  });

  it("should remove <script> blocks", () => {
    const html = "<script>alert('xss')</script><p>Content</p>";
    const result = sanitizeEmailBody(html);
    expect(result).toBe("Content");
  });

  it("should convert <br> to newlines", () => {
    const html = "Line 1<br>Line 2<br/>Line 3<br />Line 4";
    const result = sanitizeEmailBody(html);
    expect(result).toBe("Line 1\nLine 2\nLine 3\nLine 4");
  });

  it("should add newlines after block elements", () => {
    const html = "<p>Para 1</p><p>Para 2</p>";
    const result = sanitizeEmailBody(html);
    expect(result).toContain("Para 1");
    expect(result).toContain("Para 2");
  });

  it("should decode HTML entities", () => {
    const html = "5 &gt; 3 &amp; 2 &lt; 4 &quot;hello&quot;";
    const result = sanitizeEmailBody(html);
    expect(result).toBe('5 > 3 & 2 < 4 "hello"');
  });

  it("should decode numeric HTML entities", () => {
    const html = "&#169; 2024 &#x2014; all rights";
    const result = sanitizeEmailBody(html);
    expect(result).toBe("© 2024 — all rights");
  });

  it("should decode &nbsp; to space", () => {
    const html = "Hello&nbsp;World";
    const result = sanitizeEmailBody(html);
    expect(result).toBe("Hello World");
  });

  it("should collapse multiple whitespace to single space", () => {
    const html = "Hello    World     Test";
    const result = sanitizeEmailBody(html);
    expect(result).toBe("Hello World Test");
  });

  it("should collapse multiple newlines to max 2", () => {
    const html = "<p>A</p><p></p><p></p><p></p><p>B</p>";
    const result = sanitizeEmailBody(html);
    expect(result).not.toContain("\n\n\n");
  });

  it("should truncate to ~16000 chars", () => {
    const html = "x".repeat(20000);
    const result = sanitizeEmailBody(html);
    expect(result.length).toBeLessThanOrEqual(16000);
  });

  it("should handle empty input", () => {
    expect(sanitizeEmailBody("")).toBe("");
  });

  it("should handle already-plain text", () => {
    const text = "Just plain text with no HTML";
    expect(sanitizeEmailBody(text)).toBe(text);
  });

  it("should handle a realistic bank email", () => {
    const html = `
      <html><body>
        <style>.header{color:blue}</style>
        <img src="logo.png" />
        <div class="header">
          <h1>Account Alert</h1>
        </div>
        <p>Your checking account ending in <b>1234</b> has a new balance of <b>$1,500.00</b>.</p>
        <p>Transaction: Grocery Store &mdash; Debit &mdash; $45.67</p>
        <br/>
        <p>&copy; 2024 MyBank. All rights reserved.</p>
      </body></html>
    `;
    const result = sanitizeEmailBody(html);
    expect(result).toContain("Account Alert");
    expect(result).toContain("1234");
    expect(result).toContain("$1,500.00");
    expect(result).toContain("$45.67");
    expect(result).toContain("©");
    expect(result).not.toContain("<");
    expect(result).not.toContain(">");
  });
});
