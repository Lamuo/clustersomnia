import { sideOfToken } from "./zones.js";
import { areaModeOf, drawModeOf } from "./zone-data.js";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

const SHAPES = ["cone", "cylinder", "line", "sphere", "cube", "all"];
const WHO = ["all", "enemy", "ally"];

const t = (key, data) => (data ? game.i18n.format(`CLUSTERSOMNIA.Zones.${key}`, data) : game.i18n.localize(`CLUSTERSOMNIA.Zones.${key}`));
const escape = value => Handlebars.Utils.escapeExpression(value);

/**
 * How many creatures of a zone an area effect hits (rulebook, section 7), by the world setting `zoneAreaMode`.
 *
 * "classic" (default) is the rulebook: a sphere or a cylinder, its radius; a line, its width − 1; a cone, its length − 1;
 * a cube, twice its side. At least 1, no ceiling.
 *
 * "calculated" is tuned by spell rank against the compendium's creature-targeting spells, rounded down: a sphere or a
 * cylinder, its radius; a cube, twice its side; a cone, two thirds of its length; a line, a third of its
 * length. At least 1, no ceiling.
 *
 * In both, the whole zone ("all") hits everyone. The size of a line is its width in "classic" and its length in "calculated".
 */
export function areaMax(shape, size, mode = areaModeOf()) {
  const metres = Math.max(1, Math.floor(Number(size)) || 1);
  if (shape === "all") return Infinity;
  if (mode === "calculated") {
    const count = shape === "cube" ? metres * 2
      : shape === "cone" ? Math.floor(metres * 2 / 3)
      : shape === "line" ? Math.floor(metres / 3)
      : metres;
    return Math.max(1, count);
  }
  const count = shape === "cube" ? metres * 2
    : shape === "cone" || shape === "line" ? metres - 1
    : metres;
  return Math.max(1, count);
}

/** `count` of `list` at random, without repeats, each creature with the same chance. */
export function sample(list, count) {
  const pool = [...list];
  const out = [];
  while (out.length < count && pool.length) {
    out.push(pool.splice(Math.floor(CONFIG.Dice.randomUniform() * pool.length), 1)[0]);
  }
  return out;
}

/**
 * Who an area hits, `count` at most, among `candidates`, by the world setting `zoneDrawMode`. Allies are the creatures on
 * the side of the user (`mine`), enemies the others; within a side every creature has the same chance. When a side runs
 * out, the rest come from the other. A pick is always "a side, then a creature of that side":
 *   random       every pick rolls its side (even odds while both sides have someone), then the creature
 *   enemyFirst   2 enemies, then ally, enemy, ally... (5 picks: E E A E A)
 *   halfEnemies  half the picks (rounded down) are enemies, the rest roll their side like "random"
 * With no known side, a plain draw over everybody.
 */
export function drawTargets(candidates, count, mine, mode = drawModeOf()) {
  if (!mine) return sample(candidates, count);
  const pools = {
    enemy: candidates.filter(token => sideOfToken(token) !== mine),
    ally: candidates.filter(token => sideOfToken(token) === mine)
  };
  const other = kind => (kind === "enemy" ? "ally" : "enemy");
  const roll = () => CONFIG.Dice.randomUniform();
  const coin = () => (pools.enemy.length && pools.ally.length ? (roll() < 0.5 ? "enemy" : "ally") : pools.enemy.length ? "enemy" : "ally");
  const planned = index => {
    if (mode === "enemyFirst") return index < 2 || (index - 2) % 2 === 1 ? "enemy" : "ally";
    if (mode === "halfEnemies") return index < Math.floor(count / 2) ? "enemy" : null;
    return null;
  };
  const out = [];
  for (let index = 0; index < Math.min(count, candidates.length); index++) {
    let kind = planned(index) ?? coin();
    if (!pools[kind].length) kind = other(kind);
    out.push(pools[kind].splice(Math.floor(roll() * pools[kind].length), 1)[0]);
  }
  return out;
}

const imageOf = token => token.texture?.src || token.actor?.img || "icons/svg/mystery-man.svg";

/**
 * The chat card of an area effect, in the system's own card markup: the header of an attack card (picture, what was
 * used, where), then a "Hit" and a "Spared" block listing the creatures. `title` is what was used (an item, a shape),
 * `where` the zones it covered, `img` its picture.
 */
export function postAreaCard({ title, where, img = "icons/svg/explosion.svg", hit, candidates }) {
  const spared = candidates.filter(token => !hit.includes(token));
  const list = tokens => `<ul class="cs-free-who">${tokens.map(token => `<li><img src="${escape(imageOf(token))}" alt=""><span>${escape(token.name)}</span></li>`).join("")}</ul>`;
  const block = (label, tokens, cls = "") => (tokens.length
    ? `<div class="description"><div class="header">${label}:</div><div class="body${cls}">${list(tokens)}</div></div>` : "");
  return ChatMessage.create({
    content: `
      <section class="character-details"><div class="demonlord cs-zone-chat">
        <header class="card-header">
          <div class="token-img"><img class="profile-img" src="${escape(img)}" height="40" width="40"></div>
          <div class="attackbox">
            <div class="header">${t("AreaTitle")}</div>
            <div class="headertext">${escape(title)}</div>
          </div>
        </header>
        ${where ? `<div class="description"><div class="header">${t("AreaZone")}:</div><div class="body">${escape(where)}</div></div>` : ""}
        ${hit.length ? block(t("AreaOf", { hit: hit.length, count: candidates.length }), hit) : `<div class="description"><div class="header">${t("AreaOf", { hit: 0, count: candidates.length })}</div></div>`}
        ${block(t("AreaSpared"), spared, " spared")}
      </div></section>`
  });
}

/**
 * The area-effect helper: pick the zone an effect fills, its shape and size, and who it can reach; when there are more
 * creatures in the zone than the shape allows, it draws who is hit at random, sets them as the GM's targets and says so
 * in chat. Only the GM uses it.
 */
export class ZoneAreaApp extends HandlebarsApplicationMixin(ApplicationV2) {
  static open() {
    const open = foundry.applications.instances.get("clustersomnia-area");
    if (open) return open.bringToFront();
    return new ZoneAreaApp().render(true);
  }

  static DEFAULT_OPTIONS = {
    id: "clustersomnia-area",
    tag: "div",
    classes: ["cs-area-app"],
    window: { title: "CLUSTERSOMNIA.Zones.AreaTitle", icon: "fa-solid fa-burst" },
    position: { width: 420, height: "auto" },
    actions: { run: ZoneAreaApp.#onRun }
  };

  static PARTS = {
    body: { template: "modules/clustersomnia/templates/zone-area.hbs" }
  };

  /** The token the sides are counted from: the first one selected. */
  get #reference() {
    return canvas.tokens?.controlled[0]?.document ?? null;
  }

  #defaultRegion() {
    const scene = canvas.scene;
    const token = this.#reference;
    return scene.regions.find(region => token && region.tokens.has(token))?.id
      ?? canvas.regions?.controlled?.[0]?.document.id
      ?? scene.regions.contents[0]?.id ?? null;
  }

  #candidates(region) {
    const reference = this.#reference;
    const who = this.area.who;
    const mine = reference ? sideOfToken(reference) : null;
    const wanted = who === "ally" ? mine : (mine === "ally" ? "enemy" : "ally");
    return [...region.tokens].filter(token => {
      if (token.actor?.statuses?.has("dead")) return false;
      if (who === "all" || !reference) return true;
      return token.id !== reference.id && sideOfToken(token) === wanted;
    });
  }

  async _prepareContext() {
    const scene = canvas.scene;
    this.area ??= { regionId: this.#defaultRegion(), shape: "sphere", size: 2, who: "all", chat: true, hit: null };
    const state = this.area;
    if (!scene?.regions.size) return { zones: [] };
    if (!scene.regions.has(state.regionId)) state.regionId = this.#defaultRegion();

    const region = scene.regions.get(state.regionId);
    const reference = this.#reference;
    if (!reference) state.who = "all";
    const candidates = this.#candidates(region);
    const max = areaMax(state.shape, state.size);
    const all = max === Infinity;

    return {
      zones: scene.regions.map(zone => ({ id: zone.id, name: zone.name, selected: zone.id === state.regionId })),
      shapes: SHAPES.map(id => ({ id, label: `CLUSTERSOMNIA.Zones.Shape_${id}`, checked: id === state.shape })),
      sized: !all,
      sizeLabel: `CLUSTERSOMNIA.Zones.AreaSize_${state.shape}${state.shape === "line" && areaModeOf() === "classic" ? "_classic" : ""}`,
      size: state.size,
      hasReference: !!reference,
      whos: WHO.map(id => ({ id, label: `CLUSTERSOMNIA.Zones.AreaWho_${id}`, checked: id === state.who })),
      chat: state.chat,
      count: candidates.length,
      inZone: t("AreaIn", { count: candidates.length }),
      maxText: all ? t("AreaMaxAll") : t("AreaMax", { max }),
      maxNumber: all ? candidates.length : Math.min(max, candidates.length),
      over: !all && candidates.length > max,
      empty: candidates.length === 0,
      tokens: candidates.map(token => ({
        id: token.id,
        name: token.name,
        img: token.texture?.src || token.actor?.img || "icons/svg/mystery-man.svg",
        side: sideOfToken(token),
        hit: state.hit?.includes(token.id) ?? false,
        spared: state.hit ? !state.hit.includes(token.id) : false
      }))
    };
  }

  _onRender() {
    for (const field of this.element.querySelectorAll("select, input")) {
      field.addEventListener("change", () => {
        this.#collect();
        this.area.hit = null;
        this.render();
      });
    }
  }

  #collect() {
    const root = this.element;
    const state = this.area;
    state.regionId = root.querySelector('[name="region"]')?.value ?? state.regionId;
    state.shape = root.querySelector('input[name="shape"]:checked')?.value ?? state.shape;
    const size = parseInt(root.querySelector('[name="size"]')?.value);
    if (size > 0) state.size = size;
    state.who = root.querySelector('input[name="who"]:checked')?.value ?? state.who;
    state.chat = root.querySelector('[name="chat"]')?.checked ?? state.chat;
  }

  static async #onRun() {
    this.#collect();
    const state = this.area;
    const region = canvas.scene.regions.get(state.regionId);
    if (!region) return;
    const candidates = this.#candidates(region);
    if (!candidates.length) return ui.notifications.warn(t("AreaEmpty"));

    const max = areaMax(state.shape, state.size);
    const reference = this.#reference;
    const hit = max === Infinity ? candidates : drawTargets(candidates, max, reference ? sideOfToken(reference) : null);
    state.hit = hit.map(token => token.id);

    game.user.updateTokenTargets(state.hit);
    game.user.broadcastActivity({ targets: state.hit });

    if (state.chat) {
      await postAreaCard({ title: t(`Shape_${state.shape}`), where: region.name, hit, candidates });
    }
    this.render();
  }
}

// A tool in the Regions column of the left bar (GM only).
Hooks.on("getSceneControlButtons", controls => {
  if (!game.user.isGM) return;
  const regions = controls.find(control => control.name === "regions");
  if (!regions || regions.tools.some(tool => tool.name === "clustersomnia-area")) return;
  regions.tools.push({
    name: "clustersomnia-area",
    title: "CLUSTERSOMNIA.Zones.AreaTool",
    icon: "fa-solid fa-burst",
    button: true,
    onClick: () => {
      if (!canvas.scene?.regions.size) return ui.notifications.warn(t("AreaNoZones"));
      ZoneAreaApp.open();
    }
  });
});
