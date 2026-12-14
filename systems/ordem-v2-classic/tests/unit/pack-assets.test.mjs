import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const system = fileURLToPath(new URL("../../", import.meta.url));
function* files(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* files(p);
    else if (entry.name.endsWith(".json")) yield p;
  }
}

test("imagens e recursos próprios dos compêndios usam o sistema atual e existem", () => {
  const failures = [];
  for (const file of files(path.join(system, "packs", "_source"))) {
    const source = readFileSync(file, "utf8");
    if (source.includes("systems/ordemparanormal/")) failures.push(`${file}: caminho do sistema antigo`);
    for (const [url] of source.matchAll(/systems\/ordem-v2-classic\/[^"'\\\s<>]+/g)) {
      const relative = decodeURIComponent(url.slice("systems/ordem-v2-classic/".length).split(/[?#]/)[0]);
      const target = path.resolve(system, relative);
      if (!target.startsWith(`${path.resolve(system)}${path.sep}`) || !existsSync(target) || !statSync(target).isFile()) failures.push(`${file}: ${url}`);
    }
  }
  assert.deepEqual(failures, []);
});
