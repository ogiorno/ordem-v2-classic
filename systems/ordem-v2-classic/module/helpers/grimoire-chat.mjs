// Cartão do "Enviar ao chat" do Grimório (Fase 1 da spec docs/spec-grimorio-chat-e-links.md, GR-70 a GR-75).
// Funções puras (sem Foundry): `chatCardBlocks` monta os blocos a partir dos mesmos dados da leitura e `chatCardHtml` gera o HTML.
import { ritualDescriptionText } from "../macros/ritual-caster-logic.mjs";
import { grimoireLinkHtml } from "./grimoire-links.mjs";

/** Acima disso o texto de Discente/Verdadeiro vem recolhido (`<details>`); título e custo ficam sempre à vista. */
export const COLLAPSE_OVER = 400;

export const DEFAULT_LABELS = Object.freeze({
	facts: "Dados",
	basic: "Efeito básico",
	student: "Discente",
	true: "Verdadeiro",
	rule: "Regra",
	requirement: "Requisito",
	effect: "Efeito",
	description: "Descrição",
	seeAlso: "Veja também",
	openInGrimoire: "Abrir no Grimório",
	requiresCircle: "Requer {n}º círculo",
	requiresAffinity: "Requer afinidade",
	requiresAffinityWith: "Requer afinidade com {name}",
});

const escapeHtml = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/** Parágrafos de texto limpo de um HTML (um por `<p>`/`<br>`/item de lista); sem cortes. */
export function paragraphs(html) {
	return String(html ?? "")
		.split(/<\/(?:p|div|li|h[1-6])\s*>|<br\s*\/?>/i)
		.map((p) => ritualDescriptionText(p))
		.filter(Boolean);
}

/** Tira o nome da condição que abre o texto do livro ("Pasmo. O personagem…" → "O personagem…"). */
export function stripLeadingName(text, name) {
	const escaped = String(name ?? "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
	return escaped ? String(text ?? "").replace(new RegExp(`^${escaped}\\.\\s*`, "i"), "") : String(text ?? "");
}

/** Custo de uma forma na unidade da mesa: total com o adicional entre parênteses; sem total conhecido, só "+N". */
export function formCostLabel(form, resource = "PE", { basic = false } = {}) {
	if (!form) return "";
	if (basic) return form.cost ? `${form.cost} ${resource}` : "";
	const extra = form.additionalCost ?? 0;
	if (form.cost) return extra ? `${form.cost} ${resource} (+${extra})` : `${form.cost} ${resource}`;
	return extra ? `+${extra} ${resource}` : "";
}

function formNotes(form, labels, affinityNote = (a) => a) {
	const notes = [];
	if (form.requiredCircle) notes.push(labels.requiresCircle.replace("{n}", form.requiredCircle));
	if (form.requiredAffinity) notes.push(form.requiredAffinity === "afinidade" ? labels.requiresAffinity : labels.requiresAffinityWith.replace("{name}", affinityNote(form.requiredAffinity)));
	return notes;
}

/**
 * Blocos do cartão, na ordem em que aparecem. Bloco sem dado some.
 * @param {object} data
 * @param {"ritual"|"power"|"condition"|"skill"|"curse"} data.kind
 * @param {string} [data.resource]  "PE" ou "PD"
 * @param {object[]} [data.cells]  `{label, value}` da faixa de dados
 * @param {object} [data.forms]  saída de `ritualForms` (ritual)
 * @param {"basic"|"student"|"true"|null} [data.onlyForm]  só essa forma (ritual)
 * @param {string} [data.prerequisite]  requisito do poder
 * @param {string} [data.rule]  regra curta da condição
 * @param {{title:string|null,text:string}[]} [data.sections]  blocos de texto (condição)
 * @param {string[]} [data.body]  parágrafos do texto (poder, perícia, maldição)
 * @param {{kind:string,name:string}[]} [data.related]  "Veja também" (condição)
 * @returns {{key:string,title:string,cost:string,notes:string[],cells:object[],paragraphs:string[],collapsed:boolean,related:object[]}[]}
 */
export function chatCardBlocks(data, labels = DEFAULT_LABELS) {
	const L = { ...DEFAULT_LABELS, ...labels };
	const resource = data.resource ?? "PE";
	const blocks = [];
	const add = (b) => blocks.push({ cost: "", notes: [], cells: [], paragraphs: [], collapsed: false, related: [], ...b });
	const cells = (data.cells ?? []).filter((c) => c?.value);

	if (data.kind === "ritual") {
		const forms = data.forms ?? {};
		if (cells.length) add({ key: "facts", title: L.facts, cells });
		if (forms.basic && (!data.onlyForm || data.onlyForm === "basic")) add({ key: "basic", title: L.basic, cost: formCostLabel(forms.basic, resource, { basic: true }), paragraphs: [forms.basic.text].filter(Boolean) });
		for (const key of ["student", "true"]) {
			const form = forms[key];
			if (!form || (data.onlyForm && data.onlyForm !== key)) continue;
			const text = form.text ?? "";
			add({ key, title: L[key], cost: formCostLabel(form, resource), notes: formNotes(form, L, data.affinityNote).filter((n) => !text.toLowerCase().includes(n.toLowerCase())), paragraphs: [text].filter(Boolean), collapsed: !data.onlyForm && text.length > COLLAPSE_OVER });
		}
		return blocks;
	}

	if (data.kind === "condition") {
		if (data.rule) add({ key: "rule", title: L.rule, paragraphs: [data.rule] });
		for (const [i, s] of (data.sections ?? []).entries()) add({ key: `section-${i}`, title: s.title ?? L.description, paragraphs: [s.text].filter(Boolean) });
		if (data.related?.length) add({ key: "related", title: L.seeAlso, related: data.related });
		return blocks;
	}

	if (data.prerequisite) add({ key: "requirement", title: L.requirement, paragraphs: [data.prerequisite] });
	if (cells.length) add({ key: "facts", title: L.facts, cells });
	const body = (data.body ?? []).filter(Boolean);
	if (body.length) add({ key: "effect", title: data.kind === "power" || data.kind === "curse" ? L.effect : L.description, paragraphs: body });
	return blocks;
}

/**
 * HTML do cartão. `head`: `{ uuid, name, img, sub, source, elementClass }`. Os textos entram escapados; só o nome (`@UUID`),
 * o link "Abrir no Grimório" e o "Veja também" levam marcação.
 */
export function chatCardHtml(head, blocks, labels = DEFAULT_LABELS, { kind = "", linker = null } = {}) {
	const L = { ...DEFAULT_LABELS, ...labels };
	const img = head.img ? `<img src="${escapeHtml(head.img)}" alt="" width="48" height="48">` : "";
	const sub = [head.sub, head.source].filter(Boolean).map(escapeHtml).join(" · ");
	const open = grimoireLinkHtml({ kind: kind || "ritual", name: head.name, label: L.openInGrimoire });
	const headHtml = `<header class="op-gr-card-head">${img}<div><strong>@UUID[${head.uuid}]{${escapeHtml(head.name)}}</strong>${sub ? `<br><span class="op-gr-card-sub">${sub}</span>` : ""}<br><span class="op-gr-card-open">${open}</span></div></header>`;
	const inner = (b) => {
		const parts = [];
		if (b.cells.length) parts.push(`<ul class="op-gr-card-facts">${b.cells.map((c) => `<li><b>${escapeHtml(c.label)}</b> ${escapeHtml(c.value)}</li>`).join("")}</ul>`);
		if (b.notes.length) parts.push(`<p class="op-gr-card-note">${b.notes.map(escapeHtml).join(" · ")}</p>`);
		for (const p of b.paragraphs) parts.push(`<p>${linker ? linker(p) : escapeHtml(p)}</p>`);
		if (b.related.length) parts.push(`<p class="op-gr-card-related">${b.related.map((r) => grimoireLinkHtml({ kind: r.kind, name: r.name })).join(" ")}</p>`);
		return parts.join("");
	};
	const blockHtml = (b) => {
		const cost = b.cost ? ` <span class="op-gr-card-cost">${escapeHtml(b.cost)}</span>` : "";
		const title = `${escapeHtml(b.title)}${cost}`;
		if (b.collapsed) return `<section class="op-gr-card-block is-${b.key}" data-block="${b.key}"><details><summary><h4>${title}</h4></summary>${inner(b)}</details></section>`;
		return `<section class="op-gr-card-block is-${b.key}" data-block="${b.key}"><h4>${title}</h4>${inner(b)}</section>`;
	};
	return `<div class="op-gr-card ${escapeHtml(head.elementClass ?? "")}" data-kind="${escapeHtml(kind)}">${headHtml}${blocks.map(blockHtml).join("")}</div>`;
}
