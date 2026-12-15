/**
 * "Veloce" (Speed 14+): with a movement the creature crosses one zone more, but not twice in a row, so its movements
 * alternate double, normal, double... Running counts as a movement too.
 *
 *   way         double available        double used up (the last one was double)
 *   move        2 zones                 1
 *   run         3                       2 (a normal movement: the double is back afterwards)
 *   run + move  4 (the double, used up)  4 (the run is normal and recharges it, the move is the double)
 *
 * The token flag `clustersomnia.fastDoubled` is true when the last movement that crossed a zone was a double one. The
 * client that moves the token works out the move in `preUpdateToken` (the same count as the drag preview: one per zone
 * left, two for difficult ground, never through black ground) and writes the flag in `updateToken`.
 * `scripts/zone-drag.js` reads it through `fastDoubled` and offers the ways from `waysFor`.
 * The active GM clears every flag when a combat ends.
 */
import { MODULE_ID, zoneOf, linkGraph, shortestPath, isDifficult } from "./zone-data.js";
import { specializationsOf } from "./tags.js";

const KEY = "clustersomniaFast";

/** Is `actor` Fast? (Speed 14 or more, or the "Veloce" specialization given to it; a slowed creature is not.) */
export const isFast = actor => !!actor && !actor.statuses?.has("slowed")
  && (Number(actor.system?.characteristics?.speed) >= 14
    || specializationsOf(actor, { auto: false }).some(entry => entry.id === "veloce"));

/** Was the last zone-crossing move of this token a double one? */
export const fastDoubled = doc => doc?.getFlag(MODULE_ID, "fastDoubled") === true;

/** The turn of a token in the fight: { inFight, fastTurn } (a fast turn has one of movement or action, a slow one both). */
export function turnOf(doc) {
  const actor = doc?.actor;
  const inFight = !!game.combat?.combatants.some(entry => entry.tokenId === doc.id || (!entry.tokenId && entry.actorId === actor?.id));
  return { inFight, fastTurn: inFight && actor?.system?.fastturn === true };
}

/**
 * The ways of moving a token has, as [{ id, reach }] (zones, difficult ground counting double): a move, running, running
 * and moving. A Fast creature with the double available reaches one more with each of the first two; a slowed one
 * can only run and move; in a fast turn running and moving is out (one of movement or action).
 */
export function waysFor(doc) {
  const actor = doc.actor;
  const fast = isFast(actor);
  const doubledLast = fast && fastDoubled(doc);
  const charged = fast && !doubledLast;
  let ways = [
    { id: "move", reach: charged ? 2 : 1 },
    { id: "run", reach: charged ? 3 : 2 },
    { id: "runMove", reach: fast ? 4 : 3 }
  ];
  if (actor?.statuses?.has("slowed")) ways = ways.filter(way => way.id === "runMove");
  if (turnOf(doc).fastTurn) ways = ways.filter(way => way.id !== "runMove");
  return { fast, doubledLast, charged, ways, way: cost => ways.find(entry => entry.reach >= cost) };
}

/** Does the move that has just been chosen leave the double used up? (`way` is a way of `waysFor`.) */
function leavesDoubled(info, way, cost) {
  if (!info.fast || !way) return false;
  if (way.id === "move") return info.charged && cost === 2;
  if (way.id === "run") return info.charged && cost === 3;
  // Run + move: 4 zones needs the double (the run is normal and recharges it, the move is the double): it ends used up.
  return cost === 4;
}

Hooks.on("preUpdateToken", (doc, change, options) => {
  if (!("x" in change || "y" in change)) return;
  const scene = doc.parent;
  if (!scene || scene !== canvas.scene || !scene.regions.size) return;

  const grid = canvas.grid.size;
  const point = {
    x: (change.x ?? doc.x) + doc.width * grid / 2,
    y: (change.y ?? doc.y) + doc.height * grid / 2
  };
  const elevation = change.elevation ?? doc.elevation;
  const regions = [...scene.regions];
  const from = regions.filter(region => region.tokens.has(doc)).map(region => region.id);
  const blocked = new Set(regions.filter(region => zoneOf(region).terrain === "blocked").map(region => region.id));
  const to = regions.filter(region => region.object?.testPoint(point, elevation) && !blocked.has(region.id)).map(region => region.id);
  if (!from.length || !to.length) return;

  const open = new Map();
  for (const [id, next] of linkGraph(scene)) {
    if (!blocked.has(id)) open.set(id, new Set([...next].filter(other => !blocked.has(other))));
  }
  const path = shortestPath(open, from, to);
  if (!path || path.length < 2) return;

  const byId = new Map(regions.map(region => [region.id, region]));
  const left = path.slice(0, -1);
  const cost = left.length + left.filter(id => isDifficult(zoneOf(byId.get(id)))).length;
  const info = waysFor(doc);
  options[KEY] = { doubled: leavesDoubled(info, info.way(cost), cost) };
});

Hooks.on("updateToken", (doc, _change, options, userId) => {
  const info = options?.[KEY];
  if (!info || userId !== game.user.id) return;
  if (fastDoubled(doc) !== info.doubled) doc.setFlag(MODULE_ID, "fastDoubled", info.doubled);
});

Hooks.on("deleteCombat", async () => {
  if (game.users.activeGM?.isSelf !== true) return;
  for (const scene of game.scenes) {
    const updates = scene.tokens.filter(fastDoubled).map(token => ({ _id: token.id, [`flags.${MODULE_ID}.fastDoubled`]: false }));
    if (updates.length) await scene.updateEmbeddedDocuments("Token", updates);
  }
});
