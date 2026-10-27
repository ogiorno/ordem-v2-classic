// Rodar: npm test. Cartão do "Enviar ao chat" do Grimório (spec chat-e-links, GR-70 a GR-75): blocos, custo na unidade da mesa, uma forma só, escape.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { COLLAPSE_OVER, chatCardBlocks, chatCardHtml, formCostLabel, paragraphs, stripLeadingName } from "../../module/helpers/grimoire-chat.mjs";
import { ritualFactCells, ritualForms, conditionBlocks } from "../../module/helpers/grimoire-reading.mjs";

const html = "<p>O ritual cria uma implosão de 6d6 de dano. Discente (+2 PE): muda a área para uma esfera de 1,5 m. Requer 3º círculo. Verdadeiro (+6 PE): muda o dano para 13d6. Requer afinidade com Morte.</p>";
const entry = { cost: 3, circle: 2, facts: { execution: "padrão", range: "curto", target: "1 ser", duration: "instantânea", resistance: "Vontade anula" }, target: "1 ser" };
const ritual = (over = {}) => ({ kind: "ritual", resource: "PE", forms: ritualForms(html, 2), cells: ritualFactCells(entry), ...over });
const keys = (blocks) => blocks.map((b) => b.key);

describe("cartão de ritual", () => {
	it("traz Dados, Efeito básico, Discente e Verdadeiro, nessa ordem, cada forma com o custo total", () => {
		const blocks = chatCardBlocks(ritual());
		assert.deepEqual(keys(blocks), ["facts", "basic", "student", "true"]);
		assert.deepEqual(blocks.map((b) => b.title), ["Dados", "Efeito básico", "Discente", "Verdadeiro"]);
		assert.deepEqual(blocks.slice(1).map((b) => b.cost), ["3 PE", "5 PE (+2)", "9 PE (+6)"]);
		assert.match(blocks[1].paragraphs[0], /implosão de 6d6/);
		assert.doesNotMatch(blocks[1].paragraphs[0], /Discente/);
		assert.match(blocks[3].paragraphs[0], /13d6/);
	});
	it("a faixa de dados vem das mesmas células da leitura", () => {
		const facts = chatCardBlocks(ritual())[0].cells;
		assert.deepEqual(facts.map((c) => c.label), ["Execução", "Alcance", "Alvo/Área", "Duração", "Resistência", "Custo"]);
	});
	it("ritual só com a forma básica não tem Discente nem Verdadeiro", () => {
		const forms = ritualForms("<p>Cura 2d8 pontos de vida.</p>", 1);
		assert.deepEqual(keys(chatCardBlocks(ritual({ forms }))), ["facts", "basic"]);
	});
	it("custo na unidade da mesa: PD quando joga sem Sanidade", () => {
		const blocks = chatCardBlocks(ritual({ resource: "PD", cells: ritualFactCells(entry, { resource: "PD" }) }));
		assert.deepEqual(blocks.slice(1).map((b) => b.cost), ["3 PD", "5 PD (+2)", "9 PD (+6)"]);
		assert.equal(blocks[0].cells.at(-1).value, "3 PD");
	});
	it("sem custo base conhecido mostra só o adicional", () => {
		assert.equal(formCostLabel({ cost: null, additionalCost: 2 }, "PD"), "+2 PD");
		assert.equal(formCostLabel({ cost: null, additionalCost: 0 }, "PD"), "");
		assert.equal(formCostLabel(null), "");
	});
	it("círculo e afinidade exigidos viram notas da forma, sem repetir o que o texto já diz", () => {
		const forms = { basic: { text: "x", cost: 3 }, student: { text: "aumenta a cura.", cost: 5, additionalCost: 2, requiredCircle: 2 }, true: { text: "muda o alcance. Requer afinidade com Morte.", cost: 9, additionalCost: 6, requiredAffinity: "Morte" } };
		const [student, trueForm] = chatCardBlocks({ kind: "ritual", forms, cells: [] }).slice(1);
		assert.deepEqual(student.notes, ["Requer 2º círculo"]);
		assert.deepEqual(trueForm.notes, []);
		assert.deepEqual(chatCardBlocks({ kind: "ritual", cells: [], forms: { true: { text: "t", requiredAffinity: "afinidade" } } })[0].notes, ["Requer afinidade"]);
	});
	it("só a forma pedida: Dados e essa forma", () => {
		assert.deepEqual(keys(chatCardBlocks(ritual({ onlyForm: "student" }))), ["facts", "student"]);
		assert.deepEqual(keys(chatCardBlocks(ritual({ onlyForm: "basic" }))), ["facts", "basic"]);
		assert.equal(chatCardBlocks(ritual({ onlyForm: "student" })).at(-1).collapsed, false);
	});
	it("forma longa vem recolhida, com título e custo à vista; curta fica aberta", () => {
		const long = `${"Texto longo. ".repeat(60)}`;
		const forms = { basic: { text: "x", cost: 3 }, student: { text: long, cost: 5, additionalCost: 2 }, true: { text: "curto", cost: 9, additionalCost: 6 } };
		assert.ok(long.length > COLLAPSE_OVER);
		const blocks = chatCardBlocks({ kind: "ritual", forms, cells: [] });
		assert.deepEqual(blocks.map((b) => b.collapsed), [false, true, false]);
		const out = chatCardHtml({ uuid: "Compendium.x.y", name: "Teste" }, blocks);
		assert.match(out, /<details><summary><h4>Discente <span class="op-gr-card-cost">5 PE \(\+2\)<\/span><\/h4><\/summary>/);
		assert.doesNotMatch(out, /<details>(?:(?!<\/details>).)*Verdadeiro/s);
	});
	it("o texto não é cortado em 160 caracteres nem termina em reticências", () => {
		const text = "Frase. ".repeat(100).trim();
		const out = chatCardHtml({ uuid: "u", name: "n" }, chatCardBlocks({ kind: "ritual", forms: { basic: { text, cost: 3 } }, cells: [] }));
		assert.ok(out.includes(text));
		assert.doesNotMatch(out, /…/);
	});
});

describe("outros tipos", () => {
	it("poder: requisito, custo/ativação e efeito inteiro em parágrafos", () => {
		const body = paragraphs("<p>Primeiro parágrafo com mais de cento e sessenta caracteres. ".repeat(1) + "Segundo trecho bem longo ".repeat(10) + "</p><p>Segundo parágrafo.</p>");
		const blocks = chatCardBlocks({ kind: "power", prerequisite: "Treinado em Luta", cells: [{ label: "Custo", value: "2 PE" }, { label: "Ativação", value: "" }], body });
		assert.deepEqual(keys(blocks), ["requirement", "facts", "effect"]);
		assert.deepEqual(blocks[1].cells.map((c) => c.label), ["Custo"]);
		assert.equal(blocks[2].paragraphs.length, 2);
		assert.equal(blocks[2].title, "Efeito");
	});
	it("condição: regra, blocos do livro (sem título vira Descrição) e Veja também", () => {
		const sections = conditionBlocks("<p>Pasmo. O personagem não pode fazer ações.</p><p>Efeitos: perde a ação padrão.</p>");
		const blocks = chatCardBlocks({ kind: "condition", rule: "Não age.", sections, related: [{ kind: "condition", name: "Atordoado" }] });
		assert.deepEqual(blocks.map((b) => b.title), ["Regra", "Descrição", "Efeitos", "Veja também"]);
		assert.match(chatCardHtml({ uuid: "u", name: "Pasmo" }, blocks, undefined, { kind: "condition" }), /data-grimoire-name="Atordoado"/);
	});
	it("perícia e maldição: descrição/efeito; bloco vazio some", () => {
		assert.deepEqual(keys(chatCardBlocks({ kind: "skill", body: ["Texto."] })), ["effect"]);
		assert.equal(chatCardBlocks({ kind: "skill", body: ["Texto."] })[0].title, "Descrição");
		assert.deepEqual(chatCardBlocks({ kind: "curse", cells: [], body: [] }), []);
	});
});

describe("HTML do cartão", () => {
	it("escapa os campos montados e mantém o nome como @UUID e o link para o Grimório", () => {
		const blocks = chatCardBlocks({ kind: "skill", body: ['<img src=x onerror=alert(1)> & "aspas"'] });
		const out = chatCardHtml({ uuid: "Compendium.a.b.c", name: "<b>Nome</b>", img: 'x" onload="y', sub: "A&B", elementClass: "is-blood" }, blocks, undefined, { kind: "skill" });
		assert.doesNotMatch(out, /<img src=x|<b>Nome|onload="y"/);
		assert.match(out, /@UUID\[Compendium\.a\.b\.c\]\{&lt;b&gt;Nome&lt;\/b&gt;\}/);
		assert.match(out, /class="op-gr-link"[^>]*data-grimoire-tab="skill"/);
		assert.match(out, /class="op-gr-card is-blood"/);
		assert.match(out, /A&amp;B/);
	});
	it("tem uma seção por bloco, com título", () => {
		const out = chatCardHtml({ uuid: "u", name: "n" }, chatCardBlocks(ritual()));
		assert.equal((out.match(/<section class="op-gr-card-block/g) ?? []).length, 4);
		assert.match(out, /<h4>Dados<\/h4>/);
		assert.match(out, /<h4>Efeito básico <span class="op-gr-card-cost">3 PE<\/span><\/h4>/);
	});
	it("cartão de ritual completo fica abaixo de 6 KB", () => {
		assert.ok(chatCardHtml({ uuid: "Compendium.ordem-v2-classic.rituals.Item.abc", name: "Ritual", img: "systems/x/y.webp" }, chatCardBlocks(ritual())).length < 6000);
	});
});

describe("nome que abre o texto da condição", () => {
	it("tira só o nome do começo", () => {
		assert.equal(stripLeadingName("Pasmo. O personagem não pode agir. Pasmo de novo.", "Pasmo"), "O personagem não pode agir. Pasmo de novo.");
		assert.equal(stripLeadingName("Sem nome no começo.", "Pasmo"), "Sem nome no começo.");
		assert.equal(stripLeadingName("Vulnerável (x). Texto", "Vulnerável (x)"), "Texto");
	});
});
