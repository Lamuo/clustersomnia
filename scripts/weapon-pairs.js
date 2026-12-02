// Weapon pairs ("attacco con due armi"). A pair is a real weapon item on the actor, so it sits in the weapons list, is
// rolled with a click on its name and can be dragged to the macro bar. It holds no stats of its own: its flag
// `clustersomnia.pair` = { main, off } points at two of the actor's other weapons (item ids), and everything is read
// from those, never copied. The pairs window, opened from a button in the weapons header, creates, swaps and removes
// them. The rules of the attack itself (banes, damage of the off hand, the two cards) come with the roll.

import { genesisActor } from "./alsa-data.js";
import { formWeapon } from "./alsa-weapons.js";

export const MODULE_ID = "clustersomnia";
const FLAG = "pair";
// A hand can hold, instead of an item id, "the unarmed weapon of the form I am in" (the Genesis actor only): the pair
// then follows the form by itself, like the eye in the weapons header.
export const FORM = "@form";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;
const t = (key, data) => (data ? game.i18n.format(`CLUSTERSOMNIA.${key}`, data) : game.i18n.localize(`CLUSTERSOMNIA.${key}`));
const escape = value => Handlebars.Utils.escapeExpression(value ?? "");

/** The pair data of an item, or null when it is an ordinary item. */
export const pairOf = item => item?.getFlag?.(MODULE_ID, FLAG) ?? null;

const canFollowForm = actor => actor?.id === genesisActor()?.id;

/** The weapon a hand holds now (the current form's for FORM); null when it was deleted or the form has none. */
export const handWeapon = (actor, ref) => (ref === FORM ? (canFollowForm(actor) ? formWeapon(actor) : null) : actor.items.get(ref) ?? null);

/** The two weapons of a pair on its actor; each is null when it can't be found. */
export function pairWeapons(actor, pair) {
  return { main: handWeapon(actor, pair?.main), off: handWeapon(actor, pair?.off) };
}

/**
 * Weapons that can be held with another one: one-handed or off-hand ones (a weapon with no hands set, like a punch,
 * counts as one-handed) that are not cumbersome. Pairs themselves are left out.
 */
export function eligible(item) {
  if (item?.type !== "weapon" || pairOf(item)) return false;
  if (item.system?.hands === "two") return false;
  return !/cumbersome|ingombrant/i.test(String(item.system?.properties ?? ""));
}

const refEligible = (actor, ref) => (ref === FORM ? canFollowForm(actor) : eligible(actor.items.get(ref)));
/** What a hand is called in the name stored on the pair item. */
const refLabel = (actor, ref) => (ref === FORM ? t("PairsForm") : actor.items.get(ref)?.name ?? "?");
/**
 * What a pair is set to do beyond the base rules (edited in the pair's configuration window), read with defaults:
 * a name, the banes of each mode when they differ from the module's, per hand and per mode some boons and some extra
 * damage, which of the actor's effects also apply to the off hand (per mode), and a note for the chat card. An empty value
 * means "the default"; modes are 1 (one target) and 2 (two targets).
 */
export function pairConfig(pair) {
  const config = pair?.config ?? {};
  const number = value => (value === "" || value == null || Number.isNaN(Number(value)) ? null : Number(value));
  const hand = value => ({
    boons: { 1: number(value?.boons?.[1]), 2: number(value?.boons?.[2]) },
    damage: { 1: String(value?.damage?.[1] ?? "").trim(), 2: String(value?.damage?.[2] ?? "").trim() }
  });
  return {
    name: String(config.name ?? "").trim(),
    banes: { 1: number(config.banes?.[1]), 2: number(config.banes?.[2]) },
    hands: { main: hand(config.hands?.main), off: hand(config.hands?.off) },
    offBonuses: Boolean(config.offBonuses),
    // The effects the player decided on for the off hand, by mode: { effectKey: true | false }, only where it differs from
    // the default (see scripts/pair-effects.js).
    effects: { 1: decisions(config.effects?.[1]), 2: decisions(config.effects?.[2]) },
    note: String(config.note ?? "").trim()
  };
}

// Saved as two lists of effect keys, { on: [...], off: [...] } (an effect key has dots in it, which an update would read as
// paths in an object key, and a list is replaced as a whole); read as a map { effectKey: true | false }.
const decisions = value => {
  const list = key => (Array.isArray(value?.[key]) ? value[key].filter(entry => typeof entry === "string") : []);
  return Object.fromEntries([...list("on").map(key => [key, true]), ...list("off").map(key => [key, false])]);
};

/** Banes each attack of the pair has by number of targets: the pair's own value, else the module setting (2 and 3). */
export function baseBanes(pair, mode) {
  const own = pairConfig(pair).banes[mode];
  if (own != null) return own;
  return game.settings.get(MODULE_ID, mode === 2 ? "pairBanesTwo" : "pairBanesOne");
}

/** The name made of the two hands, used when the pair has none of its own. */
export const autoName = (actor, pair) => `${refLabel(actor, pair.main)} + ${refLabel(actor, pair.off)}`;

/** What the pair is called on the sheet now: its own name, or the weapons it holds this moment. */
export const displayName = (actor, pair) => {
  const own = pairConfig(pair).name;
  if (own) return own;
  const { main, off } = pairWeapons(actor, pair);
  return `${main?.name ?? "?"} + ${off?.name ?? "?"}`;
};

// The banes the rules give each attack are the defaults; a pair can override them in its configuration.
Hooks.once("init", () => {
  for (const [key, value] of [["pairBanesOne", 2], ["pairBanesTwo", 3]]) {
    game.settings.register(MODULE_ID, key, {
      name: `CLUSTERSOMNIA.${key}Name`,
      hint: `CLUSTERSOMNIA.${key}Hint`,
      scope: "world",
      config: true,
      type: Number,
      default: value,
      range: { min: 0, max: 9, step: 1 }
    });
  }
});

/** Opens the configuration window of a pair (loaded on demand: it needs this file). */
export async function openPairConfig(actor, itemId) {
  const { openPairConfig: open } = await import("./pair-config.js");
  return open(actor, itemId);
}

async function createPair(actor, mainRef, offRef) {
  if (!refEligible(actor, mainRef) || !refEligible(actor, offRef)) return ui.notifications.warn(t("PairsNotEligible"));
  await actor.createEmbeddedDocuments("Item", [{
    name: `${refLabel(actor, mainRef)} + ${refLabel(actor, offRef)}`,
    type: "weapon",
    img: handWeapon(actor, mainRef)?.img ?? "icons/svg/sword.svg",
    system: { wear: true },
    flags: { [MODULE_ID]: { [FLAG]: { main: mainRef, off: offRef } } }
  }]);
}

/** Whether the pair's icon was picked for it: it is neither one of its weapons' icons nor the default one. */
export function hasOwnIcon(actor, item, pair) {
  const { main, off } = pairWeapons(actor, pair);
  return Boolean(item.img) && item.img !== "icons/svg/sword.svg" && item.img !== main?.img && item.img !== off?.img;
}

async function swapPair(actor, itemId) {
  const item = actor.items.get(itemId);
  const pair = pairOf(item);
  if (!pair) return;
  const config = pairConfig(pair);
  await item.update({
    name: config.name || `${refLabel(actor, pair.off)} + ${refLabel(actor, pair.main)}`,
    // Only an icon that is still the main weapon's follows the swap; one picked for the pair stays.
    img: hasOwnIcon(actor, item, pair) ? item.img : handWeapon(actor, pair.off)?.img ?? item.img,
    [`flags.${MODULE_ID}.${FLAG}.main`]: pair.off,
    [`flags.${MODULE_ID}.${FLAG}.off`]: pair.main,
    // The extras belong to the hand: they go along when the hands are swapped.
    [`flags.${MODULE_ID}.${FLAG}.config.hands.main`]: config.hands.off,
    [`flags.${MODULE_ID}.${FLAG}.config.hands.off`]: config.hands.main
  });
}

export class WeaponPairsApp extends HandlebarsApplicationMixin(ApplicationV2) {
  constructor(actor, options = {}) {
    super(options);
    this.actor = actor;
  }

  static DEFAULT_OPTIONS = {
    id: "clustersomnia-weapon-pairs-{id}",
    tag: "div",
    classes: ["cs-pairs-app"],
    window: { title: "CLUSTERSOMNIA.PairsTitle", icon: "fas fa-swords", resizable: false },
    position: { width: 380, height: "auto" },
    actions: {
      create: WeaponPairsApp.#onCreate,
      swap: WeaponPairsApp.#onSwap,
      config: WeaponPairsApp.#onConfig,
      remove: WeaponPairsApp.#onRemove
    }
  };

  static PARTS = { body: { template: "modules/clustersomnia/templates/weapon-pairs.hbs" } };

  get title() {
    return `${t("PairsTitle")} — ${this.actor.name}`;
  }

  async _prepareContext() {
    const hand = ref => {
      const weapon = handWeapon(this.actor, ref);
      return { name: weapon?.name ?? "?", img: weapon?.img ?? "icons/svg/mystery-man.svg", form: ref === FORM };
    };
    const pairs = this.actor.items.filter(item => pairOf(item)).map(item => {
      const pair = pairOf(item);
      const main = hand(pair.main);
      const off = hand(pair.off);
      return { id: item.id, broken: main.name === "?" || off.name === "?", main, off };
    });
    const weapons = this.actor.items.filter(eligible).map(item => ({ id: item.id, name: item.name }));
    if (canFollowForm(this.actor)) weapons.unshift({ id: FORM, name: t("PairsFormOption") });
    return {
      pairs,
      weapons,
      canCreate: weapons.length > 0,
      mainDefault: weapons[0]?.id,
      offDefault: weapons[1]?.id ?? weapons[0]?.id,
      editable: this.actor.isOwner
    };
  }

  // The window follows the actor's weapons while it is open; the hooks are registered once and dropped on close.
  _onRender(context, options) {
    super._onRender?.(context, options);
    // Items, and effects too: a hand that follows the form changes when a form effect is switched.
    const mine = document => (document.parent?.id === this.actor.id || document.parent?.parent?.id === this.actor.id);
    this._hooks ??= ["createItem", "updateItem", "deleteItem", "createActiveEffect", "updateActiveEffect", "deleteActiveEffect"].map(name => {
      const id = Hooks.on(name, document => { if (mine(document)) this.render(); });
      return [name, id];
    });
  }

  _onClose(options) {
    for (const [name, id] of this._hooks ?? []) Hooks.off(name, id);
    this._hooks = null;
    super._onClose?.(options);
  }

  static async #onCreate() {
    const main = this.element.querySelector('select[name="main"]')?.value;
    const off = this.element.querySelector('select[name="off"]')?.value;
    if (main && off) await createPair(this.actor, main, off);
  }

  static async #onSwap(_event, target) {
    await swapPair(this.actor, target.closest("[data-pair]").dataset.pair);
  }

  static async #onConfig(_event, target) {
    await openPairConfig(this.actor, target.closest("[data-pair]").dataset.pair);
  }

  static async #onRemove(_event, target) {
    await this.actor.items.get(target.closest("[data-pair]").dataset.pair)?.delete();
  }
}

/** Opens the pairs window of an actor, or brings the open one forward. */
export function openPairs(actor) {
  const id = `clustersomnia-weapon-pairs-${actor.id}`;
  const open = foundry.applications.instances.get(id);
  if (open) return open.bringToFront?.() ?? open.render();
  return new WeaponPairsApp(actor, { id }).render({ force: true });
}

// The button sits in the weapons header, before the "+" (and before the Genesis actor's eye).
Hooks.on("renderActorSheet", (sheet, html) => {
  const actor = sheet.actor;
  if (!actor || actor.type !== "character") return;
  const root = html[0] ?? html;
  const tab = root.querySelector?.('.tab.combat, .tab[data-tab="combat"]');
  const header = tab?.querySelector(".dl-item-row-header");
  if (!header) return;

  if (!header.querySelector(".cs-pairs-btn")) {
    const anchor = header.querySelector(".cs-form-toggle") ?? header.querySelector(".item-create");
    if (anchor) {
      const button = document.createElement("a");
      button.className = "cs-pairs-btn";
      button.title = t("PairsOpen");
      button.innerHTML = `<i class="fas fa-swords"></i>`;
      button.addEventListener("click", event => { event.preventDefault(); openPairs(actor); });
      anchor.before(button);
    }
  }

  // A pair's row shows what its two weapons are and do right now instead of the empty stats of its own item.
  for (const row of tab.querySelectorAll(".dl-item-row[data-item-id]")) {
    const item = actor.items.get(row.dataset.itemId);
    const pair = pairOf(item);
    if (!pair) continue;
    const { main, off } = pairWeapons(actor, pair);
    row.classList.add("cs-pair-row");
    row.classList.toggle("cs-pair-broken", !main || !off);
    const label = row.querySelector("label");
    if (label) label.textContent = displayName(actor, pair);
    const image = row.querySelector("img.item-edit");
    if (image && main && !hasOwnIcon(actor, item, pair)) image.src = main.img;
    const columns = row.querySelectorAll(":scope > .row > [class*='col-']");
    if (columns[1]) {
      columns[1].textContent = [main, off].map(weapon => weapon?.system?.action?.damage || "―").join(" + ");
      columns[1].title = displayName(actor, pair);
    }
    if (columns[2]) columns[2].textContent = "―";
    const info = row.querySelector(".dlInfo");
    if (info) info.innerHTML = infoMarkup(actor, pair, main, off);
    // A gear before the row's own buttons opens the pair's configuration.
    const buttons = row.querySelector(".item-delete");
    if (buttons && actor.isOwner && !row.querySelector(".cs-pair-config")) {
      const gear = document.createElement("a");
      gear.className = "dl-clickable cs-pair-config";
      gear.title = t("PairsConfig");
      gear.innerHTML = `<i class="fas fa-gear"></i>`;
      gear.addEventListener("click", event => { event.preventDefault(); openPairConfig(actor, item.id); });
      buttons.before(gear);
    }
  }
});

/** The pair's "item info" panel, in the markup of the system's own: the two hands and the base rules. */
function infoMarkup(actor, pair, main, off) {
  const hand = (title, weapon, ref) => {
    if (!weapon) return `<div><b>${escape(title)}</b> ?</div>`;
    const action = weapon.system?.action ?? {};
    const bits = [
      `${escape(weapon.name)}${ref === FORM ? ` (${escape(t("PairsFormShort"))})` : ""}`,
      action.damage ? `${escape(game.i18n.localize("DL.WeaponDamage"))} ${escape(action.damage)}${action.damagetype ? ` (${escape(action.damagetype)})` : ""}` : "",
      weapon.system?.properties ? `${escape(game.i18n.localize("DL.WeaponProperties"))} ${escape(weapon.system.properties)}` : ""
    ].filter(Boolean);
    return `<div><b>${escape(title)}</b> ${bits.join(" · ")}</div>`;
  };
  const config = pairConfig(pair);
  const extras = [];
  for (const mode of [1, 2]) {
    const bits = [];
    for (const key of ["main", "off"]) {
      const handConfig = config.hands[key];
      const parts = [];
      if (handConfig.boons[mode]) parts.push(`${handConfig.boons[mode] > 0 ? "+" : "−"}${Math.abs(handConfig.boons[mode])} ${escape(t("PairsBoonsShort"))}`);
      if (handConfig.damage[mode]) parts.push(`${escape(game.i18n.localize("DL.WeaponDamage"))} ${escape(handConfig.damage[mode])}`);
      if (parts.length) bits.push(`${escape(t(key === "main" ? "PairsMainShort" : "PairsOffShort"))}: ${parts.join(", ")}`);
    }
    if (bits.length) extras.push(`<div><b>${escape(t(mode === 1 ? "PairRollOneTarget" : "PairRollTwoTargets"))}</b> ${bits.join(" · ")}</div>`);
  }
  return `
    <div class="row dl-item-info-header"><div class="col-12"><b>${escape(displayName(actor, pair))}</b></div></div>
    <hr>
    ${hand(t("PairsMain"), main, pair.main)}
    ${hand(t("PairsOff"), off, pair.off)}
    <hr>
    <div>${escape(t("PairsRules", { one: baseBanes(pair, 1), two: baseBanes(pair, 2) }))}</div>
    ${extras.join("")}
    ${config.offBonuses ? `<div>${escape(t("PairsOffBonusesOn"))}</div>` : ""}
    ${config.note ? `<div><i>${escape(config.note)}</i></div>` : ""}`;
}
