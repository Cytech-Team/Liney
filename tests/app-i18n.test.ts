import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { execSync } from "node:child_process";
import ts from "typescript";
import { translateDisplayText, translateText } from "../src/lib/i18n";

type Dictionaries = {
  en: Record<string, string>;
  zh: Record<string, string>;
};

function loadDictionaries(): Dictionaries {
  const file = new URL("../src/lib/i18n.tsx", import.meta.url);
  const source = readFileSync(file, "utf8");
  const sf = ts.createSourceFile(file.pathname, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const out: Record<string, Record<string, string>> = {};
  for (const stmt of sf.statements) {
    if (!ts.isVariableStatement(stmt)) continue;
    for (const decl of stmt.declarationList.declarations) {
      const name = decl.name.getText(sf);
      if (!name.endsWith("_TRANSLATIONS") || !decl.initializer || !ts.isObjectLiteralExpression(decl.initializer)) continue;
      const values: Record<string, string> = {};
      const seen = new Set<string>();
      for (const prop of decl.initializer.properties) {
        if (!ts.isPropertyAssignment(prop) || !ts.isStringLiteralLike(prop.name) || !ts.isStringLiteralLike(prop.initializer)) continue;
        expect(seen.has(prop.name.text)).toBe(false);
        seen.add(prop.name.text);
        values[prop.name.text] = prop.initializer.text;
      }
      out[name] = values;
    }
  }
  return { en: out.ENGLISH_TRANSLATIONS, zh: out.ZH_TW_TRANSLATIONS };
}

const dictionaries = loadDictionaries();
const placeholders = (text: string) => (text.match(/\{\{\w+\}\}/g) ?? []).sort().join(",");

describe("app i18n dictionaries", () => {
  test("English and Traditional Chinese dictionaries share every key", () => {
    expect(Object.keys(dictionaries.en).sort()).toEqual(Object.keys(dictionaries.zh).sort());
    expect(Object.keys(dictionaries.en).length).toBeGreaterThan(1000);
  });

  test("translations are non-empty, keep placeholders and contain no Thai", () => {
    for (const lang of ["en", "zh"] as const) {
      for (const [key, value] of Object.entries(dictionaries[lang])) {
        expect(value.trim().length).toBeGreaterThan(0);
        expect(placeholders(value)).toBe(placeholders(key));
        expect(/[\u0E00-\u0E7F]/.test(value)).toBe(false);
      }
    }
  });

  test("source keys are Thai except language-neutral/proper names", () => {
    const allowed = new Set(["{{current}} / {{total}}", "LINE Emoji", "OpenChat"]);
    const nonThai = Object.keys(dictionaries.en).filter((key) => !/[\u0E00-\u0E7F]/.test(key) && !allowed.has(key));
    expect(nonThai).toEqual([]);
  });

  test("every literal translator key in src exists in both dictionaries", () => {
    const files = execSync("find src -name '*.tsx' -o -name '*.ts'", { encoding: "utf8" })
      .trim().split("\n").filter((file) => file !== "src/lib/i18n.tsx");
    const transNames = new Set(["t", "td", "tr", "translateText", "translateDisplayText"]);
    const calleeName = (expr: ts.Expression) =>
      ts.isIdentifier(expr) ? expr.text : ts.isPropertyAccessExpression(expr) ? expr.name.text : "";
    const missing: string[] = [];
    const checkKey = (key: string, where: string) => {
      if (!(key in dictionaries.en) || !(key in dictionaries.zh)) missing.push(where + ": " + key);
    };
    for (const file of files) {
      const source = readFileSync(file, "utf8");
      const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
      const visit = (node: ts.Node) => {
        if (ts.isCallExpression(node) && transNames.has(calleeName(node.expression))) {
          const arg = node.arguments[0];
          const collect = (value: ts.Node | undefined) => {
            if (!value) return;
            if (ts.isStringLiteralLike(value)) {
              checkKey(value.text, file + ":" + (sf.getLineAndCharacterOfPosition(value.getStart(sf)).line + 1));
            } else if (ts.isConditionalExpression(value)) {
              collect(value.whenTrue);
              collect(value.whenFalse);
            } else if (ts.isBinaryExpression(value) && [ts.SyntaxKind.QuestionQuestionToken, ts.SyntaxKind.BarBarToken].includes(value.operatorToken.kind)) {
              collect(value.left);
              collect(value.right);
            } else if (ts.isParenthesizedExpression(value) || ts.isAsExpression(value) || ts.isNonNullExpression(value)) {
              collect(value.expression);
            }
          };
          collect(arg);
        }
        ts.forEachChild(node, visit);
      };
      visit(sf);
    }
    expect(missing).toEqual([]);
  });

  test("Thai is the source language for restored component keys", () => {
    expect(translateText("th", "อัลบั้ม LINE")).toBe("อัลบั้ม LINE");
    expect(translateText("en", "อัลบั้ม LINE")).toBe("LINE albums");
    expect(translateText("zh-TW", "อัลบั้ม LINE")).toBe("LINE 相簿");
    expect(translateText("th", "ปิดหน้าดูรูปภาพ")).toBe("ปิดหน้าดูรูปภาพ");
    expect(translateText("en", "ปิดหน้าดูรูปภาพ")).toBe("Close image viewer");
    expect(translateText("zh-TW", "เปิด {{content}}", { content: "Foo" })).toBe("開啟 Foo");
  });

  test("translates dynamic display text from engine events and cooldowns", () => {
    expect(translateDisplayText("en", "LINE ปิดกั้นคำขอชั่วคราว (ใช้บ่อยเกินไป) รออีกประมาณ 4 นาทีแล้วลองใหม่"))
      .toBe("LINE temporarily blocked requests (too many). Wait about 4 minute(s) and try again.");
    expect(translateDisplayText("en", "นัท เพิ่ม มาย เข้ากลุ่ม")).toBe("นัท added มาย to the group");
    expect(translateDisplayText("en", "คุณ ออกจากกลุ่ม")).toBe("You left the group");
    expect(translateDisplayText("en", "คุณ ลบ มาย ออกจากกลุ่ม")).toBe("You removed มาย from the group");
    expect(translateDisplayText("zh-TW", "นัท เปลี่ยนชื่อกลุ่มเป็น “ทีม”")).toBe("นัท 將群組改名為「ทีม」");
    expect(translateDisplayText("en", "กิจกรรมในแชต: นัท · มาย")).toBe("Chat activity: นัท · มาย");
  });
});
