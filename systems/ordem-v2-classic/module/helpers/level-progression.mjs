import { createTaskQueue } from "./actor-task-queue.mjs";
import { abilityUnlockLevel, duplicateGrantIds, findOriginPower, folderMatchesPath, nexToLevel, normalizeName, stripHtml, survivorClassStage } from "./level-progression-rules.mjs";
import { displayAbilityName, excludedVariants, isRevoked, nextAbility, variantOf } from "./path-rules.mjs";

const SYSTEM = "ordem-v2-classic";
const PATH_PACKS = ["pathFighter", "pathSpecialist", "pathOccultist", "survivalPowers"];
const SURVIVOR_PACK = "survivalPowers";
const ORIGIN_PACK = "originPowers";
const MAX_KEYS = ["PV", "PE", "PD", "SAN"];

const _sources = (names) => names.map((n) => game.packs.get(`${SYSTEM}.${n}`)).filter(Boolean);
const grantedFlag = (item) => item.getFlag(SYSTEM, "granted");

/** Nomes das pastas do compêndio da raiz até a pasta dada (para casar "Monstruoso" + "Sangue"). */
function folderChain(folder) {
	const chain = [];
	for (let f = folder; f; f = f.folder) chain.unshift(f.name);
	return chain;
}

/** Habilidades de trilha (item "ability") dentro da pasta de compêndio com o nome da trilha. */
export async function pathAbilityEntries(pathName) {
	const found = [];
	for (const pack of _sources(PATH_PACKS)) {
		const index = await pack.getIndex({ fields: ["folder", "type"] });
		const folderIds = new Set(pack.folders.filter((f) => folderMatchesPath(folderChain(f), pathName)).map((f) => f.id));
		if (!folderIds.size) continue;
		for (const entry of index) {
			if (entry.type !== "ability" || !folderIds.has(entry.folder)) continue;
			const level = abilityUnlockLevel(entry.name);
			if (level !== null) found.push({ pack, entry, level });
		}
	}
	return found;
}

/** Habilidades de classe do Sobrevivente (Empenho, Aumento de Atributo, Cicatrizado) e o estágio de cada uma. */
async function survivorClassEntries() {
	const pack = game.packs.get(`${SYSTEM}.${SURVIVOR_PACK}`);
	if (!pack) return [];
	const index = await pack.getIndex({ fields: ["folder", "type"] });
	return index
		.filter((entry) => entry.type === "ability" && !entry.folder)
		.map((entry) => ({ pack, entry, level: survivorClassStage(entry.name) }))
		.filter((e) => e.level !== null);
}

async function originPowerEntry(originItem) {
	const pack = game.packs.get(`${SYSTEM}.${ORIGIN_PACK}`);
	if (!pack) return null;
	const index = await pack.getIndex();
	const powerName = findOriginPower(originItem.name, originItem.system.description, index.map((e) => e.name));
	const entry = powerName ? index.find((e) => e.name === powerName) : null;
	return entry ? { pack, entry } : null;
}

/**
 * Habilidades da trilha que a ficha pode receber: sem a variante que o jogador não escolheu (Conduíte, Lâmina
 * Paranormal) e sem as que o dono apagou à mão (`revoked`), que não voltam sozinhas.
 */
async function eligibleEntries(pathItem) {
	const all = await pathAbilityEntries(pathItem.name);
	const skipVariants = excludedVariants(all.map((e) => e.entry.name), pathItem.getFlag(SYSTEM, "variants") ?? {});
	const revoked = pathItem.getFlag(SYSTEM, "revoked") ?? [];
	return all.filter((e) => !skipVariants.has(e.entry.name) && !isRevoked(e.entry.name, revoked));
}

/** Cria na ficha as habilidades ainda não possuídas (comparando pelo nome). Devolve as criadas. */
async function grantEntries(actor, source, kind, entries) {
	const owned = new Set(actor.items.filter((i) => i.type === "ability").map((i) => normalizeName(i.name)));
	const toCreate = [];
	for (const { pack, entry, level } of entries) {
		if (owned.has(normalizeName(entry.name))) continue;
		const doc = await pack.getDocument(entry._id);
		if (!doc) continue;
		const data = doc.toObject();
		delete data._id;
		foundry.utils.setProperty(data, `flags.${SYSTEM}.granted`, { source: source.id, kind, level: level ?? null });
		toCreate.push(data);
		owned.add(normalizeName(entry.name));
	}
	const created = toCreate.length ? await actor.createEmbeddedDocuments("Item", toCreate, { opAutoGrant: true }) : [];
	await dropDuplicateGrants(actor);
	return created;
}

/**
 * Sincroniza as habilidades de trilha com o Nível atual (ou o estágio, no Sobrevivente): concede as liberadas
 * e remove as ainda bloqueadas. O Sobrevivente também recebe as habilidades de classe do seu estágio.
 */
export function syncPathAbilities(actor) {
	return enqueue(actor, () => syncPathAbilitiesNow(actor));
}

/**
 * Toda concessão e remoção automática de uma ficha passa por esta fila. Sem ela, duas concessões ao mesmo tempo
 * (várias origens, classe e trilha criadas juntas, a migração junto com um hook) liam a ficha antes uma da outra
 * e criavam a mesma habilidade duas vezes.
 */
const grantQueue = createTaskQueue();
const enqueue = (actor, task) => grantQueue(actor.id, task);

/** Concede o poder da origem recém-criada (se o suplemento tiver um). */
export function grantOriginPower(actor, origin) {
	return enqueue(actor, async () => {
		const found = await originPowerEntry(origin);
		if (found) await grantEntries(actor, origin, "origin", [found]);
	});
}

async function syncPathAbilitiesNow(actor) {
	const result = { granted: [], removed: [] };
	if (actor.type !== "agent") return result;
	const nivel = actor.system._progress ?? actor.system.nivel.value;
	for (const path of actor.itemTypes.path) {
		const entries = (await eligibleEntries(path)).filter((e) => e.level <= nivel);
		result.granted.push(...(await grantEntries(actor, path, "path", entries)));
	}
	const cls = actor.itemTypes.class[0];
	if (actor.system._isSurvivor && cls) {
		const entries = (await survivorClassEntries()).filter((e) => e.level <= nivel);
		result.granted.push(...(await grantEntries(actor, cls, "class", entries)));
	}
	const locked = actor.items
		.filter((i) => {
			const g = grantedFlag(i);
			return ["path", "class"].includes(g?.kind) && g.level > nivel;
		})
		.map((i) => i.id);
	if (locked.length) {
		await actor.deleteEmbeddedDocuments("Item", locked, { opAutoGrant: true });
		result.removed.push(...locked);
	}
	return result;
}

/**
 * Habilidades de trilha/classe que o personagem recebe ao ir de `from` para `to` (para a tela de recompensa).
 * Lê só os índices dos compêndios; não depende de os itens já terem sido criados na ficha.
 * @returns {Promise<{name: string, img: string, uuid: string, summary: string, level: number}[]>}
 */
export async function newAbilitiesBetween(actor, from, to) {
	if (actor.type !== "agent") return [];
	const inRange = (e) => e.level > from && e.level <= to;
	const entries = [];
	for (const path of actor.itemTypes.path) {
		entries.push(...(await eligibleEntries(path)).filter(inRange).map((e) => ({ ...e, pathItem: path })));
	}
	if (actor.system._isSurvivor && actor.itemTypes.class[0]) entries.push(...(await survivorClassEntries()).filter(inRange));
	entries.sort((a, b) => a.level - b.level);
	return describeEntries(entries);
}

/** Vê cada habilidade como a tela mostra: nome limpo, ícone, resumo (e texto inteiro se foi cortado), link e variante. */
async function describeEntries(entries) {
	const result = [];
	for (const { pack, entry, level, pathItem } of entries) {
		const doc = await pack.getDocument(entry._id);
		const text = stripHtml(doc?.system?.description).replace(/\s+/g, " ").trim();
		const truncated = text.length > 170;
		result.push({
			name: entry.name,
			displayName: displayAbilityName(entry.name),
			img: doc?.img ?? entry.img ?? "icons/svg/item-bag.svg",
			uuid: doc?.uuid ?? `Compendium.${pack.collection}.${entry._id}`,
			summary: truncated ? `${text.slice(0, 167)}…` : text,
			full: truncated ? text : "",
			level,
			pathId: pathItem?.id ?? null,
			variant: pathItem ? variantOf(entry.name) : null,
		});
	}
	return result;
}

/**
 * O que a trilha recém-chegada na ficha entrega (para o cartão "Trilha recebida"): as habilidades liberadas pelo
 * nível atual, a próxima ainda bloqueada e se a trilha tem habilidades cadastradas.
 * @returns {Promise<{progress: number, granted: object[], next: {name: string, level: number}|null, hasAbilities: boolean}>}
 */
export async function pathReceivedInfo(actor, pathItem) {
	const progress = actor.system._progress ?? actor.system.nivel.value;
	const all = await pathAbilityEntries(pathItem.name);
	const eligible = (await eligibleEntries(pathItem)).filter((e) => e.level <= progress);
	const next = nextAbility(all.map((e) => ({ name: displayAbilityName(e.entry.name), level: e.level })), progress);
	return {
		progress,
		granted: await describeEntries(eligible.sort((a, b) => a.level - b.level).map((e) => ({ ...e, pathItem }))),
		next,
		hasAbilities: all.length > 0,
	};
}

/**
 * O jogador escolhe a versão de uma habilidade que tem variante (Anular Ritual ↔ Mesclar Elemento, Conjuração
 * Marcial ↔ Variante): guarda a escolha na trilha, tira a versão que a ficha já tinha e concede a escolhida.
 * @param {Item} pathItem trilha da ficha
 * @param {string} groupId grupo da variante (`variantOf(...).group`)
 * @param {string} chosenName nome (de exibição) da versão escolhida
 */
export function chooseVariant(actor, pathItem, groupId, chosenName) {
	return enqueue(actor, async () => {
		const wanted = normalizeName(displayAbilityName(chosenName));
		const variants = { ...(pathItem.getFlag(SYSTEM, "variants") ?? {}), [groupId]: displayAbilityName(chosenName) };
		await pathItem.setFlag(SYSTEM, "variants", variants);
		const stale = actor.items
			.filter((i) => i.type === "ability" && grantedFlag(i)?.source === pathItem.id)
			.filter((i) => variantOf(i.name)?.group === groupId && normalizeName(displayAbilityName(i.name)) !== wanted)
			.map((i) => i.id);
		if (stale.length) await actor.deleteEmbeddedDocuments("Item", stale, { opAutoGrant: true });
		return syncPathAbilitiesNow(actor);
	});
}

/** Esquece as habilidades que o dono apagou à mão e reconcede o que o nível libera (ação do Mestre). */
export function resetRevokedAbilities(actor) {
	return enqueue(actor, async () => {
		for (const path of actor.itemTypes.path) {
			if ((path.getFlag(SYSTEM, "revoked") ?? []).length) await path.unsetFlag(SYSTEM, "revoked");
		}
		return syncPathAbilitiesNow(actor);
	});
}

/** Rede de segurança: tira da ficha as habilidades concedidas que ficaram repetidas, mantendo a primeira. */
async function dropDuplicateGrants(actor) {
	const extra = duplicateGrantIds(actor.items.filter((i) => i.type === "ability").map((i) => ({ id: i.id, name: i.name, granted: grantedFlag(i) ?? null })));
	if (extra.length) await actor.deleteEmbeddedDocuments("Item", extra, { opAutoGrant: true });
}

/**
 * O dono apagou à mão uma habilidade que a trilha concedeu: guarda o nome na trilha para o nível seguinte não
 * devolvê-la. (Apagar a ficha inteira ou a trilha não chega aqui com a trilha ainda presente.)
 */
async function rememberRevoked(actor, item) {
	const granted = grantedFlag(item);
	if (granted?.kind !== "path") return;
	const pathItem = actor.items.get(granted.source);
	if (!pathItem || pathItem.type !== "path") return;
	const revoked = pathItem.getFlag(SYSTEM, "revoked") ?? [];
	if (isRevoked(item.name, revoked)) return;
	try {
		await pathItem.setFlag(SYSTEM, "revoked", [...revoked, displayAbilityName(item.name)]);
	} catch (err) {
		console.warn("Ordem Paranormal | Não foi possível lembrar a habilidade apagada:", err);
	}
}

function removeGranted(actor, sourceId) {
	return enqueue(actor, async () => {
		const ids = actor.items.filter((i) => grantedFlag(i)?.source === sourceId).map((i) => i.id);
		if (ids.length) await actor.deleteEmbeddedDocuments("Item", ids, { opAutoGrant: true });
	});
}

/**
 * Migração única: fichas antigas progrediam pelo NEX. Deriva o Nível do NEX
 * (somente quando o Nível ainda está no valor padrão 1).
 */
async function migrateNivelFromNex() {
	if (!game.user.isGM || game.settings.get(SYSTEM, "nivelMigratedFromNex")) return;
	for (const actor of game.actors) {
		if (actor.type !== "agent" || actor.system._isSurvivor) continue;
		const level = nexToLevel(actor.system.NEX.value);
		if (actor.system.nivel.value === 1 && level > 1) await actor.update({ "system.nivel.value": level });
	}
	await game.settings.set(SYSTEM, "nivelMigratedFromNex", true);
}

/**
 * Migração única: concede o que as regras já davam mas os compêndios não entregavam (poder de origem do
 * suplemento, habilidades da trilha Monstruoso, habilidades do Sobrevivente). Só adiciona o que falta.
 */
async function migrateAutoGrants() {
	if (!game.user.isGM || game.settings.get(SYSTEM, "autoGrantsMigrated")) return;
	for (const actor of game.actors) {
		if (actor.type !== "agent") continue;
		for (const origin of actor.itemTypes.origin) await grantOriginPower(actor, origin);
		await syncPathAbilities(actor);
	}
	await game.settings.set(SYSTEM, "autoGrantsMigrated", true);
}

/** O nível (agentes) ou o estágio (sobreviventes) mudou nesta atualização? */
const progressChanged = (changes) => changes?.system?.nivel?.value !== undefined || changes?.system?.stage?.value !== undefined;

export function registerLevelProgressionHooks() {
	game.settings.register(SYSTEM, "autoGrantsMigrated", { scope: "world", config: false, type: Boolean, default: false });
	Hooks.once("ready", () => migrateAutoGrants().catch((err) => console.error("Ordem Paranormal | Migração de habilidades falhou:", err)));

	game.settings.register(SYSTEM, "nivelMigratedFromNex", {
		scope: "world",
		config: false,
		type: Boolean,
		default: false,
	});
	Hooks.once("ready", () => migrateNivelFromNex().catch((err) => console.error("Ordem Paranormal | Migração de nível falhou:", err)));

	Hooks.on("createItem", async (item, options, userId) => {
		const actor = item.parent;
		if (userId !== game.user.id || actor?.documentName !== "Actor" || actor.type !== "agent") return;
		if (options?.opAutoGrant) return;
		try {
			if (item.type === "origin") {
				await grantOriginPower(actor, item);
			} else if (item.type === "path" || item.type === "class") {
				await syncPathAbilities(actor);
			}
		} catch (err) {
			console.error("Ordem Paranormal | Falha ao conceder habilidades automáticas:", err);
		}
	});

	Hooks.on("deleteItem", async (item, options, userId) => {
		const actor = item.parent;
		if (userId !== game.user.id || actor?.documentName !== "Actor" || actor.type !== "agent") return;
		if (options?.opAutoGrant) return;
		if (item.type === "ability") return rememberRevoked(actor, item);
		if (!["origin", "path", "class"].includes(item.type)) return;
		await removeGranted(actor, item.id);
	});

	// Guarda os máximos antes da mudança de nível para somar o ganho aos valores atuais.
	Hooks.on("preUpdateActor", (actor, changes, options) => {
		if (actor.type !== "agent" || !progressChanged(changes)) return;
		options.opMaxBefore = Object.fromEntries(MAX_KEYS.map((k) => [k, actor.system[k]?.max ?? 0]));
	});

	Hooks.on("updateActor", async (actor, changes, options, userId) => {
		if (userId !== game.user.id || actor.type !== "agent") return;
		if (!progressChanged(changes)) return;
		try {
			const before = options.opMaxBefore;
			if (before) {
				const gains = {};
				for (const k of MAX_KEYS) {
					const delta = (actor.system[k]?.max ?? 0) - before[k];
					if (delta > 0) gains[`system.${k}.value`] = Math.min(actor.system[k].value + delta, actor.system[k].max);
				}
				// Descer de nível: o valor atual não pode passar do novo máximo.
				for (const k of MAX_KEYS) {
					const res = actor.system[k];
					if (res && res.max > 0 && res.value > res.max) gains[`system.${k}.value`] = res.max;
				}
				if (Object.keys(gains).length) await actor.update(gains);
			}
			await syncPathAbilities(actor);
		} catch (err) {
			console.error("Ordem Paranormal | Falha ao aplicar evolução de nível:", err);
		}
	});
}
