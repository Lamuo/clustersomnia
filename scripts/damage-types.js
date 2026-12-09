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
  { name: "Morso", icon: "systems/demonlord/assets/icons/olditems/fangs.webp" },
  { name: "Veleno", icon: "fa-solid fa-droplet" },
  { name: "Veleno Forte", icon: "fa-solid fa-skull-crossbones" },
  { name: "Psichico", icon: "fa-solid fa-brain" },
  { name: "Necrotico", icon: "fa-solid fa-ghost" },
  { name: "Radioso", icon: "fa-solid fa-sun" },
  { name: "Forza", icon: "fa-solid fa-explosion" },
  { name: "Sonoro", icon: "fa-solid fa-volume-high" }
];

/**
 * Families of similar glyphs. Picking a glyph in the icon window opens its family's other members as variants (a glyph may
 * belong to several families). Every name exists in the Font Awesome Pro that Foundry ships.
 */
const FAMILIES = {
  impact: ["hammer", "hammer-war", "hammer-crash", "gavel", "hand-fist", "hand-back-fist", "boxing-glove", "hand-point-right", "hands-bound", "explosion", "burst"],
  blade: ["sword", "swords", "dagger", "axe", "axe-battle", "knife", "scythe"],
  pierce: ["bow-arrow", "bullseye-arrow", "crosshairs", "crosshairs-simple", "arrows-to-dot", "arrow-down-to-line"],
  beast: ["tooth", "teeth", "teeth-open", "claw-marks", "paw", "paw-claws", "dragon", "snake", "fish"],
  crawler: ["spider", "spider-web", "bug", "virus"],
  fire: ["fire", "fire-flame-curved", "fire-flame-simple", "fire-burner", "volcano", "meteor", "sun"],
  cold: ["snowflake", "icicles", "temperature-snow", "snowman", "cloud-snow", "igloo"],
  electric: ["bolt", "bolt-lightning", "cloud-bolt", "cloud-bolt-sun", "plug-circle-bolt"],
  liquid: ["droplet", "water", "wave", "faucet-drip", "flask", "flask-vial", "flask-round-poison", "vial"],
  poison: ["skull-crossbones", "skull", "biohazard", "radiation", "virus", "mushroom", "face-nauseated", "droplet"],
  mind: ["brain", "head-side-brain", "eye", "face-dizzy", "hat-wizard", "hand-sparkles", "wand-sparkles"],
  dark: ["ghost", "skull", "moon", "book-skull", "hand-holding-skull", "bat", "coffin", "cross"],
  light: ["sun", "sun-bright", "sparkles", "star", "stars", "hands-praying", "angel"],
  sound: ["volume-high", "waveform", "wave-pulse", "bell", "music", "megaphone"],
  nature: ["mountain", "mountain-sun", "leaf", "tree", "seedling", "wind", "tornado"],
  guard: ["shield-halved", "shield", "shield-heart", "heart-crack", "heart-pulse", "hand-holding-heart"]
};

/** Glyphs offered in the icon window's grid: every member of every family, once. */
export const GLYPHS = [...new Set(Object.values(FAMILIES).flat())];

/** The glyphs that look like this one (the other members of its families). */
const similarTo = glyph => [...new Set(Object.values(FAMILIES).filter(family => family.includes(glyph)).flat())].filter(name => name !== glyph);

/** The colours of the variants row: the same glyph in each one, like the skin tones of an emoji. */
const PALETTE = [
  { id: "ember", hex: "#f2622a" }, { id: "gold", hex: "#f2b632" }, { id: "moss", hex: "#62b04a" }, { id: "teal", hex: "#26b5a4" },
  { id: "ice", hex: "#52a8e6" }, { id: "violet", hex: "#8f6fe0" }, { id: "rose", hex: "#e04a86" }, { id: "blood", hex: "#c8303a" },
  { id: "ash", hex: "#9aa1a8" }
];

export const isFontAwesome = icon => /^fa[a-z]?[ -]/.test(icon ?? "");
const esc = text => Handlebars.Utils.escapeExpression(text);
/** The fang picture (white on black): the one image type that can be tinted, as a mask, and that belongs to the beast family. */
export const FANGS = "systems/demonlord/assets/icons/olditems/fangs.webp";
/** The fist picture Alsa's blunt damage uses in chat: offered with the other impact icons, as a plain picture. */
export const PUNCH = "systems/demonlord/assets/icons/olditems/punch.webp";
/**
 * The marks of a slash (the system's damage icon without its sword): a stand-in value for the blade family, drawn as a
 * mask of the image alsa-data derives at runtime (set as the CSS variable --cs-slash-mask once ready), so it takes colours.
 */
export const SLASH = "clustersomnia:slash-marks";
Hooks.once("ready", async () => {
  const url = await slashCuts();
  if (url) document.documentElement.style.setProperty("--cs-slash-mask", `url('${url}')`);
});
const glyphOf = icon => /(?:^|\s)fa-([a-z0-9-]+)\s*$/.exec(icon ?? "")?.[1] ?? "";

/**
 * The markup of an icon: an <i> for a Font Awesome class, an <img> for a path. With a colour the glyph is drawn two-tone
 * (Font Awesome's duotone: the colour, and a softer copy of it behind), which is what gives it the emoji look; a picture
 * ignores the colour.
 */
export function iconMarkup(icon, color = "") {
  const value = icon || FALLBACK_ICON;
  const tint = /^#[0-9a-f]{3,8}$/i.test(color ?? "");
  // The fangs are white on black: always drawn as a luminance mask over a box of the colour (the text colour with none), so
  // no black square shows behind them anywhere.
  if (value === SLASH) return `<span class="cs-dt-mask cs-dt-slash" style="--cs-tint:${tint ? color : "currentColor"}"></span>`;
  if (value === FANGS || value === PUNCH) return `<span class="cs-dt-mask" style="--cs-mask:url('${esc(foundry.utils.getRoute(value))}');--cs-tint:${tint ? color : "currentColor"}"></span>`;
  if (!isFontAwesome(value)) return `<img src="${esc(value)}" alt="">`;
  if (!tint) return `<i class="${esc(value)}"></i>`;
  const classes = value.replace(/\bfa-(solid|regular|light|thin)\b/, "fa-duotone");
  return `<i class="${esc(classes)}" style="--fa-primary-color:${color};--fa-secondary-color:${color};--fa-secondary-opacity:0.6"></i>`;
}

/** The configured types (the defaults when the setting is empty or broken). */
export function damageTypes() {
  const list = game.settings.get(MODULE_ID, SETTING);
  return Array.isArray(list) && list.length ? list.filter(entry => entry?.name) : DEFAULT_TYPES;
}

const typeNamed = name => damageTypes().find(entry => entry.name.trim().toLowerCase() === String(name ?? "").trim().toLowerCase());

Hooks.once("init", () => {
  game.settings.register(MODULE_ID, SETTING, { scope: "world", config: false, type: Array, default: DEFAULT_TYPES });
  game.settings.register(MODULE_ID, "damageTypesSeed", { scope: "world", config: false, type: Number, default: 0 });
  game.settings.registerMenu(MODULE_ID, "damageTypesConfig", {
    name: "CLUSTERSOMNIA.DamageTypes.Name",
    label: "CLUSTERSOMNIA.DamageTypes.Label",
    hint: "CLUSTERSOMNIA.DamageTypes.Hint",
    icon: "fa-solid fa-burst",
    type: DamageTypesApp,
    restricted: true
  });
});

// A world that already saved its list keeps it, so types added later are put in once, by the GM. Version 1 adds Morso and
// Veleno Forte if missing and gives Veleno the drop in place of the skull it had before (a changed icon is left alone);
// version 2 gives Morso the fang picture in place of the glyph version 1 gave it.
const SEED = 2;
Hooks.once("ready", async () => {
  if (!game.user.isGM || (game.settings.get(MODULE_ID, "damageTypesSeed") ?? 0) >= SEED) return;
  const list = foundry.utils.deepClone(damageTypes());
  const has = name => list.some(entry => entry.name.trim().toLowerCase() === name.toLowerCase());
  const poison = list.find(entry => entry.name.trim().toLowerCase() === "veleno");
  if (poison && poison.icon === "fa-solid fa-skull-crossbones") poison.icon = "fa-solid fa-droplet";
  const bite = list.find(entry => entry.name.trim().toLowerCase() === "morso");
  if (bite && bite.icon === "fa-solid fa-teeth-open") bite.icon = DEFAULT_TYPES.find(type => type.name === "Morso").icon;
  for (const entry of DEFAULT_TYPES.filter(type => ["Morso", "Veleno Forte"].includes(type.name))) if (!has(entry.name)) list.push(entry);
  await game.settings.set(MODULE_ID, SETTING, list);
  await game.settings.set(MODULE_ID, "damageTypesSeed", SEED);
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
      ? `<span class="cs-dt-icon">${iconMarkup(entry.icon, entry.color)}</span><span>${esc(entry.name)}</span>`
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
    ? `<span class="cs-dt-icon">${iconMarkup(entry?.icon, entry?.color)}</span><span class="cs-dt-name">${esc(input.value.trim())}</span><i class="fa-solid fa-caret-down cs-dt-caret"></i>`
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

/**
 * The icon window: a grid of glyphs; picking one opens a tray with the glyphs that look like it and the same glyph in every
 * colour (two-tone, like an emoji's variants). Below: a picture, or any Font Awesome class typed by hand. It edits `entry`
 * ({ icon, color }) in place and calls `onChange` after each click; `onDone` is the "Done" button. Returns the element.
 */
export function buildIconPicker(entry, { onChange, onDone } = {}) {
  const pop = document.createElement("div");
  pop.className = "cs-dt-pop";

  const grid = document.createElement("div");
  grid.className = "cs-dt-grid";
  const tray = document.createElement("div");
  tray.className = "cs-dt-tray";

  const cell = (className, icon, color, title, onClick) => {
    const element = document.createElement("a");
    element.className = className;
    element.title = title;
    element.innerHTML = iconMarkup(icon, color);
    element.addEventListener("click", onClick);
    return element;
  };
  const section = (label, ...cells) => {
    const box = document.createElement("div");
    box.className = "cs-dt-section";
    const heading = document.createElement("span");
    heading.className = "cs-dt-label";
    heading.textContent = label;
    const line = document.createElement("div");
    line.className = "cs-dt-variants";
    line.append(...cells);
    box.append(heading, line);
    return box;
  };

  const paint = () => {
    onChange?.(entry);
    const fangs = entry.icon === FANGS;
    const punch = entry.icon === PUNCH;
    const slash = entry.icon === SLASH;
    // The fangs stand in the beast family (as the tooth): its variants and every colour are offered for them too.
    const glyph = fangs ? "tooth" : punch ? "hand-fist" : slash ? "sword" : glyphOf(entry.icon);
    for (const element of grid.children) element.classList.toggle("is-on", element.dataset.glyph === glyph && !fangs && !punch && !slash);
    tray.replaceChildren();
    if (!glyph || !(fangs || punch || slash || isFontAwesome(entry.icon))) return;
    const style = "fa-solid";
    const setGlyph = name => { entry.icon = `${style} fa-${name}`; paint(); };
    const similar = similarTo(glyph).filter(name => !(fangs && name === glyph) && !(punch && name === glyph));
    const family = similar.map(name => cell("cs-dt-cell", `fa-solid fa-${name}`, entry.color, name, () => setGlyph(name)));
    // The fang picture is a member of the beast family, next to the teeth and claws.
    if (!fangs && similarTo(glyph).includes("tooth") || glyph === "tooth" && !fangs) {
      family.unshift(cell("cs-dt-cell", FANGS, entry.color, "fangs", () => { entry.icon = FANGS; paint(); }));
    }
    if (similarTo(glyph).includes("hand-fist") || glyph === "hand-fist") {
      family.unshift(cell("cs-dt-cell" + (punch ? " is-on" : ""), PUNCH, entry.color, "punch", () => { entry.icon = PUNCH; paint(); }));
    }
    if (similarTo(glyph).includes("sword") || glyph === "sword") {
      family.unshift(cell("cs-dt-cell" + (slash ? " is-on" : ""), SLASH, entry.color, "slash", () => { entry.icon = SLASH; paint(); }));
    }
    if (slash) family.unshift(cell("cs-dt-cell", "fa-solid fa-sword", entry.color, "sword", () => setGlyph("sword")));
    if (punch) family.unshift(cell("cs-dt-cell", "fa-solid fa-hand-fist", entry.color, "hand-fist", () => setGlyph("hand-fist")));
    if (fangs) family.unshift(...["tooth"].map(name => cell("cs-dt-cell", `fa-solid fa-${name}`, entry.color, name, () => setGlyph(name))));
    if (family.length) tray.append(section(t("Similar"), ...family));
    const shown = fangs ? FANGS : punch ? PUNCH : slash ? SLASH : `fa-solid fa-${glyph}`;
    const none = cell("cs-dt-cell cs-dt-swatch", shown, "", t("NoColor"), () => { delete entry.color; paint(); });
    none.classList.toggle("is-on", !entry.color);
    tray.append(section(t("Colors"), none, ...PALETTE.map(color => {
      const swatch = cell("cs-dt-cell cs-dt-swatch", shown, color.hex, color.id, () => { entry.color = color.hex; paint(); });
      swatch.classList.toggle("is-on", entry.color === color.hex);
      return swatch;
    })));
  };

  const punchCell = cell("cs-dt-cell", PUNCH, entry.color, "punch", () => { entry.icon = PUNCH; paint(); });
  punchCell.dataset.glyph = "";
  grid.append(punchCell);
  const slashCell = cell("cs-dt-cell", SLASH, entry.color, "slash", () => { entry.icon = SLASH; paint(); });
  slashCell.dataset.glyph = "";
  grid.append(slashCell);
  for (const glyph of GLYPHS) {
    const element = cell("cs-dt-cell", `fa-solid fa-${glyph}`, entry.color, glyph, () => { entry.icon = `fa-solid fa-${glyph}`; paint(); });
    element.dataset.glyph = glyph;
    grid.append(element);
  }

  const custom = document.createElement("input");
  custom.type = "text";
  custom.placeholder = t("CustomClass");
  custom.addEventListener("keydown", event => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    if (!custom.value.trim()) return;
    entry.icon = custom.value.trim();
    paint();
  });
  const picture = document.createElement("button");
  picture.type = "button";
  picture.innerHTML = `<i class="fa-solid fa-image"></i> ${esc(t("Picture"))}`;
  picture.addEventListener("click", () => {
    new FilePicker({
      type: "image",
      current: isFontAwesome(entry.icon) ? "" : entry.icon,
      callback: path => { entry.icon = path; delete entry.color; paint(); }
    }).browse();
  });
  const done = document.createElement("button");
  done.type = "button";
  done.innerHTML = `<i class="fa-solid fa-check"></i> ${esc(t("Done"))}`;
  done.addEventListener("click", () => onDone?.(pop));
  const tools = document.createElement("div");
  tools.className = "cs-dt-tools";
  tools.append(custom, picture, done);

  pop.append(tray, grid, tools);
  paint();
  return pop;
}

// ---- The GM's list, in the module settings ----

export class DamageTypesApp extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "clustersomnia-damage-types",
    tag: "div",
    classes: ["cs-dt-app"],
    window: { title: "CLUSTERSOMNIA.DamageTypes.Name", icon: "fa-solid fa-burst", resizable: true },
    position: { width: 460, height: 700 },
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
    return { types: this.types.map((entry, index) => ({ index, name: entry.name, iconHtml: iconMarkup(entry.icon, entry.color) })) };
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

  /** Opens (or closes) the icon window of one row, under it; the row's icon follows each click. */
  static #onPickIcon(_event, target) {
    const index = Number(target.dataset.index);
    const row = target.closest(".cs-dt-row");
    const open = this.element.querySelector(".cs-dt-pop");
    open?.remove();
    // A second click on the same row's icon closes its window.
    if (open && open.dataset.index === String(index)) return;
    const entry = this.types[index];
    const button = row.querySelector(".cs-dt-iconbtn");
    const pop = buildIconPicker(entry, {
      onChange: () => { button.innerHTML = iconMarkup(entry.icon, entry.color); },
      onDone: () => pop.remove()
    });
    pop.dataset.index = String(index);
    row.after(pop);
  }

  static async #onSave() {
    const seen = new Set();
    const list = [];
    for (const entry of this.types) {
      const name = String(entry.name ?? "").trim();
      const key = name.toLowerCase();
      if (!name || seen.has(key)) continue;
      seen.add(key);
      list.push({ name, icon: entry.icon || FALLBACK_ICON, ...(entry.color ? { color: entry.color } : {}) });
    }
    await game.settings.set(MODULE_ID, SETTING, list);
    this.close();
  }

  static #onCancel() { this.close(); }
}

import { genesisActor, genesisElements, slashCuts } from "./alsa-data.js";

// ---- The icon in chat ----
// The system's damage lines carry the type in `data-damagetype` and a fixed damage picture; the module's pair cards
// copy those lines. The damage result card and the pair damage card only have the type's name as text. Everything is
// decorated on render, never stored in the message, so changing a type's icon changes old messages too.

const chatIcon = entry => {
  const span = document.createElement("span");
  span.className = "cs-dt-chat";
  span.title = entry.name;
  span.innerHTML = iconMarkup(entry.icon, entry.color);
  return span;
};

function decorateChat(root, message) {
  const types = typesFor(message);
  const typeNamed = name => types.find(entry => entry.name.trim().toLowerCase() === String(name ?? "").trim().toLowerCase());
  if (!root?.querySelectorAll) return;
  // 1. Damage lines (system attack cards and the pair's cards): the picture in front of "Tipo Danno (1d6)".
  for (const header of root.querySelectorAll(".roll-damage .header[data-damagetype]")) {
    const entry = typeNamed(header.dataset.damagetype);
    const picture = header.querySelector(":scope > img");
    if (!entry || !picture || picture.classList.contains("cs-dt-chat-done") || picture.dataset.csKeep) continue;
    picture.replaceWith(chatIcon(entry));
  }
  // The "extra damage 20+" line has no type of its own: it takes the icon of the card's main damage line (the first one
  // with a known type), so the two read as the same kind of damage.
  for (const card of new Set([...root.querySelectorAll(".roll-damage")].map(line => line.parentElement))) {
    const mainHeader = [...card.querySelectorAll(".roll-damage .header[data-damagetype]")].find(header => typeNamed(header.dataset.damagetype));
    if (!mainHeader) continue;
    const main = typeNamed(mainHeader.dataset.damagetype);
    // A line whose picture was set by the module (Alsa's element) keeps it, and the extra line follows it.
    const kept = mainHeader.querySelector(":scope > .cs-dt-chat[data-cs-keep]");
    for (const header of card.querySelectorAll(".roll-damage .header:not([data-damagetype])")) {
      const picture = header.querySelector(":scope > img");
      if (!picture?.getAttribute("src")?.includes("items/damage.webp")) continue;
      if (kept) picture.replaceWith(kept.cloneNode(true));
      else picture.replaceWith(chatIcon(main));
    }
  }
  // 2. The damage result card ("Tipo Tiro di danno: 10") and 3. the pair damage card's rows ("Tipo  24"): the name leads the text.
  const lead = [...root.querySelectorAll(".card-headersmall .attackbox > .header, .cs-duo-hit > span:first-child")];
  for (const element of lead) {
    if (element.querySelector(":scope > .cs-dt-chat")) continue;
    const text = element.textContent.trim().toLowerCase();
    const entry = types
      .filter(type => text === type.name.toLowerCase() || text.startsWith(`${type.name.toLowerCase()} `))
      .sort((a, b) => b.name.length - a.name.length)[0];
    if (entry) element.prepend(chatIcon(entry));
  }
}

// The chat log draws its first messages before "ready", so the hook is registered at load. The pair cards' lines are
// built into the stored message, so this does not depend on running after the module's other chat hooks.
Hooks.on("renderChatMessage", (message, html) => decorateChat(html[0] ?? html, message));

/**
 * The types a chat message can show an icon for. On Alsa's own messages her Genesis elements come first (Ice, Water...
 * are not in the list), with the icon the config window gives their damage line: the damage icon, else the element's picture.
 */
function typesFor(message) {
  const list = damageTypes();
  const actor = message?.speaker ? ChatMessage.getSpeakerActor(message.speaker) : null;
  if (!actor || actor.id !== genesisActor()?.id) return list;
  const elements = genesisElements()
    .filter(element => element.damageType?.trim())
    .map(element => ({ name: element.damageType.trim(), icon: element.damageIcon?.trim() || element.icon, color: element.damageIcon?.trim() ? element.damageIconColor : "" }));
  return [...elements, ...list];
}
