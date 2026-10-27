/**
 * Regras puras das trilhas (sem dependências do Foundry — testável em Node): descrição curta, nome de exibição das
 * habilidades, quem precisa escolher trilha, que trilhas cabem a cada classe e as habilidades que são variantes
 * uma da outra. Spec: docs/spec-trilhas.md.
 */
import { normalizeName, stripHtml } from "./level-progression-rules.mjs";

const TAGLINE_MAX = 260;
/** Onde a descrição do livro deixa de ser a "vocação" da trilha: pré-requisito ou a primeira habilidade. */
const TAGLINE_END = /\bEspecial\s*:|\bNEX\s*\d+\s*%|\bEst[aá]gio\s*\d+/i;

const clean = (text) => text.replace(/\s+/g, " ").trim();

/** Descrição curta da trilha: a frase de abertura do livro (tudo antes do pré-requisito e das habilidades). */
export function taglineOf(html) {
	const text = clean(stripHtml(html));
	const cut = TAGLINE_END.exec(text);
	const head = clean(cut ? text.slice(0, cut.index) : text);
	if (head.length <= TAGLINE_MAX) return head;
	const clipped = head.slice(0, TAGLINE_MAX - 1);
	return `${clipped.slice(0, clipped.lastIndexOf(" ") > 120 ? clipped.lastIndexOf(" ") : clipped.length)}…`;
}

/** Pré-requisito escrito na descrição ("Especial: para escolher esta trilha, você precisa..."), ou "". */
export function prerequisiteOf(html) {
	const text = clean(stripHtml(html));
	const start = /\bEspecial\s*:/i.exec(text);
	if (!start) return "";
	const rest = text.slice(start.index + start[0].length);
	const end = /\bNEX\s*\d+\s*%|\bEst[aá]gio\s*\d+/i.exec(rest);
	return clean(end ? rest.slice(0, end.index) : rest);
}

/** "NEX 40% - Revidar" → "Revidar"; "Estágio 2 - Durão" → "Durão". */
export function displayAbilityName(name) {
	return clean(String(name ?? "").replace(/^\s*(?:nex\s*\d+\s*%|est[aá]gio\s*\d+)\s*[-–—:]\s*/i, ""));
}

const CLASS_KEYS = ["combatente", "especialista", "ocultista", "sobrevivente"];

/** Classe de uma trilha pelo caminho de pastas do compêndio ("Livro de Regras" > "Combatente"); null se solta. */
export function pathClassKey(folderChain = []) {
	for (const name of folderChain) {
		const key = normalizeName(name);
		if (CLASS_KEYS.includes(key)) return key;
	}
	return null;
}

/** Chave da classe do personagem (item de classe, ou Sobrevivente) para filtrar trilhas; null se desconhecida. */
export function actorClassKey(className, isSurvivor = false) {
	if (isSurvivor) return "sobrevivente";
	const key = normalizeName(className);
	return CLASS_KEYS.includes(key) && key !== "sobrevivente" ? key : null;
}

/**
 * Precisa escolher trilha? Do nível 2 (NEX 10%) em diante, sem trilha na ficha e com classe conhecida.
 * @param {{level: number, hasPath: boolean, classKey: string|null}} ctx
 */
export function needsPathChoice({ level, hasPath, classKey }) {
	return Number(level) >= 2 && !hasPath && Boolean(classKey);
}

/**
 * Trilhas que a classe pode escolher. Trilha sem pasta de classe (ex.: Performático, "trilha geral" do Arquivos
 * Secretos) vale para as três classes de agente, não para o Sobrevivente.
 * @param {{name: string, classKey: string|null}[]} paths
 */
export function pathsForClass(paths, classKey) {
	if (!classKey) return [];
	return paths
		.filter((p) => p.classKey === classKey || (p.classKey === null && classKey !== "sobrevivente"))
		.sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}

/**
 * Habilidades de trilha que são versões uma da outra no mesmo nível: o personagem fica com uma só. A primeira de
 * cada grupo é a padrão (a do livro); a segunda é a variante, que o jogador pode escolher no lugar.
 */
export const EXCLUSIVE_GROUPS = [
	{ id: "anular-ritual", names: ["Anular Ritual", "Mesclar Elemento - troca Anular Ritual"] },
	{ id: "conjuracao-marcial", names: ["Conjuração Marcial", "Conjuração Marcial - Variante"] },
];

const groupOf = (name) => {
	const wanted = normalizeName(displayAbilityName(name));
	return EXCLUSIVE_GROUPS.find((g) => g.names.some((n) => normalizeName(n) === wanted)) ?? null;
};

/**
 * Das habilidades de trilha a conceder, tira as variantes que o jogador não escolheu.
 * @param {string[]} names nomes completos das habilidades
 * @param {Record<string, string>} choices grupo → nome (de exibição) da versão escolhida; sem escolha vale a padrão
 * @returns {Set<string>} nomes que NÃO devem ser concedidos
 */
export function excludedVariants(names, choices = {}) {
	const excluded = new Set();
	for (const name of names) {
		const group = groupOf(name);
		if (!group) continue;
		const chosen = normalizeName(choices[group.id] ?? group.names[0]);
		if (normalizeName(displayAbilityName(name)) !== chosen) excluded.add(name);
	}
	return excluded;
}

/** Outra versão do mesmo grupo (para o botão "trocar"), ou null se a habilidade não tem variante. */
export function variantOf(name) {
	const group = groupOf(name);
	if (!group) return null;
	const own = normalizeName(displayAbilityName(name));
	const other = group.names.find((n) => normalizeName(n) !== own);
	return { group: group.id, name: other, isDefault: normalizeName(group.names[0]) === own };
}

/** A habilidade foi dispensada pelo dono da ficha (apagou à mão) e não deve voltar sozinha? */
export function isRevoked(name, revoked = []) {
	const wanted = normalizeName(displayAbilityName(name));
	return revoked.some((r) => normalizeName(displayAbilityName(r)) === wanted);
}

/**
 * Próxima habilidade ainda não liberada da trilha (para o cartão "Trilha recebida"); null = trilha completa.
 * @param {{name: string, level: number}[]} entries todas as habilidades da trilha
 * @param {number} progress nível (ou estágio) atual
 */
export function nextAbility(entries, progress) {
	const later = entries.filter((e) => e.level > progress).sort((a, b) => a.level - b.level);
	return later[0] ?? null;
}
