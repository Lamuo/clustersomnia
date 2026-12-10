import { sideOfToken } from "./zones.js";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

const SHAPES = ["cone", "cylinder", "line", "sphere", "all"];
const WHO = ["all", "enemy", "ally"];

const t = (key, data) => (data ? game.i18n.format(`CLUSTERSOMNIA.Zones.${key}`, data) : game.i18n.localize(`CLUSTERSOMNIA.Zones.${key}`));
const escape = value => Handlebars.Utils.escapeExpression(value);

/**
 * How many creatures of a zone an area effect hits (rulebook, section 7): a cone, its length in metres − 1; a cylinder,
 * its radius; a line, its width − 1; a sphere, its radius; the whole zone, all of them. At least 1 (except "all").
 */
export function areaMax(shape, size) {
  const metres = Math.max(1, Math.floor(Number(size)) || 1);
  if (shape === "cone" || shape === "line") return Math.max(1, metres - 1);
  if (shape === "cylinder" || shape === "sphere") return metres;
  return Infinity;
}

/** `count` of `list` at random, without repeats. */
function sample(list, count) {
  const pool = [...list];
  const out = [];
  while (out.length < count && pool.length) {
    out.push(pool.splice(Math.floor(CONFIG.Dice.randomUniform() * pool.length), 1)[0]);
  }
  return out;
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
      sizeLabel: `CLUSTERSOMNIA.Zones.AreaSize_${state.shape}`,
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
    const hit = max === Infinity ? candidates : sample(candidates, max);
    state.hit = hit.map(token => token.id);

    game.user.updateTokenTargets(state.hit);
    game.user.broadcastActivity({ targets: state.hit });

    if (state.chat) {
      const spared = candidates.filter(token => !state.hit.includes(token.id));
      const list = tokens => tokens.map(token =>
        `<li><img src="${escape(token.texture?.src || token.actor?.img || "icons/svg/mystery-man.svg")}" alt=""><span>${escape(token.name)}</span></li>`).join("");
      await ChatMessage.create({
        content: `
          <div class="cs-free-card cs-area-card">
            <header><i class="fas fa-burst"></i> ${t("AreaHeading", { shape: escape(t(`Shape_${state.shape}`)), zone: escape(region.name) })}</header>
            <section class="cs-free-zone">
              <div class="cs-free-line">
                <span class="cs-free-roll"><b>${hit.length}</b></span>
                <span class="cs-free-count">${t("AreaOf", { hit: hit.length, count: candidates.length })}</span>
              </div>
              <p class="cs-free-from">${t("AreaHit")}</p>
              <ul class="cs-free-who">${list(hit)}</ul>
              ${spared.length ? `<p class="cs-free-from">${t("AreaSpared")}</p><ul class="cs-free-who spared">${list(spared)}</ul>` : ""}
            </section>
          </div>`
      });
    }
    ui.notifications.info(t("AreaDone", { names: hit.map(token => token.name).join(", ") }));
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
