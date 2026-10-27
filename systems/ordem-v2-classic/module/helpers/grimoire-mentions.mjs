// Links cruzados do Grimório (Fase 2 da spec docs/spec-grimorio-chat-e-links.md, GR-76 a GR-81): acha, num texto, o nome de uma
// condição, ritual, poder ou perícia e devolve trechos prontos para virar link. Funções puras (sem Foundry).
import { conditionRuleLine, grimoireLinkHtml } from "./grimoire-links.mjs";

const MARKS = /[̀-ͯ]/g;
const escapeHtml = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const escapeRegExp = (v) => v.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Palavras do português que coincidem com nome de poder ou ritual e não devem virar link soltas (cresce com a varredura de falsos positivos). */
export const LINK_STOPWORDS = new Set([]);

/** Pesos: se uma condição e um poder têm o mesmo nome, o link vai para a condição. */
const PRIORITY = { condition: 0, ritual: 1, power: 2, skill: 3 };

/** Minúsculas e sem acento, mantendo para cada caractere do resultado o índice do caractere original. */
function fold(text) {
	let norm = "";
	const map = [];
	const source = String(text ?? "");
	for (let i = 0; i < source.length; i++) {
		const piece = source[i].normalize("NFD").replace(MARKS, "").toLowerCase();
		for (const ch of piece) {
			norm += ch;
			map.push(i);
		}
	}
	return { norm, map };
}

/**
 * Monta o localizador de menções a partir do índice. Entradas ocultas e nomes curtos demais (poder/ritual com uma palavra
 * de menos de 6 letras) ficam de fora; condição e perícia entram sempre.
 */
export function buildMentionMatcher(entries, { minWordLength = 6 } = {}) {
	const byName = new Map();
	for (const e of entries ?? []) {
		if (e.hidden || !(e.kind in PRIORITY)) continue;
		const key = fold(e.name).norm.trim();
		if (!key || LINK_STOPWORDS.has(key)) continue;
		if ((e.kind === "ritual" || e.kind === "power") && !key.includes(" ") && key.length < minWordLength) continue;
		const known = byName.get(key);
		if (!known || PRIORITY[e.kind] < PRIORITY[known.kind]) byName.set(key, { kind: e.kind, name: e.name, key });
	}
	const names = [...byName.keys()].sort((a, b) => b.length - a.length).map(escapeRegExp);
	const regex = names.length ? new RegExp(`(?<![\\p{L}\\p{N}])(${names.join("|")})(?![\\p{L}\\p{N}])`, "gu") : null;
	return { byName, regex };
}

const SKILL_BEFORE = /(?:teste|testes|pericia|pericias)\s+(?:de\s+|da\s+|do\s+)?$/;
const SKILL_AFTER = /^\s*\(\s*dt\b/;
const NOT_CONDITION_AFTER = /^\s+(?:a|ao|aos|as)\s/; // "vulnerável a sangue" é vulnerabilidade a dano, não a condição

/**
 * Quebra um texto em trechos `{ text }` e `{ text, kind, name }` (menção). Cada item vira link só na primeira ocorrência de `seen`
 * (um conjunto por parágrafo); o próprio item (`self`) nunca vira link; perícia só em contexto de teste.
 */
export function splitMentions(text, matcher, { self = "", seen = new Set() } = {}) {
	const source = String(text ?? "");
	if (!matcher?.regex || !source) return [{ text: source }];
	const { norm, map } = fold(source);
	const selfKey = fold(self).norm.trim();
	const out = [];
	let last = 0;
	for (const m of norm.matchAll(matcher.regex)) {
		const hit = matcher.byName.get(m[1]);
		if (!hit || hit.key === selfKey || seen.has(`${hit.kind}:${hit.key}`)) continue;
		const end = m.index + m[1].length;
		const after = norm.slice(end, end + 8);
		if (hit.kind === "condition" && NOT_CONDITION_AFTER.test(after)) continue;
		if (hit.kind === "skill" && !(SKILL_BEFORE.test(norm.slice(Math.max(0, m.index - 14), m.index)) || SKILL_AFTER.test(after))) continue;
		const from = map[m.index];
		const to = map[end - 1] + 1;
		if (from < last) continue;
		seen.add(`${hit.kind}:${hit.key}`);
		if (from > last) out.push({ text: source.slice(last, from) });
		out.push({ text: source.slice(from, to), kind: hit.kind, name: hit.name });
		last = to;
	}
	if (last < source.length) out.push({ text: source.slice(last) });
	return out;
}

/** Dica do link: a regra de uma linha, para condição que tem mecânica no sistema. */
export function mentionTitle(kind, name) {
	const rule = kind === "condition" ? conditionRuleLine(name) : "";
	return rule ? `${name}: ${rule}` : "";
}

/** HTML de um trecho: texto escapado e, na menção, o link `.op-gr-link` embutido (sem ícone). */
export function segmentHtml(seg) {
	if (!seg.kind) return escapeHtml(seg.text);
	return grimoireLinkHtml({ kind: seg.kind, name: seg.name, label: seg.text, title: mentionTitle(seg.kind, seg.name), inline: true });
}

/** Um parágrafo de texto puro → HTML com os links das menções (cada item uma vez só). */
export function linkedHtml(text, matcher, { self = "" } = {}) {
	return splitMentions(text, matcher, { self }).map(segmentHtml).join("");
}
