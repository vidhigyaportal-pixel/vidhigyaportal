import { describe, it, expect } from "vitest";
import { sanitizeHtml } from "./sanitizeHtml";

describe("sanitizeHtml", () => {
  it("returns empty string for empty input", () => {
    expect(sanitizeHtml(null)).toBe("");
    expect(sanitizeHtml(undefined)).toBe("");
    expect(sanitizeHtml("")).toBe("");
  });

  it("removes script tags", () => {
    const out = sanitizeHtml('<p>Hi</p><script>alert(1)</script>');
    expect(out).not.toMatch(/<script/i);
    expect(out).not.toContain("alert(1)");
    expect(out).toContain("<p>Hi</p>");
  });

  it("removes on* event handlers", () => {
    const out = sanitizeHtml('<img src="x" onerror="alert(1)"><b onclick="alert(2)">b</b>');
    expect(out).not.toMatch(/onerror|onclick/i);
    expect(out).toContain("<b>b</b>");
  });

  it("removes javascript: links", () => {
    const out = sanitizeHtml('<a href="javascript:alert(1)">x</a><a href="  JaVaScRiPt:alert(1)">y</a>');
    expect(out).not.toMatch(/javascript:/i);
    expect(out).toContain(">x</a>");
  });

  it("removes style, iframe, object and form elements", () => {
    const out = sanitizeHtml(
      '<style>body{display:none}</style><iframe src="https://evil.test"></iframe><object data="x"></object><form><input></form>ok',
    );
    expect(out).not.toMatch(/<style|<iframe|<object|<form|<input/i);
    expect(out).toContain("ok");
  });

  it("drops non-image data: URLs and overlay styles", () => {
    const out = sanitizeHtml(
      '<img src="data:text/html;base64,PHNjcmlwdD4="><div style="position:fixed;inset:0">x</div>',
    );
    expect(out).not.toContain("data:text/html");
    expect(out).not.toMatch(/position/i);
  });

  it("keeps normal formatting, tables, links and images", () => {
    const html =
      '<p><strong>Bold</strong> <em>it</em> <u>u</u> x<sup>2</sup> H<sub>2</sub>O</p>' +
      '<ul><li>one</li></ul><table><tbody><tr><td>cell</td></tr></tbody></table>' +
      '<a href="https://vidhigya.in" target="_blank">link</a>' +
      '<img src="https://example.com/a.png" alt="A">' +
      '<img src="data:image/png;base64,iVBORw0KGgo=" alt="B">' +
      '<span style="color: red">red</span>';
    const out = sanitizeHtml(html);
    expect(out).toContain("<strong>Bold</strong>");
    expect(out).toContain("<sup>2</sup>");
    expect(out).toContain("<td>cell</td>");
    expect(out).toContain('href="https://vidhigya.in"');
    expect(out).toContain('rel="noopener noreferrer"');
    expect(out).toContain('src="https://example.com/a.png"');
    expect(out).toContain('src="data:image/png;base64,iVBORw0KGgo="');
    expect(out).toContain('style="color: red"');
  });
});
