import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { LanguageProvider } from "../src/lib/i18n";
import { LineServicesSettings, collectCards } from "../src/components/LineServicesSettings";

test("LINE services settings render every section", () => {
  const html = renderToStaticMarkup(<LanguageProvider language="en"><LineServicesSettings /></LanguageProvider>);
  for (const text of ["Group invitations", "Follow account", "Voom", "Birthday board", "LIFF"]) expect(html).toContain(text);
});

test("collectCards finds cards by cardId without duplicates", () => {
  const cards = collectCards({ data: { cards: [{ cardId: "c1", text: "Hi" }, { cardId: "c1", text: "dup" }, { cardId: "c2" }] } });
  expect(cards).toEqual([{ cardId: "c1", text: "Hi" }, { cardId: "c2", text: "c2" }]);
});
