/**
 * What a zone (a Region of the scene) carries, in the region's flag `clustersomnia.zone`:
 *
 *   { limit: 3 | null,          // most tokens that may stand in it
 *     auras: [presetId],        // aures of the library (below) that apply to whoever stands in it
 *     links: [regionId],        // zones one can pass between (read as symmetric)
 *     look, paint,              // picture / animation, colour / border (see `cleanLook`, `cleanPaint`)
 *     terrain, difficult,       // the ground (see `TERRAINS`), and whether leaving it costs double
 *     obscure }                 // darkness, 0-3
 *
 * and the aura library, the world setting `zoneAuras`: ready-made auras the GM builds once and then picks from in
 * any zone:
 *
 *   [{ id, name, img, who: "all" | "ally" | "enemy", effects: [{ key, value }] }]
 *
 * An effect is one active-effect change of the system (a boon count, a flat bonus, extra damage...). Everything is read
 * through `zoneOf` / `libraryOf`, which never return a malformed value.
 */
export const MODULE_ID = "clustersomnia";
export const LIBRARY_SETTING = "zoneAuras";
export const FREE_ATTACKS_SETTING = "zoneFreeAttacks";
export const AREA_MODE_SETTING = "zoneAreaMode";
export const AREA_MODES = ["classic", "calculated"];
export const DRAW_MODE_SETTING = "zoneDrawMode";
export const DRAW_MODES = ["random", "enemyFirst", "halfEnemies"];

export const AURA_WHO = ["all", "ally", "enemy"];
export const DEFAULT_ICON = "icons/svg/aura.svg";

Hooks.once("init", () => {
  game.settings.register(MODULE_ID, LIBRARY_SETTING, { scope: "world", config: false, type: Array, default: [] });
  game.settings.register(MODULE_ID, FREE_ATTACKS_SETTING, {
    name: "CLUSTERSOMNIA.Zones.FreeSetting",
    hint: "CLUSTERSOMNIA.Zones.FreeSettingHint",
    scope: "world",
    config: true,
    type: Boolean,
    default: true
  });
  game.settings.register(MODULE_ID, AREA_MODE_SETTING, {
    name: "CLUSTERSOMNIA.Zones.AreaModeSetting",
    hint: "CLUSTERSOMNIA.Zones.AreaModeHint",
    scope: "world",
    config: true,
    type: String,
    choices: {
      classic: "CLUSTERSOMNIA.Zones.AreaMode_classic",
      calculated: "CLUSTERSOMNIA.Zones.AreaMode_calculated"
    },
    default: "classic",
    onChange: () => foundry.applications.instances.get("clustersomnia-area")?.render()
  });
  game.settings.register(MODULE_ID, DRAW_MODE_SETTING, {
    name: "CLUSTERSOMNIA.Zones.DrawModeSetting",
    hint: "CLUSTERSOMNIA.Zones.DrawModeHint",
    scope: "world",
    config: true,
    type: String,
    choices: {
      random: "CLUSTERSOMNIA.Zones.DrawMode_random",
      enemyFirst: "CLUSTERSOMNIA.Zones.DrawMode_enemyFirst",
      halfEnemies: "CLUSTERSOMNIA.Zones.DrawMode_halfEnemies"
    },
    default: "random"
  });
});

/** How an area picks who it hits among the creatures of its zones (world setting). */
export const drawModeOf = () => {
  const mode = game.settings.get(MODULE_ID, DRAW_MODE_SETTING);
  return DRAW_MODES.includes(mode) ? mode : "random";
};

/** How many creatures an area hits: the "classic" rulebook counts or the rank-tuned "calculated" ones (world setting). */
export const areaModeOf = () => {
  const mode = game.settings.get(MODULE_ID, AREA_MODE_SETTING);
  return AREA_MODES.includes(mode) ? mode : "classic";
};

/** Is the free-attack roll on leaving a zone switched on (world setting)? */
export const freeAttacksOn = () => game.settings.get(MODULE_ID, FREE_ATTACKS_SETTING);

/* -------------------------------------------- */
/*  What an aura can change                      */
/* -------------------------------------------- */

/**
 * The effects the library offers, by group. `unit`: "boon" = a count of boons (negative = banes), "mod" = a flat number,
 * "dice" = text such as 1d6. The label of an entry is `CLUSTERSOMNIA.Zones.Fx_<id>`, of a group `Group_<id>`.
 */
export const EFFECT_GROUPS = [
  { id: "attack", effects: [
    { id: "atkBoonsAll", key: "system.bonuses.attack.boons.all", unit: "boon" },
    { id: "atkBoonsWeapon", key: "system.bonuses.attack.boons.weapon", unit: "boon" },
    { id: "atkBoonsSpell", key: "system.bonuses.attack.boons.spell", unit: "boon" },
    { id: "atkModAll", key: "system.bonuses.attack.modifier.all", unit: "mod" },
    { id: "atkModWeapon", key: "system.bonuses.attack.modifier.weapon", unit: "mod" },
    { id: "atkModSpell", key: "system.bonuses.attack.modifier.spell", unit: "mod" },
    { id: "dmgAll", key: "system.bonuses.attack.damage.all", unit: "dice" },
    { id: "dmgWeapon", key: "system.bonuses.attack.damage.weapon", unit: "dice" },
    { id: "dmgSpell", key: "system.bonuses.attack.damage.spell", unit: "dice" }
  ] },
  { id: "challenge", effects: [
    { id: "chBoonsAll", key: "system.bonuses.challenge.boons.all", unit: "boon" },
    { id: "chStrength", key: "system.bonuses.challenge.boons.strength", unit: "boon" },
    { id: "chAgility", key: "system.bonuses.challenge.boons.agility", unit: "boon" },
    { id: "chIntellect", key: "system.bonuses.challenge.boons.intellect", unit: "boon" },
    { id: "chWill", key: "system.bonuses.challenge.boons.will", unit: "boon" },
    { id: "chPerception", key: "system.bonuses.challenge.boons.perception", unit: "boon" }
  ] },
  { id: "defense", effects: [
    { id: "defBoonsAll", key: "system.bonuses.defense.boons.all", unit: "boon" },
    { id: "defBoonsWeapon", key: "system.bonuses.defense.boons.weapon", unit: "boon" },
    { id: "defBoonsSpell", key: "system.bonuses.defense.boons.spell", unit: "boon" },
    { id: "defense", key: "system.characteristics.defense", unit: "mod" },
    { id: "speed", key: "system.characteristics.speed", unit: "mod" }
  ] }
];

export const CUSTOM_EFFECT = "custom";
const EFFECTS = new Map(EFFECT_GROUPS.flatMap(group => group.effects).map(effect => [effect.key, effect]));
export const effectDef = key => EFFECTS.get(key) ?? null;

const pick = (value, allowed, fallback) => allowed.includes(value) ? value : fallback;

const SIGN = /^[+-]/;

/** The value as the system wants it for this key: an integer for boons and flat bonuses, "+dice" for damage; null if invalid. */
function cleanValue(key, raw) {
  const text = String(raw ?? "").trim().replace(/[−–]/g, "-");
  if (!text) return null;
  const unit = effectDef(key)?.unit ?? "mod";
  if (unit === "dice") return SIGN.test(text) ? text : `+${text}`;
  const number = Number(text);
  return Number.isInteger(number) && number !== 0 ? String(number) : null;
}

/* -------------------------------------------- */
/*  The library                                  */
/* -------------------------------------------- */

function cleanEffect(raw) {
  const key = String(raw?.key ?? "").trim();
  const value = key ? cleanValue(key, raw.value) : null;
  return value === null ? null : { key, value };
}

export function cleanPreset(raw) {
  if (!raw?.id) return null;
  return {
    id: String(raw.id),
    name: String(raw.name ?? "").trim() || "?",
    img: typeof raw.img === "string" && raw.img ? raw.img : DEFAULT_ICON,
    who: pick(raw.who, AURA_WHO, "all"),
    effects: (Array.isArray(raw.effects) ? raw.effects : []).map(cleanEffect).filter(Boolean),
    look: cleanLook(raw.look)
  };
}

/* -------------------------------------------- */
/*  Look: a picture and an animation             */
/* -------------------------------------------- */

export const LOOK_BLEND = ["normal", "add"];

// Only a file of the world: a path with a scheme (or `//host`) would make every client fetch from outside.
const localPath = src => typeof src === "string" && src.trim() !== "" && !/^([a-z][a-z0-9+.-]*:|\/\/)/i.test(src.trim());
const unit = (value, fallback) => {
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : fallback;
};

/**
 * What a zone (or an aura) looks like on the map: `bg`, a picture under the tokens, and `fx`, an animation over them.
 * Both are files the GM uploaded; `alpha` is 0-1; `fx.blend` "add" lights up a clip drawn on black.
 */
export function cleanLook(raw) {
  const layer = (source, alpha) => ({ src: localPath(source?.src) ? source.src.trim() : "", alpha: unit(source?.alpha, alpha) });
  return {
    bg: layer(raw?.bg, 0.5),
    fx: { ...layer(raw?.fx, 1), blend: pick(raw?.fx?.blend, LOOK_BLEND, "normal") }
  };
}

export const hasLook = look => Boolean(look?.bg?.src || look?.fx?.src);

/** The aura library, cleaned. */
export const libraryOf = () => (game.settings.get(MODULE_ID, LIBRARY_SETTING) ?? []).map(cleanPreset).filter(Boolean);

/** The active-effect changes of an aura. */
export const presetChanges = preset =>
  preset.effects.map(effect => ({ key: effect.key, mode: CONST.ACTIVE_EFFECT_MODES.ADD, value: effect.value }));

const signed = value => String(value).replace("-", "−");

/** What one effect of an aura says, for the windows: { label, value, tone: "up" | "down" }. */
export function describeEffect(effect) {
  const def = effectDef(effect.key);
  const label = def ? game.i18n.localize(`CLUSTERSOMNIA.Zones.Fx_${def.id}`) : effect.key;
  const text = String(effect.value).trim();
  const negative = text.startsWith("-");
  const shown = SIGN.test(text) ? text : `+${text}`;
  return { label, value: signed(shown), tone: negative ? "down" : "up" };
}

/* -------------------------------------------- */
/*  Zones                                        */
/* -------------------------------------------- */

/* -------------------------------------------- */
/*  Terrain, darkness and how the zone is drawn  */
/* -------------------------------------------- */

/**
 * The colours of the maps, from the rulebook (section 7). `boons`: what the terrain does to every roll of whoever stands
 * in it (-1 = a bane, 1 = a boon); the others only describe the ground and are read by the movement preview.
 * The label of a terrain is `CLUSTERSOMNIA.Zones.Terrain_<id>`.
 */
export const TERRAINS = [
  { id: "crouch", fill: 0x4ade80, line: 0x86efac },
  { id: "height", fill: 0xa78bfa, line: 0xc4b5fd },
  { id: "water", fill: 0x38bdf8, line: 0x7dd3fc },
  { id: "unfavorable", fill: 0xfacc15, line: 0xfde047, boons: -1 },
  { id: "favorable", fill: 0xf472b6, line: 0xf9a8d4, boons: 1 },
  { id: "blocked", fill: 0x0b0b10, line: 0x9ca3af, alpha: 0.6 }
];
export const TERRAIN_IDS = TERRAINS.map(terrain => terrain.id);
export const terrainDef = id => TERRAINS.find(terrain => terrain.id === id) ?? null;

/** Darkness of a zone: 0 none, 1 partial (1 bane to sight rolls), 2 heavy (2 banes), 3 total (everyone in it is blinded). */
export const OBSCURE_LEVELS = [0, 1, 2, 3];

const HEX = /^#[0-9a-f]{6}$/i;

/**
 * How a zone is drawn on the map: `color` ("" = the terrain's, else the Region's own), `fill` (0-1, null = automatic),
 * `line` (a visible border, on unless turned off) and `width` of that border in scene pixels.
 */
export function cleanPaint(raw) {
  const width = Number(raw?.width);
  return {
    color: HEX.test(raw?.color ?? "") ? raw.color.toLowerCase() : "",
    fill: raw?.fill == null || raw.fill === "" ? null : unit(raw.fill, 0.12),
    line: raw?.line !== false,
    width: Number.isFinite(width) ? Math.min(16, Math.max(1, Math.round(width))) : 5
  };
}

/** The zone data of a region, cleaned. */
export function zoneOf(region) {
  const raw = region?.getFlag(MODULE_ID, "zone") ?? {};
  const limit = parseInt(raw.limit);
  const obscure = parseInt(raw.obscure);
  return {
    limit: limit > 0 ? limit : null,
    auras: (Array.isArray(raw.auras) ? raw.auras : []).filter(id => typeof id === "string"),
    links: Array.isArray(raw.links) ? raw.links.filter(id => typeof id === "string") : [],
    look: cleanLook(raw.look),
    terrain: pick(raw.terrain, TERRAIN_IDS, ""),
    difficult: raw.difficult === true,
    obscure: OBSCURE_LEVELS.includes(obscure) ? obscure : 0,
    paint: cleanPaint(raw.paint)
  };
}

/** Leaving it costs double: marked as difficult ground, or water (swimming counts as difficult terrain). */
export const isDifficult = zone => zone.difficult || zone.terrain === "water";

/** A zone's drawing colours as numbers: { fill, line, alpha }. The zone's own colour wins, then the terrain's, then the Region's. */
export function zoneColors(region, zone = zoneOf(region)) {
  const terrain = terrainDef(zone.terrain);
  const own = zone.paint.color ? Number.parseInt(zone.paint.color.slice(1), 16) : null;
  const base = Number(region.color ?? 0xffffff);
  return {
    fill: own ?? terrain?.fill ?? base,
    line: own ?? terrain?.line ?? base,
    alpha: zone.paint.fill ?? terrain?.alpha ?? 0.12
  };
}

const BOON_ALL = ["system.bonuses.attack.boons.all", "system.bonuses.challenge.boons.all"];
const SIGHT = ["system.bonuses.attack.boons.all", "system.bonuses.challenge.boons.perception"];
const change = (key, value) => ({ key, mode: CONST.ACTIVE_EFFECT_MODES.ADD, value: String(value) });

/**
 * The effects the ground and the darkness of a zone put on whoever is in it, as { kind, name, img, changes, statuses }.
 * `kind` ends with what it is made of, so a changed terrain or darkness is a new effect, not an edit.
 */
export function zoneEffects(region, zone = zoneOf(region)) {
  const out = [];
  const label = key => game.i18n.localize(`CLUSTERSOMNIA.Zones.${key}`);

  const terrain = terrainDef(zone.terrain);
  if (terrain?.boons) {
    out.push({
      kind: `terrain:${region.id}:${terrain.id}`,
      name: `${region.name}: ${label(`Terrain_${terrain.id}`)}`,
      img: terrain.boons > 0 ? "icons/svg/upgrade.svg" : "icons/svg/downgrade.svg",
      changes: BOON_ALL.map(key => change(key, terrain.boons)),
      statuses: []
    });
  }
  if (zone.obscure > 0) {
    out.push({
      kind: `obscure:${region.id}:${zone.obscure}`,
      name: `${region.name}: ${label("Obscure")} ${label(`Obscure_${zone.obscure}`).toLowerCase()}`,
      img: "icons/svg/blind.svg",
      changes: zone.obscure === 3 ? [] : SIGHT.map(key => change(key, -zone.obscure)),
      statuses: zone.obscure === 3 ? ["blinded"] : []
    });
  }
  return out;
}

/** The centre of a region's bounding box, in scene coordinates, or null while it has no drawn object. */
export function regionCenter(region) {
  const b = region.object?.bounds;
  return b ? { x: b.x + b.width / 2, y: b.y + b.height / 2 } : null;
}

/** Pairs of linked regions of a scene as [a, b] region documents, each pair once (a link on either side counts). */
export function linkedPairs(scene) {
  const seen = new Set();
  const pairs = [];
  for (const region of scene.regions) {
    for (const otherId of zoneOf(region).links) {
      const other = scene.regions.get(otherId);
      if (!other || other === region) continue;
      const key = [region.id, other.id].sort().join("|");
      if (seen.has(key)) continue;
      seen.add(key);
      pairs.push([region, other]);
    }
  }
  return pairs;
}

/** The links as a graph: Map(regionId -> Set of linked region ids). */
export function linkGraph(scene) {
  const graph = new Map();
  const add = (a, b) => {
    if (!graph.has(a)) graph.set(a, new Set());
    graph.get(a).add(b);
  };
  for (const [a, b] of linkedPairs(scene)) {
    add(a.id, b.id);
    add(b.id, a.id);
  }
  return graph;
}

/** Graph distance, in links, from the zones `startIds` to every zone that can be reached: Map(regionId -> steps). */
export function zoneDistances(scene, startIds) {
  const graph = linkGraph(scene);
  const steps = new Map(startIds.map(id => [id, 0]));
  const queue = [...startIds];
  for (let i = 0; i < queue.length; i++) {
    const id = queue[i];
    for (const next of graph.get(id) ?? []) {
      if (steps.has(next)) continue;
      steps.set(next, steps.get(id) + 1);
      queue.push(next);
    }
  }
  return steps;
}

/**
 * The shortest way through the links from any of `starts` to any of `goals`, as region ids from the first to the last
 * (one id when a start already is a goal), or null when no chain of links joins them. Each step is one movement.
 */
export function shortestPath(graph, starts, goals) {
  const goalSet = new Set(goals);
  const before = new Map();
  const queue = [];
  for (const id of starts) {
    before.set(id, null);
    queue.push(id);
  }
  for (let i = 0; i < queue.length; i++) {
    const id = queue[i];
    if (goalSet.has(id)) {
      const path = [];
      for (let at = id; at !== null; at = before.get(at)) path.push(at);
      return path.reverse();
    }
    for (const next of graph.get(id) ?? []) {
      if (before.has(next)) continue;
      before.set(next, id);
      queue.push(next);
    }
  }
  return null;
}
