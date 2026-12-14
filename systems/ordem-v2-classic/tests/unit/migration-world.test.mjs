import { test } from "node:test";
import assert from "node:assert/strict";
import { migrateWorld } from "../../module/migrations.mjs";

test("migração aguarda dados do ator e só registra conclusão após sucesso", async () => {
  let saved = 0, update;
  const actor = { name: "Agente", uuid: "Actor.a", _stats: { systemVersion: "6.0.0" }, items: [],
    toObject: () => ({ system: { class: "Combatente", skills: {} }, _stats: { systemVersion: "6.0.0" } }),
    update: async (data) => { update = data; } };
  const actors = [actor]; actors.invalidDocumentIds = new Set();
  globalThis.foundry = { utils: { isNewerVersion: () => true, isEmpty: (v) => Object.keys(v).length === 0 } };
  globalThis.game = { system: { version: "2.1.0" }, actors, items: [], scenes: [], settings: { set: async () => { saved++; } } };
  globalThis.ui = { notifications: { info() {}, error() {} } };
  await migrateWorld();
  assert.equal(update["system.class"], "fighter");
  assert.equal(saved, 1);
  actor.update = async () => { throw new Error("falha simulada"); };
  const oldError = console.error; console.error = () => {};
  try { await migrateWorld(); } finally { console.error = oldError; }
  assert.equal(saved, 1, "não registra migração completa após falha");
});
