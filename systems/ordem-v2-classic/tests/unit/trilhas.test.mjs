// Rodar: npm test. Regras puras das trilhas (docs/spec-trilhas.md) conferidas contra os compêndios reais.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
	EXCLUSIVE_GROUPS,
	actorClassKey,
	displayAbilityName,
	excludedVariants,
	isRevoked,
	needsPathChoice,
	nextAbility,
	pathClassKey,
	pathsForClass,
	prerequisiteOf,
	taglineOf,
	variantOf,
} from "../../module/helpers/path-rules.mjs";
import { abilityUnlockLevel, normalizeName } from "../../module/helpers/level-progression-rules.mjs";

const SRC = path.resolve(import.meta.dirname, "../../packs/_source");
const readJson = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const walk = (dir) =>
	fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
		const full = path.join(dir, e.name);
		return e.isDirectory() ? walk(full) : full.endsWith(".json") ? [full] : [];
	});
const docs = (pack) => walk(path.join(SRC, pack)).filter((f) => !f.endsWith("_folder.json")).map(readJson);
const folders = (pack) => new Map(walk(path.join(SRC, pack)).filter((f) => f.endsWith("_folder.json")).map(readJson).map((j) => [j._id, j]));

const chainOf = (map, id) => {
	const chain = [];
	for (let f = map.get(id); f; f = map.get(f.folder)) chain.unshift(f.name);
	return chain;
};

const allPaths = docs("paths").filter((d) => d.type === "path");
const pathFolders = folders("paths");
const isArquivosSecretos = (p) => chainOf(pathFolders, p.folder)[0] === "Arquivos Secretos";
const realPaths = allPaths.filter((p) => !isArquivosSecretos(p));
const arquivosPaths = allPaths.filter(isArquivosSecretos);

describe("taglineOf / prerequisiteOf", () => {
	it("corta no pré-requisito e na primeira habilidade", () => {
		const html = "<p>Você é um tanque.</p><p>NEX 10% - Casca Grossa. Texto.</p>";
		assert.equal(taglineOf(html), "Você é um tanque.");
		assert.equal(taglineOf("<p>Poucas pessoas leem.</p><p>Estágio 2 - Algo</p>"), "Poucas pessoas leem.");
		assert.equal(taglineOf("<p>Vocação. Especial : para escolher, treine Medicina.</p><p>NEX 10% - X</p>"), "Vocação.");
		assert.equal(prerequisiteOf("<p>Vocação. Especial : para escolher, treine Medicina.</p><p>NEX 10% - X</p>"), "para escolher, treine Medicina.");
		assert.equal(prerequisiteOf("<p>Sem pré-requisito. NEX 10% - X</p>"), "");
	});
	it("texto sem habilidades fica inteiro; texto longo é cortado em palavra com reticências", () => {
		assert.equal(taglineOf("<p>Só a vocação.</p>"), "Só a vocação.");
		const long = taglineOf(`<p>${"palavra ".repeat(80)}</p>`);
		assert.ok(long.length <= 260 && long.endsWith("…"));
		assert.equal(taglineOf(""), "");
		assert.equal(taglineOf(undefined), "");
	});
	it("as 29 trilhas do Livro e do Sobrevivendo ao Horror têm descrição curta, sem texto de habilidade", () => {
		assert.ok(realPaths.length >= 29, `trilhas: ${realPaths.length}`);
		for (const p of realPaths) {
			const tagline = taglineOf(p.system.description);
			assert.ok(tagline.length >= 40, `${p.name}: descrição curta vazia`);
			assert.ok(tagline.length <= 260, `${p.name}: descrição curta longa`);
			assert.ok(!/NEX\s*\d+\s*%/i.test(tagline), `${p.name}: tem habilidade na descrição curta`);
		}
	});
	it("Médico de Campo expõe o pré-requisito", () => {
		const medico = realPaths.find((p) => p.name === "Médico de Campo");
		assert.match(prerequisiteOf(medico.system.description), /treinad|perícia/i);
		assert.doesNotMatch(taglineOf(medico.system.description), /Especial/);
	});
});

describe("displayAbilityName", () => {
	it("tira o prefixo de NEX e de Estágio", () => {
		assert.equal(displayAbilityName("NEX 40% - Revidar"), "Revidar");
		assert.equal(displayAbilityName("Estágio 2 - Durão"), "Durão");
		assert.equal(displayAbilityName("NEX 65% - Mesclar Elemento - troca Anular Ritual"), "Mesclar Elemento - troca Anular Ritual");
		assert.equal(displayAbilityName("Aumento de Atributo"), "Aumento de Atributo");
	});
	it("todas as habilidades de trilha dos compêndios ficam com nome limpo", () => {
		for (const pack of ["pathFighter", "pathSpecialist", "pathOccultist"]) {
			for (const a of docs(pack).filter((d) => d.type === "ability")) {
				assert.ok(abilityUnlockLevel(a.name) !== null, `${a.name}: sem nível`);
				const shown = displayAbilityName(a.name);
				assert.ok(shown.length > 2 && !/^nex/i.test(shown), `${a.name} → "${shown}"`);
			}
		}
	});
});

describe("classe das trilhas", () => {
	it("pathClassKey lê a pasta de classe, em qualquer fonte", () => {
		assert.equal(pathClassKey(["Livro de Regras", "Combatente"]), "combatente");
		assert.equal(pathClassKey(["Sobrevivendo ao Horror", "Sobrevivente"]), "sobrevivente");
		assert.equal(pathClassKey(["Arquivos Secretos"]), null);
		assert.equal(pathClassKey([]), null);
	});
	it("todas as trilhas do Livro e do Sobrevivendo ao Horror têm classe; só as soltas de Arquivos Secretos não", () => {
		const f = folders("paths");
		const semClasse = allPaths.filter((p) => pathClassKey(chainOf(f, p.folder)) === null).map((p) => p.name);
		const arquivos = allPaths.filter((p) => chainOf(f, p.folder)[0] === "Arquivos Secretos").map((p) => p.name);
		for (const name of semClasse) assert.ok(arquivos.includes(name), `${name} sem classe e fora de Arquivos Secretos`);
	});
	it("actorClassKey", () => {
		assert.equal(actorClassKey("Combatente"), "combatente");
		assert.equal(actorClassKey("Ocultista", true), "sobrevivente");
		assert.equal(actorClassKey("Sobrevivente"), null);
		assert.equal(actorClassKey(""), null);
	});
	it("pathsForClass: só da classe; trilha geral vale para as três, não para o Sobrevivente", () => {
		const list = [
			{ name: "Guerreiro", classKey: "combatente" },
			{ name: "Técnico", classKey: "especialista" },
			{ name: "Durão", classKey: "sobrevivente" },
			{ name: "Performático", classKey: null },
			{ name: "Aniquilador", classKey: "combatente" },
		];
		assert.deepEqual(pathsForClass(list, "combatente").map((p) => p.name), ["Aniquilador", "Guerreiro", "Performático"]);
		assert.deepEqual(pathsForClass(list, "especialista").map((p) => p.name), ["Performático", "Técnico"]);
		assert.deepEqual(pathsForClass(list, "sobrevivente").map((p) => p.name), ["Durão"]);
		assert.deepEqual(pathsForClass(list, null), []);
	});
	it("Monstruoso aparece como 4 opções de Combatente nos compêndios", () => {
		const f = folders("paths");
		const list = allPaths.map((p) => ({ name: p.name, classKey: pathClassKey(chainOf(f, p.folder)) }));
		assert.equal(pathsForClass(list, "combatente").filter((p) => p.name.startsWith("Monstruoso")).length, 4);
	});
});

describe("needsPathChoice", () => {
	it("nível 1 não; nível 2 sem trilha sim; com trilha não; classe desconhecida não", () => {
		assert.equal(needsPathChoice({ level: 1, hasPath: false, classKey: "combatente" }), false);
		assert.equal(needsPathChoice({ level: 2, hasPath: false, classKey: "combatente" }), true);
		assert.equal(needsPathChoice({ level: 9, hasPath: true, classKey: "combatente" }), false);
		assert.equal(needsPathChoice({ level: 5, hasPath: false, classKey: null }), false);
		assert.equal(needsPathChoice({ level: 2, hasPath: false, classKey: "sobrevivente" }), true);
	});
});

describe("variantes de habilidade (Conduíte e Lâmina Paranormal)", () => {
	const names = () => docs("pathOccultist").filter((d) => d.type === "ability").map((d) => d.name);
	it("os nomes dos grupos existem nos compêndios", () => {
		for (const group of EXCLUSIVE_GROUPS) {
			for (const n of group.names) {
				assert.ok(names().some((x) => normalizeName(displayAbilityName(x)) === normalizeName(n)), `${n} não está nos compêndios`);
			}
		}
	});
	it("sem escolha fica a versão do livro; com escolha, a variante", () => {
		const conduite = ["NEX 65% - Anular Ritual", "NEX 65% - Mesclar Elemento - troca Anular Ritual", "NEX 10% - Ampliar Ritual"];
		assert.deepEqual([...excludedVariants(conduite)], ["NEX 65% - Mesclar Elemento - troca Anular Ritual"]);
		assert.deepEqual([...excludedVariants(conduite, { "anular-ritual": "Mesclar Elemento - troca Anular Ritual" })], ["NEX 65% - Anular Ritual"]);
		const lamina = ["NEX 65% - Conjuração Marcial", "NEX 65% - Conjuração Marcial - Variante"];
		assert.deepEqual([...excludedVariants(lamina)], ["NEX 65% - Conjuração Marcial - Variante"]);
		assert.deepEqual([...excludedVariants(["NEX 10% - Técnica Letal"])], []);
	});
	it("variantOf aponta a outra versão", () => {
		assert.deepEqual(variantOf("NEX 65% - Anular Ritual"), { group: "anular-ritual", name: "Mesclar Elemento - troca Anular Ritual", isDefault: true });
		assert.equal(variantOf("NEX 65% - Conjuração Marcial - Variante").isDefault, false);
		assert.equal(variantOf("NEX 40% - Revidar"), null);
	});
});

describe("habilidades dispensadas e próxima habilidade", () => {
	it("isRevoked ignora prefixo, acento e caixa", () => {
		assert.equal(isRevoked("NEX 40% - Revidar", ["revidar"]), true);
		assert.equal(isRevoked("NEX 40% - Revidar", ["NEX 10% - Técnica Letal"]), false);
		assert.equal(isRevoked("NEX 40% - Revidar", []), false);
	});
	it("nextAbility", () => {
		const entries = [{ name: "a", level: 2 }, { name: "b", level: 8 }, { name: "c", level: 13 }, { name: "d", level: 20 }];
		assert.equal(nextAbility(entries, 1).name, "a");
		assert.equal(nextAbility(entries, 8).name, "c");
		assert.equal(nextAbility(entries, 20), null);
	});
});

describe("textos das telas de trilha", () => {
	const read = (rel) => fs.readFileSync(path.resolve(import.meta.dirname, "../..", rel), "utf8");
	const used = new Set();
	for (const file of ["module/helpers/path-screens.mjs", "module/helpers/level-up-screen.mjs"]) {
		for (const m of read(file).matchAll(/"(op\.path\.[A-Za-z.]+)"/g)) used.add(m[1]);
	}
	it("toda chave op.path.* usada existe em pt-BR e em en", () => {
		assert.ok(used.size >= 15, `chaves encontradas: ${used.size}`);
		for (const lang of ["pt-BR", "en"]) {
			const json = JSON.parse(read(`lang/${lang}.json`));
			for (const key of used) assert.ok(typeof json[key] === "string" && json[key].length, `${lang}: falta ${key}`);
		}
	});
});

describe("HTML do seletor e do cartão Trilha recebida", async () => {
	globalThis.foundry = { utils: { escapeHTML: (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`) } };
	globalThis.game = {
		i18n: {
			localize: (k) => k,
			format: (k, d) => `${k}${JSON.stringify(d)}`,
		},
	};
	const { buildPathChooserHTML, buildPathReceivedHTML } = await import("../../module/helpers/path-screens.mjs");
	const base = { actorName: "Ana <b>", pathName: "Guerreiro", img: "x.webp", tagline: "Você treinou.", progress: 8, survivor: false, next: null, hasAbilities: true };
	const ability = { displayName: "Revidar", level: 8, img: "a.webp", uuid: "Compendium.x.y", summary: "texto", variant: null, pathId: "p1" };

	it("seletor lista as trilhas, escapa HTML e avisa de pré-requisito e de trilha sem habilidades", () => {
		const html = buildPathChooserHTML({
			actorName: "Ana <b>",
			paths: [
				{ id: "1", name: "Médico de Campo", source: "Livro de Regras", img: "m.webp", uuid: "u1", tagline: "Primeiros socorros.", prerequisite: "treine Medicina.", abilities: ["Paramédico", "Resgate"] },
				{ id: "2", name: "Performático", source: "Arquivos Secretos", img: "p.webp", uuid: "u2", tagline: "", prerequisite: "", abilities: [] },
			],
		});
		assert.equal((html.match(/class="op-path-pick"/g) ?? []).length, 2);
		assert.match(html, /Paramédico · Resgate/);
		assert.match(html, /op-path-prereq/);
		assert.match(html, /op\.path\.noAbilities/);
		assert.doesNotMatch(html, /Ana <b>/);
	});
	it("seletor vazio mostra a mensagem de classe sem trilhas", () => {
		assert.match(buildPathChooserHTML({ actorName: "A", paths: [] }), /op\.path\.noneForClass/);
	});
	it("cartão lista o que foi liberado e a próxima habilidade", () => {
		const html = buildPathReceivedHTML({ ...base, granted: [ability], next: { name: "Força Opressora", level: 13 } });
		assert.match(html, /Revidar/);
		assert.match(html, /op\.path\.next/);
		assert.match(html, /Força Opressora/);
		assert.doesNotMatch(html, /Ana <b>/);
	});
	it("cartão de trilha completa, de nível sem habilidade e de trilha sem habilidades cadastradas", () => {
		assert.match(buildPathReceivedHTML({ ...base, granted: [ability] }), /op\.path\.complete/);
		assert.match(buildPathReceivedHTML({ ...base, granted: [], next: { name: "A", level: 2 }, progress: 1 }), /op\.path\.nothingYet/);
		const none = buildPathReceivedHTML({ ...base, granted: [], hasAbilities: false });
		assert.match(none, /op\.path\.noAbilitiesLong/);
		assert.doesNotMatch(none, /op\.path\.next|op\.path\.complete/);
	});
	it("Sobrevivente usa Estágio e a variante vira botão de troca", () => {
		const swap = { ...ability, variant: { group: "anular-ritual", name: "Mesclar Elemento - troca Anular Ritual", isDefault: true } };
		const html = buildPathReceivedHTML({ ...base, survivor: true, granted: [swap] });
		assert.match(html, /op\.path\.stage/);
		assert.match(html, /op-path-swap/);
		assert.match(html, /Mesclar Elemento/);
	});
});

describe("trilhas do Arquivos Secretos", async () => {
	const { TRAILS, abilityName } = await import("../../../../tools/arquivos-secretos/content.mjs");
	const { htmlToBookText } = await import("../../../../tools/sah/lib.mjs");
	const abilityPacks = ["pathFighter", "pathSpecialist", "pathOccultist"];
	const abilityDocs = abilityPacks.flatMap((pack) => {
		const f = folders(pack);
		return docs(pack).filter((d) => d.type === "ability").map((d) => ({ ...d, chain: chainOf(f, d.folder), pack }));
	});

	it("são 4 trilhas no compêndio: Granadeiro Blaster, Criptologista do Oculto, Maledictólogo e Performático", () => {
		assert.deepEqual(arquivosPaths.map((p) => p.name).sort(), ["Criptologista do Oculto", "Granadeiro Blaster", "Maledictólogo", "Performático"]);
		assert.deepEqual(TRAILS.map((t) => t.name).sort(), arquivosPaths.map((p) => p.name).sort());
	});
	for (const trail of TRAILS) {
		it(`${trail.name}: 4 habilidades (NEX 10/40/65/99) na pasta com o nome da trilha, com o texto transcrito`, () => {
			const mine = abilityDocs.filter((d) => normalizeName(d.chain.at(-1)) === normalizeName(trail.name));
			assert.equal(mine.length, 4, `${trail.name}: ${mine.length} habilidades`);
			assert.ok(mine.every((d) => d.pack === trail.pack), "habilidades no compêndio errado");
			assert.deepEqual(mine.map((d) => abilityUnlockLevel(d.name)).sort((a, b) => a - b), [2, 8, 13, 20]);
			for (const a of trail.abilities) {
				const doc = mine.find((d) => d.name === abilityName(a));
				assert.ok(doc, `${abilityName(a)} ausente`);
				assert.equal(doc.system.abilityType, "path");
				assert.equal(doc.system.preRequisite, `Trilha: ${trail.name}`);
				assert.equal(htmlToBookText(doc.system.description).trim().replace(/\s+/g, " "), a.text.replace(/\s+/g, " "), `${a.name}: texto difere da transcrição`);
			}
		});
		it(`${trail.name}: o item da trilha não diz mais "veja o livro" e tem as 4 habilidades na descrição`, () => {
			const item = arquivosPaths.find((p) => p.name === trail.name);
			const text = htmlToBookText(item.system.description);
			assert.doesNotMatch(text, /Você pode encontrar esse conteúdo/);
			for (const a of trail.abilities) assert.ok(text.includes(`NEX ${a.nex}% - ${a.name}.`), `${a.name} fora da descrição`);
		});
	}
	it("a transcrição tem o conteúdo-chave conferido na página (números, custos e nomes)", () => {
		const get = (trail, nex) => TRAILS.find((t) => t.name === trail).abilities.find((a) => a.nex === nex).text;
		assert.match(get("Granadeiro Blaster", 40), /2 PE, mais 2 PE por categoria/);
		assert.match(get("Granadeiro Blaster", 65), /\+6m/);
		assert.match(get("Granadeiro Blaster", 99), /4 PE/);
		assert.match(get("Criptologista do Oculto", 40), /DT 10 \+ custo em PE do ritual/);
		assert.match(get("Criptologista do Oculto", 99), /DT aumenta em \+5/);
		assert.match(get("Maledictólogo", 40), /2d4\+2 SAN/);
		assert.match(get("Maledictólogo", 65), /2d8\+2 SAN[^]*1d8\+1 SAN/);
		assert.match(get("Maledictólogo", 99), /três categorias efetivas a menos/);
		assert.match(get("Performático", 10), /\+2 em NEX 40%, para \+3 em NEX 65% e \+4 em NEX 99%/);
		assert.match(get("Performático", 65), /limite de \+5d6/);
		assert.match(get("Performático", 99), /\+5 na Defesa[^]*\+10 na Defesa/);
	});
	it("Performático é trilha geral: sem classe, vale para as três classes e não para o Sobrevivente", () => {
		const perf = arquivosPaths.find((p) => p.name === "Performático");
		assert.equal(pathClassKey(chainOf(pathFolders, perf.folder)), null);
		const list = allPaths.map((p) => ({ name: p.name, classKey: pathClassKey(chainOf(pathFolders, p.folder)) }));
		for (const cls of ["combatente", "especialista", "ocultista"]) assert.ok(pathsForClass(list, cls).some((p) => p.name === "Performático"), cls);
		assert.ok(!pathsForClass(list, "sobrevivente").some((p) => p.name === "Performático"));
		assert.match(htmlToBookText(perf.system.description), /Regra opcional: Trilha Geral\./);
	});
	it("Granadeiro é de Especialista; Criptologista e Maledictólogo de Ocultista; cada um só na sua classe", () => {
		const list = allPaths.map((p) => ({ name: p.name, classKey: pathClassKey(chainOf(pathFolders, p.folder)) }));
		const names = (cls) => pathsForClass(list, cls).map((p) => p.name);
		assert.ok(names("especialista").includes("Granadeiro Blaster") && !names("combatente").includes("Granadeiro Blaster"));
		for (const n of ["Criptologista do Oculto", "Maledictólogo"]) assert.ok(names("ocultista").includes(n) && !names("especialista").includes(n));
	});
	it("o chooser não mostra parágrafo vazio para trilha sem frase de abertura (Maledictólogo)", () => {
		const malef = arquivosPaths.find((p) => p.name === "Maledictólogo");
		assert.equal(taglineOf(malef.system.description), "");
	});
});
