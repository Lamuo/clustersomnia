const MODULE_ID = "clustersomnia";

/**
 * Prepared spells. The table changes its spells at every long rest, so each spell of a character carries the item flag
 * `clustersomnia.prepared` (true = chosen for this period). The magic tab of the character sheet gets a narrow column
 * before the spell type with a small diamond to flip it; spells that aren't prepared fade, so the hand for the period
 * shows at a glance. The union meter counts only the prepared ones (`isPrepared`, used by `updateCastings`).
 * Characters only: a monster's spells have nothing to prepare.
 */
export const isPrepared = item => item.getFlag(MODULE_ID, "prepared") === true;

const TIP_ON = "Preparata per questo periodo: clicca per toglierla";
const TIP_OFF = "Non preparata: clicca per sceglierla per questo periodo";

function sigil(prepared, canEdit) {
  const button = document.createElement("button");
  button.type = "button";
  // Not "on": the system styles every `.demonlord .on` as an absolutely positioned switch part.
  button.className = `cs-prep${prepared ? " cs-prep-on" : ""}`;
  button.setAttribute("role", "switch");
  button.setAttribute("aria-checked", String(prepared));
  button.setAttribute("aria-label", "Preparata");
  button.title = prepared ? TIP_ON : TIP_OFF;
  button.disabled = !canEdit;
  button.append(document.createElement("i"));
  return button;
}

Hooks.on("renderActorSheet", (sheet, html) => {
  const actor = sheet.actor;
  if (actor?.type !== "character") return;
  const root = html[0] ?? html;
  const tab = root.querySelector(".tab.spells[data-tab='magic']");
  if (!tab || tab.querySelector(".cs-prep-cell")) return;
  const canEdit = actor.isOwner;
  const spells = actor.items.filter(item => item.type === "spell");

  // Header: the diamond and how many are prepared; a click empties them all (the start of a new period).
  const header = tab.querySelector(".dl-item-row-header");
  if (header?.children.length > 2) {
    header.classList.add("cs-prep-grid");
    const count = spells.filter(isPrepared).length;
    const head = document.createElement("button");
    head.type = "button";
    head.className = "cs-prep-head cs-prep-cell";
    head.disabled = !canEdit || !count;
    head.title = `Magie preparate: ${count}. Clicca per toglierle tutte (nuovo periodo).`;
    head.setAttribute("aria-label", head.title);
    const diamond = document.createElement("i");
    const number = document.createElement("b");
    number.textContent = String(count);
    head.append(diamond, number);
    head.addEventListener("click", async () => {
      const ids = spells.filter(isPrepared).map(item => item.id);
      if (!ids.length) return;
      const ok = await Dialog.confirm({
        title: "Nuovo periodo",
        content: `<p>Togliere la preparazione a ${ids.length} magie di ${Handlebars.Utils.escapeExpression(actor.name)}?</p>`
      });
      if (ok) await actor.updateEmbeddedDocuments("Item", ids.map(_id => ({ _id, [`flags.${MODULE_ID}.prepared`]: false })));
    });
    header.children[1].after(head);
  }

  // Rows: the diamond between the name and the type. A spell that isn't an item of the actor (one granted by a path)
  // gets an empty cell so the columns stay aligned.
  for (const row of tab.querySelectorAll(".dl-item-row[data-item-id]")) {
    const line = row.querySelector(":scope > .row");
    if (!line || line.children.length < 2) continue;
    line.classList.add("cs-prep-grid");
    const item = actor.items.get(row.dataset.itemId);
    const cell = document.createElement("div");
    cell.className = "cs-prep-cell";
    if (item?.type === "spell") {
      const prepared = isPrepared(item);
      cell.append(sigil(prepared, canEdit));
      row.classList.toggle("cs-unprepared", !prepared);
      cell.querySelector("button").addEventListener("click", () => item.setFlag(MODULE_ID, "prepared", !isPrepared(item)));
    }
    line.children[0].after(cell);
  }
});
