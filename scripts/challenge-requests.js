// More than one "challenge roll request" on an item. The system lets an item ask for ONE challenge roll (an attribute
// and its boons/banes: `system.action.defense` + `defenseboonsbanes`). Here a "+" beside that row adds more, each with its
// own attribute and boons/banes, kept in the item flag `clustersomnia.extraChallenges` [{ attribute, boba }]
// (attribute: strength | agility | intellect | will | perception). In chat each extra is one more button in the card's GM
// block, built like the system's own so its click handler (a delegated `.request-challengeroll` handler that reads
// `data-attribute` / `data-boba`) works on it unchanged.

const MODULE_ID = "clustersomnia";
const FLAG = "extraChallenges";
const ATTRIBUTES = ["strength", "agility", "intellect", "will", "perception"];

const t = key => game.i18n.localize(`CLUSTERSOMNIA.ChallengeExtra.${key}`);
const esc = text => Handlebars.Utils.escapeExpression(text);
const attributeName = key => game.i18n.localize(CONFIG.DL?.attributes?.[key] ?? key);

/** The item's extra requests, cleaned: known attributes only, boons/banes as whole numbers. */
function extrasOf(item) {
  const list = item?.getFlag?.(MODULE_ID, FLAG);
  if (!Array.isArray(list)) return [];
  return list
    .filter(entry => ATTRIBUTES.includes(entry?.attribute))
    .map(entry => ({ attribute: entry.attribute, boba: Math.trunc(Number(entry.boba)) || 0 }));
}

// ---- A small menu to pick an attribute (same look as the damage type menu) ----
let openMenu = null;
function closeMenu() {
  openMenu?.remove();
  openMenu = null;
  document.removeEventListener("pointerdown", onOutside, true);
  document.removeEventListener("keydown", onEscape, true);
}
const onOutside = event => { if (!openMenu?.contains(event.target)) closeMenu(); };
const onEscape = event => { if (event.key === "Escape") closeMenu(); };

function pickAttribute(anchor, current, onPick) {
  closeMenu();
  const menu = document.createElement("div");
  menu.className = "cs-dt-menu";
  for (const key of ATTRIBUTES) {
    const row = document.createElement("a");
    row.className = `cs-dt-option${key === current ? " cs-dt-current" : ""}`;
    row.innerHTML = `<i class="dl-icon-${key} cs-ce-menu-icon"></i><span>${esc(attributeName(key))}</span>`;
    row.addEventListener("click", () => { closeMenu(); if (key !== current) onPick(key); });
    menu.append(row);
  }
  document.body.append(menu);
  const rect = anchor.getBoundingClientRect();
  menu.style.minWidth = `${rect.width}px`;
  menu.style.left = `${Math.min(rect.left, window.innerWidth - menu.offsetWidth - 8)}px`;
  const below = window.innerHeight - rect.bottom;
  if (below < menu.offsetHeight + 8 && rect.top > below) menu.style.bottom = `${window.innerHeight - rect.top + 2}px`;
  else menu.style.top = `${rect.bottom + 2}px`;
  openMenu = menu;
  document.addEventListener("pointerdown", onOutside, true);
  document.addEventListener("keydown", onEscape, true);
}

// ---- The item sheet ----

Hooks.on("renderDLBaseItemSheet", (sheet, html) => {
  const item = sheet.document ?? sheet.item;
  const root = html instanceof HTMLElement ? html : html[0] ?? sheet.element;
  const request = root.querySelector('[name="system.action.defense"]')?.closest(".dl-item-section");
  if (!request || !item) return;
  root.querySelectorAll(".cs-ce-extra").forEach(element => element.remove());
  root.querySelectorAll(".cs-ce-add").forEach(element => element.remove());

  const editable = sheet.isEditable !== false;
  const extras = extrasOf(item);
  const save = list => item.setFlag(MODULE_ID, FLAG, list);

  // The "+" sits at the end of the request's own row.
  if (editable) {
    const add = document.createElement("div");
    add.className = "cs-ce-add";
    add.setAttribute("role", "button");
    add.tabIndex = 0;
    add.title = t("Add");
    add.innerHTML = `<i class="fa-solid fa-plus"></i>`;
    const create = () => save([...extras, { attribute: "agility", boba: 0 }]);
    add.addEventListener("click", create);
    add.addEventListener("keydown", event => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      create();
    });
    (request.querySelector(".dl-item-section-group") ?? request).append(add);
  }

  // One row under it for every extra request.
  let after = request;
  extras.forEach((extra, index) => {
    const row = document.createElement("div");
    row.className = "dl-item-section item-properties cs-ce-extra";
    row.innerHTML = `<b>${esc(t("Label"))}</b>
      <div class="dl-item-section-group">
        <div class="item-group-dropdown dropdown-group cs-ce-attr" role="button" tabindex="0">
          <div class="input-group"><i class="icon-${extra.attribute} themed-icon"></i><span class="sep"></span><span class="text">${esc(attributeName(extra.attribute))}</span></div>
        </div>
        <div class="item-group-boba">
          <div class="input-group" title="${esc(game.i18n.localize("DL.BoonsBanes") || "")}">
            <i class="icon-d6 inactive themed-icon"></i><span class="sep"></span>
            <input type="number" class="input-group-textbox cs-ce-boba" value="${extra.boba || ""}" placeholder="0" step="1" ${editable ? "" : "disabled"}>
          </div>
        </div>
        ${editable ? `<div class="cs-ce-remove" role="button" tabindex="0" title="${esc(t("Remove"))}"><i class="fa-solid fa-trash"></i></div>` : ""}
      </div>`;
    after.after(row);
    after = row;
    if (!editable) return;

    const change = patch => save(extras.map((entry, i) => (i === index ? { ...entry, ...patch } : entry)));
    const attr = row.querySelector(".cs-ce-attr");
    const openPick = () => pickAttribute(attr, extra.attribute, key => change({ attribute: key }));
    attr.addEventListener("click", openPick);
    attr.addEventListener("keydown", event => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      openPick();
    });
    row.querySelector(".cs-ce-boba").addEventListener("change", event => change({ boba: Math.trunc(Number(event.target.value)) || 0 }));
    const remove = row.querySelector(".cs-ce-remove");
    const drop = () => save(extras.filter((_, i) => i !== index));
    remove.addEventListener("click", drop);
    remove.addEventListener("keydown", event => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      drop();
    });
  });
});

// ---- Chat ----

/** The item a system card was made for (its root carries the ids). */
export function cardItem(card) {
  const { actorId, tokenId, itemId } = card.dataset;
  if (!itemId) return null;
  const actor = (tokenId && canvas?.tokens?.get?.(tokenId)?.actor) || (actorId && game.actors.get(actorId)) || null;
  return actor?.items.get(itemId) ?? null;
}

function decorateChat(root) {
  for (const card of root.querySelectorAll?.(".demonlord[data-item-id]") ?? []) {
    if (card.dataset.csExtraChallenges || card.closest(".cs-duo")) continue;
    card.dataset.csExtraChallenges = "1";
    const extras = extrasOf(cardItem(card));
    if (!extras.length) continue;
    let block = card.querySelector(":scope .request-challengeroll")?.closest(".gmonly");
    if (!block) {
      block = document.createElement("div");
      block.className = "gmonly";
      card.append(block);
    }
    for (const extra of extras) {
      const label = `${game.i18n.localize("DL.ChallengeRoll")}: ${attributeName(extra.attribute)}${extra.boba ? ` (${extra.boba})` : ""}`;
      const button = document.createElement("div");
      button.className = "challengeaction request-challengeroll";
      button.innerHTML = `<div class="header" data-attribute="${esc(extra.attribute.charAt(0).toUpperCase() + extra.attribute.slice(1))}" data-boba="${extra.boba}">
        <div class="challenge-img"></div><div>${esc(label)}</div></div>`;
      block.append(button);
    }
  }
}

Hooks.on("renderChatMessage", (_message, html) => decorateChat(html[0] ?? html));
