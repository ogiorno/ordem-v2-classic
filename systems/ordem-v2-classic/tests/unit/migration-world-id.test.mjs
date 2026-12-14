import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../../../", import.meta.url));
const { ClassicLevel } = createRequire(import.meta.url)("classic-level");

test("migração converte o id e imagens antigas existentes, preservando recursos sem equivalente", async () => {
  const world = await mkdtemp(path.join(os.tmpdir(), "ordem-migration-test-"));
  const dbPath = path.join(world, "data", "actors");
  try {
    await mkdir(dbPath, { recursive: true });
    await writeFile(path.join(world, "world.json"), JSON.stringify({ id: "unit-migration-test", system: "ordem_v2_classic" }));
    const original = { flags: { ordem_v2_classic: { enabled: true } }, img: "systems/ordemparanormal/media/icons/armament/pistola.svg", unknown: "systems/ordemparanormal/inexistente-personalizado.png" };
    let db = new ClassicLevel(dbPath, { keyEncoding: "utf8", valueEncoding: "utf8" });
    await db.put("actor", JSON.stringify(original)); await db.close();
    const script = path.join(root, "scripts", "migrar-mundo-id.mjs");
    execFileSync(process.execPath, [script, world], { cwd: root });
    assert.equal(JSON.parse(await readFile(path.join(world, "world.json"), "utf8")).system, "ordem_v2_classic");
    execFileSync(process.execPath, [script, world, "--gravar"], { cwd: root });
    db = new ClassicLevel(dbPath, { keyEncoding: "utf8", valueEncoding: "utf8" });
    const migrated = JSON.parse(await db.get("actor")); await db.close();
    assert.equal(migrated.img, "systems/ordem-v2-classic/media/icons/armament/pistola.svg");
    assert.equal(migrated.unknown, original.unknown);
    assert.equal(migrated.flags["ordem-v2-classic"].enabled, true);
    assert.equal(JSON.parse(await readFile(path.join(world, "world.json"), "utf8")).system, "ordem-v2-classic");
    execFileSync(process.execPath, [script, world, "--gravar"], { cwd: root });
  } finally { await rm(world, { recursive: true, force: true }); }
});
