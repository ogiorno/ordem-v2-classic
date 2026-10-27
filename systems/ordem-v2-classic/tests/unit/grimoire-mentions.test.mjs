// Rodar: npm test. Links cruzados do Grimório (spec chat-e-links, Fase 2, GR-76 a GR-81): quem vira link, quem não vira,
// e uma varredura sobre os textos REAIS dos compêndios para achar falso positivo.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { LINK_STOPWORDS, buildMentionMatcher, linkedHtml, mentionTitle, splitMentions } from "../../module/helpers/grimoire-mentions.mjs";
import { grimoireLinkHtml } from "../../module/helpers/grimoire-links.mjs";
import { chatCardBlocks, chatCardHtml } from "../../module/helpers/grimoire-chat.mjs";
import { conditionEntry, plainText, powerEntry, ritualEntry } from "../../module/helpers/grimoire-index.mjs";

const e = (kind, name, extra = {}) => ({ kind, name, uuid: `u.${kind}.${name}`, ...extra });
const index = [
	e("condition", "Pasmo"),
	e("condition", "Abalado"),
	e("condition", "Vulnerável"),
	e("ritual", "Paradoxo"),
	e("ritual", "Cicatrização"),
	e("ritual", "Sopro"),
	e("power", "Ataque Especial"),
	e("power", "Pasmo"),
	e("power", "Oculto", { hidden: true }),
	e("power", "Intuição Aguçada"),
	e("skill", "Vontade"),
	e("skill", "Ocultismo"),
];
const matcher = buildMentionMatcher(index);
const links = (text, opts) => splitMentions(text, matcher, opts).filter((s) => s.kind).map((s) => `${s.kind}:${s.name}`);

describe("quem vira link", () => {
	it("condição, ritual e poder pelo nome inteiro, sem diferenciar acento nem maiúscula", () => {
		assert.deepEqual(links("O alvo fica PASMO e sofre os efeitos de paradoxo; use ataque especial."), ["condition:Pasmo", "ritual:Paradoxo", "power:Ataque Especial"]);
		assert.deepEqual(links("Conjure cicatricao"), []);
		assert.deepEqual(links("Conjure CICATRIZAÇÃO."), ["ritual:Cicatrização"]);
	});
	it("o trecho mantém a grafia original", () => {
		const seg = splitMentions("fica pasmo agora", matcher).find((s) => s.kind);
		assert.equal(seg.text, "pasmo");
		assert.equal(seg.name, "Pasmo");
	});
	it("condição e poder com o mesmo nome: vai para a condição", () => {
		assert.deepEqual(links("Pasmo"), ["condition:Pasmo"]);
	});
	it("não liga parte de palavra, nome de uma palavra só curto de poder/ritual, nem item oculto", () => {
		assert.deepEqual(links("Abaladores e despasmo"), []);
		assert.deepEqual(links("um sopro de ar"), []); // "Sopro": ritual de 5 letras
		assert.deepEqual(links("o oculto aparece"), []);
	});
	it("condição de uma palavra curta liga; vulnerável a dano não é a condição", () => {
		assert.deepEqual(links("fica Abalado"), ["condition:Abalado"]);
		assert.deepEqual(links("é vulnerável a sangue e fica vulnerável"), ["condition:Vulnerável"]);
		assert.equal(splitMentions("é vulnerável a sangue", matcher).some((s) => s.kind), false);
	});
	it("perícia só em contexto de teste", () => {
		assert.deepEqual(links("faça um teste de Vontade"), ["skill:Vontade"]);
		assert.deepEqual(links("Ocultismo (DT 20)"), ["skill:Ocultismo"]);
		assert.deepEqual(links("sua vontade é forte"), []);
		assert.deepEqual(links("conhecimento de ocultismo"), []);
	});
	it("só a primeira ocorrência de cada item no parágrafo; outro parágrafo liga de novo", () => {
		assert.deepEqual(links("Pasmo, depois pasmo, depois Pasmo"), ["condition:Pasmo"]);
		assert.deepEqual(links("Pasmo e Abalado"), ["condition:Pasmo", "condition:Abalado"]);
		assert.deepEqual(links("Pasmo"), ["condition:Pasmo"]);
	});
	it("o nome do próprio item nunca liga a si", () => {
		assert.deepEqual(links("Paradoxo deixa o alvo Pasmo", { self: "Paradoxo" }), ["condition:Pasmo"]);
	});
	it("a ordem e o texto entre os links se preservam", () => {
		const text = "Alvo: Pasmo; resistência de Vontade? teste de Vontade. Paradoxo!";
		assert.equal(splitMentions(text, matcher).map((s) => s.text).join(""), text);
	});
	it("sem índice ou sem texto devolve o texto como está", () => {
		assert.deepEqual(splitMentions("abc", buildMentionMatcher([])), [{ text: "abc" }]);
		assert.deepEqual(splitMentions("", matcher), [{ text: "" }]);
	});
	it("a lista de exclusão derruba o link", () => {
		LINK_STOPWORDS.add("intuicao aguçada".normalize("NFD").replace(/[̀-ͯ]/g, ""));
		LINK_STOPWORDS.add("intuicao agucada");
		try {
			assert.deepEqual(links("Intuição Aguçada"), ["power:Intuição Aguçada"]); // o localizador já foi montado antes
			assert.deepEqual(splitMentions("Intuição Aguçada", buildMentionMatcher(index)).filter((s) => s.kind), []);
		} finally {
			LINK_STOPWORDS.clear();
		}
	});
});

describe("HTML do link", () => {
	it("dentro do texto: sem ícone, escapado, com dica da regra para condição e a seção Efeitos", () => {
		const html = linkedHtml("<b>Pasmo</b> & Paradoxo", matcher);
		assert.match(html, /^&lt;b&gt;/);
		assert.match(html, /class="op-gr-link is-inline"[^>]*data-grimoire-tab="condition"[^>]*data-grimoire-section="effects"/);
		assert.match(html, /data-grimoire-tab="ritual"/);
		assert.doesNotMatch(html, /fa-book-skull/);
		assert.doesNotMatch(html, /<b>/);
	});
	it("a dica é a regra de uma linha quando a condição tem mecânica no sistema", () => {
		assert.match(mentionTitle("condition", "Atordoado"), /^Atordoado: ./);
		assert.equal(mentionTitle("ritual", "Paradoxo"), "");
		assert.equal(mentionTitle("condition", "Inexistente"), "");
	});
	it("só a condição vai para a seção Efeitos; ritual não", () => {
		assert.match(grimoireLinkHtml({ kind: "condition", name: "Pasmo" }), /data-grimoire-section="effects"/);
		assert.doesNotMatch(grimoireLinkHtml({ kind: "ritual", name: "Paradoxo" }), /data-grimoire-section/);
	});
});

describe("links no cartão do chat", () => {
	it("o texto das formas ganha os links; o cabeçalho e os títulos não", () => {
		const blocks = chatCardBlocks({ kind: "ritual", cells: [], forms: { basic: { text: "O alvo fica Pasmo. Veja Paradoxo.", cost: 3 } } });
		const html = chatCardHtml({ uuid: "u", name: "Cicatrização" }, blocks, undefined, { kind: "ritual", linker: (t) => linkedHtml(t, matcher, { self: "Cicatrização" }) });
		assert.match(html, /<p>O alvo fica <a class="op-gr-link is-inline"[^>]*data-grimoire-name="Pasmo"/);
		assert.match(html, /data-grimoire-name="Paradoxo"/);
		assert.equal((html.match(/data-grimoire-name="Cicatrização"/g) ?? []).length, 1); // só o "Abrir no Grimório"
	});
});

/* ---- varredura sobre os textos reais ---- */

const SRC = path.resolve(import.meta.dirname, "../../packs/_source");
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? walk(path.join(dir, f.name)) : f.name.endsWith(".json") ? [path.join(dir, f.name)] : []));
const load = (pack) => walk(path.join(SRC, pack)).map((f) => JSON.parse(fs.readFileSync(f, "utf8")));
const real = [];
for (const d of load("rituals").filter((x) => x._key?.startsWith("!items!"))) real.push({ entry: ritualEntry({ uuid: `r.${d._id}`, name: d.name, img: d.img, system: d.system }), text: plainText(d.system.description) });
for (const pack of ["fighterPowers", "specialistPowers", "occultistPowers", "survivalPowers", "originPowers", "generalPowers", "paranormalPowers", "pathFighter", "pathSpecialist", "pathOccultist"]) {
	for (const d of load(pack).filter((x) => x._key?.startsWith("!items!"))) real.push({ entry: powerEntry({ uuid: `p.${d._id}`, name: d.name, img: d.img, system: d.system, flags: d.flags }, { pack, folderName: null }), text: plainText(d.system.description) });
}
const journal = load("bookrules").find((d) => d.name === "Condições");
for (const p of journal?.pages ?? []) real.push({ entry: conditionEntry({ uuid: `c.${p._id}`, name: p.name, text: p.text }), text: plainText(p.text?.content) });
for (const d of load("bookrules").find((x) => x.name === "Perícias")?.pages ?? []) {
	if (d.text?.content && !/introdu|tabela/i.test(d.name)) real.push({ entry: { kind: "skill", name: d.name, uuid: `s.${d._id}` }, text: plainText(d.text.content) });
}
const realMatcher = buildMentionMatcher(real.map((r) => r.entry));

describe("varredura nos textos reais", () => {
	const perItem = real.map((r) => ({ name: r.entry.name, found: splitMentions(r.text, realMatcher, { self: r.entry.name }).filter((s) => s.kind) }));
	it("o índice real tem condições, rituais, poderes e perícias", () => {
		const kinds = new Set(real.map((r) => r.entry.kind));
		for (const k of ["ritual", "power", "condition", "skill"]) assert.ok(kinds.has(k), k);
		assert.ok(realMatcher.byName.size > 300);
	});
	it("nenhum item vira um mar de links (teto de 25 por item, tratando o texto todo como um parágrafo)", () => {
		const worst = perItem.filter((x) => x.found.length > 25).map((x) => `${x.name}: ${x.found.length}`);
		assert.deepEqual(worst, []);
	});
	it("nenhum item liga a si mesmo", () => {
		for (const x of perItem) assert.ok(!x.found.some((s) => s.name === x.name), x.name);
	});
	it("nenhum link de poder/ritual de uma palavra só é uma palavra comum do português", () => {
		const COMMON = new Set(["ataque", "defesa", "arma", "armas", "dano", "sorte", "rapido", "forte", "visao", "mente", "corpo", "morte", "sangue", "medo", "energia", "conhecimento"]);
		const norm = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
		const hits = [...new Set(perItem.flatMap((x) => x.found).filter((s) => s.kind !== "condition" && s.kind !== "skill").map((s) => norm(s.name)))].filter((n) => COMMON.has(n));
		assert.deepEqual(hits, []);
	});
	it("relatório (não falha): os nomes de poder/ritual que mais viram link", { skip: !process.env.GRIMOIRE_LINK_REPORT }, () => {
		const count = new Map();
		for (const x of perItem) for (const s of x.found) count.set(`${s.kind}:${s.name}`, (count.get(`${s.kind}:${s.name}`) ?? 0) + 1);
		console.log([...count].sort((a, b) => b[1] - a[1]).slice(0, 60).map(([k, v]) => `${v}\t${k}`).join("\n"));
	});
});
