import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// server.js starts listening as soon as it is imported, so these checks read
// its source instead (KNAR-303). The behavior itself, a JSON 404 for
// /api/demo-render, is checked against a running server; see TASKS.md.

const source = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "server.js"), "utf8");

const imports = [...source.matchAll(/(?:from|import)\s*\(?\s*["']([^"']+)["']/g)].map((match) => match[1]!);

describe("server entry point", () => {
  it("does not load the FFmpeg spike", () => {
    expect(imports.length).toBeGreaterThan(5);
    for (const specifier of imports) {
      expect(specifier, `server.js imports ${specifier}`).not.toMatch(/ffmpeg-practice/);
    }
  });

  it("no longer defines the demo render route", () => {
    expect(source).not.toMatch(/demo-render["'`]/);
    expect(source).not.toMatch(/renderMinimalDemo/);
  });

  it("answers unmatched requests with the JSON not-found handler, after every route", () => {
    const notFound = source.lastIndexOf("app.use(jsonNotFound)");
    expect(notFound).toBeGreaterThan(-1);
    const lastRoute = Math.max(
      ...["app.get(", "app.post(", "app.put(", "app.delete(", 'app.use("/'].map((call) => source.lastIndexOf(call)),
    );
    expect(notFound).toBeGreaterThan(lastRoute);
    expect(notFound).toBeLessThan(source.indexOf("app.listen("));
  });
});
