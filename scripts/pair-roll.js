// Rolling a weapon pair ("attacco con due armi"): a window with a column per hand (boons, bane and modifier for each
// hand, like the system's attack dialog), then the attacks are rolled one at a time by the system itself, so each
// weapon's own bonuses, effects and Alsa's styles apply as for any attack.
//
//  - One target: one attack with the main hand at 2 banes. Its card gets a second damage line for the off hand, which
//    is just that weapon's own damage for the attacker's current size (no effects or bonuses go with it).
//  - Two targets: one attack per hand, each at 3 banes, the first against the first target and the second against the
//    second one (the targets are set for each roll and put back afterwards).
//
// Both attacks end up in ONE chat card, and their damage in one more (scripts/pair-card.js catches what the system makes
// and puts it together). scripts/weapon-pairs.js holds the pairs; here is only the window and the roll.

import { pairOf, pairWeapons, pairConfig, baseBanes } from "./weapon-pairs.js";
import { damageForSize } from "./weapon-size-damage.js";
import { captureAttack, postAttack, settleCard } from "./pair-card.js";
import { excludedFor, withSuppressed } from "./pair-effects.js";
import { alsaRows, alsaFlavor, alsaKey, setAlsaSlot, mountAlsaRows, dropAlsaChoices } from "./alsa.js";

const MODULE_ID = "clustersomnia";
const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;
const t = (key, data) => (data ? game.i18n.format(`CLUSTERSOMNIA.${key}`, data) : game.i18n.localize(`CLUSTERSOMNIA.${key}`));
const signed = n => (n > 0 ? `+${n}` : `${n}`);

// ---- targets ---------------------------------------------------------------------------------------------------

const bySelection = () => game.settings.get("demonlord", "targetingOnSelect");
const currentTargets = () => (bySelection() ? [...canvas.tokens.controlled] : [...game.user.targets]);

async function aim(tokens) {
  if (bySelection()) {
    canvas.tokens.releaseAll();
    for (const token of tokens) token.control({ releaseOthers: false });
  } else await game.user.updateTokenTargets(tokens.map(token => token.id));
}

// ---- the window ------------------------------------------------------------------------------------------------

class PairRollApp extends HandlebarsApplicationMixin(ApplicationV2) {
  constructor({ actor, item, pair, main, off, mode }) {
    super({ id: `clustersomnia-pair-roll-${item.id}` });
    Object.assign(this, { actor, item, pairData: pair, main, off, mode });
    this.answer = null;
  }

  static DEFAULT_OPTIONS = {
    tag: "div",
    classes: ["cs-pr-app"],
    window: { title: "CLUSTERSOMNIA.PairRollTitle", icon: "fas fa-swords", resizable: false },
    position: { width: 560, height: "auto" },
    actions: { roll: PairRollApp.#onRoll }
  };

  static PARTS = { body: { template: "modules/clustersomnia/templates/pair-roll.hbs" } };

  /** Opens the window and resolves with the chosen values, or null when it is closed without rolling. */
  static ask(data) {
    return new Promise(resolve => {
      const app = new PairRollApp(data);
      app.resolve = resolve;
      app.render({ force: true });
    });
  }

  get title() {
    return `${t("PairRollTitle")} — ${this.item.name}`;
  }

  async _prepareContext() {
    const steps = (list, kind) => list.map(n => ({ n, label: signed(n), cls: kind(n) }));
    // The old "Due Armi" effects (a global -2 / -3 and a fixed extra damage) would count on top of the pair's own rules.
    const legacy = [...this.actor.allApplicableEffects()].filter(effect => !effect.disabled && /due armi|two.?weapon/i.test(effect.name)).map(effect => effect.name);
    return {
      one: this.mode === 1,
      legacy: legacy.length ? t("PairRollLegacy", { names: legacy.join(", ") }) : "",
      rule: this.#rule(),
      hands: [
        { key: "main", title: t("PairsMain"), name: this.main.name, img: this.main.img, note: "" },
        { key: "off", title: t("PairsOff"), name: this.off.name, img: this.off.img, note: "" }
      ],
      boonSteps: steps([-3, -2, -1, 1, 2, 3], n => (n < 0 ? "cs-bane" : "cs-boon")),
      modSteps: steps([-5, -2, -1, 1, 2, 5], n => (n < 0 ? "cs-neg" : "cs-pos"))
    };
  }

  #rule() {
    return t(this.mode === 2 ? "PairRollRule2" : "PairRollRule1", { n: baseBanes(this.pairData, this.mode) });
  }

  /** What the off hand's column says in one-target mode, and which columns can roll. */
  #paint() {
    const el = this.element;
    el.querySelectorAll(".cs-pr-mode [data-mode]").forEach(button => {
      const on = Number(button.dataset.mode) === this.mode;
      button.classList.toggle("active", on);
      button.setAttribute("aria-checked", String(on));
    });
    el.querySelector(".cs-pr-rule").textContent = this.#rule();
    const off = el.querySelector('[data-hand="off"]');
    const quiet = this.mode === 1;
    off.classList.toggle("cs-pr-quiet", quiet);
    off.querySelectorAll("input, .cs-pr-chip").forEach(control => { control.disabled = quiet; });
    const size = this.actor.system?.characteristics?.size;
    const damage = damageForSize(this.off, size) ?? this.off.system?.action?.damage ?? "―";
    off.querySelector(".cs-pr-note").textContent = quiet ? t("PairRollNoRoll", { damage }) : "";
    // What the pair's configuration adds to each hand in this mode.
    const config = pairConfig(this.pairData);
    for (const hand of ["main", "off"]) {
      const extra = el.querySelector(`[data-hand="${hand}"] .cs-pr-extra`);
      const boons = hand === "off" && this.mode === 1 ? null : config.hands[hand].boons[this.mode];
      const parts = [];
      if (boons) parts.push(`${boons > 0 ? "+" : "\u2212"}${Math.abs(boons)} ${t("PairsBoonsShort")}`);
      if (config.hands[hand].damage[this.mode]) parts.push(`${game.i18n.localize("DL.WeaponDamage")} ${config.hands[hand].damage[this.mode]}`);
      extra.textContent = parts.length ? `${t("PairRollExtra")}: ${parts.join(" \u00b7 ")}` : "";
    }
  }

  /** Alsa's rows (style, Genesis, Gigantomachia, Zero) for one hand's weapon; the off hand at one target gets flavours only. */
  #mountRows(hand) {
    const section = this.element.querySelector(`[data-hand="${hand}"]`);
    section.querySelectorAll(".cs-genesis").forEach(row => row.remove());
    const weapon = this[hand];
    const rows = alsaRows(this.actor, weapon);
    if (!rows.genesis && !rows.giganto && !rows.profile) return dropAlsaChoices(alsaKey(weapon, hand));
    mountAlsaRows({ root: section, anchor: section.querySelector(".cs-pr-note"), actor: this.actor, item: weapon, slot: hand, ...rows, special: hand === "main" || this.mode === 2 });
  }

  _onRender(context, options) {
    super._onRender?.(context, options);
    const el = this.element;
    this.#mountRows("main");
    this.#mountRows("off");
    el.querySelector(".cs-pr-mode").addEventListener("click", event => {
      const button = event.target.closest("[data-mode]");
      if (!button) return;
      if (this.mode === Number(button.dataset.mode)) return;
      this.mode = Number(button.dataset.mode);
      this.#mountRows("off");
      this.#paint();
    });
    el.querySelectorAll(".cs-pr-chips").forEach(row => row.addEventListener("click", event => {
      const chip = event.target.closest("[data-step]");
      const input = el.querySelector(`input[name="${row.dataset.for}"]`);
      if (!chip || !input || input.disabled) return;
      input.value = chip.dataset.step === "clear" ? 0 : (parseInt(input.value) || 0) + Number(chip.dataset.step);
    }));
    this.#paint();
  }

  _onClose(options) {
    if (!this.answer) dropAlsaChoices(alsaKey(this.main, "main"), alsaKey(this.off, "off"));
    this.resolve?.(this.answer);
    this.resolve = null;
    super._onClose?.(options);
  }

  static #onRoll() {
    const num = name => parseInt(this.element.querySelector(`input[name="${name}"]`)?.value) || 0;
    this.answer = {
      mode: this.mode,
      main: { boons: num("main-boons"), mod: num("main-mod") },
      off: { boons: num("off-boons"), mod: num("off-mod") }
    };
    this.close();
  }
}

// ---- rolling ---------------------------------------------------------------------------------------------------

/** Rolls one attack with the system and returns what it made (the card is caught before it is created, see pair-card.js). */
async function rollOne(actor, weapon, boons, modifier, hand) {
  const caught = captureAttack(actor, weapon);
  // Alsa's wrapper reads the hand as the attack starts: with the same weapon in both hands, each keeps its own choices.
  setAlsaSlot(hand);
  const rolling = actor.rollItemAttack(weapon, boons, modifier);
  setAlsaSlot(null);
  await rolling;
  return caught;
}

/** Checks the ammunition of the weapons about to attack; returns what to take off afterwards, or null to stop. */
function takeAmmo(actor, weapons) {
  const used = [];
  for (const weapon of weapons) {
    const consume = weapon.system?.consume;
    if (!consume?.ammorequired) continue;
    const ammo = actor.items.get(consume.ammoitemid);
    if (!ammo) return void ui.notifications.warn(game.i18n.format("DL.WeaponNoAmmo", { weaponName: weapon.name }));
    if (ammo.system.quantity === 0) return void ui.notifications.warn(game.i18n.format("DL.WeaponRunOutOfAmmo", { weaponName: weapon.name }));
    used.push({ ammo, amount: consume.amount });
  }
  return used;
}

export async function rollPair(actor, item) {
  const pair = pairOf(item);
  const { main, off } = pairWeapons(actor, pair);
  if (!main || !off) return ui.notifications.warn(t("PairsBroken"));

  const targets = currentTargets();
  const answer = await PairRollApp.ask({ actor, item, pair, main, off, mode: targets.length >= 2 ? 2 : 1 });
  if (!answer) return;

  const used = takeAmmo(actor, [main, off]);
  if (!used) return dropAlsaChoices(alsaKey(main, "main"), alsaKey(off, "off"));
  const banes = baseBanes(pair, answer.mode);
  const cfg = pairConfig(pair);
  // The pair's configured boons for a hand come on top of the dialog's.
  const extraBoons = hand => cfg.hands[hand].boons[answer.mode] ?? 0;

  const cards = {};
  let offFlavor = null;
  if (answer.mode === 1) {
    // The off hand doesn't roll: only its flavour (name, damage type) is kept, for its damage line.
    offFlavor = alsaFlavor(off, "off");
    dropAlsaChoices(alsaKey(off, "off"));
    cards.main = settleCard(await rollOne(actor, main, answer.main.boons + extraBoons("main") - banes, answer.main.mod, "main"), actor, main);
  } else {
    // The effects the player left out for the off hand (scripts/pair-effects.js) are switched off, in memory, for its attack.
    const excluded = excludedFor(actor, cfg);
    try {
      for (const [index, hand] of [["main", main], ["off", off]].entries()) {
        const aimed = targets[index] ?? targets[0];
        if (aimed) await aim([aimed]);
        const values = answer[hand[0]];
        const attack = async () => settleCard(await rollOne(actor, hand[1], values.boons + extraBoons(hand[0]) - banes, values.mod, hand[0]), actor, hand[1]);
        cards[hand[0]] = hand[0] === "off" ? await withSuppressed(actor, excluded, attack) : await attack();
      }
    } finally {
      await aim(targets);
    }
  }
  const caught = { main: cards.main ?? null, off: cards.off ?? null };
  if (caught.main || caught.off) await postAttack({ actor, item, mode: answer.mode, banes, cfg, cards: caught, main, off, offFlavor });
  dropAlsaChoices(alsaKey(main, "main"), alsaKey(off, "off"));
  for (const { ammo, amount } of used) await ammo.update({ "system.quantity": ammo.system.quantity - amount });
}

// Installed after every other module has wrapped the method, so a pair is caught before Alsa's wrapper sees it.
Hooks.once("ready", () => setTimeout(() => {
  const proto = CONFIG.Actor.documentClass.prototype;
  const original = proto.rollWeaponAttack;
  if (typeof original !== "function") return console.warn(`${MODULE_ID} | rollWeaponAttack not found: weapon pairs cannot be rolled`);
  proto.rollWeaponAttack = function (itemId, ...rest) {
    const item = this.items.get(itemId);
    if (pairOf(item)) return rollPair(this, item);
    return original.call(this, itemId, ...rest);
  };
}, 0));
