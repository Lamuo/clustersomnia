// The chat messages of a weapon pair: ONE card for the attack (the pair's name as the title, its description under it,
// and a column per hand with that weapon's own roll, bonuses and description) and ONE card for the damage.
//
// The system still does the rolling: each attack is rolled by it, and each damage line is "clicked" for it. Their messages
// are caught just before they are created (this hook is registered after every other module's, so Alsa's styles and the
// like have already changed them), cancelled, and what they hold is put together into the pair's single message.
//
//  - attack: one column per hand. At one target the off hand has no roll of its own, only its damage line(s).
//  - damage: the button under the columns rolls the picked damage lines (every line has a tick; the lines of an attack
//    that missed start unticked) and posts one card with a column per hand, and the "apply" buttons.

import { damageForSize } from "./weapon-size-damage.js";
import { resetAdded } from "./damage-add.js";
import { fixGlue, splitFormula } from "./damage-sources.js";
import { offDamageParts } from "./pair-effects.js";
import { setLineIcon, offLineIcon, offAttackIcon } from "./alsa.js";

const MODULE_ID = "clustersomnia";
const t = (key, data) => (data ? game.i18n.format(`CLUSTERSOMNIA.${key}`, data) : game.i18n.localize(`CLUSTERSOMNIA.${key}`));
const dl = key => game.i18n.localize(key);
const esc = text => Handlebars.Utils.escapeExpression(text);
const parse = html => Object.assign(document.createElement("template"), { innerHTML: html }).content;

// ---- catching the system's messages ----------------------------------------------------------------------------

let attackWait = null;
let damageWait = null;

/** Resolves with the next attack card the system makes for `weapon` (not created), or null when none comes. */
export function captureAttack(actor, weapon) {
  return new Promise(resolve => {
    const wait = { actorId: actor.id, weaponId: weapon.id };
    wait.timer = setTimeout(() => { if (attackWait === wait) attackWait = null; resolve(null); }, 8000);
    wait.resolve = value => { clearTimeout(wait.timer); resolve(value); };
    attackWait = wait;
  });
}

function captureDamage(actor) {
  return new Promise(resolve => {
    const wait = { actorId: actor.id };
    wait.timer = setTimeout(() => { if (damageWait === wait) damageWait = null; resolve(null); }, 8000);
    wait.resolve = value => { clearTimeout(wait.timer); resolve(value); };
    damageWait = wait;
  });
}

// Registered late on purpose: hooks run in the order they were added, and the other modules' changes to the card must be in.
Hooks.once("ready", () => setTimeout(() => {
  Hooks.on("preCreateChatMessage", message => {
    const content = typeof message.content === "string" ? message.content : "";
    const actorId = message.speaker?.actor;
    if (attackWait && actorId === attackWait.actorId && content.includes(`data-item-id="${attackWait.weaponId}"`) && content.includes("card-header")) {
      const wait = attackWait;
      attackWait = null;
      wait.resolve({ content, source: message.toObject() });
      return false;
    }
    if (damageWait && actorId === damageWait.actorId && content.includes("apply-damage")) {
      const wait = damageWait;
      damageWait = null;
      const roll = message.rolls?.[0];
      wait.resolve({
        content,
        source: message.toObject(),
        formula: roll?.formula ?? "",
        result: roll?.result ?? "",
        sources: message.flags?.[MODULE_ID]?.damageSources ?? null
      });
      return false;
    }
  });
}, 400));

// ---- the attack card -------------------------------------------------------------------------------------------

/** The damage lines the off hand adds at one target: its own damage, then its extra damage types. */
function offLines(actor, off) {
  const action = off.system?.action ?? {};
  const lines = [];
  const main = damageForSize(off, actor.system?.characteristics?.size) ?? action.damage;
  if (main) lines.push({ damage: main, type: action.damagetype ?? "" });
  for (const entry of action.damagetypes ?? []) if (entry?.damage) lines.push({ damage: entry.damage, type: entry.damagetype ?? "" });
  return lines;
}

/** Writes extra damage from the pair's configuration after a damage line's formula, marked so its source shows. */
function appendExtra(line, formula) {
  const text = String(formula ?? "").trim();
  if (!text) return;
  const extra = /^[+-]/.test(text) ? text : `+${text}`;
  const header = line.children[0];
  const label = header?.lastElementChild;
  if (!header || !label) return;
  header.dataset.damage = `${header.dataset.damage}${extra}`;
  header.dataset.csPairExtra = extra;
  label.textContent = /\)\s*$/.test(label.textContent) ? label.textContent.replace(/\)\s*$/, `${extra})`) : `${label.textContent} ${extra}`;
}

/**
 * Settles an attack card the system just made for `weapon`, while the actor is still as it was for that roll: puts back the
 * "+" an effect's value lacks in each damage line's formula (and label), and records on the line where its damage comes
 * from (data-cs-parts), because the actor may have had effects switched off for this roll and no longer matches the formula
 * later, when "Origine del danno" is worked out.
 */
export function settleCard(card, actor, weapon) {
  if (!card) return card;
  const root = parse(card.content);
  for (const line of root.querySelectorAll(".roll-damage")) {
    const header = line.children[0];
    const label = header?.lastElementChild;
    if (!header?.dataset.damage || !label) continue;
    const fixed = fixGlue(actor, weapon, header.dataset.damage);
    if (fixed !== header.dataset.damage) {
      label.textContent = label.textContent.replace(header.dataset.damage, fixed);
      header.dataset.damage = fixed;
    }
    const parts = splitFormula(actor, weapon, fixed);
    if (parts) header.dataset.csParts = JSON.stringify(parts);
  }
  const holder = document.createElement("div");
  holder.append(root);
  return { ...card, content: holder.innerHTML };
}

/** Takes a system attack card apart: what it says about the weapon, its body, and its damage lines. */
function columnOf(content) {
  const card = parse(content).querySelector(".demonlord");
  const info = {
    name: card.querySelector(".headertext")?.textContent.trim() ?? "",
    img: card.querySelector(".profile-img")?.getAttribute("src") ?? "",
    target: card.querySelector(".targetname")?.textContent.trim() ?? "",
    actorInfo: card.querySelector(".showlessinfo")?.textContent ?? "",
    tokenId: card.dataset.tokenId ?? "",
    outcome: card.querySelector(".result .box.SUCCESS") ? "hit" : card.querySelector(".result .box.FAILURE") ? "miss" : ""
  };
  card.querySelector(".showlessinfo")?.remove();
  card.querySelector(".card-header")?.remove();
  const lines = [...card.querySelectorAll(".roll-damage")];
  lines.forEach(line => line.remove());
  card.querySelectorAll(".gmonly").forEach(wrapper => {
    if (!wrapper.textContent.trim() && !wrapper.querySelector("img, button, .apply-effect")) wrapper.remove();
  });
  return { info, body: [...card.children], lines };
}

/** Marks the lines as one hand's and gives each its tick; the lines of a missed attack, or alternatives, start unticked. */
function readyLines(lines, hand, weapon, outcome) {
  for (const line of lines) {
    line.dataset.csHand = hand;
    const header = line.children[0];
    if (!header) continue;
    if (!header.dataset.itemId) header.dataset.itemId = weapon.id;
    // Only the lines of an attack that missed start unticked (the ray's "other targets" and the spikes' failed Agility roll
    // are rolled with the main line, not instead of it).
    const off = outcome === "miss";
    const pick = Object.assign(document.createElement("span"), { className: `cs-duo-pick${off ? " is-off" : ""}` });
    pick.setAttribute("aria-hidden", "true");
    header.prepend(pick);
  }
}

const whoMarkup = (hand, name, img) => `<div class="cs-duo-who">
    ${img ? `<img src="${esc(img)}" alt="">` : ""}<div><small>${esc(t(hand === "main" ? "PairsMain" : "PairsOff"))}</small><b>${esc(name)}</b></div></div>`;

function columnMarkup({ hand, name, img, outcome, note, body, lines }) {
  const box = Object.assign(document.createElement("div"), { className: "cs-duo-lines" });
  box.append(...lines);
  return `<div class="cs-duo-col" data-cs-hand="${hand}" data-cs-outcome="${outcome}">
    ${whoMarkup(hand, name, img)}
    ${note ? `<div class="cs-duo-note">${esc(note)}</div>` : ""}
    ${body.map(element => element.outerHTML).join("")}
    ${lines.length ? box.outerHTML : ""}
  </div>`;
}

/** Posts the pair's attack as one card. `cards` holds what the system made for each hand that rolled. */
export async function postAttack({ actor, item, mode, banes, cfg, cards, main, off, offFlavor }) {
  const first = cards.main ?? cards.off;
  if (!first) return null;
  const inputLabel = dl("DL.DialogInput");
  const prepare = content => (banes ? content.replace(inputLabel, t("PairCardInput")) : content);
  const mainCard = cards.main ? columnOf(prepare(cards.main.content)) : null;
  const offCard = cards.off ? columnOf(prepare(cards.off.content)) : null;
  const columns = [];

  // The off hand doesn't roll at one target: its damage lines are copies of the main hand's first one, with its own damage.
  const sample = mode === 1 ? mainCard?.lines[0]?.cloneNode(true) : null;
  if (sample) {
    const header = sample.children[0];
    for (const key of ["csPairExtra", "csBase", "csLabel", "csExtra", "csOptional", "csParts"]) delete header.dataset[key];
  }

  if (mainCard) {
    if (mainCard.lines[0]) appendExtra(mainCard.lines[0], cfg.hands.main.damage[mode]);
    readyLines(mainCard.lines, "main", main, mainCard.info.outcome);
    columns.push(columnMarkup({ hand: "main", name: mainCard.info.name || main.name, img: mainCard.info.img || main.img, outcome: mainCard.info.outcome, body: mainCard.body, lines: mainCard.lines }));
  }

  if (mode === 2 && offCard) {
    if (offCard.lines[0]) appendExtra(offCard.lines[0], cfg.hands.off.damage[2]);
    readyLines(offCard.lines, "off", off, offCard.info.outcome);
    columns.push(columnMarkup({ hand: "off", name: offCard.info.name || off.name, img: offCard.info.img || off.img, outcome: offCard.info.outcome, body: offCard.body, lines: offCard.lines }));
  } else if (mode === 1) {
    const lines = [];
    const entries = offLines(actor, off);
    for (const [index, entry] of entries.entries()) {
      if (!sample) break;
      // Alsa's choice for the off hand (an element, a style) names the first line and sets its damage type.
      const flavor = index === 0 ? offFlavor : null;
      if (flavor?.damageType) entry.type = flavor.damageType;
      const line = sample.cloneNode(true);
      const header = line.children[0];
      header.dataset.itemId = off.id;
      const lineIcon = await offLineIcon(actor, flavor, entry.type, off);
      setLineIcon(line, lineIcon, lineIcon && lineIcon === flavor?.lineIcon ? flavor.lineColor : "");
      header.dataset.damage = entry.damage;
      header.dataset.damagetype = entry.type;
      // Like the system's own line: the damage type and the formula. The weapon's (or Alsa's style's) name is the column's title.
      header.lastElementChild.textContent = `${entry.type ? `${entry.type} ` : ""}${dl("DL.WeaponDamage")} (${entry.damage})`;
      // The effects picked for the off hand (scripts/pair-effects.js) add their damage to its first line; any other line, and
      // the first one with none picked, is just the weapon's own damage.
      const extras = index === 0 ? offDamageParts(actor, cfg) : [];
      if (extras.length) {
        const full = `${entry.damage}${extras.map(part => part.text).join("")}`;
        header.dataset.damage = full;
        header.lastElementChild.textContent = `${entry.type ? `${entry.type} ` : ""}${dl("DL.WeaponDamage")} (${full})`;
        header.dataset.csParts = JSON.stringify([{ label: off.name, text: entry.damage }, ...extras]);
      } else line.dataset.csPlain = "1";
      if (index === 0) appendExtra(line, cfg.hands.off.damage[1]);
      lines.push(line);
    }
    readyLines(lines, "off", off, mainCard?.info.outcome ?? "");
    // The description of what the weapon does now: Alsa's style (a kick, a headbutt...) when there is one, else the weapon's own.
    const text = offFlavor?.description || off.system?.description;
    const description = text
      ? parse(`<div class="description"><div class="header">${esc(dl("DL.AttackRollDescription"))}</div><div class="body">${text}</div></div>`).firstElementChild
      : null;
    columns.push(columnMarkup({
      hand: "off",
      name: offFlavor?.name ?? off.name,
      img: await offAttackIcon(offFlavor, off.img),
      outcome: mainCard?.info.outcome ?? "",
      note: t("PairRollNoRoll", { damage: entries[0]?.damage ?? "―" }),
      body: description ? [description] : [],
      lines
    }));
  }

  const targets = [...new Set([mainCard?.info.target, mode === 2 ? offCard?.info.target : ""].filter(Boolean))].join(", ");
  const tag = [t("PairCardTag"), t(mode === 2 ? "PairRollTwoTargets" : "PairRollOneTarget")];
  if (banes) tag.push(t("PairCardBanes", { n: banes }));
  const flavor = (await TextEditor.enrichHTML(item.system?.description ?? "", { async: true })).trim();
  const tokenId = (mainCard ?? offCard).info.tokenId;
  const hasLines = columns.some(column => column.includes("cs-duo-lines"));

  const content = `<section class="character-details"><div class="demonlord cs-duo" data-actor-id="${actor.id}" data-item-id="${item.id}" ${tokenId ? `data-token-id="${tokenId}"` : ""} data-cs-mode="${mode}">
    <div class="showlessinfo">${esc((mainCard ?? offCard).info.actorInfo)}</div>
    <header class="card-header cs-duo-head">
      <div class="token-img"><img class="profile-img" src="${esc(item.img)}" title="${esc(item.name)}" height="40" width="40"></div>
      <div class="attackbox">
        <div class="boxline"><div class="header">${esc(dl("DL.AttackRollText"))}</div><div class="headertext">${esc(item.name)}</div></div>
        <div class="boxline"><div class="header">${esc(dl("DL.TargetRollText"))}</div><div class="targetname">${esc(targets)}</div></div>
      </div>
    </header>
    ${flavor ? `<div class="cs-duo-flavor">${flavor}</div>` : ""}
    <div class="cs-pair-tag">${esc(tag.join(" · "))}</div>
    ${cfg.note ? `<div class="cs-pair-tag cs-pair-note">${esc(cfg.note)}</div>` : ""}
    <div class="cs-duo-cols">${columns.join("")}</div>
    ${hasLines ? `<div class="cs-duo-go"><button type="button" class="cs-duo-roll"></button></div>` : ""}
  </div></section>`;

  const data = foundry.utils.deepClone(first.source);
  delete data._id;
  data.content = content;
  data.rolls = [...(cards.main?.source.rolls ?? []), ...(cards.off?.source.rolls ?? [])];
  return ChatMessage.implementation.create(data);
}

// ---- rolling the damage from the card --------------------------------------------------------------------------

const pickedLines = card => [...card.querySelectorAll(".roll-damage")].filter(line => !line.querySelector(".cs-duo-pick.is-off"));

function paintGo(card) {
  const button = card.querySelector(".cs-duo-roll");
  if (!button) return;
  const hands = new Set(pickedLines(card).map(line => line.dataset.csHand));
  const names = ["main", "off"].filter(hand => hands.has(hand)).map(hand => t(hand === "main" ? "PairsMainShort" : "PairsOffShort"));
  button.disabled = !names.length;
  // One icon per damage line picked (its own: the type's, Alsa's element's), in the order of the lines.
  const icons = Object.assign(document.createElement("span"), { className: "cs-duo-roll-icons" });
  for (const line of pickedLines(card)) {
    const source = line.children[0]?.querySelector(":scope > img, :scope > .cs-dt-chat");
    if (source) icons.append(source.cloneNode(true));
  }
  if (!icons.children.length) icons.append(Object.assign(document.createElement("img"), { src: "systems/demonlord/assets/ui/items/damage.webp", alt: "" }));
  button.replaceChildren(
    icons,
    Object.assign(document.createElement("span"), { textContent: names.length ? `${t("DuoRollDamage")} · ${names.join(" + ")}` : t("DuoNothingPicked") })
  );
}

let rolling = false;

async function rollDamage(card) {
  if (rolling) return;
  const lines = pickedLines(card);
  const token = card.dataset.tokenId ? canvas.tokens?.get(card.dataset.tokenId) : null;
  const actor = token?.actor ?? game.actors.get(card.dataset.actorId);
  if (!lines.length || !actor) return;

  rolling = true;
  card.querySelector(".cs-duo-roll")?.setAttribute("disabled", "");
  const batch = [];
  try {
    for (const line of lines) {
      const header = line.children[0];
      // "Contundente Danno (1d6+1)" -> "Contundente": the word for damage is the card's own title.
      const word = dl("DL.WeaponDamage");
      const label = (header.lastElementChild?.textContent.replace(/\s*\(.*\)\s*$/, "").trim() ?? "").replace(new RegExp(`\\s*${word}\\s*$`, "i"), "").trim() || word;
      const wait = captureDamage(actor);
      header.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window }));
      const entry = await wait;
      resetAdded(line);
      if (entry) batch.push({ ...entry, hand: line.dataset.csHand, label, type: header.dataset.damagetype ?? "" });
    }
  } finally {
    rolling = false;
    paintGo(card);
  }
  if (batch.length) await postDamage(card, actor, batch);
}

Hooks.on("renderChatMessage", (_message, html) => {
  const card = (html[0] ?? html).querySelector?.(".cs-duo:not(.cs-duo-damage)");
  if (!card || card.dataset.csDuoWired) return;
  card.dataset.csDuoWired = "1";
  paintGo(card);
  // The damage icons of the lines are put by other renderChatMessage hooks, which may run after this one.
  queueMicrotask(() => paintGo(card));

  // A click on a damage line ticks or unticks it: the system's own handler (one card per line) must not see it.
  card.addEventListener("click", event => {
    if (rolling) return;
    const line = event.target.closest?.(".roll-damage");
    if (!line) return;
    event.preventDefault();
    event.stopPropagation();
    line.querySelector(".cs-duo-pick")?.classList.toggle("is-off");
    paintGo(card);
  });
  card.querySelector(".cs-duo-roll")?.addEventListener("click", event => {
    event.preventDefault();
    rollDamage(card);
  });
});

// ---- the damage card -------------------------------------------------------------------------------------------

const number = value => {
  const n = parseInt(value);
  return Number.isFinite(n) ? n : null;
};

/** The system's three "apply damage" buttons (full, double, half) for an amount. */
function applyMarkup(amount) {
  const n = number(amount);
  // Short words on the buttons (the columns are narrow); the system's own long text is the tooltip.
  const steps = [
    [amount, "DL.DialogTalentApplyDamage", "DuoApply"],
    [n == null ? "?" : n * 2, "DL.DialogTalentApplyDoubleDamage", "DuoApplyDouble"],
    [n == null ? "?" : Math.floor(n / 2), "DL.DialogTalentApplyHalfDamage", "DuoApplyHalf"]
  ];
  return `<div class="gmonly cs-duo-apply">${steps.map(([value, key, short]) => `<div class="damageaction apply-damage" title="${esc(dl(key))} (${value})"><div class="header" data-damage="${value}">
      <div class="fas fa-tint blood"></div><div>${esc(t(short))} <b>${value}</b></div></div></div>`).join("")}</div>`;
}

function sourcesMarkup(rows) {
  if (!Array.isArray(rows) || !rows.length) return "";
  const list = rows.map(row => `<div class="cs-damage-source">• ${esc(row.formula)} = ${esc(row.value)} ${row.label ? `<i>(${esc(row.label)})</i>` : ""}</div>`).join("");
  return `<div class="description cs-damage-sources"><div class="header">${esc(t("DamageSources"))}:</div><div class="body">${list}</div></div>`;
}

async function postDamage(card, actor, batch) {
  const mode = Number(card.dataset.csMode);
  const sum = entries => {
    const values = entries.map(entry => number(parse(entry.content).querySelector(".apply-damage .header")?.dataset.damage));
    return values.some(value => value == null) ? "?" : values.reduce((a, b) => a + b, 0);
  };
  const name = card.querySelector(".cs-duo-head .headertext")?.textContent ?? "";

  const columns = ["main", "off"].map(hand => {
    const entries = batch.filter(entry => entry.hand === hand);
    if (!entries.length) return "";
    const column = card.querySelector(`.cs-duo-col[data-cs-hand="${hand}"] .cs-duo-who`);
    const rows = entries.map(entry => {
      const total = parse(entry.content).querySelector(".apply-damage .header")?.dataset.damage ?? "?";
      const half = parse(entry.content).querySelector(".cs-half")?.outerHTML ?? "";
      return `<div class="cs-duo-hit" title="${esc(`${entry.formula} = ${entry.result}`)}"><span>${esc(entry.label || entry.type)}</span><b>${esc(total)}</b></div>${half}${sourcesMarkup(entry.sources)}`;
    }).join("");
    const handTotal = sum(entries);
    return `<div class="cs-duo-col" data-cs-hand="${hand}">
      ${column ? column.outerHTML : ""}
      ${rows}
      ${entries.length > 1 ? `<div class="cs-duo-hit cs-duo-sum"><span>${esc(t("DuoTotal"))}</span><b>${handTotal}</b></div>` : ""}
      ${mode === 2 ? applyMarkup(handTotal) : ""}
    </div>`;
  }).join("");

  const total = sum(batch);
  const content = `<section class="character-details"><div class="demonlord cs-duo cs-duo-damage" data-actor-id="${esc(card.dataset.actorId)}" data-item-id="${esc(card.dataset.itemId)}" ${card.dataset.tokenId ? `data-token-id="${esc(card.dataset.tokenId)}"` : ""} data-cs-mode="${mode}">
    <div class="showlessinfo">${esc(card.querySelector(".showlessinfo")?.textContent ?? "")}</div>
    <header class="card-headersmall"><div class="attackbox"><div class="header cs-duo-total"><span>${esc(name)}</span><span>${esc(dl("DL.DamageRollText"))}: <b>${total}</b></span></div></div></header>
    <div class="cs-duo-cols">${columns}</div>
    ${mode === 1 ? applyMarkup(total) : ""}
  </div></section>`;

  const data = foundry.utils.deepClone(batch[0].source);
  delete data._id;
  data.content = content;
  data.rolls = batch.flatMap(entry => entry.source.rolls ?? []);
  // The first card's own origin list would be drawn again by damage-sources; the lines carry theirs.
  if (data.flags?.[MODULE_ID]) delete data.flags[MODULE_ID].damageSources;
  await ChatMessage.implementation.create(data);
}
