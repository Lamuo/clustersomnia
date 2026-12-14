import { zoneDistances } from "./zone-data.js";
import { rangeZonesOf, usesZones, distanceName, distanceTip, UNLIMITED } from "./item-area.js";

/**
 * Range in zones (rulebook, section 7). An item whose "Distance" is set (Short 0, Medium 1, Long 3, Extreme no limit)
 * reaches only creatures that many zones from the user's own. When it is used on a target further away, or in a zone no
 * chain of links joins to the user's, the module warns (a toast for the user who rolled); it never blocks the roll.
 * Items with no distance set are not checked, and neither are items with an area: "Choose targets" already keeps
 * their zones within reach.
 */

const t = (key, data) => (data ? game.i18n.format(`CLUSTERSOMNIA.Range.${key}`, data) : game.i18n.localize(`CLUSTERSOMNIA.Range.${key}`));

/** The warning for using `item` from `actor` on the user's first target, or null when it is in reach or cannot be told. */
export function rangeWarning(actor, item) {
  const range = rangeZonesOf(item)[0];
  if (range === undefined || range >= UNLIMITED || usesZones(item)) return null;
  const scene = canvas.scene;
  const target = game.user.targets.first()?.document;
  const token = actor?.token ?? actor?.getActiveTokens?.()[0]?.document;
  if (!scene || !target || !token || target.id === token.id) return null;
  const starts = scene.regions.filter(region => region.tokens.has(token)).map(region => region.id);
  const goals = scene.regions.filter(region => region.tokens.has(target)).map(region => region.id);
  if (!starts.length || !goals.length) return null;
  const steps = zoneDistances(scene, starts);
  const away = Math.min(...goals.map(id => steps.get(id) ?? Infinity));
  if (away <= range) return null;
  const far = Number.isFinite(away) ? game.i18n.format(`CLUSTERSOMNIA.Range.Away${away === 1 ? "One" : "Many"}`, { n: away }) : "";
  const data = { target: target.name, item: item.name, name: distanceName(range), tip: distanceTip(range).toLowerCase(), away: far };
  return Number.isFinite(away) ? t("Out", data) : t("NoLink", data);
}

let last = { text: "", at: 0 };
function warn(actor, item) {
  const text = rangeWarning(actor, item);
  // A pair of weapons rolls once per hand: say it once.
  if (!text || (text === last.text && Date.now() - last.at < 1500)) return;
  last = { text, at: Date.now() };
  ui.notifications.warn(text);
}

Hooks.once("ready", () => {
  const proto = CONFIG.Actor.documentClass.prototype;
  const wrap = (method, itemOf) => {
    const original = proto[method];
    if (typeof original !== "function") return console.warn(`clustersomnia | ${method} not found: range check is off for it`);
    proto[method] = function (...args) {
      try {
        const item = itemOf(this, args[0]);
        if (item) warn(this, item);
      } catch (error) {
        console.warn("clustersomnia | range check failed", error);
      }
      return original.apply(this, args);
    };
  };
  wrap("rollItemAttack", (_actor, item) => item);
  wrap("rollSpell", (actor, id) => actor.items.get(id));
  wrap("rollTalent", (actor, id) => actor.items.get(id));
});
