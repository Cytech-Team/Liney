import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { ReleaseNotes } from "../src/components/ReleaseNotes";

describe("release notes rendering", () => {
  test("renders GitHub Markdown", () => {
    const html = renderToStaticMarkup(<ReleaseNotes value={"### Fixed\r\n- **Add** `Array<T>` [notes](https://example.com)\r\n\r\n---"} />);
    expect(html).toContain("<h3>Fixed</h3>");
    expect(html).toContain("<strong>Add</strong>");
    expect(html).toContain("<code>Array&lt;T&gt;</code>");
    expect(html).toContain('<a href="https://example.com" target="_blank" rel="noreferrer">notes</a>');
    expect(html).toContain("<hr/>");
  });

  test("does not render raw HTML, script links or images", () => {
    const html = renderToStaticMarkup(<ReleaseNotes value={'<img src=x onerror=alert(1)>\n\n[x](javascript:alert(1)) ![i](https://example.com/a.png)'} />);
    expect(html).not.toContain("<img");
    expect(html).not.toContain("javascript:");
    expect(html).not.toContain("onerror");
  });
});
