// Damage types as a list instead of free text. The weapon and spell sheets' "damage type" fields (the main one and the extra
// ones) keep their text input, which the system reads and writes, but it is hidden behind a picker that shows each
// type with its icon. The list is the world setting `damageTypes` [{ name, icon }], edited by the GM from the module's
// settings (DamageTypesApp). The value stored on the weapon is still just the type's NAME, so the system's chat cards
// and every older item keep working; a name that is not in the list is shown as it is, with a generic icon.
// An icon is either a Font Awesome class ("fa-solid fa-hammer") or the path of an image.

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

const MODULE_ID = "clustersomnia";
const SETTING = "damageTypes";
const FALLBACK_ICON = "fa-solid fa-burst";
const t = key => game.i18n.localize(`CLUSTERSOMNIA.DamageTypes.${key}`);

export const DEFAULT_TYPES = [
  { name: "Contundente", icon: "fa-solid fa-hammer" },
  { name: "Tagliente", icon: "fa-solid fa-sword" },
  { name: "Perforante", icon: "fa-solid fa-bullseye-arrow" },
  { name: "Fuoco", icon: "fa-solid fa-fire" },
  { name: "Freddo", icon: "fa-solid fa-snowflake" },
  { name: "Elettrico", icon: "fa-solid fa-bolt" },
  { name: "Acido", icon: "fa-solid fa-flask" },
  { name: "Veleno", icon: "fa-solid fa-skull-crossbones" },
  { name: "Psichico", icon: "fa-solid fa-brain" },
  { name: "Necrotico", icon: "fa-solid fa-ghost" },
  { name: "Radioso", icon: "fa-solid fa-sun" },
  { name: "Forza", icon: "fa-solid fa-explosion" },
  { name: "Sonoro", icon: "fa-solid fa-volume-high" }
];

/** Glyphs offered when picking an icon for a type. */
const GLYPHS = ["hammer", "sword", "dagger", "axe", "bow-arrow", "bullseye-arrow", "gavel", "hand-fist", "claw-marks", "paw",
  "tooth", "fire", "snowflake", "bolt", "cloud-bolt", "flask", "droplet", "water", "wind", "tornado", "mountain", "leaf",
  "skull-crossbones", "skull", "biohazard", "radiation", "virus", "spider-web", "bug", "brain", "eye", "ghost", "moon",
  "sun", "star", "sparkles", "wand-sparkles", "explosion", "burst", "meteor", "atom", "volume-high", "heart-crack",
  "shield-halved", "hand-holding-skull"];

const isFontAwesome = icon => /^fa[a-z]?[ -]/.test(icon ?? "");
const esc = text => Handlebars.Utils.escapeExpression(text);

/** The markup of an icon: an <i> for a Font Awesome class, an <img> for a path. */
export function iconMarkup(icon) {
  const value = icon || FALLBACK_ICON;
  return isFontAwesome(value) ? `<i class="${esc(value)}"></i>` : `<img src="${esc(value)}" alt="">`;
}

/** The configured types (the defaults when the setting is empty or broken). */
export function damageTypes() {
  const list = game.settings.get(MODULE_ID, SETTING);
  return Array.isArray(list) && list.length ? list.filter(entry => entry?.name) : DEFAULT_TYPES;
}

const typeNamed = name => damageTypes().find(entry => entry.name.trim().toLowerCase() === String(name ?? "").trim().toLowerCase());

Hooks.once("init", () => {
  game.settings.register(MODULE_ID, SETTING, { scope: "world", config: false, type: Array, default: DEFAULT_TYPES });
  game.settings.registerMenu(MODULE_ID, "damageTypesConfig", {
    name: "CLUSTERSOMNIA.DamageTypes.Name",
    label: "CLUSTERSOMNIA.DamageTypes.Label",
    hint: "CLUSTERSOMNIA.DamageTypes.Hint",
    icon: "fa-solid fa-burst",
    type: DamageTypesApp,
    restricted: true
  });
});

// ---- The picker on the weapon sheet ----

let openMenu = null;
function closeMenu() {
  openMenu?.remove();
  openMenu = null;
  document.removeEventListener("pointerdown", onOutside, true);
  document.removeEventListener("keydown", onEscape, true);
}
const onOutside = event => { if (!openMenu?.contains(event.target)) closeMenu(); };
const onEscape = event => { if (event.key === "Escape") closeMenu(); };

function showMenu(button, input) {
  closeMenu();
  const menu = document.createElement("div");
  menu.className = "cs-dt-menu";
  const options = [{ name: "", icon: "" }, ...damageTypes()];
  const current = input.value.trim().toLowerCase();
  for (const entry of options) {
    const row = document.createElement("a");
    row.className = "cs-dt-option";
    row.setAttribute("role", "option");
    if (entry.name.toLowerCase() === current) row.classList.add("cs-dt-current");
    row.innerHTML = entry.name
      ? `<span class="cs-dt-icon">${iconMarkup(entry.icon)}</span><span>${esc(entry.name)}</span>`
      : `<span class="cs-dt-icon"><i class="fa-solid fa-ban"></i></span><span>${esc(t("None"))}</span>`;
    row.addEventListener("click", () => {
      closeMenu();
      if (input.value === entry.name) return;
      input.value = entry.name;
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });
    menu.append(row);
  }
  document.body.append(menu);
  const rect = button.getBoundingClientRect();
  menu.style.minWidth = `${rect.width}px`;
  const below = window.innerHeight - rect.bottom;
  menu.style.left = `${Math.min(rect.left, window.innerWidth - menu.offsetWidth - 8)}px`;
  if (below < menu.offsetHeight + 8 && rect.top > below) menu.style.bottom = `${window.innerHeight - rect.top + 2}px`;
  else menu.style.top = `${rect.bottom + 2}px`;
  openMenu = menu;
  document.addEventListener("pointerdown", onOutside, true);
  document.addEventListener("keydown", onEscape, true);
}

function enhance(input, editable) {
  if (input.dataset.csTypePicker) return;
  input.dataset.csTypePicker = "1";
  const entry = typeNamed(input.value);
  const button = document.createElement("a");
  button.className = "cs-dt-btn";
  button.setAttribute("role", "combobox");
  button.setAttribute("aria-haspopup", "listbox");
  button.tabIndex = 0;
  button.title = input.value.trim();
  button.innerHTML = input.value.trim()
    ? `<span class="cs-dt-icon">${iconMarkup(entry?.icon)}</span><span class="cs-dt-name">${esc(input.value.trim())}</span><i class="fa-solid fa-caret-down cs-dt-caret"></i>`
    : `<span class="cs-dt-icon cs-dt-empty"><i class="fa-solid fa-burst"></i></span><span class="cs-dt-name cs-dt-empty">${esc(t("Placeholder"))}</span><i class="fa-solid fa-caret-down cs-dt-caret"></i>`;
  input.classList.add("cs-dt-hidden");
  input.before(button);
  if (!editable) { button.classList.add("cs-dt-disabled"); return; }
  button.addEventListener("click", () => showMenu(button, input));
  button.addEventListener("keydown", event => {
    if (event.key === "Enter" || event.key === " " || event.key === "ArrowDown") {
      event.preventDefault();
      showMenu(button, input);
    }
  });
}

Hooks.on("renderDLBaseItemSheet", (sheet, html) => {
  const item = sheet.document ?? sheet.item;
  if (!["weapon", "spell"].includes(item?.type)) return;
  const root = html instanceof HTMLElement ? html : html[0] ?? sheet.element;
  const editable = sheet.isEditable !== false;
  root.querySelectorAll('input[name$="damagetype"]').forEach(input => enhance(input, editable));
});

// ---- The GM's list, in the module settings ----

export class DamageTypesApp extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "clustersomnia-damage-types",
    tag: "div",
    classes: ["cs-dt-app"],
    window: { title: "CLUSTERSOMNIA.DamageTypes.Name", icon: "fa-solid fa-burst", resizable: true },
    position: { width: 400, height: 560 },
    actions: {
      add: DamageTypesApp.#onAdd,
      remove: DamageTypesApp.#onRemove,
      reset: DamageTypesApp.#onReset,
      pickIcon: DamageTypesApp.#onPickIcon,
      save: DamageTypesApp.#onSave,
      cancel: DamageTypesApp.#onCancel
    }
  };

  static PARTS = { body: { template: "modules/clustersomnia/templates/damage-types.hbs" } };

  /** The list being edited; changes stay here until Save. */
  types = foundry.utils.deepClone(damageTypes());

  async _prepareContext() {
    return { types: this.types.map((entry, index) => ({ index, name: entry.name, iconHtml: iconMarkup(entry.icon) })) };
  }

  _onRender() {
    this.element.querySelectorAll(".cs-dt-name-input").forEach(input => {
      input.addEventListener("input", () => { this.types[Number(input.dataset.index)].name = input.value; });
    });
  }

  static #onAdd() {
    this.types.push({ name: "", icon: FALLBACK_ICON });
    this.render().then(() => this.element.querySelector(".cs-dt-row:last-child .cs-dt-name-input")?.focus());
  }

  static #onRemove(_event, target) {
    this.types.splice(Number(target.dataset.index), 1);
    this.render();
  }

  static #onReset() {
    this.types = foundry.utils.deepClone(DEFAULT_TYPES);
    this.render();
  }

  /** Opens the icon choices of one row: a grid of glyphs, a picture, or any Font Awesome class typed by hand. */
  static #onPickIcon(_event, target) {
    const index = Number(target.dataset.index);
    this.element.querySelector(".cs-dt-pop")?.remove();
    const pop = document.createElement("div");
    pop.className = "cs-dt-pop";
    const choose = icon => { this.types[index].icon = icon; this.render(); };
    const grid = document.createElement("div");
    grid.className = "cs-dt-grid";
    for (const glyph of GLYPHS) {
      const cell = document.createElement("a");
      cell.className = "cs-dt-cell";
      cell.title = glyph;
      cell.innerHTML = `<i class="fa-solid fa-${glyph}"></i>`;
      cell.addEventListener("click", () => choose(`fa-solid fa-${glyph}`));
      grid.append(cell);
    }
    const custom = document.createElement("input");
    custom.type = "text";
    custom.placeholder = t("CustomClass");
    custom.addEventListener("keydown", event => {
      if (event.key !== "Enter") return;
      event.preventDefault();
      if (custom.value.trim()) choose(custom.value.trim());
    });
    const picture = document.createElement("button");
    picture.type = "button";
    picture.innerHTML = `<i class="fa-solid fa-image"></i> ${esc(t("Picture"))}`;
    picture.addEventListener("click", () => {
      new FilePicker({ type: "image", current: isFontAwesome(this.types[index].icon) ? "" : this.types[index].icon, callback: path => choose(path) }).browse();
    });
    pop.append(grid, custom, picture);
    target.closest(".cs-dt-row").after(pop);
  }

  static async #onSave() {
    const seen = new Set();
    const list = [];
    for (const entry of this.types) {
      const name = String(entry.name ?? "").trim();
      const key = name.toLowerCase();
      if (!name || seen.has(key)) continue;
      seen.add(key);
      list.push({ name, icon: entry.icon || FALLBACK_ICON });
    }
    await game.settings.set(MODULE_ID, SETTING, list);
    this.close();
  }

  static #onCancel() { this.close(); }
}

// ---- The icon in chat ----
// The system's damage lines carry the type in `data-damagetype` and a fixed damage picture; the module's pair cards
// copy those lines. The damage result card and the pair damage card only have the type's name as text. Everything is
// decorated on render, never stored in the message, so changing a type's icon changes old messages too.

const chatIcon = entry => {
  const span = document.createElement("span");
  span.className = "cs-dt-chat";
  span.title = entry.name;
  span.innerHTML = iconMarkup(entry.icon);
  return span;
};

function decorateChat(root) {
  if (!root?.querySelectorAll) return;
  // 1. Damage lines (system attack cards and the pair's cards): the picture in front of "Tipo Danno (1d6)".
  for (const header of root.querySelectorAll(".roll-damage .header[data-damagetype]")) {
    const entry = typeNamed(header.dataset.damagetype);
    const picture = header.querySelector(":scope > img");
    if (!entry || !picture || picture.classList.contains("cs-dt-chat-done")) continue;
    picture.replaceWith(chatIcon(entry));
  }
  // The "extra damage 20+" line has no type of its own: it takes the icon of the card's main damage line (the first one
  // with a known type), so the two read as the same kind of damage.
  for (const card of new Set([...root.querySelectorAll(".roll-damage")].map(line => line.parentElement))) {
    const main = [...card.querySelectorAll(".roll-damage .header[data-damagetype]")].map(header => typeNamed(header.dataset.damagetype)).find(Boolean);
    if (!main) continue;
    for (const header of card.querySelectorAll(".roll-damage .header:not([data-damagetype])")) {
      const picture = header.querySelector(":scope > img");
      if (picture?.getAttribute("src")?.includes("items/damage.webp")) picture.replaceWith(chatIcon(main));
    }
  }
  // 2. The damage result card ("Tipo Tiro di danno: 10") and 3. the pair damage card's rows ("Tipo  24"): the name leads the text.
  const lead = [...root.querySelectorAll(".card-headersmall .attackbox > .header, .cs-duo-hit > span:first-child")];
  for (const element of lead) {
    if (element.querySelector(":scope > .cs-dt-chat")) continue;
    const text = element.textContent.trim().toLowerCase();
    const entry = damageTypes()
      .filter(type => text === type.name.toLowerCase() || text.startsWith(`${type.name.toLowerCase()} `))
      .sort((a, b) => b.name.length - a.name.length)[0];
    if (entry) element.prepend(chatIcon(entry));
  }
}

// The chat log draws its first messages before "ready", so the hook is registered at load. The pair cards' lines are
// built into the stored message, so this does not depend on running after the module's other chat hooks.
Hooks.on("renderChatMessage", (_message, html) => decorateChat(html[0] ?? html));
