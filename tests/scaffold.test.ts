import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");

describe("HTML entry point", () => {
  it("provides a labelled root container for the game canvas", () => {
    expect(html).toMatch(/<main\b[^>]*\bid="app"[^>]*\baria-label="[^"]+"/);
  });

  it("loads the local TypeScript entry module", () => {
    expect(html).toContain('src="/src/main.ts"');
  });

  it("makes no external requests", () => {
    expect(html).not.toMatch(/(?:src|href)="https?:\/\//);
  });
});
