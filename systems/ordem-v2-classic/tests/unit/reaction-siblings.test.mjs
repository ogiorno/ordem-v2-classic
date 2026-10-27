import { test } from "node:test";
import assert from "node:assert/strict";
import { pendingSiblingIds } from "../../module/helpers/reaction-helpers.mjs";

const pend = (id, defenderUuid, round, applied = null) => ({
	id,
	reactionPending: { defenderUuid, round },
	reactionApplied: applied,
});

test("Esquiva no 1º golpe: o 2º golpe pendente do mesmo defensor/rodada resolve sozinho", () => {
	const msgs = [pend("a1", "Actor.k", 1, { type: "dodge" }), pend("a2", "Actor.k", 1)];
	assert.deepEqual(pendingSiblingIds(msgs, { defenderUuid: "Actor.k", round: 1, exceptId: "a1" }), ["a2"]);
});

test("não mexe em outro defensor, outra rodada, a própria mensagem nem em quem já reagiu", () => {
	const msgs = [
		pend("a1", "Actor.k", 1),
		pend("b1", "Actor.outro", 1),
		pend("c1", "Actor.k", 2),
		pend("d1", "Actor.k", 1, { type: "skip" }),
		{ id: "e1" },
	];
	assert.deepEqual(pendingSiblingIds(msgs, { defenderUuid: "Actor.k", round: 1, exceptId: "a1" }), []);
});

test("sem combate (rodada 0/ausente) também casa", () => {
	const msgs = [pend("a1", "Actor.k", undefined), pend("a2", "Actor.k", 0)];
	assert.deepEqual(pendingSiblingIds(msgs, { defenderUuid: "Actor.k", round: 0, exceptId: "x" }), ["a1", "a2"]);
	assert.deepEqual(pendingSiblingIds(null, { defenderUuid: "Actor.k", round: 0, exceptId: "x" }), []);
});
