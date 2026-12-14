import { areaMax } from "./zone-area-app.js";
import { areaModeOf } from "./zone-data.js";
import { cardItem } from "./challenge-requests.js";

const MODULE_ID = "clustersomnia";

// A weapon, spell or talent can reach beyond its own zone and hit an area. The sheet has two blocks of chips, drawn like
// the healing options (healing-options.js): "Distance" on its own (a pistol or a single shot uses it with no area), and
// "Area" (shape, measure, impact, zones, who) under a spell's "Area" text, and near the top of a weapon's or a talent's sheet.
// Distances have names: Short (the user's own zone), Medium (up to 1 zone away), Long (up to 3), Extreme (no limit, stored as 99).
//   rangeZones  `clustersomnia.rangeZones`  how far from the user the shot or the area can ORIGINATE, in zones (0, 1, 3 or 99 = no limit); one choice.
//               Empty: the user's own zone.
//   areaReach   `clustersomnia.areaReach`   how far from the origin the area can reach, in zones (0, 1, 3 or 99), one choice.
//               Empty: Short (the origin's own zone). A meteor falling Long from its caster with a Medium impact and 3 areas
//               hits at most 3 zones, none more than 1 zone from where it fell.
//   areaZones   `clustersomnia.areaZones`   how many zones the area can cover, a number from 1. Empty: one.
//   areaWho     `clustersomnia.areaWho`     "all" (default: everybody but the user), "ally", "enemy" or "everyone" (the user too)
// With any of these set, the item's chat card swaps the map template button for "Choose targets" (pick-targets.js): the
// user picks a distance and that many zones, and one draw says who is hit. How many creatures an area can hit comes
// from the shape and measure of the area block, which are stored in the system's template fields (`activatedEffect.target`,
// the compendium's data) and counted by the rule mode in `areaMax`. The system's own template section is hidden.

const WHO = ["all", "ally", "enemy", "everyone"];
/** The Extreme distance: no limit. */
export const UNLIMITED = 99;
const RANGE = [0, 1, 3, UNLIMITED];
const REACH = [0, 1, 3, UNLIMITED];

/** The system's template type -> the shape `areaMax` counts by. A flat circle is a cylinder with no height. */
const SHAPE_OF = {
  circle: "cylinder",
  cylinder: "cylinder",
  hemisphere: "sphere",
  sphere: "sphere",
  cone: "cone",
  cube: "cube",
  square: "cube",
  line: "line"
};

const t = (key, data) => (data ? game.i18n.format(`CLUSTERSOMNIA.ItemArea.${key}`, data) : game.i18n.localize(`CLUSTERSOMNIA.ItemArea.${key}`));
const shapeName = shape => game.i18n.localize(`CLUSTERSOMNIA.Zones.Shape_${shape}`);
const esc = text => Handlebars.Utils.escapeExpression(String(text ?? ""));

/** A flag as a list: one number, or the list that an older version stored. */
function rawList(item, flag) {
  const value = item?.getFlag?.(MODULE_ID, flag);
  if (Array.isArray(value)) return value;
  return value === undefined || value === null || value === "" ? [] : [value];
}

/** The choice among `allowed` (the lowest if an older list holds several), as a list of at most one; empty when not set. */
function singleOf(item, flag, allowed) {
  const list = rawList(item, flag).map(Number);
  const value = allowed.find(entry => list.includes(entry));
  return value === undefined ? [] : [value];
}

/** How far from the user the shot or the area can originate, in zones (0 = the same zone), as a list of at most one. Empty when not set. */
export const rangeZonesOf = item => singleOf(item, "rangeZones", RANGE);
/** How far from its origin the item's area can reach, in zones, as a list of at most one. Empty when not set (Short). */
export const areaReachOf = item => singleOf(item, "areaReach", REACH);
/** How many zones the item's area can cover (a number, 1 or more), as a list of at most one. Empty when not set. */
export const areaZonesOf = item => {
  const count = Math.floor(Number(rawList(item, "areaZones")[0]));
  return count >= 1 ? [Math.min(count, 99)] : [];
};
/** Who the area can hit: "all" (default, the user left out), "ally", "enemy" or "everyone" (the user included). */
export const areaWhoOf = item => {
  const who = item?.getFlag?.(MODULE_ID, "areaWho");
  return WHO.includes(who) ? who : "all";
};
/**
 * True when the item has an area to draw targets from: a number of zones, an impact or a limited target. A distance alone
 * (a pistol, a single shot from far away) is only information on the card: nobody is rolled for, it has no "Choose
 * targets" and it keeps the system's own buttons.
 */
export const usesZones = item => areaZonesOf(item).length > 0 || areaReachOf(item).length > 0 || areaWhoOf(item) !== "all";

/** The name of a distance and what it means in zones. */
export const distanceName = value => t(`Dist_${value}`);
export const distanceTip = value => (value === 0 ? t("ZoneItself") : value === 1 ? t("UpToOne") : value >= UNLIMITED ? t("NoLimit") : t("UpToZones", { n: value }));

/**
 * What an item's template amounts to under a rule mode: the shape, the measure, and how many creatures it hits.
 * The template stores one number per shape (a line only its length), so a line counts by a width of 1 in the
 * classic mode, which asks for the width.
 */
export function templateInfo(item, mode = areaModeOf()) {
  const target = item?.system?.activatedEffect?.target;
  const shape = SHAPE_OF[target?.type];
  const size = Number(target?.value);
  if (!shape || !Number.isFinite(size) || size <= 0) return null;
  const counted = shape === "line" && mode === "classic" ? 1 : size;
  return { type: target.type, shape, size, mode, count: areaMax(shape, counted, mode) };
}

// ---- Chat ----

/**
 * What the card says, as the system's own blocks (`.roll20`: a heading and a line under it): "Area of effect" with the
 * measure and how many creatures it hits under the active rule mode (the shape and the mode in the tooltip), "Distance"
 * and "Areas hit" with the configured options (`0/1`). A spell's own "Area" text is replaced by them, and its "Special"
 * goes right under.
 */
function infoMarkup(item) {
  const info = templateInfo(item);
  const range = rangeZonesOf(item);
  const area = areaZonesOf(item);
  const reach = areaReachOf(item);
  const who = areaWhoOf(item);
  const block = (title, body, tip = "") =>
    `<div class="roll20 cs-ia-block-chat"${tip ? ` title="${esc(tip)}"` : ""}><div class="header">${esc(title)}</div><div class="body">${body}</div></div>`;
  // "Short (the zone itself)": the name and, beside it, what it comes to in zones.
  const named = value => `${esc(distanceName(value))} (${esc(distanceTip(value).toLowerCase())})`;
  const line = (label, value) => `<div><b>${esc(label)}:</b> ${value}</div>`;
  let out = "";
  // Distance first: the origin point (how far from the user), then how far from the origin the area reaches.
  if (range.length || reach.length) {
    out += block(t("ChatDistance"), line(t("ChatOrigin"), named(range[0] ?? 0)) + (reach.length || area.length || info ? line(t("ChatFromOrigin"), named(reach[0] ?? 0)) : ""));
  }
  // Area of effect: the measure and creatures, how many zones, who.
  const parts = [];
  if (info) parts.push(t("ChatAreaBody", { size: info.size, count: info.count }));
  if (area.length) parts.push(t(area[0] === 1 ? "ChatAreaZone" : "ChatAreaZones", { n: area[0] }));
  if (who !== "all") parts.push(t(`Who_${who}`));
  if (parts.length) {
    const tip = info ? `${shapeName(info.shape)} · ${t("PillShapeTip", { count: info.count, mode: game.i18n.localize(`CLUSTERSOMNIA.Zones.AreaMode_${info.mode}`) })}` : "";
    out += block(t("ChatArea"), esc(parts.join(" · ")), tip);
  }
  return out;
}

/** The "Choose targets" button, when the item has an area. */
function buttonMarkup(item) {
  return usesZones(item)
    ? `<div class="combatactions cs-pick-targets dl-clickable"><div class="header"><i class="fa-solid fa-bullseye"></i><div>${esc(t("Pick"))}</div></div></div>`
    : "";
}

/** The spell card's block with this heading (its "Area" text, its "Special"), by the system's own heading. */
function spellBlock(card, key) {
  const title = game.i18n.localize(key).trim();
  return [...card.querySelectorAll(".roll20")].find(block => block.querySelector(":scope > .header")?.textContent.trim() === title) ?? null;
}

function decorateChat(root) {
  for (const card of root?.querySelectorAll?.(".demonlord") ?? []) {
    if (card.dataset.csItemArea || card.closest(".cs-duo")) continue;
    const place = card.querySelector(".place-template[data-item-uuid]");
    let item = card.dataset.itemId ? cardItem(card) : null;
    if (!item && place) {
      try { item = fromUuidSync(place.dataset.itemUuid); } catch { /* an item that is gone leaves the card as it was */ }
    }
    if (!item) continue;
    card.dataset.csItemArea = "1";
    const info = infoMarkup(item);
    const button = buttonMarkup(item);
    if (!info && !button) continue;
    // Before the template button, or before the GM-only block holding it (creatures), so everybody reads it; a card
    // without the button gets it before its first GM block, or at the end.
    const anchor = place?.closest(".gmonly") ?? place ?? card.querySelector(".gmonly");
    const put = (where, markup) => where ? where.insertAdjacentHTML("beforebegin", markup) : card.insertAdjacentHTML("beforeend", markup);
    // A spell's blocks take the place of its "Area" text (which is dropped), and its "Special" follows them.
    const own = info ? spellBlock(card, "DL.SpellRollArea") : null;
    const special = info ? spellBlock(card, "DL.SpellRollSpecial") : null;
    if (own) {
      own.insertAdjacentHTML("beforebegin", info);
      own.remove();
      if (special) {
        const last = [...card.querySelectorAll(".cs-ia-block-chat")].at(-1);
        last?.after(special);
      }
    } else if (info) {
      put(anchor, info);
    }
    put(anchor, button);
    // The map template is not used with zones: its button gives way to "Choose targets".
    if (usesZones(item)) place?.remove();
    card.querySelector(".cs-pick-targets")?.addEventListener("click", async event => {
      event.preventDefault();
      const { PickTargetsApp } = await import("./pick-targets.js");
      PickTargetsApp.open(item, casterOf(card, item));
    });
  }
}

/** The token that used the item: the card's own token, else the first token of its actor on this scene. */
function casterOf(card, item) {
  const { tokenId, actorId } = card.dataset;
  const token = (tokenId && canvas.scene?.tokens.get(tokenId))
    || canvas.scene?.tokens.find(entry => entry.actorId === (actorId ?? item.parent?.id));
  return token ?? null;
}

// Registered at load, not on `ready`: the chat log draws its first messages before `ready`.
Hooks.on("renderChatMessage", (_message, html) => decorateChat(html instanceof HTMLElement ? html : html[0]));

// ---- The item sheet ----

const SHAPES = ["cube", "sphere", "cylinder", "cone", "line"];
const TARGET = "system.activatedEffect.target";

/** The rows of chips: one choice each (they exclude one another), the lit one clears it. `get` says which chip is lit. */
const FLAG_ROWS = {
  rangeZones: { label: "Distance", tip: "DistanceTip", values: RANGE, get: rangeZonesOf, chip: distanceName, chipTip: distanceTip },
  areaReach: { label: "Reach", tip: "ReachTip", values: REACH, get: areaReachOf, chip: distanceName, chipTip: distanceTip },
  areaWho: { label: "Who", tip: "WhoTip", values: WHO, get: item => [areaWhoOf(item)], chip: value => t(`Who_${value}`) }
};

function chipsRow(item, flag, editable) {
  const row = FLAG_ROWS[flag];
  const chosen = row.get(item);
  // Not `cs-ho-row`: healing-options.js removes every element with that class on each render. The chips and the row
  // layout are the healing ones through the CSS.
  return `<div class="dl-item-section item-properties cs-ia-row" data-flag="${flag}">
      <b title="${esc(t(row.tip))}">${esc(t(row.label))}</b>
      <div class="cs-ho-chips" role="radiogroup" aria-label="${esc(t(row.label))}">
        ${row.values.map(value => `<button type="button" class="cs-ho-chip" role="radio" aria-checked="${chosen.includes(value)}" data-value="${value}" title="${esc(row.chipTip ? row.chipTip(value) : t(row.tip))}"${editable ? "" : " disabled"}>${esc(row.chip(value))}</button>`).join("")}
      </div>
    </div>`;
}

/** The shape and the measure, kept in the system's own template fields so the compendium's data stays in use. */
function shapeRows(item, editable) {
  const target = item.system?.activatedEffect?.target;
  const shape = SHAPE_OF[target?.type] ?? "";
  const size = Number(target?.value) > 0 ? Number(target.value) : "";
  const sizeLabel = shape ? game.i18n.localize(`CLUSTERSOMNIA.Zones.AreaSize_${shape}`) : t("SizeNone");
  return `<div class="dl-item-section item-properties cs-ia-row" data-row="shape">
      <b title="${esc(t("ShapeTip"))}">${esc(t("Shape"))}</b>
      <div class="cs-ho-chips" role="radiogroup" aria-label="${esc(t("Shape"))}">
        ${SHAPES.map(value => `<button type="button" class="cs-ho-chip" role="radio" aria-checked="${shape === value}" data-value="${value}" title="${esc(t("ShapeTip"))}"${editable ? "" : " disabled"}>${esc(shapeName(value))}</button>`).join("")}
      </div>
    </div>
    <div class="dl-item-section item-properties cs-ia-row" data-row="size">
      <b title="${esc(t("SizeTip"))}">${esc(sizeLabel)}</b>
      <input type="number" class="input-group-textbox cs-ia-size" data-field="size" min="0" step="1" value="${esc(size)}" title="${esc(t("SizeTip"))}"${editable ? "" : " disabled"}>
    </div>`;
}

/** How many zones one use can cover: a plain number, like the measure. */
function countRow(item, editable) {
  const count = areaZonesOf(item)[0] ?? "";
  return `<div class="dl-item-section item-properties cs-ia-row" data-row="count">
      <b title="${esc(t("AreaTip"))}">${esc(t("Area"))}</b>
      <input type="number" class="input-group-textbox cs-ia-size" data-field="count" min="1" max="99" step="1" placeholder="1" value="${esc(count)}" title="${esc(t("AreaTip"))}"${editable ? "" : " disabled"}>
    </div>`;
}

/** The sections the blocks go in: the distance after a spell's "Target", the area after its "Area" text; on a weapon, before "Hands"; on a talent, after "Uses". */
function placeBlocks(root, distance, area) {
  const section = selector => root.querySelector(selector)?.closest(".dl-item-section");
  const text = section('input[name="system.area"]');
  if (text) {
    (section('input[name="system.target"]') ?? text).after(distance);
    return text.after(area);
  }
  const hands = section('select[name="system.hands"]');
  if (hands) return hands.before(distance, area);
  const uses = section('input[name="system.uses.value"]');
  if (uses) return uses.after(distance, area);
  section(`input[name="${TARGET}.value"]`)?.before(distance, area);
}

/** The system's own "Measured template" section (units, type, texture) is not used: the area block holds its shape and measure. */
function hideTemplateSection(root) {
  const section = root.querySelector(`[name="${TARGET}.value"]`)?.closest(".dl-item-section");
  if (!section) return;
  if (section.previousElementSibling?.tagName === "HR") section.previousElementSibling.hidden = true;
  section.hidden = true;
}

// A change re-draws the whole sheet and the system's tab starts at the top again; the fields of the system itself don't
// show it. So a change made here remembers how far the tab was scrolled and puts it back after the redraw (a flag
// change can draw twice, hence the short window instead of a single use).
const scrolled = new Map();
const scrollerOf = element => element.closest(".tab.scrollable") ?? element.closest(".scrollable");
function rememberScroll(sheet, element) {
  const scroller = scrollerOf(element);
  if (scroller) scrolled.set(sheet.id, { top: scroller.scrollTop, tab: scroller.dataset.tab, at: Date.now() });
}
function restoreScroll(sheet, root) {
  const memo = scrolled.get(sheet.id);
  if (!memo || Date.now() - memo.at > 1500) return;
  const apply = () => {
    const scroller = (memo.tab && root.querySelector(`.tab.scrollable[data-tab="${memo.tab}"]`)) || root.querySelector(".tab.scrollable.active");
    if (scroller) scroller.scrollTop = memo.top;
  };
  apply();
  requestAnimationFrame(apply);
  setTimeout(apply, 80);
}

Hooks.on("renderDLBaseItemSheet", (sheet, html) => {
  const item = sheet.document ?? sheet.item;
  const root = html instanceof HTMLElement ? html : html[0] ?? sheet.element;
  if (!item || !root || !["weapon", "spell", "talent"].includes(item.type)) return;

  root.querySelectorAll(".cs-ia-block").forEach(element => element.remove());
  const editable = sheet.isEditable !== false;
  const make = (kind, markup) => {
    const block = document.createElement("div");
    block.className = `cs-ia-block cs-ia-${kind}`;
    block.innerHTML = markup;
    return block;
  };
  const distance = make("distance", chipsRow(item, "rangeZones", editable));
  const area = make("area", [shapeRows(item, editable), chipsRow(item, "areaReach", editable), countRow(item, editable), chipsRow(item, "areaWho", editable)].join(""));
  placeBlocks(root, distance, area);
  hideTemplateSection(root);
  restoreScroll(sheet, root);
  if (!editable) return;

  const onChip = event => {
    const chip = event.target.closest(".cs-ho-chip");
    if (!chip) return;
    rememberScroll(sheet, chip);
    const rowEl = chip.closest(".cs-ia-row");
    if (rowEl?.dataset.row === "shape") {
      // One shape; picking the lit one clears it.
      const now = SHAPE_OF[item.system?.activatedEffect?.target?.type];
      return item.update({ [`${TARGET}.type`]: now === chip.dataset.value ? "" : chip.dataset.value });
    }
    const flag = rowEl?.dataset.flag;
    const row = FLAG_ROWS[flag];
    if (!row) return;
    const picked = typeof row.values[0] === "number" ? Number(chip.dataset.value) : chip.dataset.value;
    // One choice. The lit one clears it, and "all" is the default, so both drop the flag.
    return picked === "all" || row.get(item).includes(picked) ? item.unsetFlag(MODULE_ID, flag) : item.setFlag(MODULE_ID, flag, picked);
  };
  distance.addEventListener("click", onChip);
  area.addEventListener("click", onChip);
  area.querySelectorAll(".cs-ia-size").forEach(input => input.addEventListener("change", event => {
    rememberScroll(sheet, event.currentTarget);
    const value = Math.max(0, Math.floor(Number(event.currentTarget.value) || 0));
    if (event.currentTarget.dataset.field === "count") {
      // A number of zones from 1; empty or 0 drops the flag (one zone).
      return value >= 1 ? item.setFlag(MODULE_ID, "areaZones", Math.min(value, 99)) : item.unsetFlag(MODULE_ID, "areaZones");
    }
    return item.update({ [`${TARGET}.value`]: value });
  }));
});
