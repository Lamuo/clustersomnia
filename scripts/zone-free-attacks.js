/**
 * Free attacks when a combatant leaves a zone (rulebook, section 7): leaving a zone without retreating lets **1d3 − 1**
 * creatures of the zone it left take a free attack at it.
 *
 * When a token ends a move out of a zone, the client that moved it rolls 1d3 − 1 for each zone left (the ones in the
 * chain of links it crossed, if any) and writes one chat card: the roll, how many free attacks, and which of the
 * opponents standing there are proposed. The module only proposes; the GM decides who really attacks. A token with the
 * system's "Retreat" status takes none, and so does one that is not in the fight. The world setting `zoneFreeAttacks`
 * turns the whole thing off.
 *
 * Which zones it was in is read in `preUpdateToken` (the document is not moved yet) and handed to `updateToken` through
 * the update's `options`, which come back unchanged on the client that made the move.
 */
import { MODULE_ID, linkGraph, shortestPath, freeAttacksOn } from "./zone-data.js";
import { freeAttackers } from "./zones.js";

const KEY = "clustersomniaZones";

const escape = value => Handlebars.Utils.escapeExpression(value);
const t = (key, data) => (data ? game.i18n.format(`CLUSTERSOMNIA.Zones.${key}`, data) : game.i18n.localize(`CLUSTERSOMNIA.Zones.${key}`));

Hooks.on("preUpdateToken", (doc, change, options) => {
  if (!("x" in change || "y" in change)) return;
  const scene = doc.parent;
  if (!scene || scene !== canvas.scene || !freeAttacksOn()) return;

  const grid = canvas.grid.size;
  const point = {
    x: (change.x ?? doc.x) + doc.width * grid / 2,
    y: (change.y ?? doc.y) + doc.height * grid / 2
  };
  const elevation = change.elevation ?? doc.elevation;
  options[KEY] = {
    from: scene.regions.filter(region => region.tokens.has(doc)).map(region => region.id),
    to: scene.regions.filter(region => region.object?.testPoint(point, elevation)).map(region => region.id)
  };
});

/** `count` of `list`, at random and without repeats. */
function sample(list, count) {
  const pool = [...list];
  const out = [];
  while (out.length < count && pool.length) {
    out.push(pool.splice(Math.floor(CONFIG.Dice.randomUniform() * pool.length), 1)[0]);
  }
  return out;
}

const portrait = token => escape(token.texture?.src || token.actor?.img || "icons/svg/mystery-man.svg");

/** One zone's section of the card. */
function section(token, region, roll, possible, chosen) {
  const count = Math.max(0, roll.total);
  const who = chosen.map(other =>
    `<li><img src="${portrait(other)}" alt=""><span>${escape(other.name)}</span></li>`).join("");
  const from = count && possible.length > count
    ? `<p class="cs-free-from">${t("FreeFrom", { total: possible.length, names: escape(possible.map(other => other.name).join(", ")) })}</p>`
    : "";
  const outcome = count === 1 ? t("FreeCount_one") : count ? t("FreeCount", { count }) : t("FreeNone");
  return `
    <div class="result">
      <div class="box">
        <div class="valuetext">1d3−1</div>
        <div class="boxborder"><div class="value">${count}</div></div>
      </div>
    </div>
    <div class="description">
      <div class="header">${t("FreeLeaves", { name: escape(token.name), zone: escape(region.name) })}</div>
      <div class="body">
        <div>${outcome}</div>
        ${who ? `<ul class="cs-free-who">${who}</ul>` : ""}
        ${from}
      </div>
    </div>`;
}

Hooks.on("updateToken", async (doc, _change, options, userId) => {
  const info = options?.[KEY];
  if (!info || userId !== game.user.id || !info.from.length) return;
  const scene = doc.parent;
  if (!scene || doc.actor?.statuses?.has("retreat")) return;

  // The zones it left: the chain of links it crossed, else just the ones it is no longer in.
  const path = info.to.length ? shortestPath(linkGraph(scene), info.from, info.to) : null;
  const left = path ? path.slice(0, -1) : info.from.filter(id => !info.to.includes(id));

  const rolls = [];
  const sections = [];
  for (const id of left) {
    const possible = freeAttackers(doc, [id]);
    if (!possible.length) continue;
    const roll = await new Roll("1d3 - 1").evaluate();
    rolls.push(roll);
    sections.push(section(doc, scene.regions.get(id), roll, possible, sample(possible, Math.max(0, roll.total))));
  }
  if (!sections.length) return;

  await ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ token: doc }),
    rolls,
    sound: CONFIG.sounds.dice,
    flags: { [MODULE_ID]: { freeAttacks: true } },
    content: `
      <section class="character-details"><div class="demonlord cs-zone-chat" data-token-id="${doc.id}">
        <header class="card-header">
          <div class="token-img"><img class="profile-img" src="${portrait(doc)}" title="${escape(doc.name)}" height="40" width="40"></div>
          <div class="attackbox">
            <div class="header">${t("FreeTitle")}</div>
            <div class="headertext">${escape(doc.name)}</div>
          </div>
        </header>
        ${sections.join("")}
      </div></section>`
  });
});
