import { cardItem } from "./challenge-requests.js";

// Which healing buttons a spell, talent or enchantment shows in chat. The system always offers two: heal the healing
// rate (HR) or half of it. Under the sheet's "Healing options" switch a row of chips now picks any of: half HR, HR,
// 2 HR, 3 HR, 4 HR, kept in the item flag `clustersomnia.healingOptions` (a list of multiples; no flag means the
// system's own pair, half and full). In chat the card's own healing buttons are replaced by one button per chosen
// multiple. They apply like the system's: to the selected (or targeted) tokens, each healing its OWN rate times the
// multiple, rounded down, through `increaseDamage` / `applyHealing`; the system's `DL.ApplyHealing` hook is called so
// anything listening to it still hears about it.

const MODULE_ID = "clustersomnia";
const FLAG = "healingOptions";
const MULTIPLES = [0.5, 1, 2, 3, 4];
const DEFAULT = [0.5, 1];

const t = key => game.i18n.localize(`CLUSTERSOMNIA.HealingOptions.${key}`);
const esc = text => Handlebars.Utils.escapeExpression(text);
/** "½ HR", "HR", "2 HR" ... */
const labelOf = multiple => (multiple === 0.5 ? "½ HR" : multiple === 1 ? "HR" : `${multiple} HR`);

/** The multiples an item offers, in ascending order (the default pair when the flag was never set). */
export function healingOptionsOf(item) {
  const list = item?.getFlag?.(MODULE_ID, FLAG);
  const chosen = Array.isArray(list) ? list.map(Number).filter(value => MULTIPLES.includes(value)) : DEFAULT;
  return MULTIPLES.filter(value => chosen.includes(value));
}

// ---- The item sheet ----

Hooks.on("renderDLBaseItemSheet", (sheet, html) => {
  const item = sheet.document ?? sheet.item;
  const root = html instanceof HTMLElement ? html : html[0] ?? sheet.element;
  const toggle = root.querySelector("#healingoptions");
  if (!toggle || !item) return;
  root.querySelectorAll(".cs-ho-row").forEach(element => element.remove());
  if (!toggle.checked) return;

  const editable = sheet.isEditable !== false;
  const chosen = healingOptionsOf(item);
  const row = document.createElement("div");
  row.className = "dl-item-section item-properties cs-ho-row";
  row.innerHTML = `<b>${esc(t("Label"))}</b>
    <div class="cs-ho-chips" role="group" aria-label="${esc(t("Label"))}">
      ${MULTIPLES.map(value => `<button type="button" class="cs-ho-chip" role="switch" aria-checked="${chosen.includes(value)}" data-multiple="${value}" title="${esc(t("Hint"))}"${editable ? "" : " disabled"}>${esc(labelOf(value))}</button>`).join("")}
    </div>`;
  toggle.closest(".dl-item-section").after(row);
  if (!editable) return;
  row.addEventListener("click", event => {
    const chip = event.target.closest(".cs-ho-chip");
    if (!chip) return;
    const value = Number(chip.dataset.multiple);
    const next = chosen.includes(value) ? chosen.filter(entry => entry !== value) : [...chosen, value];
    item.setFlag(MODULE_ID, FLAG, MULTIPLES.filter(entry => next.includes(entry)));
  });
});

// ---- Chat ----

async function apply(card, multiple) {
  const targets = game.settings.get("demonlord", "targetingOnSelect") ? canvas.tokens.controlled : [...game.user.targets];
  if (!targets.length) return ui.notifications.info(game.i18n.localize("DL.DialogWarningActorsNotSelected"));
  await Promise.all(targets.map(token => {
    const actor = token.actor;
    if (multiple === 1) return actor.applyHealing(true);
    if (multiple === 0.5) return actor.applyHealing(false);
    const rate = Number(actor.system?.characteristics?.health?.healingrate) || 0;
    return actor.increaseDamage(-Math.floor(rate * multiple));
  }));
  const actorId = card.dataset.actorId;
  Hooks.call("DL.ApplyHealing", {
    sourceToken: canvas.tokens.placeables.find(token => token.actor?.id === actorId),
    targets,
    itemId: card.dataset.itemId
  });
}

function decorateChat(root) {
  for (const card of root.querySelectorAll?.(".demonlord[data-item-id]") ?? []) {
    if (card.dataset.csHealingOptions) continue;
    const originals = [...card.querySelectorAll(".roll-healing")];
    if (!originals.length) continue;
    card.dataset.csHealingOptions = "1";
    const item = cardItem(card);
    if (!item) continue;
    const icon = originals[0].querySelector("img")?.outerHTML ?? "";
    const anchor = originals[0];
    for (const multiple of healingOptionsOf(item)) {
      const button = document.createElement("div");
      button.className = "talentactions cs-roll-healing";
      button.innerHTML = `<div class="header" data-multiple="${multiple}">${icon}<div>${esc(`${t("Apply")}: ${labelOf(multiple)}`)}</div></div>`;
      button.addEventListener("click", event => { event.preventDefault(); apply(card, multiple); });
      anchor.before(button);
    }
    originals.forEach(original => original.remove());
  }
}

Hooks.on("renderChatMessage", (_message, html) => decorateChat(html[0] ?? html));
