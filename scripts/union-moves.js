import { pairKey } from "./union-meter.js";
import { playUnionCutin } from "./union-cutin.js";

const MODULE_ID = "clustersomnia";

/**
 * The union move assigned to each pair of fighters: the world setting `unionMoves` `{ [pairKey]: { uuid, name, img } }`,
 * set by dragging an item from a compendium onto the pair's cell in the "Mosse" tab of UnionConfigApp. When a ready pair is used from the
 * union meter, `useUnionMove` plays that item as a normal use of the item, so it lands in chat the way a click on it
 * from the sheet would (the system's own roll for a talent, a spell or a weapon).
 */
export const unionMoves = () => game.settings.get(MODULE_ID, "unionMoves") ?? {};

/**
 * Plays the move assigned to the pair `a` + `b`, as `a` (the PG whose card was clicked) when the user owns it, else as `b`.
 * The system uses items that sit on the actor, so the move is the copy already on one of the two sheets, found by its
 * source (`flags.core.sourceId`): it is never created here, so edits made on the sheet are what gets played. If neither
 * PG has it a warning is shown. Runs on the clicking user's client, so the system's dialogs and the user's targets are
 * theirs. Returns false when the pair has no move or no copy (the meter then just spends the points).
 */
export async function useUnionMove(a, b) {
  const key = pairKey(a.id, b.id);
  const move = unionMoves()[key];
  if (!move) return false;
  // The sheet is the source of the version that is played (the user edits it there): the copy is found by where it
  // came from, on whichever of the two PGs the user owns. Nothing is ever created here.
  const fromMove = item => {
    if (item.getFlag("core", "sourceId") === move.uuid || item._stats?.compendiumSource === move.uuid) return true;
    const flag = item.getFlag(MODULE_ID, "unionMove"); // copies made by older versions
    return flag?.key === key && flag?.source === move.uuid;
  };
  let actor = null;
  let item = null;
  for (const candidate of [a, b]) {
    if (!candidate.isOwner) continue;
    item = candidate.items.find(fromMove);
    if (item) { actor = candidate; break; }
  }
  if (!item) {
    ui.notifications.warn(`Mossa unione: "${move.name}" non è nella scheda di ${a.name} né di ${b.name}. Trascinala dal compendio su una delle due schede.`);
    return false;
  }

  // The splash goes to every screen and doesn't hold up the roll.
  playUnionCutin(key, { broadcast: true });

  // What limits a union move is the PU, not the item's own uses: the system counts the uses (talent) and castings
  // (spell) it has made, and refuses at the maximum ("usi massimi raggiunti"). So the count starts from zero each time.
  const reset = {};
  if (Number(item.system?.uses?.value)) reset["system.uses.value"] = 0;
  if (Number(item.system?.castings?.value)) reset["system.castings.value"] = 0;
  if (Object.keys(reset).length) await item.update(reset);

  switch (item.type) {
    case "talent": await actor.rollTalent(item.id); break;
    case "spell": await actor.rollSpell(item.id); break;
    case "weapon": await actor.rollWeaponAttack(item.id); break;
    default:
      if (item.system?.action?.attack !== undefined && typeof actor.useItem === "function") await actor.useItem(item, 0, 0);
      else await ChatMessage.create({
        speaker: ChatMessage.getSpeaker({ actor }),
        content: `<h3>${Handlebars.Utils.escapeExpression(item.name)}</h3>${item.system?.description ?? ""}`
      });
  }
  return true;
}

// A union move is named "Title - 3 PU - Alsa/Diane": in the chat card the title stands alone and the cost and the pair
// go on a quieter line under it, instead of one long line that wraps. Other cards are left as they are.
Hooks.on("renderChatMessage", (_message, html) => {
  const root = html[0] ?? html;
  for (const el of root.querySelectorAll(".card-header .headertext")) {
    const match = el.textContent.trim().match(/^(.+?)\s+-\s+(\d+\s*PU)\s+-\s+(.+)$/i);
    if (!match) continue;
    const [, title, cost, pair] = match;
    const strong = Object.assign(document.createElement("span"), { className: "cs-move-title", textContent: title });
    const meta = Object.assign(document.createElement("span"), { className: "cs-move-meta", textContent: `${cost} · ${pair}` });
    el.replaceChildren(strong, meta);
  }
});
