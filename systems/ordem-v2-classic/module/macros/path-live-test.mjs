// Teste ao vivo das trilhas (docs/spec-trilhas.md, seção 4): concessão por nível, escolha de trilha na tela de nível,
// cartão "Trilha recebida", variantes (Conduíte, Lâmina Paranormal), habilidade apagada à mão, trilha sem habilidades
// e troca de trilha. Cria fichas "ZZ trilha …" (sem donos) e apaga todas no fim; nada do mundo é alterado.
//
//   const t = await import("/systems/ordem-v2-classic/module/macros/path-live-test.mjs");
//   const r = await t.runPathTests();                 // tudo
//   const r = await t.runPathTests({ only: ["variantes"] });   // um grupo: concessao, escolha, cartao, variantes, revogada, sem-habilidades, troca
//
// Roda como Mestre sem jogador dono conectado (é a regra que faz as telas aparecerem para o Mestre).

import { normalizeName } from "../helpers/level-progression-rules.mjs";
import { displayAbilityName } from "../helpers/path-rules.mjs";

const SYSTEM = "ordem-v2-classic";
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const NO_CARD = { opNoCard: true };

const closeScreens = () => {
	game.system.paths?.close?.();
	game.system.levelUp?.close?.();
	document.querySelectorAll(".op-levelup-overlay").forEach((el) => el.remove());
};

async function waitFor(fn, timeout = 5000) {
	const start = Date.now();
	while (Date.now() - start < timeout) {
		const value = fn();
		if (value) return value;
		await pause(80);
	}
	return null;
}

const folderChain = (folder) => {
	const chain = [];
	for (let f = folder; f; f = f.folder) chain.unshift(f.name);
	return chain;
};

/** Trilhas do compêndio: classe (pasta), fonte e id. */
async function listPaths() {
	const pack = game.packs.get(`${SYSTEM}.paths`);
	const index = await pack.getIndex({ fields: ["folder", "type"] });
	return index
		.filter((e) => e.type === "path")
		.map((e) => {
			const chain = folderChain(pack.folders.get(e.folder)).map(normalizeName);
			return {
				id: e._id,
				name: e.name,
				source: chain[0],
				cls: chain.find((n) => ["combatente", "especialista", "ocultista", "sobrevivente"].includes(n)) ?? null,
			};
		});
}

const classDocs = {};
async function classDoc(className) {
	classDocs.all ??= await game.packs.get(`${SYSTEM}.classes`).getDocuments();
	return classDocs.all.find((c) => normalizeName(c.name) === className);
}
const pathDoc = (id) => game.packs.get(`${SYSTEM}.paths`).getDocument(id);

const made = [];
async function makeActor(label, className, level = 1) {
	const actor = await Actor.create({ name: `ZZ trilha ${label}`, type: "agent", ownership: { default: 0 } });
	made.push(actor.id);
	const survivor = className === "sobrevivente";
	if (level > 1) await actor.update({ [survivor ? "system.stage.value" : "system.nivel.value"]: level });
	await actor.createEmbeddedDocuments("Item", [(await classDoc(className)).toObject()], NO_CARD);
	await pause(300);
	closeScreens();
	return actor;
}

const setLevel = async (actor, level) => {
	const survivor = actor.system._isSurvivor;
	await actor.update({ [survivor ? "system.stage.value" : "system.nivel.value"]: level });
	await pause(1200);
	closeScreens();
};

/** Habilidades de trilha concedidas (nomes de exibição, ordenados). */
const granted = (actor) =>
	actor.items
		.filter((i) => i.type === "ability" && i.getFlag(SYSTEM, "granted")?.kind === "path")
		.map((i) => displayAbilityName(i.name))
		.sort();

const addPath = async (actor, id, options = NO_CARD) => {
	const doc = await pathDoc(id);
	const [item] = await actor.createEmbeddedDocuments("Item", [doc.toObject()], options);
	return item;
};

const MILESTONES = [2, 8, 13, 20];

export async function runPathTests({ only } = {}) {
	const results = [];
	const check = (test, ok, detail = "") => results.push({ test, ok: Boolean(ok), detail: ok ? "" : String(detail) });
	const errors = [];
	const onError = (event) => errors.push(event.message);
	window.addEventListener("error", onError);
	const want = (group) => !only || only.includes(group);
	const paths = await listPaths();
	const real = paths.filter((p) => p.source !== "arquivossecretos" && p.cls);
	const arquivos = paths.filter((p) => p.source === "arquivossecretos");
	// Trilha geral (Performático, sem classe) vale para as três classes de agente: testa em cada uma.
	const arquivosTargets = arquivos.flatMap((p) => (p.cls ? [p] : ["combatente", "especialista", "ocultista"].map((cls) => ({ ...p, cls, name: p.name, label: `${p.name} (${cls})` }))));

	try {
		if (want("concessao")) {
			// 1. Todas as trilhas: criada em nível alto concede o que cabe; descer remove; subir devolve; sem duplicata.
			for (const p of [...real, ...arquivosTargets]) {
				const survivor = p.cls === "sobrevivente";
				const stages = survivor ? [2, 4] : MILESTONES;
				const top = survivor ? 5 : 20;
				const mid = survivor ? 2 : 13;
				const actor = await makeActor(`${p.cls} ${p.name}`, p.cls, mid);
				await addPath(actor, p.id);
				await pause(1500);
				const expected = (level) => stages.filter((s) => s <= level).length;
				const g1 = granted(actor);
				check(`${p.label ?? p.name}: criada no nível ${mid} concede ${expected(mid)}`, g1.length === expected(mid), g1);
				check(`${p.name}: sem habilidade repetida`, new Set(g1).size === g1.length, g1);
				await setLevel(actor, survivor ? 1 : 2);
				const g2 = granted(actor);
				check(`${p.name}: descer remove o bloqueado (sobra ${expected(survivor ? 1 : 2)})`, g2.length === expected(survivor ? 1 : 2), g2);
				await setLevel(actor, top);
				const g3 = granted(actor);
				check(`${p.name}: subir ao topo concede ${stages.length}`, g3.length === stages.length && new Set(g3).size === g3.length, g3);
				await actor.delete();
				made.pop();
			}
		}

		if (want("escolha")) {
			// 2. Tela de nível sem trilha: botão "Escolher trilha", lista da classe, escolher cria a trilha e abre o cartão.
			for (const [cls, pick, level] of [["combatente", "Guerreiro", 2], ["especialista", "Técnico", 2], ["ocultista", "Intuitivo", 2], ["sobrevivente", "Durão", 2], ["especialista", "Granadeiro Blaster", 2], ["ocultista", "Maledictólogo", 2], ["combatente", "Performático", 2]]) {
				const actor = await makeActor(`escolha ${cls}`, cls, 1);
				await setLevel(actor, level - 1 || 1);
				const survivor = cls === "sobrevivente";
				await actor.update({ [survivor ? "system.stage.value" : "system.nivel.value"]: level });
				const screen = await waitFor(() => document.querySelector(".op-levelup-overlay:not(.op-path-overlay)"));
				check(`${cls}: tela de nível abre sem trilha`, screen);
				check(`${cls}: botão Escolher trilha na tela`, screen?.querySelector(".op-lu-path"));
				screen?.querySelector(".op-lu-path")?.click();
				const chooser = await waitFor(() => document.querySelector(".op-path-overlay .op-path-row"));
				check(`${cls}: seletor abriu`, chooser);
				const rows = [...document.querySelectorAll(".op-path-overlay .op-path-row")];
				const expectedRows = paths.filter((p) => p.cls === cls || (p.cls === null && cls !== "sobrevivente")).length;
				check(`${cls}: seletor lista ${expectedRows} trilhas da classe`, rows.length === expectedRows, rows.length);
				check(`${cls}: toda linha tem descrição curta`, rows.every((r) => r.querySelector("p")?.textContent.trim().length > 20 || /Maledictólogo/.test(r.textContent)), rows.map((r) => r.querySelector("b")?.textContent));
				const foreign = rows.filter((r) => paths.find((p) => p.id === r.dataset.pathId && p.cls && p.cls !== cls));
				check(`${cls}: nenhuma trilha de outra classe`, foreign.length === 0);
				const row = rows.find((r) => r.querySelector("a")?.textContent.trim() === pick);
				row?.querySelector(".op-path-pick")?.click();
				const card = await waitFor(() => document.querySelector(".op-path-overlay .op-lu-who"));
				check(`${cls}: escolher ${pick} abre o cartão Trilha recebida`, card);
				await pause(1500);
				check(`${cls}: trilha ${pick} entrou na ficha`, actor.itemTypes.path[0]?.name === pick, actor.itemTypes.path.map((p) => p.name));
				check(`${cls}: habilidade do nível ${level} concedida`, granted(actor).length === 1, granted(actor));
				closeScreens();
				await actor.delete();
				made.pop();
			}
		}

		if (want("cartao")) {
			// 3. Cartão "Trilha recebida" conforme o nível.
			const guerreiro = real.find((p) => p.name === "Guerreiro");
			for (const [level, expectCount, expectText] of [[13, 3, /op\.path\.next|Próxima/i], [20, 4, /completa|complete/i]]) {
				const actor = await makeActor(`cartao ${level}`, "combatente", level);
				await addPath(actor, guerreiro.id, {});
				const card = await waitFor(() => document.querySelector(".op-path-overlay .op-lu-ability"));
				const shown = document.querySelectorAll(".op-path-overlay .op-lu-ability").length;
				check(`cartão no nível ${level} lista ${expectCount} habilidades`, card && shown === expectCount, shown);
				check(`cartão no nível ${level} mostra ${level === 20 ? "trilha completa" : "a próxima"}`, expectText.test(document.querySelector(".op-path-overlay .op-path-next")?.textContent ?? ""), document.querySelector(".op-path-overlay")?.textContent.slice(0, 120));
				check(`cartão no nível ${level} sem prefixo NEX no nome`, ![...document.querySelectorAll(".op-path-overlay .op-lu-ability b")].some((b) => /nex\s*\d/i.test(b.textContent)));
				closeScreens();
				await actor.delete();
				made.pop();
			}
			const baixo = await makeActor("cartao 1", "combatente", 1);
			await addPath(baixo, guerreiro.id, {});
			await pause(1200);
			check("nível 1: trilha recebida não abre cartão (nada liberado)", !document.querySelector(".op-path-overlay"));
			await baixo.delete();
			made.pop();
			const sem = await makeActor("cartao sem opNoCard", "combatente", 13);
			await addPath(sem, guerreiro.id, NO_CARD);
			await pause(1200);
			check("opNoCard suprime o cartão", !document.querySelector(".op-path-overlay"));
			await sem.delete();
			made.pop();
		}

		if (want("variantes")) {
			// 4. Conduíte e Lâmina Paranormal: só a versão do livro; a variante é escolha do jogador, pelo botão.
			for (const [pathName, base, variant] of [["Conduíte", "Anular Ritual", "Mesclar Elemento - troca Anular Ritual"], ["Lâmina Paranormal", "Conjuração Marcial", "Conjuração Marcial - Variante"]]) {
				const p = real.find((x) => x.name === pathName);
				const actor = await makeActor(`variante ${pathName}`, "ocultista", 13);
				const item = await addPath(actor, p.id, {});
				await waitFor(() => document.querySelector(".op-path-overlay .op-lu-ability"));
				await pause(1200);
				let names = granted(actor);
				check(`${pathName}: nível 13 concede 3 (só a versão do livro)`, names.length === 3 && names.includes(base) && !names.includes(variant), names);
				const swap = document.querySelector(".op-path-overlay .op-path-swap");
				check(`${pathName}: cartão oferece a troca`, swap, document.querySelector(".op-path-overlay")?.textContent.slice(0, 100));
				swap?.click();
				await waitFor(() => granted(actor).includes(variant), 6000);
				await pause(800);
				names = granted(actor);
				check(`${pathName}: após trocar, tem a variante e não a do livro`, names.includes(variant) && !names.includes(base) && names.length === 3, names);
				await setLevel(actor, 20);
				names = granted(actor);
				check(`${pathName}: no nível 20 mantém a escolha (${names.length} habilidades)`, names.length === 4 && names.includes(variant) && !names.includes(base), names);
				check(`${pathName}: escolha guardada na trilha`, Object.values(actor.items.get(item.id).getFlag(SYSTEM, "variants") ?? {}).includes(variant));
				closeScreens();
				await actor.delete();
				made.pop();
			}
		}

		if (want("revogada")) {
			// 5. Habilidade apagada à mão não volta no nível seguinte; o Mestre reconcede.
			const guerreiro = real.find((p) => p.name === "Guerreiro");
			const actor = await makeActor("revogada", "combatente", 8);
			const item = await addPath(actor, guerreiro.id);
			await pause(1500);
			check("revogada: nível 8 concede 2", granted(actor).length === 2, granted(actor));
			const letal = actor.items.find((i) => i.type === "ability" && /Técnica Letal/.test(i.name));
			await letal.delete();
			await pause(800);
			check("revogada: nome guardado na trilha", (actor.items.get(item.id).getFlag(SYSTEM, "revoked") ?? []).includes("Técnica Letal"), actor.items.get(item.id).flags);
			await setLevel(actor, 13);
			const names = granted(actor);
			check("revogada: subir de nível não devolve a apagada", !names.includes("Técnica Letal") && names.includes("Força Opressora"), names);
			await game.system.paths.resetRevoked(actor);
			await pause(1000);
			check("revogada: botão do Mestre reconcede", granted(actor).includes("Técnica Letal"), granted(actor));
			closeScreens();
			await actor.delete();
			made.pop();
		}

		if (want("sem-habilidades")) {
			// 6. Trilha do Arquivos Secretos: agora tem habilidades (4 por trilha); trilha sem nenhuma cadastrada avisa e não cria nada.
			check("Arquivos Secretos tem as 4 trilhas no compêndio", arquivos.length >= 4, arquivos.map((p) => p.name));
			const maled = arquivos.find((p) => p.name === "Maledictólogo");
			const actor = await makeActor("arquivos nível 13", "ocultista", 13);
			await addPath(actor, maled.id, {});
			await waitFor(() => document.querySelector(".op-path-overlay .op-lu-ability"));
			check("Maledictólogo no nível 13: cartão lista 3 habilidades", document.querySelectorAll(".op-path-overlay .op-lu-ability").length === 3);
			check("Maledictólogo: nenhum aviso de trilha vazia", !document.querySelector(".op-path-overlay .op-path-warn"));
			closeScreens();
			await actor.delete();
			made.pop();
			const vazia = await makeActor("sem habilidades", "combatente", 8);
			await vazia.createEmbeddedDocuments("Item", [{ name: "ZZ Trilha Sem Habilidades", type: "path" }], {});
			const warn = await waitFor(() => document.querySelector(".op-path-overlay .op-path-warn"));
			check("trilha sem habilidades cadastradas: cartão avisa", warn, document.querySelector(".op-path-overlay")?.textContent.slice(0, 100));
			await pause(800);
			check("trilha sem habilidades cadastradas: nada é criado", granted(vazia).length === 0, granted(vazia));
			closeScreens();
			await vazia.delete();
			made.pop();
		}

		if (want("troca")) {
			// 7. Trocar de trilha: apagar a antiga leva as habilidades dela; a nova concede pelo nível.
			const guerreiro = real.find((p) => p.name === "Guerreiro");
			const aniq = real.find((p) => p.name === "Aniquilador");
			const actor = await makeActor("troca", "combatente", 13);
			const first = await addPath(actor, guerreiro.id);
			await pause(1500);
			check("troca: Guerreiro concede 3", granted(actor).length === 3, granted(actor));
			await first.delete();
			await pause(1200);
			check("troca: apagar a trilha leva as habilidades", granted(actor).length === 0, granted(actor));
			await addPath(actor, aniq.id);
			await pause(1500);
			const names = granted(actor);
			check("troca: Aniquilador concede 3 pelo nível", names.length === 3 && names.includes("A Favorita"), names);
			closeScreens();
			await actor.delete();
			made.pop();
		}
	} finally {
		window.removeEventListener("error", onError);
		for (const id of made) await game.actors.get(id)?.delete();
		closeScreens();
	}
	if (errors.length) check("sem erros de JavaScript", false, [...new Set(errors)].join(" ; "));
	const failed = results.filter((r) => !r.ok);
	return { total: results.length, failed: failed.length, failures: failed, leftover: game.actors.filter((a) => a.name.startsWith("ZZ trilha")).length };
}
