const MODULE_ID = "clustersomnia";

/**
 * The Effects tab of the character sheet has a "General" page with every effect and one page per source (Ancestry,
 * Paths, Talents, Spells, Items). The system fills each page by filtering on `effect.flags.sourceType`, so:
 *  - an effect whose type is none of those (an affliction, encumbrance, a hand-made effect, no type at all) appeared
 *    only in General, and the pages never added up to it;
 *  - the Items page lost most of its effects: the system assigns `itemEffects` three times in a row (items, role, relic)
 *    and only the last one survives, so weapon, armor and item effects never showed there.
 * Here `getData` of the character sheet is wrapped (installed on `ready`) and both pages are rebuilt from the General
 * one, which already holds every effect with its category (temporary / passive / inactive): the Ancestry page takes
 * every effect that has no page of its own, and the Items page takes all item-like types. The wrapper only reads and
 * rebuilds `data.ancestryEffects` and `data.itemEffects`; if the sheet class or the data isn't what it expects it leaves
 * the sheet alone.
 */

/** Source types that have a page of their own. Anything else goes to Ancestry. */
const HAS_PAGE = ["ancestry", "path", "talent", "spell", "armor", "weapon", "item", "relic", "creaturerole"];
const ITEM_TYPES = ["armor", "weapon", "item", "relic", "creaturerole"];

const sourceOf = effect => effect.flags?.sourceType;

/** A page: the General categories with only the effects that pass `keep`. "Temporary" is shown only if it has any. */
function page(general, keep) {
  const out = {};
  for (const [id, category] of Object.entries(general)) {
    const effects = category.effects.filter(keep);
    if (id === "temporary" && !effects.length) continue;
    out[id] = { ...category, showCreateButtons: false, effects };
  }
  return out;
}

function regroup(data) {
  const general = data?.generalEffects;
  if (!general || typeof general !== "object") return;
  data.ancestryEffects = page(general, effect => !HAS_PAGE.includes(sourceOf(effect)) || sourceOf(effect) === "ancestry");
  data.itemEffects = page(general, effect => ITEM_TYPES.includes(sourceOf(effect)));
}

Hooks.once("ready", () => {
  const entry = Object.values(CONFIG.Actor.sheetClasses?.character ?? {}).find(sheet => sheet.cls?.name === "DLCharacterSheet");
  const sheet = entry?.cls;
  if (!sheet?.prototype.getData) return console.warn(`${MODULE_ID} | effect-tabs: DLCharacterSheet.getData not found, tabs left as they are.`);
  if (sheet.prototype.getData.csEffectTabs) return;
  const original = sheet.prototype.getData;
  sheet.prototype.getData = async function (...args) {
    const data = await original.apply(this, args);
    try {
      regroup(data);
    } catch (error) {
      console.warn(`${MODULE_ID} | effect-tabs: ${error.message}`);
    }
    return data;
  };
  sheet.prototype.getData.csEffectTabs = true;
});
