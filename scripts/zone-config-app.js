import {
  MODULE_ID, DEFAULT_ICON, zoneOf, libraryOf, describeEffect, cleanLook, cleanPaint, zoneColors,
  TERRAINS, OBSCURE_LEVELS, LIBRARY_SETTING
} from "./zone-data.js";
import { AuraLibraryApp } from "./aura-library-app.js";
import { lookLayers, wireLook } from "./look-fields.js";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

// The window is split in tabs; every panel stays in the page (hidden), so one form still holds everything that is saved.
const TABS = [
  { id: "general", label: "CLUSTERSOMNIA.Zones.General" },
  { id: "ground", label: "CLUSTERSOMNIA.Zones.Ground" },
  { id: "auras", label: "CLUSTERSOMNIA.Zones.Auras" },
  { id: "look", label: "CLUSTERSOMNIA.Zones.Look" }
];

const t = key => game.i18n.localize(`CLUSTERSOMNIA.Zones.${key}`);

/**
 * The settings of one zone: the limit of people, the auras (picked from the library of ready-made ones, which the gear
 * opens) and the links to other zones. The form is read into `draft` before every redraw so adding or removing an
 * aura keeps what was typed.
 */
export class ZoneConfigApp extends HandlebarsApplicationMixin(ApplicationV2) {
  /** Opens the window of a region, or brings the one already open to the front. */
  static open(region) {
    const id = `clustersomnia-zone-${region.id}`;
    const open = foundry.applications.instances.get(id);
    if (open) return open.bringToFront();
    return new ZoneConfigApp(region).render(true);
  }

  constructor(region, options = {}) {
    super({ ...options, id: `clustersomnia-zone-${region.id}` });
    this.region = region;
    this.tab = "general";
  }

  static DEFAULT_OPTIONS = {
    tag: "div",
    classes: ["cs-zone-config-app"],
    window: { icon: "fa-solid fa-chess-board", resizable: true },
    position: { width: 560, height: "auto" },
    actions: {
      addAura: ZoneConfigApp.#onAddAura,
      removeAura: ZoneConfigApp.#onRemoveAura,
      zoneTab: ZoneConfigApp.#onTab,
      openLibrary: ZoneConfigApp.#onOpenLibrary,
      save: ZoneConfigApp.#onSave,
      cancel: ZoneConfigApp.#onCancel
    }
  };

  static PARTS = {
    body: { template: "modules/clustersomnia/templates/zone-config.hbs" }
  };

  get title() {
    return `${t("ConfigTitle")}: ${this.region.name}`;
  }

  async _prepareContext() {
    this.draft ??= foundry.utils.deepClone(zoneOf(this.region));
    const scene = this.region.parent;
    // A link on either side counts, so a zone that points here shows as linked from here too.
    const others = scene.regions.filter(other => other.id !== this.region.id).map(other => ({
      id: other.id,
      name: other.name,
      checked: this.draft.links.includes(other.id) || zoneOf(other).links.includes(this.region.id)
    }));
    const library = libraryOf();
    const byId = new Map(library.map(preset => [preset.id, preset]));
    const auras = this.draft.auras.map(id => {
      const preset = byId.get(id);
      return preset
        ? { id, name: preset.name, img: preset.img, who: preset.who, effects: preset.effects.map(describeEffect), missing: false }
        : { id, name: t("MissingAura"), img: DEFAULT_ICON, who: "all", effects: [], missing: true };
    });
    const colors = zoneColors(this.region, this.draft);
    const css = value => `#${value.toString(16).padStart(6, "0")}`;
    const terrainId = this.draft.terrain;
    return {
      tabList: TABS.map(tab => ({ ...tab, active: tab.id === this.tab })),
      tabs: Object.fromEntries(TABS.map(tab => [tab.id, tab.id === this.tab])),
      limit: this.draft.limit,
      terrains: [{ id: "", color: null }, ...TERRAINS.map(terrain => ({ id: terrain.id, color: css(terrain.fill) }))].map(terrain => ({
        ...terrain,
        label: `CLUSTERSOMNIA.Zones.Terrain_${terrain.id || "none"}`,
        selected: terrain.id === terrainId
      })),
      terrainHint: `CLUSTERSOMNIA.Zones.TerrainHint_${terrainId || "none"}`,
      difficult: this.draft.difficult || terrainId === "water",
      difficultLocked: terrainId === "water",
      obscureLevels: OBSCURE_LEVELS.map(level => ({
        level, label: `CLUSTERSOMNIA.Zones.Obscure_${level}`, checked: this.draft.obscure === level
      })),
      obscureHint: `CLUSTERSOMNIA.Zones.ObscureHint_${this.draft.obscure}`,
      paint: {
        color: css(colors.line),
        isAuto: !this.draft.paint.color,
        fillPercent: Math.round(colors.alpha * 100),
        line: this.draft.paint.line,
        width: this.draft.paint.width
      },
      auras,
      available: library.filter(preset => !this.draft.auras.includes(preset.id)).map(preset => ({ id: preset.id, name: preset.name })),
      hasLibrary: library.length > 0,
      lookLayers: lookLayers(this.draft.look),
      others
    };
  }

  _onRender() {
    const root = this.element;
    wireLook(root, this.draft.look, () => {
      this.#collect();
      this.render();
    });

    // What the ground is and how dark it is change what the window shows (the colour, the hints), so they redraw it.
    for (const input of root.querySelectorAll('input[name="terrain"], input[name="obscure"], input[name="difficult"]')) {
      input.addEventListener("change", () => {
        this.#collect();
        this.render();
      });
    }

    const paint = this.draft.paint;
    const color = root.querySelector('[data-paint="color"]');
    color?.addEventListener("input", () => { paint.color = color.value; });
    root.querySelector('[data-paint="auto"]')?.addEventListener("click", () => {
      this.#collect();
      paint.color = "";
      this.render();
    });
    const fill = root.querySelector('[data-paint="fill"]');
    fill?.addEventListener("input", () => {
      paint.fill = Number(fill.value) / 100;
      root.querySelector('[data-paint="fillOut"]').textContent = `${fill.value}%`;
    });
    const width = root.querySelector('[data-paint="width"]');
    width?.addEventListener("input", () => {
      paint.width = Number(width.value);
      root.querySelector('[data-paint="widthOut"]').textContent = `${width.value}px`;
    });
    root.querySelector('[data-paint="line"]')?.addEventListener("change", event => { paint.line = event.target.checked; });
  }

  /** Reads the form into the draft (the auras are changed by their own buttons, not by the form). */
  #collect() {
    const root = this.element;
    const limit = parseInt(root.querySelector('[name="limit"]')?.value);
    this.draft.limit = limit > 0 ? limit : null;
    this.draft.links = [...root.querySelectorAll('input[name="link"]:checked')].map(input => input.value);
    this.draft.terrain = root.querySelector('input[name="terrain"]:checked')?.value ?? this.draft.terrain;
    this.draft.difficult = root.querySelector('input[name="difficult"]')?.checked ?? this.draft.difficult;
    const obscure = root.querySelector('input[name="obscure"]:checked');
    if (obscure) this.draft.obscure = Number(obscure.value);
  }

  static #onTab(_event, target) {
    this.tab = target.dataset.tab;
    for (const button of this.element.querySelectorAll(".cs-zone-tabs [data-tab]")) {
      const on = button.dataset.tab === this.tab;
      button.classList.toggle("active", on);
      button.setAttribute("aria-selected", String(on));
    }
    for (const panel of this.element.querySelectorAll(".cs-zone-tab")) panel.hidden = panel.dataset.tab !== this.tab;
  }

  static #onAddAura() {
    this.#collect();
    const id = this.element.querySelector('[name="addPreset"]')?.value;
    if (id && !this.draft.auras.includes(id)) this.draft.auras.push(id);
    this.render();
  }

  static #onRemoveAura(_event, target) {
    this.#collect();
    const id = target.closest("[data-id]")?.dataset.id;
    this.draft.auras = this.draft.auras.filter(aura => aura !== id);
    this.render();
  }

  static #onOpenLibrary() {
    AuraLibraryApp.open();
  }

  static async #onSave() {
    this.#collect();
    const { limit, auras, links, terrain, obscure } = this.draft;
    // Water is difficult ground already: the switch is only kept for the other terrains.
    const difficult = terrain === "water" ? false : this.draft.difficult;
    const look = cleanLook(this.draft.look);
    const paint = cleanPaint(this.draft.paint);
    const scene = this.region.parent;
    // The whole shape is always written (arrays are replaced, not merged), so a removed aura really goes. Not "==zone":
    // when the module's flag namespace does not exist yet Foundry stores that key literally.
    await this.region.setFlag(MODULE_ID, "zone", { limit, auras, links, look, terrain, difficult, obscure, paint });

    // Links are read as symmetric: the other side follows what was ticked here.
    for (const other of scene.regions) {
      if (other.id === this.region.id) continue;
      const theirs = zoneOf(other).links;
      const has = theirs.includes(this.region.id);
      const wants = links.includes(other.id);
      if (has === wants) continue;
      const next = wants ? [...theirs, this.region.id] : theirs.filter(id => id !== this.region.id);
      await other.update({ [`flags.${MODULE_ID}.zone.links`]: next });
    }
    this.close();
  }

  static #onCancel() {
    this.close();
  }
}

// A change in the library (a name, an effect, a deleted aura) shows in every open zone window. The first save creates
// the setting, so "create" counts too.
for (const hook of ["createSetting", "updateSetting", "deleteSetting"]) {
  Hooks.on(hook, setting => {
    if (setting.key !== `${MODULE_ID}.${LIBRARY_SETTING}`) return;
    for (const app of [...foundry.applications.instances.values()]) {
      if (app instanceof ZoneConfigApp) app.render();
    }
  });
}

/* -------------------------------------------- */
/*  Ways in                                      */
/* -------------------------------------------- */

// A button in the header of Foundry's own Region window.
Hooks.on("renderRegionConfig", (app, html) => {
  const root = html instanceof HTMLElement ? html : html[0];
  const header = root?.querySelector("header.window-header");
  if (!header || header.querySelector(".cs-zone-button")) return;
  const button = document.createElement("button");
  button.type = "button";
  button.classList.add("header-control", "fa-solid", "fa-chess-board", "cs-zone-button");
  button.dataset.tooltip = t("Config");
  button.setAttribute("aria-label", t("Config"));
  button.addEventListener("click", () => ZoneConfigApp.open(app.document));
  (header.querySelector('[data-action="copyUuid"]') ?? header.querySelector(".window-title"))?.before(button);
});

// A button on every row of the Region legend (the list at the side while the Regions tool is active), beside Foundry's
// own "configure": the zone settings are one click away from the list.
Hooks.on("renderRegionLegend", (app, html) => {
  const root = html instanceof HTMLElement ? html : html[0] ?? app.element;
  for (const row of root?.querySelectorAll("li.region[data-region-id]") ?? []) {
    if (row.querySelector(".cs-zone-row-button")) continue;
    const region = canvas.scene?.regions.get(row.dataset.regionId);
    if (!region) continue;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "icon cs-zone-row-button";
    button.dataset.tooltip = t("Config");
    button.setAttribute("aria-label", t("Config"));
    button.innerHTML = '<i class="fa-solid fa-chess-board fa-fw"></i>';
    button.addEventListener("click", event => {
      event.stopPropagation();
      ZoneConfigApp.open(region);
    });
    (row.querySelector('[data-action="config"]') ?? row.lastElementChild)?.before(button);
  }
});

// A tool in the Regions column of the left bar: opens the settings of the selected zone.
Hooks.on("getSceneControlButtons", controls => {
  const regions = controls.find(control => control.name === "regions");
  if (!regions || regions.tools.some(tool => tool.name === "clustersomnia-zone")) return;
  regions.tools.push({
    name: "clustersomnia-zone",
    title: "CLUSTERSOMNIA.Zones.Config",
    icon: "fa-solid fa-chess-board",
    button: true,
    onClick: () => {
      const region = canvas.regions?.controlled?.[0]?.document;
      if (!region) return ui.notifications.warn(t("PickRegion"));
      ZoneConfigApp.open(region);
    }
  });
});
