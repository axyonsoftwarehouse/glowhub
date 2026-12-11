import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { checkFile, isPathUnder, main } from "./check-doc-paths.mjs";

function tempRoot() {
  return mkdtempSync(join(tmpdir(), "docpaths-"));
}

describe("check-doc-paths", () => {
  it("ignora caminho dentro de node_modules", () => {
    const root = tempRoot();
    expect(
      isPathUnder(root, "AGENTS.md", "node_modules/next/dist/docs/"),
    ).toBe(false);
  });

  it("acusa caminho do repositório que não existe", () => {
    const root = tempRoot();
    writeFileSync(join(root, "AGENTS.md"), "veja `src/sumiu.ts`\n");
    expect(checkFile(root, "AGENTS.md").missing).toEqual([
      { path: "src/sumiu.ts", line: 1 },
    ]);
  });

  it("deixa passar caminho que existe", () => {
    const root = tempRoot();
    writeFileSync(join(root, "AGENTS.md"), "veja `AGENTS.md`\n");
    expect(checkFile(root, "AGENTS.md").missing).toEqual([]);
  });

  it("falha o comando quando há caminho morto", () => {
    const root = tempRoot();
    writeFileSync(join(root, "AGENTS.md"), "veja `docs/morto.md`\n");
    expect(main(["--root", root, "--quiet"])).toBe(1);
  });
});
