import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { FlexMessage } from "../src/components/FlexMessage";

test("a fixed-width box in a row keeps its width instead of taking an equal share", () => {
  const html = renderToStaticMarkup(<FlexMessage data={{ contents: { type: "bubble", footer: {
    type: "box", layout: "horizontal", contents: [
      { type: "box", layout: "vertical", width: "20px", contents: [] },
      { type: "text", text: "label" },
    ],
  } } }} />);
  expect(html).toContain("width:20px;flex:0 0 auto");
  expect(html).toContain("flex:1 1 0%");
});
