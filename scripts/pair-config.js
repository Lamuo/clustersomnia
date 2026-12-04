// The configuration of a weapon pair, kept in the pair item's own sheet (so its description, image, name and the rest
// stay where they always were). A "Coppia" block is added to the weapon sheet of a pair item; every field saves as it
// is changed, and an empty field means "the default" (see pairConfig in weapon-pairs.js).

import { pairOf, pairConfig, autoName, pairWeapons } from "./weapon-pairs.js";
import { damageForSize } from "./weapon-size-damage.js";
import { openPairEffects } from "./pair-effects.js";

const MODULE_ID = "clustersomnia";
const t = (key, data) => (data ? game.i18n.format(`CLUSTERSOMNIA.${key}`, data) : game.i18n.localize(`CLUSTERSOMNIA.${key}`));
const esc = text => Handlebars.Utils.escapeExpression(text);

/** Opens the pair's sheet, where its configuration lives. */
export function openPairConfig(actor, itemId) {
  const item = actor.items.get(itemId);
  if (item && pairOf(item)) item.sheet.render(true);
}

// The name typed in the sheet is the pair's own name; naming it back to what the two weapons make clears it again.
Hooks.on("preUpdateItem", (item, changes) => {
  const pair = pairOf(item);
  if (!pair || typeof changes.name !== "string" || !item.parent) return;
  const name = changes.name.trim();
  foundry.utils.setProperty(changes, `flags.${MODULE_ID}.pair.config.name`, name === autoName(item.parent, pair) ? "" : name);
});

const row = (label, input) => `<div class="item-group-damage"><div class="input-group cs-pc-row">
    <span title="${esc(label)}">${esc(label)}</span><span class="sep"></span>${input}</div></div>`;
const numberInput = (name, value, placeholder, min) =>
  `<input type="number" class="input-group-textbox" name="${name}" value="${esc(value ?? "")}" placeholder="${esc(placeholder)}" step="1"${min != null ? ` min="${min}"` : ""}>`;
const textInput = (name, value) => `<input type="text" class="input-group-textbox" name="${name}" value="${esc(value ?? "")}" placeholder="—">`;

const hand = key => t(key).replace(/^mano\s+/i, "").replace(/^./, c => c.toUpperCase());

// One line per hand, like the system's attack roll row: the hand's name at the left, then its fields, each its own
// labelled box (at one target the secondary has no boon field, so the damage takes the room).
const field = (label, input, cls, base) => `<div class="item-group-damage ${cls}"><div class="input-group cs-pc-row">
    <span title="${esc(label)}">${esc(label)}</span><span class="sep"></span>${base ? `<span class="cs-pc-base" title="${esc(t("PairSheetBase"))}">${esc(base)} +</span>` : ""}${input}</div></div>`;
const handRow = (name, boons, damage, base) => `<div class="dl-item-section item-properties cs-damage-by-size cs-pair-sheet cs-pc-line"><b>${esc(name)}</b>
    <div class="dl-item-section-group">${boons ? field(t("PairSheetBoons"), boons, "cs-pc-f-boons") : ""}${field(t("PairSheetDamage"), damage, "cs-pc-f-damage", base)}</div></div>`;

/** The damage the weapon in a hand does on its own (the table by size counts), shown before the pair's extra. */
const baseDamage = (actor, weapon) => weapon ? (damageForSize(weapon, actor?.system?.characteristics?.size) ?? weapon.system?.action?.damage ?? "") : "";

function modeMarkup(config, mode, bases) {
  const main = config.hands.main;
  const off = config.hands.off;
  const defaultBanes = game.settings.get(MODULE_ID, mode === 2 ? "pairBanesTwo" : "pairBanesOne");
  return `<div class="dl-item-section item-properties cs-damage-by-size cs-pair-sheet">
    <b>${esc(t(mode === 1 ? "PairRollOneTarget" : "PairRollTwoTargets"))}</b>
    <div class="dl-item-section-column">
      ${row(t("PairConfigBanes"), numberInput(`banes-${mode}`, config.banes[mode], defaultBanes, 0))}
    </div></div>
    ${handRow(hand("PairsMain"), numberInput(`main-boons-${mode}`, main.boons[mode], "—"), textInput(`main-damage-${mode}`, main.damage[mode]), bases.main)}
    ${handRow(hand("PairsOff"), mode === 2 ? numberInput("off-boons-2", off.boons[2], "—") : "", textInput(`off-damage-${mode}`, off.damage[mode]), bases.off)}`;
}

Hooks.on("renderDLBaseItemSheet", (sheet, html) => {
  const item = sheet.document ?? sheet.item;
  const pair = pairOf(item);
  if (item?.type !== "weapon" || !pair) return;
  const root = html instanceof HTMLElement ? html : html[0] ?? sheet.element;
  const anchor = root.querySelector('input[name="system.action.damage"]')?.closest(".dl-item-section");
  if (!anchor) return;
  root.querySelectorAll(".cs-pair-sheet").forEach(element => element.remove());

  const editable = sheet.isEditable !== false;
  const config = pairConfig(pair);
  const choices = Object.keys(config.effects[1]).length + Object.keys(config.effects[2]).length;
  const weapons = pairWeapons(item.parent, pair);
  const bases = { main: baseDamage(item.parent, weapons.main), off: baseDamage(item.parent, weapons.off) };
  const wrapper = document.createElement("div");
  wrapper.className = "cs-pair-sheet-wrap";
  wrapper.innerHTML = `${modeMarkup(config, 1, bases)}${modeMarkup(config, 2, bases)}
    <div class="dl-item-section item-properties cs-damage-by-size cs-pair-sheet">
      <b>${esc(t("PairConfigOptions"))}</b>
      <div class="dl-item-section-column">
        <div class="item-group-damage"><div class="input-group cs-add cs-pc-effects" role="button" tabindex="0" title="${esc(t("PairConfigHint"))}">
          <span class="cs-add-label">${esc(t("PairFxButton"))}${choices ? ` · ${esc(t("PairFxChoices", { n: choices }))}` : ""}</span><span class="sep"></span>
          <a class="dl-clickable input-group-button" tabindex="-1"><i class="fa-solid fa-sliders"></i></a>
        </div></div>
        ${row(t("PairSheetNote"), textInput("note", config.note))}
      </div>
    </div>`;
  anchor.after(...wrapper.children);
  const fx = root.querySelector(".cs-pc-effects");
  const openFx = () => openPairEffects(item.parent, item.id);
  fx?.addEventListener("click", openFx);
  fx?.addEventListener("keydown", event => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openFx();
    }
  });
  if (!editable) {
    root.querySelectorAll(".cs-pair-sheet input").forEach(input => { input.disabled = true; });
    return;
  }

  const fields = [...root.querySelectorAll(".cs-pair-sheet")];
  const field = name => fields.map(section => section.querySelector(`[name="${name}"]`)).find(Boolean);
  const number = name => {
    const raw = field(name)?.value.trim();
    return raw === "" || raw == null || Number.isNaN(Number(raw)) ? null : Math.trunc(Number(raw));
  };
  const text = name => field(name)?.value.trim() ?? "";
  const save = async () => {
    await item.update({
      [`flags.${MODULE_ID}.pair.config`]: {
        name: config.name,
        banes: { 1: number("banes-1"), 2: number("banes-2") },
        hands: {
          main: { boons: { 1: number("main-boons-1"), 2: number("main-boons-2") }, damage: { 1: text("main-damage-1"), 2: text("main-damage-2") } },
          off: { boons: { 1: null, 2: number("off-boons-2") }, damage: { 1: text("off-damage-1"), 2: text("off-damage-2") } }
        },
        offBonuses: config.offBonuses,
        note: text("note")
      }
    });
  };
  for (const section of fields) section.addEventListener("change", () => save());
});
