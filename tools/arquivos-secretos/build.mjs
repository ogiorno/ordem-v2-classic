// Gera, a partir de content.mjs, tudo das 4 trilhas do Arquivos Secretos (idempotente; rodar da raiz foundry-dev):
//   node tools/arquivos-secretos/build.mjs
//  1. regras/12-arquivos-secretos/*.md  (texto das regras, com fonte e página)
//  2. systems/ordem-v2-classic/packs/_source/<pathX>/arquivos-secretos/<trilha>/*.json  (pastas e habilidades)
//  3. descrição dos itens "trilha" em packs/_source/paths/arquivos-secretos (deixa de dizer "veja o livro")
//  4. tools/arquivos-secretos/out/ops.json  (operações para aplicar nos compêndios vivos pelo mundo, como GM)
import fs from "node:fs";
import path from "node:path";
import { SOURCE_DIR, diceMarkup, htmlToBookText, slug, stableId, toHtml } from "../sah/lib.mjs";
import { SOURCE_ROOT, TRAILS, abilityName } from "./content.mjs";

const SYSTEM = "ordem-v2-classic";
const ROOT = path.resolve(".");
const REGRAS = path.join(ROOT, "regras", "12-arquivos-secretos");
const OUT = path.join(ROOT, "tools", "arquivos-secretos", "out");
const NOW = 1793000000000;
const ops = [];

const writeJson = (file, data) => {
	fs.mkdirSync(path.dirname(file), { recursive: true });
	fs.writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);
};
const stats = () => ({ compendiumSource: null, duplicateSource: null, exportSource: null, coreVersion: "14.365", systemId: SYSTEM, systemVersion: "7.3.3", createdTime: NOW, modifiedTime: NOW, lastModifiedBy: null });

function folderJson(id, name, parent, sort) {
	return { type: "Item", folder: parent, name, color: null, sorting: "a", description: "", flags: {}, _stats: stats(), _id: id, sort, _key: `!folders!${id}` };
}

const colored = (text) => `<span style="color: rgb(187, 40, 45)"><strong>${text}</strong></span>`;

/** Descrição do item "trilha": abertura + uma linha por habilidade, no mesmo formato das trilhas do livro. */
function pathDescription(trail) {
	const parts = [];
	if (trail.intro) parts.push(`<p>${toHtml(trail.intro).replace(/^<p>|<\/p>$/g, "")}</p>`);
	for (const a of trail.abilities) {
		const [first, ...rest] = a.text.split("\n\n");
		const head = `<p>${colored(`NEX ${a.nex}% - ${a.name}.`)} ${diceMarkup(escapeHtml(first))}</p>`;
		parts.push(head, ...rest.map((p) => `<p>${diceMarkup(escapeHtml(p))}</p>`));
	}
	if (trail.note) parts.push(`<p>${colored(`${trail.note.title}.`)} ${escapeHtml(trail.note.text)}</p>`);
	return parts.join("");
}
const escapeHtml = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function abilityItem(trail, ability, folderId) {
	const id = stableId(trail.pack, "ability", trail.slug, ability.nex);
	return {
		folder: folderId,
		name: abilityName(ability),
		type: "ability",
		_id: id,
		img: trail.icon,
		system: {
			id: 0,
			abilityType: "path",
			preRequisite: `Trilha: ${trail.name}`,
			description: toHtml(ability.text),
			chatDescription: "",
			activation: ability.act,
			cost: ability.cost,
			costType: "PE",
		},
		effects: [],
		sort: 0,
		ownership: { default: 0 },
		flags: {},
		_stats: stats(),
		_key: `!items!${id}`,
	};
}

function buildPack(trail, index) {
	const packDir = path.join(SOURCE_DIR, trail.pack, "arquivos-secretos");
	const rootId = stableId(trail.pack, "folder", "arquivos-secretos");
	const trailId = stableId(trail.pack, "folder", trail.slug);
	const rootFolder = folderJson(rootId, "Arquivos Secretos", null, 900000);
	const trailFolder = folderJson(trailId, trail.name, rootId, 100000 * (index + 1));
	writeJson(path.join(packDir, "_folder.json"), rootFolder);
	writeJson(path.join(packDir, trail.slug, "_folder.json"), trailFolder);
	ops.push({ pack: trail.pack, kind: "folder", id: rootId, data: stripKey(rootFolder) });
	ops.push({ pack: trail.pack, kind: "folder", id: trailId, data: stripKey(trailFolder) });
	for (const ability of trail.abilities) {
		const item = abilityItem(trail, ability, trailId);
		const file = `nex-${ability.nex}-${slug(ability.name.normalize("NFD").replace(/[̀-ͯ]/g, ""))}.json`;
		writeJson(path.join(packDir, trail.slug, file), item);
		ops.push({ pack: trail.pack, kind: "item", id: item._id, data: stripKey(item) });
	}
}

const stripKey = ({ _key, ...rest }) => rest;

function updatePathItem(trail) {
	const dir = path.join(SOURCE_DIR, "paths", "arquivos-secretos");
	const file = fs.readdirSync(dir, { recursive: true }).map((f) => path.join(dir, f)).find((f) => f.endsWith(".json") && !f.endsWith("_folder.json") && JSON.parse(fs.readFileSync(f, "utf8")).name === trail.name);
	if (!file) throw new Error(`item de trilha não encontrado: ${trail.name}`);
	const json = JSON.parse(fs.readFileSync(file, "utf8"));
	const description = pathDescription(trail);
	json.system.description = description;
	writeJson(file, json);
	ops.push({ pack: "paths", kind: "description", id: json._id, name: trail.name, description });
}

function regrasMarkdown(trail) {
	const { issue, page, file, heading } = trail.book;
	const lines = [
		`# ${trail.name}`,
		"",
		`Fonte: Ordem Paranormal RPG — Arquivos Secretos #${String(issue).padStart(2, "0")}, p. ${page} (“${heading}”). Arquivo: \`${SOURCE_ROOT}\\${file}\` (página ${trail.book.pdfPage} do PDF).`,
		"",
		trail.general ? "Classe: **trilha geral** (regra opcional): qualquer classe pode escolhê-la." : `Classe: ${trail.classe}.`,
		"",
	];
	if (trail.intro) lines.push(trail.intro, "");
	for (const a of trail.abilities) {
		const act = a.act === "passive" ? "passiva" : a.act === "free" ? "ação livre" : a.act === "default" ? "ação padrão" : "ação de interlúdio";
		lines.push(`## NEX ${a.nex}% - ${a.name}`, "", `Ativação: ${act}${a.cost ? ` (${a.cost} PE)` : ""}.`, "", a.text.replace("[d]", "d20"), "");
	}
	if (trail.note) lines.push(`## ${trail.note.title}`, "", trail.note.text, "");
	lines.push("Nota: o símbolo gráfico do dado foi convertido em `d20`, como no restante de `regras/`.", "");
	return lines.join("\n");
}

function buildRegras() {
	fs.mkdirSync(REGRAS, { recursive: true });
	const index = ["# Arquivos Secretos — trilhas", "", "Trilhas transcritas das revistas do Arquivos Secretos (texto conferido contra a imagem da página). O livro básico e o Sobrevivendo ao Horror ficam nos outros capítulos de `regras/`.", ""];
	TRAILS.forEach((trail, i) => {
		const name = `${String(i + 1).padStart(2, "0")}-${trail.slug}.md`;
		fs.writeFileSync(path.join(REGRAS, name), regrasMarkdown(trail));
		const where = trail.general ? "trilha geral" : trail.classe;
		index.push(`- [${trail.name}](${name}) — ${where}; Arquivos Secretos #${String(trail.book.issue).padStart(2, "0")}, p. ${trail.book.page}.`);
	});
	index.push("", "Gerado por `tools/arquivos-secretos/build.mjs` a partir de `tools/arquivos-secretos/content.mjs`.", "");
	fs.writeFileSync(path.join(REGRAS, "INDICE.md"), index.join("\n"));
}

TRAILS.forEach((trail, i) => {
	buildPack(trail, i);
	updatePathItem(trail);
});
buildRegras();
fs.mkdirSync(OUT, { recursive: true });
writeJson(path.join(OUT, "ops.json"), ops);
console.log(`ok: ${TRAILS.length} trilhas, ${ops.length} operações → tools/arquivos-secretos/out/ops.json`);
// confere o round-trip do texto (HTML → texto do livro) para pegar erro de escape cedo
for (const trail of TRAILS) {
	for (const a of trail.abilities) {
		const back = htmlToBookText(toHtml(a.text)).trim();
		if (back.replace(/\s+/g, " ") !== a.text.replace(/\s+/g, " ").replace(/–\[d\]/g, "–[d]")) throw new Error(`texto muda no round-trip: ${trail.name} / ${a.name}`);
	}
}
