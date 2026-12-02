// The damage card shows a total and, on hover, the loose dice. This adds a short list in the attack card's own
// style ("• 1d6 = 4 (Source)") with what each part of the roll came from: the weapon's own damage and every
// effect that added to it (talents, other hand, ...).
//
// The system builds the roll's formula as `item damage + (bonuses.attack.damage.<kind> + bonuses.attack.damage.all)`,
// the bonuses being the effects' values glued together. So the parts are recovered by looking at the actor *when the
// damage line is clicked* (a "next damage roll" effect is deleted by the system right after), cutting that glued
// string at each effect's value, and then adding up the evaluated roll's terms part by part. The list is saved in
// the message's flag `clustersomnia.damageSources`, so it survives a reload. Anything that doesn't add up (the
// consistent-damage option, formulas with a minus before a die, a blind roll) simply shows no list.

const MODULE_ID = "clustersomnia";
const KINDS = ["weapon", "talent", "spell"];
const norm = text => String(text ?? "").replace(/\s+/g, "");
const termCount = text => new Roll(text).terms.length;

let pending = null;

// The formula cut at each effect's value: [{ label, text }], the item's own damage first. Null when it can't be told.
// A value written without its "+" (see fixGlue) is found in the formula either as the system glued it or with the "+" put back.
function split(actor, item, formula) {
  const bonus = actor.system?.bonuses?.attack?.damage ?? {};
  for (const kind of KINDS) {
    const keys = [kind, "all"];
    const extra = keys.map(key => norm(bonus[key])).join("");
    if (!extra) continue;
    const glue = /^\d/.test(extra) ? "+" : "";

    // Where each effect's value starts inside the glued string, in the order the system added them.
    const starts = [];
    let cursor = 0;
    for (const key of keys) {
      for (const effect of actor.appliedEffects) {
        for (const change of effect.changes) {
          if (change.key !== `system.bonuses.attack.damage.${key}`) continue;
          const value = norm(change.value);
          const at = value ? extra.indexOf(value, cursor) : -1;
          if (at < 0) continue;
          starts.push({ label: effect.name, at });
          cursor = at + value.length;
        }
      }
    }
    if (!starts.length) continue;
    if (starts[0].at > 0) starts.unshift({ label: "", at: 0 });

    // The segments as glued, and the same with a "+" before every one that lacks a sign (but the first).
    const raw = starts.map((start, i) => (i === 0 ? glue : "") + extra.slice(start.at, starts[i + 1]?.at ?? extra.length));
    const fixed = raw.map((text, i) => (i > 0 && !/^[+-]/.test(text) ? `+${text}` : text));
    const variant = [raw, fixed].find(list => formula.endsWith(list.join("")));
    if (!variant) continue;

    const tail = variant.join("").length;
    const parts = [{ label: item?.name ?? "", text: formula.slice(0, formula.length - tail) }];
    starts.forEach((start, i) => parts.push({ label: start.label, text: variant[i] }));
    return parts;
  }
  return null;
}

/**
 * The formula with the "+" put back where an effect's value lacks it. The system glues the effects' values one after the
 * other, so a value written "1d6" (not "+1d6") after another one makes "1d61d6", which Foundry reads as a die of 61 faces.
 * Only the formulas this file can cut at each effect's value are repaired; any other is returned as it is.
 */
export function fixGlue(actor, item, formula) {
  const text = norm(formula);
  const parts = text ? split(actor, item, text) : null;
  if (!parts) return formula;
  const fixed = parts.map((part, i) => (i > 0 && !/^[+-]/.test(part.text) ? `+${part.text}` : part.text)).join("");
  return fixed === text ? formula : fixed;
}

function capture(line) {
  const card = line.closest(".demonlord");
  const header = line.children[0];
  const full = norm(header?.dataset.damage);
  if (!card || !full) return null;

  const token = card.dataset.tokenId ? canvas.tokens?.get(card.dataset.tokenId) : null;
  const actor = token?.actor ?? game.actors.get(card.dataset.actorId);
  if (!actor) return null;
  const item = actor.items.get(header.dataset.itemId || card.dataset.itemId);

  // Dice added by hand with the "add damage" button (scripts/damage-add.js) sit at the end of the formula.
  const added = norm(header.dataset.csExtra);
  const withoutAdded = added && full.endsWith(added) ? full.slice(0, full.length - added.length) : full;
  // Extra damage the pair's configuration put on the line (scripts/pair-roll.js) sits before the hand-added dice.
  const configured = norm(header.dataset.csPairExtra);
  const formula = configured && withoutAdded.endsWith(configured) ? withoutAdded.slice(0, withoutAdded.length - configured.length) : withoutAdded;
  // A pair's card works the parts out when its attack is rolled (data-cs-parts, a JSON list of { label, text }): the actor may
  // have had effects switched off for that roll, so what it has later no longer matches the formula. A pair's off-hand line
  // (data-cs-plain) is just the weapon's own damage: no effect bonus is glued to it.
  let stored = null;
  try { stored = header.dataset.csParts ? JSON.parse(header.dataset.csParts) : null; } catch { stored = null; }
  const parts = stored ?? (line.dataset.csPlain ? null : split(actor, item, formula)) ?? [{ label: item?.name ?? "", text: formula }];
  if (configured && formula !== withoutAdded) parts.push({ label: game.i18n.localize("CLUSTERSOMNIA.PairsConfigSource"), text: configured });
  if (added) parts.push({ label: game.i18n.localize("CLUSTERSOMNIA.DamageAdded"), text: added });
  // A single part says nothing on an ordinary card; on a pair's card every hand lists its origin, even a lone weapon.
  if (parts.length < 2 && !line.closest(".cs-duo")) return null;
  return { actorId: actor.id, formula: full, parts, at: Date.now() };
}

// Capture phase: the system's own click handler runs later and may delete one-shot effects.
document.addEventListener("click", event => {
  const line = event.target.closest?.("#chat-log .roll-damage, .chat-message .roll-damage");
  if (!line) return;
  try { pending = capture(line); } catch { pending = null; }
}, true);

function valueOf(terms) {
  let sign = 1, sum = 0;
  for (const term of terms) {
    if (term instanceof foundry.dice.terms.OperatorTerm) sign = term.operator === "-" ? -1 : 1;
    else { sum += sign * (term.total ?? term.number ?? 0); sign = 1; }
  }
  return sum;
}

function breakdown(roll, parts) {
  const terms = roll.terms;
  const rows = [];
  let at = 0;
  for (const [i, part] of parts.entries()) {
    let text = part.text;
    let lead = 0;
    if (i > 0) {
      // Every part after the first is joined by its own + or -, which is a term of the roll too.
      if (!/^[+-]/.test(text)) return null;
      lead = 1;
    }
    const count = termCount(i > 0 ? text.slice(1) : text) + lead;
    const slice = terms.slice(at, at + count);
    if (slice.length !== count) return null;
    rows.push({ label: part.label, formula: i > 0 ? text.replace(/^\+/, "") : text, value: valueOf(slice) });
    at += count;
  }
  if (at !== terms.length) return null;
  if (rows.reduce((sum, row) => sum + row.value, 0) !== roll.total) return null;
  return rows;
}

Hooks.on("preCreateChatMessage", message => {
  const mine = pending;
  if (!mine) return;
  if (Date.now() - mine.at > 15000) { pending = null; return; }
  if (!String(message.content).includes("apply-damage")) return;
  pending = null;
  try {
    const roll = message.rolls?.[0];
    if (!roll || norm(roll.formula) !== mine.formula) return;
    const rows = breakdown(roll, mine.parts);
    if (rows) message.updateSource({ [`flags.${MODULE_ID}.damageSources`]: rows });
  } catch { /* no list */ }
});

Hooks.on("renderChatMessage", (message, html) => {
  const rows = message.getFlag(MODULE_ID, "damageSources");
  if (!Array.isArray(rows) || !rows.length) return;
  const root = html[0] ?? html;
  if (root.querySelector(".cs-damage-sources")) return;
  const head = root.querySelector(".card-headersmall");
  if (!head) return;

  const body = Object.assign(document.createElement("div"), { className: "body" });
  for (const row of rows) {
    const line = Object.assign(document.createElement("div"), { className: "cs-damage-source", textContent: `• ${row.formula} = ${row.value} ` });
    if (row.label) line.append(Object.assign(document.createElement("i"), { textContent: `(${row.label})` }));
    body.append(line);
  }
  const block = Object.assign(document.createElement("div"), { className: "description cs-damage-sources" });
  block.append(
    Object.assign(document.createElement("div"), { className: "header", textContent: `${game.i18n.localize("CLUSTERSOMNIA.DamageSources")}:` }),
    body
  );
  // A creature's dice are for the GM only: the list follows the tooltip's own visibility.
  if (head.querySelector(".gmonly")) {
    const wrap = Object.assign(document.createElement("div"), { className: "gmonly" });
    wrap.append(block);
    head.after(wrap);
  } else head.after(block);
});

/** The cut of a formula at each effect's value (see split), for the pair cards. */
export const splitFormula = split;
