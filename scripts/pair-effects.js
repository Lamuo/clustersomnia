// Which of the actor's effects (passives, buffs, debuffs) also count for a weapon pair's OFF hand, decided one by one in a
// small window opened from the pair's sheet. The main hand always has every effect, as for any attack; the choice is only
// about the off hand, once for one target and once for two:
//
//  - one target: the off hand doesn't roll, its damage line is just the weapon's own. A ticked effect adds its damage (the
//    values of `system.bonuses.attack.damage.weapon|all` it carries) to that line. Default: none.
//  - two targets: the off hand rolls by itself and the system applies every effect to it. An effect left unticked is
//    switched off, in memory only, for that one attack (the actor is recalculated without it and then put back).
//    Default: all of them.
//
// Nothing else is decided here: an effect that lasts "until the next roll" does what the system makes it do.

import { pairOf, pairConfig, MODULE_ID } from "./weapon-pairs.js";
import { effectKey } from "./persistence.js";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;
const t = (key, data) => (data ? game.i18n.format(`CLUSTERSOMNIA.${key}`, data) : game.i18n.localize(`CLUSTERSOMNIA.${key}`));

const ATTACK_KEY = /^system\.bonuses\.attack\.(boons|modifier|damage|plus20Damage|extraEffect)(?:\.\w+)?$/;
const DAMAGE_KEY = /^system\.bonuses\.attack\.damage\.(weapon|all)$/;

/** Effects that change an attack: boons, modifiers, damage or an extra effect. Those are the ones worth choosing about. */
export const isAttackEffect = effect => effect.changes.some(change => ATTACK_KEY.test(change.key));
/** Effects that add to the damage of a weapon (what the off hand's line can take at one target). */
export const hasDamage = effect => effect.changes.some(change => DAMAGE_KEY.test(change.key));
export const attackEffects = actor => [...actor.allApplicableEffects()].filter(isAttackEffect);

/** Whether an effect counts for the off hand by default: at one target none (only the legacy "bonuses" switch), at two all. */
export function defaultApplies(mode, effect, config) {
  return mode === 1 ? Boolean(config.offBonuses) && hasDamage(effect) : true;
}

/** Whether an effect counts for the off hand in this mode: the player's decision, else the default. */
export function appliesToOff(mode, effect, config) {
  const decided = config.effects[mode]?.[effectKey(effect)];
  return typeof decided === "boolean" ? decided : defaultApplies(mode, effect, config);
}

/** The damage an effect adds to a weapon, as `[{ label, text }]` with the "+" in front: what the one-target off line takes. */
export function offDamageParts(actor, config) {
  const parts = [];
  for (const effect of attackEffects(actor)) {
    if (!effect.active || !hasDamage(effect) || !appliesToOff(1, effect, config)) continue;
    for (const change of effect.changes) {
      if (!DAMAGE_KEY.test(change.key)) continue;
      const value = String(change.value ?? "").replace(/\s+/g, "");
      if (value) parts.push({ label: effect.name, text: /^[+-]/.test(value) ? value : `+${value}` });
    }
  }
  return parts;
}

/** The active effects the off hand must not have at two targets. */
export const excludedFor = (actor, config) => attackEffects(actor).filter(effect => effect.active && !appliesToOff(2, effect, config));

/**
 * Runs `task` with these effects switched off in memory: the actor is recalculated without them, and again with them when
 * the task ends. Nothing is written to the database.
 */
export async function withSuppressed(actor, effects, task) {
  if (!effects.length) return task();
  for (const effect of effects) Object.defineProperty(effect, "isSuppressed", { get: () => true, configurable: true });
  actor.reset();
  try {
    return await task();
  } finally {
    for (const effect of effects) delete effect.isSuppressed;
    actor.reset();
  }
}

// ---- the window ------------------------------------------------------------------------------------------------

const signed = text => (/^[+-]/.test(text) ? text.replace("-", "−") : `+${text}`);

/** Short tags for what an effect does to an attack: "Tiro +1", "Danno +1d6". */
function tagsOf(effect) {
  const tags = [];
  const seen = new Set();
  for (const change of effect.changes) {
    const match = change.key.match(ATTACK_KEY);
    if (!match) continue;
    const value = String(change.value ?? "").trim();
    const kind = match[1];
    const text = { boons: `${t("PairFxTagRoll")} ${signed(value)}`, modifier: `${t("PairFxTagMod")} ${signed(value)}`, damage: `${t("PairFxTagDamage")} ${signed(value)}`, plus20Damage: `${t("PairFxTag20")} ${signed(value)}` }[kind] ?? t("PairFxTagExtra");
    if (seen.has(text)) continue;
    seen.add(text);
    tags.push({ text, kind: kind === "boons" || kind === "modifier" ? "roll" : "damage" });
  }
  return tags.slice(0, 4);
}

export class PairEffectsApp extends HandlebarsApplicationMixin(ApplicationV2) {
  constructor(actor, item, options = {}) {
    super(options);
    this.actor = actor;
    this.item = item;
  }

  static DEFAULT_OPTIONS = {
    tag: "div",
    classes: ["cs-fx-app"],
    window: { title: "CLUSTERSOMNIA.PairFxTitle", icon: "fas fa-sliders", resizable: false },
    position: { width: 470, height: "auto" },
    actions: { toggle: PairEffectsApp.#onToggle, reset: PairEffectsApp.#onReset }
  };

  static PARTS = { body: { template: "modules/clustersomnia/templates/pair-effects.hbs" } };

  get title() {
    return `${t("PairFxTitle")} — ${this.item.name}`;
  }

  async _prepareContext() {
    const config = pairConfig(pairOf(this.item));
    const cell = (mode, effect) => {
      const key = effectKey(effect);
      const on = appliesToOff(mode, effect, config);
      return {
        mode, key, on,
        usable: mode === 2 || hasDamage(effect),
        custom: typeof config.effects[mode]?.[key] === "boolean",
        title: mode === 1 && !hasDamage(effect) ? t("PairFxNoDamage") : t(on ? "PairFxApplies" : "PairFxSkips")
      };
    };
    const effects = attackEffects(this.actor)
      .map(effect => ({ key: effectKey(effect), img: effect.img, name: effect.name, inactive: !effect.active, tags: tagsOf(effect), one: cell(1, effect), two: cell(2, effect) }))
      .sort((a, b) => Number(a.inactive) - Number(b.inactive) || a.name.localeCompare(b.name));
    return {
      effects,
      hasCustom: effects.some(effect => effect.one.custom || effect.two.custom),
      editable: this.item.isOwner
    };
  }

  // The window follows the actor's effects and the pair while it is open; the hooks are dropped on close.
  _onRender(context, options) {
    super._onRender?.(context, options);
    const mine = document => document.id === this.item.id || document.parent?.id === this.actor.id || document.parent?.parent?.id === this.actor.id;
    this._hooks ??= ["updateItem", "createActiveEffect", "updateActiveEffect", "deleteActiveEffect"].map(name => {
      const id = Hooks.on(name, document => { if (mine(document)) this.render(); });
      return [name, id];
    });
  }

  _onClose(options) {
    for (const [name, id] of this._hooks ?? []) Hooks.off(name, id);
    this._hooks = null;
    super._onClose?.(options);
  }

  /** Saves the decisions, keeping only those that differ from the default and that still point at an effect. */
  async #save(next) {
    const live = new Set(attackEffects(this.actor).map(effectKey));
    for (const mode of [1, 2]) for (const key of Object.keys(next[mode])) if (!live.has(key)) delete next[mode][key];
    const lists = mode => ({
      on: Object.keys(next[mode]).filter(key => next[mode][key]),
      off: Object.keys(next[mode]).filter(key => !next[mode][key])
    });
    await this.item.update({ [`flags.${MODULE_ID}.pair.config.effects`]: { 1: lists(1), 2: lists(2) } });
  }

  static async #onToggle(_event, target) {
    const mode = Number(target.dataset.mode);
    const key = target.dataset.key;
    const effect = attackEffects(this.actor).find(candidate => effectKey(candidate) === key);
    if (!effect || target.disabled) return;
    const config = pairConfig(pairOf(this.item));
    const next = { 1: { ...config.effects[1] }, 2: { ...config.effects[2] } };
    const wanted = !appliesToOff(mode, effect, config);
    if (wanted === defaultApplies(mode, effect, config)) delete next[mode][key];
    else next[mode][key] = wanted;
    await this.#save(next);
  }

  static async #onReset() {
    await this.#save({ 1: {}, 2: {} });
  }
}

/** Opens the effects window of a pair, or brings the open one forward. */
export function openPairEffects(actor, itemId) {
  const item = actor.items.get(itemId);
  if (!item || !pairOf(item)) return;
  const id = `clustersomnia-pair-effects-${itemId}`;
  const open = foundry.applications.instances.get(id);
  if (open) return open.bringToFront?.() ?? open.render();
  return new PairEffectsApp(actor, item, { id }).render({ force: true });
}
