import {
  MODULE_ID, DEFAULT_ICON, zoneOf, libraryOf, describeEffect, cleanLook, cleanPaint, zoneColors,
  TERRAINS, OBSCURE_LEVELS, LIBRARY_SETTING
} from "./zone-data.js";
import { AuraLibraryApp } from "./aura-library-app.js";
import { lookLayers, wireLook } from "./look-fields.js";

const TEMPLATE = "modules/clustersomnia/templates/zone-config.hbs";
// Inputs point at a form that does not exist, so when the form is mounted inside Foundry's Region window its own form
// never picks them up (they would be sent to the Region as unknown fields).
const DETACHED = "cs-zone-detached";

// The window is split in tabs; every panel stays in the page (hidden), so one form still holds everything that is saved.
const TABS = [
  { id: "general", label: "CLUSTERSOMNIA.Zones.General" },
  { id: "ground", label: "CLUSTERSOMNIA.Zones.Ground" },
  { id: "auras", label: "CLUSTERSOMNIA.Zones.Auras" },
  { id: "look", label: "CLUSTERSOMNIA.Zones.Look" }
];

const t = key => game.i18n.localize(`CLUSTERSOMNIA.Zones.${key}`);

/**
 * The settings of one zone: the limit of people, the ground, the auras (picked from the library of ready-made ones,
 * which the gear opens), the links to other zones and the look. It draws itself into an element (`mount`): the
 * "Zone" tab of Foundry's Region window. The form is read into `draft` before
 * every redraw so adding or removing an aura keeps what was typed. `onDone` runs after a save or a cancel.
 */
class ZoneForm {
  constructor(region, onDone) {
    this.region = region;
    this.onDone = onDone;
    this.tab = "general";
    this.draft = null;
    this.root = null;
  }

  /** The draft is thrown away, so the next draw reads the saved settings again. */
  discard() {
    this.draft = null;
  }

  async mount(root) {
    if (this.root !== root) {
      this.root = root;
      root.addEventListener("click", event => this.#click(event));
    }
    await this.render();
  }

  async render() {
    const root = this.root;
    if (!root) return;
    const html = await renderTemplate(TEMPLATE, await this.#context());
    root.innerHTML = html;
    for (const field of root.querySelectorAll("input, select, textarea, button")) field.setAttribute("form", DETACHED);
    this.#wire();
  }

  async #context() {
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

  #wire() {
    const root = this.root;
    wireLook(root, this.draft.look, () => {
      this.#collect();
      this.render();
    });

    // What the ground is and how dark it is change what the form shows (the colour, the hints), so they redraw it.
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
    const root = this.root;
    const limit = parseInt(root.querySelector('[name="limit"]')?.value);
    this.draft.limit = limit > 0 ? limit : null;
    this.draft.links = [...root.querySelectorAll('input[name="link"]:checked')].map(input => input.value);
    this.draft.terrain = root.querySelector('input[name="terrain"]:checked')?.value ?? this.draft.terrain;
    this.draft.difficult = root.querySelector('input[name="difficult"]')?.checked ?? this.draft.difficult;
    const obscure = root.querySelector('input[name="obscure"]:checked');
    if (obscure) this.draft.obscure = Number(obscure.value);
  }

  #click(event) {
    const target = event.target.closest("[data-zact]");
    if (!target || !this.root.contains(target)) return;
    switch (target.dataset.zact) {
      case "tab": return this.#onTab(target);
      case "add": return this.#onAddAura();
      case "remove": return this.#onRemoveAura(target);
      case "library": return AuraLibraryApp.open();
      case "save": return this.#onSave();
      case "cancel": return this.#onCancel();
    }
  }

  #onTab(target) {
    this.tab = target.dataset.tab;
    for (const button of this.root.querySelectorAll(".cs-zone-tabs [data-tab]")) {
      const on = button.dataset.tab === this.tab;
      button.classList.toggle("active", on);
      button.setAttribute("aria-selected", String(on));
    }
    for (const panel of this.root.querySelectorAll(".cs-zone-tab")) panel.hidden = panel.dataset.tab !== this.tab;
  }

  #onAddAura() {
    this.#collect();
    const id = this.root.querySelector('[name="addPreset"]')?.value;
    if (id && !this.draft.auras.includes(id)) this.draft.auras.push(id);
    this.render();
  }

  #onRemoveAura(target) {
    this.#collect();
    const id = target.closest("[data-id]")?.dataset.id;
    this.draft.auras = this.draft.auras.filter(aura => aura !== id);
    this.render();
  }

  async #onSave() {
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
    this.discard();
    this.onDone?.("save");
  }

  #onCancel() {
    this.discard();
    this.onDone?.("cancel");
  }
}

/**
 * Opens the settings of a zone: Foundry's Region window, on its "Zone" tab. There is no separate window for the zone;
 * a Region window that is already open is brought to the front and switched to that tab.
 */
export async function openZoneSettings(region) {
  const sheet = region.sheet;
  sheet._csTop = "zone";
  await sheet.render(true);
  sheet.bringToFront?.();
}

// The forms mounted in Region windows, one per region (so a draft survives Foundry redrawing the window).
const embedded = new Map();

/* -------------------------------------------- */
/*  Ways in                                      */
/* -------------------------------------------- */

// A change in the library (a name, an effect, a deleted aura) shows in every open zone window. The first save creates
// the setting, so "create" counts too.
for (const hook of ["createSetting", "updateSetting", "deleteSetting"]) {
  Hooks.on(hook, setting => {
    if (setting.key !== `${MODULE_ID}.${LIBRARY_SETTING}`) return;
    for (const form of embedded.values()) if (form.root?.isConnected) form.render();
  });
}

/* -------------------------------------------- */
/*  Ways in                                      */
/* -------------------------------------------- */

// Foundry's own Region window gets two top-level tabs: "Region" (its own Identity, Shapes and Behaviors tabs, untouched)
// and "Zone" (the same form as the zone window, with its own tabs). The Zone panel sits beside Foundry's parts, outside
// its tab group, so Foundry's tab switching never touches it; a class on the window says which one shows.
const TOP_TABS = [
  { id: "region", icon: "fa-draw-polygon", label: "TabRegion" },
  { id: "zone", icon: "fa-chess-board", label: "Tab" }
];
const REGION_WINDOW_WIDTH = 560;

Hooks.on("renderRegionConfig", (app, html) => {
  const root = html instanceof HTMLElement ? html : html[0];
  const sheetNav = root?.querySelector("nav.tabs");
  if (!sheetNav) return;
  // Foundry redraws its parts and leaves what we added beside them: take the old copies out before adding new ones.
  for (const old of root.querySelectorAll(".cs-top-tabs, .cs-zone-embed")) old.remove();

  // As wide as the zone window was, once per window (a width the user then sets is kept).
  if (!app._csSized) {
    app._csSized = true;
    if (app.position.width < REGION_WINDOW_WIDTH) app.setPosition({ width: REGION_WINDOW_WIDTH });
  }
  app._csTop ??= "region";

  const top = document.createElement("nav");
  top.className = "cs-top-tabs";
  top.setAttribute("role", "tablist");
  top.innerHTML = TOP_TABS.map(tab => `<button type="button" role="tab" data-top="${tab.id}"><i class="fa-solid ${tab.icon}"></i><span>${t(tab.label)}</span></button>`).join("");
  sheetNav.before(top);

  const section = document.createElement("section");
  section.className = "cs-zone-embed";
  const footer = root.querySelector("footer.form-footer");
  if (footer) footer.before(section);
  else root.append(section);

  const show = which => {
    app._csTop = which;
    root.classList.toggle("cs-top-zone", which === "zone");
    for (const button of top.querySelectorAll("button")) {
      const on = button.dataset.top === which;
      button.classList.toggle("active", on);
      button.setAttribute("aria-selected", String(on));
    }
  };
  top.addEventListener("click", event => {
    const button = event.target.closest("button[data-top]");
    if (button) show(button.dataset.top);
  });
  show(app._csTop);

  const region = app.document;
  let form = embedded.get(region.id);
  if (!form) {
    form = new ZoneForm(region, () => form.render());
    embedded.set(region.id, form);
  }
  form.mount(section);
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
      openZoneSettings(region);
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
      openZoneSettings(region);
    }
  });
});
