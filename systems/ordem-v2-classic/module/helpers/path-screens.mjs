/**
 * Telas das trilhas: o seletor "Escolha sua trilha" (aberto pela tela de nível) e o cartão "Trilha recebida"
 * (quando uma trilha chega numa ficha, mostra o que o nível atual já liberou). Regras puras em path-rules.mjs;
 * concessão em level-progression.mjs. Spec: docs/spec-trilhas.md.
 */
import { shouldShowLevelUp } from "./level-up-rules.mjs";
import { chooseVariant, pathAbilityEntries, pathReceivedInfo, resetRevokedAbilities } from "./level-progression.mjs";
import { actorClassKey, displayAbilityName, needsPathChoice, pathClassKey, pathsForClass, prerequisiteOf, taglineOf } from "./path-rules.mjs";

const SYSTEM = "ordem-v2-classic";
const PATH_PACK = `${SYSTEM}.paths`;
const esc = (text) => foundry.utils.escapeHTML(String(text ?? ""));
const t = (key, data) => (data ? game.i18n.format(key, data) : game.i18n.localize(key));

let current = null;

function closeOverlay() {
	if (!current) return;
	document.removeEventListener("keydown", current.onKey, true);
	const el = current.el;
	current = null;
	el.classList.add("is-closing");
	setTimeout(() => el.remove(), 250);
}

function openOverlay(html, bind) {
	closeOverlay();
	const el = document.createElement("div");
	el.className = "op-levelup-overlay op-path-overlay";
	el.innerHTML = html;
	document.body.append(el);
	const onKey = (event) => {
		if (event.key !== "Escape") return;
		event.stopPropagation();
		closeOverlay();
	};
	document.addEventListener("keydown", onKey, true);
	el.addEventListener("click", (event) => {
		if (event.target === el) closeOverlay();
	});
	el.querySelectorAll(".op-path-close").forEach((b) => b.addEventListener("click", closeOverlay));
	el.querySelectorAll("a.content-link[data-uuid]").forEach((a) =>
		a.addEventListener("click", async (event) => {
			event.preventDefault();
			(await fromUuid(a.dataset.uuid))?.sheet?.render(true);
		}),
	);
	current = { el, onKey };
	bind?.(el);
	requestAnimationFrame(() => el.classList.add("is-open"));
	return el;
}

/** Trilhas que a classe do personagem pode escolher, com descrição curta e as habilidades de cada uma. */
export async function listChoosablePaths(actor) {
	const classKey = actorClassKey(actor.itemTypes.class[0]?.name, actor.system._isSurvivor);
	const pack = game.packs.get(PATH_PACK);
	if (!pack) return [];
	const index = (await pack.getIndex({ fields: ["folder", "type"] })).filter((e) => e.type === "path");
	const chainOf = (folder) => {
		const chain = [];
		for (let f = folder; f; f = f.folder) chain.unshift(f.name);
		return chain;
	};
	const basics = index.map((entry) => {
		const chain = chainOf(pack.folders.get(entry.folder));
		return { id: entry._id, name: entry.name, classKey: pathClassKey(chain), source: chain[0] ?? "" };
	});
	const chosen = pathsForClass(basics, classKey);
	const result = [];
	for (const p of chosen) {
		const doc = await pack.getDocument(p.id);
		const abilities = (await pathAbilityEntries(p.name)).sort((a, b) => a.level - b.level);
		result.push({
			...p,
			img: doc?.img ?? "icons/svg/item-bag.svg",
			uuid: doc?.uuid ?? `Compendium.${PATH_PACK}.${p.id}`,
			tagline: taglineOf(doc?.system?.description),
			prerequisite: prerequisiteOf(doc?.system?.description),
			abilities: abilities.map((a) => displayAbilityName(a.entry.name)),
		});
	}
	return result;
}

function pathRow(p) {
	const abilities = p.abilities.length
		? `<small class="op-path-abilities">${p.abilities.map(esc).join(" · ")}</small>`
		: `<small class="op-path-abilities is-empty">${esc(t("op.path.noAbilities"))}</small>`;
	const prereq = p.prerequisite ? `<small class="op-path-prereq"><i class="fa-solid fa-triangle-exclamation"></i> ${esc(p.prerequisite)}</small>` : "";
	return `<li class="op-path-row" data-path-id="${esc(p.id)}">
		<img src="${esc(p.img)}" alt="">
		<div>
			<b><a class="content-link" data-uuid="${esc(p.uuid)}">${esc(p.name)}</a> <em class="op-path-source">${esc(p.source)}</em></b>
			${p.tagline ? `<p>${esc(p.tagline)}</p>` : ""}${prereq}${abilities}
		</div>
		<button type="button" class="op-path-pick" data-path-id="${esc(p.id)}"><i class="fa-solid fa-signs-post"></i> ${esc(t("op.path.pick"))}</button>
	</li>`;
}

/** HTML do seletor (separado para ser testado). */
export function buildPathChooserHTML({ actorName, paths }) {
	const rows = paths.map(pathRow).join("");
	return `<div class="op-levelup-card op-path-card" role="dialog" aria-modal="true" aria-label="${esc(t("op.path.chooseTitle"))}">
		<header class="op-path-head"><span class="op-lu-kicker">${esc(t("op.path.chooseTitle"))}</span><p>${esc(t("op.path.chooseHint", { name: actorName }))}</p></header>
		<div class="op-lu-body">${rows ? `<ul class="op-lu-list op-path-list">${rows}</ul>` : `<p class="op-lu-empty">${esc(t("op.path.noneForClass"))}</p>`}</div>
		<footer><button type="button" class="op-path-close"><i class="fa-solid fa-xmark"></i> ${esc(t("op.path.later"))}</button></footer>
	</div>`;
}

/** Abre o seletor de trilha do personagem. A trilha escolhida entra na ficha e dispara o cartão "Trilha recebida". */
export async function openPathChooser(actor) {
	const paths = await listChoosablePaths(actor);
	return openOverlay(buildPathChooserHTML({ actorName: actor.name, paths }), (el) => {
		el.querySelectorAll(".op-path-pick").forEach((button) =>
			button.addEventListener("click", async () => {
				el.querySelectorAll(".op-path-pick").forEach((b) => (b.disabled = true));
				try {
					if (actor.itemTypes.path.length) return closeOverlay();
					const doc = await game.packs.get(PATH_PACK).getDocument(button.dataset.pathId);
					closeOverlay();
					await actor.createEmbeddedDocuments("Item", [doc.toObject()]);
				} catch (error) {
					console.error("Ordem Paranormal | Falha ao escolher a trilha:", error);
					ui.notifications.error(t("op.path.chooseError"));
				}
			}),
		);
	});
}

/** Esta ficha ainda precisa de trilha? (nível 2 em diante, sem trilha, classe conhecida). */
export function actorNeedsPath(actor) {
	return needsPathChoice({
		level: actor.system._progress ?? actor.system.nivel?.value ?? 1,
		hasPath: actor.itemTypes.path.length > 0,
		classKey: actorClassKey(actor.itemTypes.class[0]?.name, actor.system._isSurvivor),
	});
}

function abilityRow(a, { canSwap }) {
	const swap = canSwap && a.variant
		? `<button type="button" class="op-path-swap" data-path-id="${esc(a.pathId)}" data-group="${esc(a.variant.group)}" data-name="${esc(a.variant.name)}"><i class="fa-solid fa-right-left"></i> ${esc(t("op.path.swapFor", { name: displayAbilityName(a.variant.name) }))}</button>`
		: "";
	const more = a.full
		? ` <button type="button" class="op-lu-more" data-short="${esc(a.summary)}" data-full="${esc(a.full)}">${esc(t("op.path.more"))}</button>`
		: "";
	return `<li class="op-lu-ability">
		<img src="${esc(a.img)}" alt="">
		<div><b><a class="content-link" data-uuid="${esc(a.uuid)}">${esc(a.displayName)}</a></b> <em class="op-path-level">${esc(t("op.levelUp.levelShort", { level: a.level }))}</em>
		<p><span class="op-lu-text">${esc(a.summary)}</span>${more}</p>${swap}</div>
	</li>`;
}

/** HTML do cartão "Trilha recebida" (separado para ser testado). */
export function buildPathReceivedHTML({ actorName, pathName, img, tagline, progress, survivor, granted, next, hasAbilities }) {
	const unit = survivor ? t("op.path.stage") : t("op.path.level");
	const list = granted.length
		? `<section><h3>${esc(t("op.path.granted"))}</h3><ul class="op-lu-list">${granted.map((a) => abilityRow(a, { canSwap: true })).join("")}</ul></section>`
		: "";
	const empty = !hasAbilities
		? `<p class="op-lu-empty op-path-warn"><i class="fa-solid fa-circle-info"></i> ${esc(t("op.path.noAbilitiesLong"))}</p>`
		: !granted.length
			? `<p class="op-lu-empty">${esc(t("op.path.nothingYet", { unit: unit.toLowerCase(), level: progress }))}</p>`
			: "";
	const nextLine = hasAbilities
		? `<p class="op-lu-round op-path-next"><i class="fa-solid fa-forward"></i> ${esc(next ? t("op.path.next", { name: next.name, unit: unit.toLowerCase(), level: next.level }) : t("op.path.complete"))}</p>`
		: "";
	return `<div class="op-levelup-card op-path-card" role="dialog" aria-modal="true" aria-label="${esc(t("op.path.receivedTitle"))}">
		<header class="op-path-head">
			<span class="op-lu-kicker">${esc(t("op.path.receivedTitle"))}</span>
			<div class="op-lu-who"><img src="${esc(img)}" alt=""><div><b>${esc(pathName)}</b><span>${esc(actorName)} · ${esc(unit)} ${esc(progress)}</span></div></div>
			${tagline ? `<p class="op-path-tagline">${esc(tagline)}</p>` : ""}
		</header>
		<div class="op-lu-body">${list}${empty}${nextLine}</div>
		<footer><button type="button" class="op-lu-close op-path-close"><i class="fa-solid fa-check"></i> ${esc(t("op.levelUp.continue"))}</button></footer>
	</div>`;
}

/** Mostra o cartão "Trilha recebida" da trilha dada. */
export async function showPathReceived(actor, pathItem) {
	const info = await pathReceivedInfo(actor, pathItem);
	const html = buildPathReceivedHTML({
		actorName: actor.name,
		pathName: pathItem.name,
		img: pathItem.img,
		tagline: taglineOf(pathItem.system?.description),
		survivor: Boolean(actor.system._isSurvivor),
		...info,
	});
	return openOverlay(html, (el) => {
		el.querySelectorAll(".op-lu-more").forEach((button) =>
			button.addEventListener("click", () => {
				const text = button.parentElement.querySelector(".op-lu-text");
				const expanded = button.dataset.open === "1";
				text.textContent = expanded ? button.dataset.short : button.dataset.full;
				button.dataset.open = expanded ? "0" : "1";
				button.textContent = t(expanded ? "op.path.more" : "op.path.less");
			}),
		);
		el.querySelectorAll(".op-path-swap").forEach((button) =>
			button.addEventListener("click", async () => {
				button.disabled = true;
				await chooseVariant(actor, actor.items.get(button.dataset.pathId), button.dataset.group, button.dataset.name);
				closeOverlay();
				await showPathReceived(actor, pathItem);
			}),
		);
		el.querySelector(".op-path-close")?.focus();
	});
}

export function registerPathScreens() {
	// Trilha chegou numa ficha de agente: quem é dono (ou o Mestre, se não há jogador dono conectado) vê o que ela entregou.
	Hooks.on("createItem", async (item, options, userId) => {
		const actor = item.parent;
		if (item.type !== "path" || actor?.documentName !== "Actor" || actor.type !== "agent") return;
		if (options?.opAutoGrant || options?.opNoCard) return;
		const isOwner = actor.testUserPermission(game.user, "OWNER");
		const activePlayerOwners = game.users.filter((u) => u.active && !u.isGM && actor.testUserPermission(u, "OWNER")).length;
		if (!shouldShowLevelUp({ isGM: game.user.isGM, isOwner, isUpdater: userId === game.user.id, activePlayerOwners })) return;
		try {
			const info = await pathReceivedInfo(actor, item);
			// Nada a mostrar: trilha com habilidades, mas o nível ainda não libera nenhuma (ex.: personagem de nível 1).
			if (info.hasAbilities && !info.granted.length) return;
			await showPathReceived(actor, item);
		} catch (err) {
			console.error("Ordem Paranormal | Falha ao mostrar a trilha recebida:", err);
		}
	});

	Hooks.once("ready", () => {
		game.system.paths = { choose: openPathChooser, received: showPathReceived, resetRevoked: resetRevokedAbilities, close: closeOverlay };
	});
}
