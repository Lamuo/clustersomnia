import {
  MODULE_ID, LIBRARY_SETTING, AURA_WHO, DEFAULT_ICON, EFFECT_GROUPS, CUSTOM_EFFECT,
  effectDef, cleanPreset, cleanLook, libraryOf, describeEffect, zoneOf
} from "./zone-data.js";
import { lookLayers, wireLook } from "./look-fields.js";

const { ApplicationV2, HandlebarsApplicationMixin, DialogV2 } = foundry.applications.api;

const t = key => game.i18n.localize(`CLUSTERSOMNIA.Zones.${key}`);

const SUMMARY_SHOWN = 3;

/** An aura's effects for the list: the first few as { label, value, tone }, and how many more there are. */
function summaryOf(preset) {
  const all = preset.effects.filter(effect => effect.key && String(effect.value).trim()).map(describeEffect);
  return { shown: all.slice(0, SUMMARY_SHOWN), more: Math.max(0, all.length - SUMMARY_SHOWN) };
}

/**
 * The library of ready-made auras (world setting `zoneAuras`): a list on the left, the editor of the chosen aura on the
 * right. Everything is edited on a draft copy and written only by "Save"; the form is read into the draft before every
 * redraw, so choosing another aura or adding a row never loses what was typed.
 */
export class AuraLibraryApp extends HandlebarsApplicationMixin(ApplicationV2) {
  /** Opens the library, or brings the one already open to the front. */
  static open() {
    const open = foundry.applications.instances.get("clustersomnia-aura-library");
    if (open) return open.bringToFront();
    return new AuraLibraryApp().render(true);
  }

  static DEFAULT_OPTIONS = {
    id: "clustersomnia-aura-library",
    tag: "div",
    classes: ["cs-aura-library-app"],
    window: { title: "CLUSTERSOMNIA.Zones.LibraryTitle", icon: "fa-solid fa-gear", resizable: true },
    position: { width: 800, height: 540 },
    actions: {
      newPreset: AuraLibraryApp.#onNewPreset,
      selectPreset: AuraLibraryApp.#onSelectPreset,
      duplicatePreset: AuraLibraryApp.#onDuplicatePreset,
      deletePreset: AuraLibraryApp.#onDeletePreset,
      addEffect: AuraLibraryApp.#onAddEffect,
      removeEffect: AuraLibraryApp.#onRemoveEffect,
      pickIcon: AuraLibraryApp.#onPickIcon,
      save: AuraLibraryApp.#onSave,
      cancel: AuraLibraryApp.#onCancel
    }
  };

  // Three parts, so a value typed in the editor only redraws the list beside it (redrawing the editor under the
  // pointer would swallow the click on the next button).
  static PARTS = {
    list: { template: "modules/clustersomnia/templates/aura-library-list.hbs" },
    editor: { template: "modules/clustersomnia/templates/aura-library-editor.hbs" },
    footer: { template: "modules/clustersomnia/templates/aura-library-footer.hbs" }
  };

  get #current() {
    return this.draft?.presets.find(preset => preset.id === this.draft.selected) ?? null;
  }

  async _prepareContext() {
    this.draft ??= { presets: foundry.utils.deepClone(libraryOf()), selected: null };
    const draft = this.draft;
    if (!draft.presets.some(preset => preset.id === draft.selected)) draft.selected = draft.presets[0]?.id ?? null;
    const current = this.#current;

    return {
      lookLayers: current ? lookLayers(current.look) : [],
      hasPresets: draft.presets.length > 0,
      presets: draft.presets.map(preset => ({
        id: preset.id, name: preset.name, img: preset.img, who: preset.who,
        selected: preset.id === draft.selected,
        summary: summaryOf(preset)
      })),
      current: current && {
        id: current.id, name: current.name, img: current.img,
        whos: AURA_WHO.map(value => ({ value, label: `CLUSTERSOMNIA.Zones.Who_${value}`, checked: current.who === value })),
        effects: current.effects.map(effect => {
          const def = effectDef(effect.key);
          const described = describeEffect(effect);
          return {
            key: effect.key, value: effect.value, tone: String(effect.value).trim().startsWith("-") ? "down" : "up",
            unit: def?.unit ?? "mod",
            isCustom: !def, described,
            groups: EFFECT_GROUPS.map(group => ({
              label: `CLUSTERSOMNIA.Zones.Group_${group.id}`,
              options: group.effects.map(option => ({
                value: option.key, label: `CLUSTERSOMNIA.Zones.Fx_${option.id}`, selected: option.key === effect.key
              }))
            }))
          };
        })
      }
    };
  }

  _onRender(_context, options) {
    if (options.parts && !options.parts.includes("editor")) return;
    for (const field of this.element.querySelectorAll(".cs-lib-editor select, .cs-lib-editor input")) {
      field.addEventListener("change", () => {
        this.#collect();
        // Another effect (or a custom key) changes the rows of the editor; any other field only the list's summary.
        this.render({ parts: field.name === "fx" ? ["list", "editor"] : ["list"] });
      });
    }
    const current = this.#current;
    if (current) {
      wireLook(this.element, current.look, () => {
        this.#collect();
        this.render({ parts: ["editor"] });
      });
    }
    // The sign colours the value as it is typed.
    for (const field of this.element.querySelectorAll(".cs-lib-value")) {
      field.addEventListener("input", () => {
        const negative = field.value.trim().startsWith("-") || field.value.trim().startsWith("−");
        field.classList.toggle("down", negative);
        field.classList.toggle("up", !negative);
      });
    }
  }

  /** Reads the editor into the draft. */
  #collect() {
    const current = this.#current;
    const root = this.element;
    if (!current || !root.querySelector(".cs-lib-editor")) return;
    const name = root.querySelector('[name="auraName"]')?.value.trim();
    if (name) current.name = name;
    const who = root.querySelector('input[name="who"]:checked');
    if (who) current.who = who.value;
    current.effects = [...root.querySelectorAll(".cs-lib-fx")].map(row => {
      const chosen = row.querySelector('[name="fx"]').value;
      const key = chosen === CUSTOM_EFFECT ? (row.querySelector('[name="customKey"]')?.value ?? "").trim() : chosen;
      return { key, value: row.querySelector('[name="value"]').value };
    });
  }

  static #onNewPreset() {
    this.#collect();
    const preset = {
      id: foundry.utils.randomID(8), name: t("AuraDefaultName"), img: DEFAULT_ICON, who: "all", effects: [], look: cleanLook()
    };
    this.draft.presets.push(preset);
    this.draft.selected = preset.id;
    this.render();
  }

  static #onSelectPreset(_event, target) {
    this.#collect();
    this.draft.selected = target.closest("[data-id]").dataset.id;
    this.render();
  }

  static #onDuplicatePreset() {
    this.#collect();
    const current = this.#current;
    if (!current) return;
    const copy = foundry.utils.deepClone(current);
    copy.id = foundry.utils.randomID(8);
    copy.name = `${current.name} (2)`;
    this.draft.presets.push(copy);
    this.draft.selected = copy.id;
    this.render();
  }

  static async #onDeletePreset() {
    this.#collect();
    const current = this.#current;
    if (!current) return;
    // The zones that use it are counted from the saved library; deleting only takes effect on Save.
    const uses = game.scenes.reduce((total, scene) =>
      total + scene.regions.filter(region => zoneOf(region).auras.includes(current.id)).length, 0);
    if (uses) {
      const sure = await DialogV2.confirm({
        window: { title: t("Delete") },
        content: `<p>${game.i18n.format("CLUSTERSOMNIA.Zones.DeleteInUse", { name: Handlebars.Utils.escapeExpression(current.name), n: uses })}</p>`,
        yes: { label: t("Delete") },
        no: { label: game.i18n.localize("CLUSTERSOMNIA.Cancel") }
      });
      if (!sure) return;
    }
    this.draft.presets = this.draft.presets.filter(preset => preset.id !== current.id);
    this.draft.selected = null;
    this.render();
  }

  static #onAddEffect() {
    this.#collect();
    const current = this.#current;
    if (!current) return;
    current.effects.push({ key: EFFECT_GROUPS[0].effects[0].key, value: "1" });
    this.render();
  }

  static #onRemoveEffect(_event, target) {
    this.#collect();
    const current = this.#current;
    const index = Number(target.closest(".cs-lib-fx")?.dataset.index);
    if (!current || Number.isNaN(index)) return;
    current.effects.splice(index, 1);
    this.render();
  }

  static #onPickIcon() {
    this.#collect();
    const current = this.#current;
    if (!current) return;
    new FilePicker({
      type: "image",
      current: current.img,
      callback: path => {
        current.img = path;
        this.render();
      }
    }).browse();
  }

  static async #onSave() {
    this.#collect();
    const cleaned = this.draft.presets.map(cleanPreset).filter(Boolean);
    const dropped = this.draft.presets.reduce((total, preset, i) =>
      total + preset.effects.length - (cleaned[i]?.effects.length ?? 0), 0);
    await game.settings.set(MODULE_ID, LIBRARY_SETTING, cleaned);
    if (dropped > 0) ui.notifications.warn(game.i18n.format("CLUSTERSOMNIA.Zones.DroppedEffects", { n: dropped }));
    this.close();
  }

  static #onCancel() {
    this.close();
  }
}
