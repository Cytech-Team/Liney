import { describe, expect, test } from "bun:test";
import { collectDroppedFiles, hasFileDrag } from "../src/lib/drop";

const file = (name: string) => ({ name }) as File;
const item = (f: File | null, isDirectory = false) => ({ kind: "file", getAsFile: () => f, webkitGetAsEntry: () => ({ isDirectory }) });

describe("drag and drop helpers", () => {
  test("detects file drags only", () => {
    expect(hasFileDrag({ types: ["Files"] } as any)).toBe(true);
    expect(hasFileDrag({ types: ["text/plain"] } as any)).toBe(false);
    expect(hasFileDrag(null)).toBe(false);
  });
  test("keeps drop order and separates directories", () => {
    const result = collectDroppedFiles({ items: [item(file("a.png")), item(file("docs"), true), item(file("b.pdf"))], files: [] } as any);
    expect(result.files.map((f) => f.name)).toEqual(["a.png", "b.pdf"]);
    expect(result.directories).toEqual(["docs"]);
  });
  test("falls back to files when items are unavailable", () => {
    const result = collectDroppedFiles({ items: [], files: [file("x.txt")] } as any);
    expect(result.files.map((f) => f.name)).toEqual(["x.txt"]);
  });
  test("handles a missing DataTransfer", () => {
    expect(collectDroppedFiles(null)).toEqual({ files: [], directories: [] });
  });
});
