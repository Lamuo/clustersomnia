import { shortName } from "./union-meter.js";

const MODULE_ID = "clustersomnia";
const SOCKET_CHANNEL = "module.clustersomnia";

/**
 * Union move cut-in: when a pair uses its move, everyone gets a full-screen "ultimate" splash for a moment, like the
 * gacha games do. The art belongs to the pair: `unionMoves[pairKey].art` (picked in UnionMovesApp, world setting), so
 * the socket message carries only the pair key and each client reads the art and the names itself (nothing a client
 * sends is ever used as a path). A move without art plays nothing. One-shot animation of `transform` / `opacity` only.
 *
 * What a pair can choose (all stored on `unionMoves[key]`, edited in the look window, union-look.js):
 *  - style / skin / opacity / colors: see below.
 *  - side, enter, duration, shake: where the slab sits, how it arrives, how long it stays, how much the screen trembles.
 *  - font, textColor, titleSize, tilt, veil: the title and the dark veil behind it.
 *  - sound: an audio file played on each client when the cut-in starts.
 * `lookOf(move)` returns all of them resolved (invalid or missing values fall back to the defaults).
 */

/**
 * Cut-in styles. A style is a name here (label, icon for the picker, default colours) plus a CSS block keyed by the
 * class `.cs-style-<id>` on the root (union-meter.css): what the art looks like and where it sits. To add one, add an
 * entry here and its CSS block. See art/union/README.md.
 *  - sketch: a drawing on white; the slab's colours show through the white (multiply), clipped to the slab.
 *  - tint:   the same, but the pair chooses the slab's primary and accent colours (`move.colors`) instead of the skin's.
 *  - color:  finished art, shown as it is, free to spill out of the slab.
 */
export const CUTIN_STYLES = {
  sketch: { label: "Schizzo", icon: "fa-pen", colors: ["#2de0c4", "#6a2cff"] },
  color: { label: "Colori", icon: "fa-palette", colors: ["#2de0c4", "#6a2cff"] },
  tint: { label: "Tinta", icon: "fa-fill-drip", colors: ["#2de0c4", "#6a2cff"] }
};

/** Styles whose art is a drawing on white, multiplied into the slab. In "tint" the pair picks the slab's two colours. */
const SKETCHY = new Set(["sketch", "tint"]);

/**
 * Cut-in skins: how the slab itself looks, independent of the art style. Like a style it is a name here plus a CSS block
 * keyed by `.cs-skin-<id>` (union-meter.css). `colors` are the defaults when the pair has none of its own.
 *  - classic: cyan/violet slab with thin stripes.
 *  - stars:   a pale slab with a faint starfield.
 *  - halftone, grid, rays, sheen, embers: an overlay `.cs-cutin-fx` (`fx: true`) drawn by the CSS of the skin.
 * `opacity` is the slab's default transparency; a pair can set its own (`move.opacity`, the slider in the look window),
 * which is how a glass effect is made: a low opacity lets the scene show through.
 */
export const CUTIN_SKINS = {
  classic: { label: "Classica", icon: "fa-square", colors: ["#2de0c4", "#6a2cff"], opacity: 1 },
  stars: { label: "Stelle", icon: "fa-star", colors: ["#8ec5ff", "#8f6bff"], opacity: 0.4 },
  halftone: { label: "Mezzatinta", icon: "fa-braille", colors: ["#ff4fa3", "#ffb000"], opacity: 1, fx: true },
  grid: { label: "Griglia", icon: "fa-table-cells", colors: ["#19d3ff", "#3a2cff"], opacity: 0.85, fx: true },
  rays: { label: "Raggi", icon: "fa-sun", colors: ["#ffe45c", "#ff5a1f"], opacity: 1, fx: true },
  sheen: { label: "Riflesso", icon: "fa-wand-magic-sparkles", colors: ["#2de0c4", "#6a2cff"], opacity: 0.85, fx: true },
  embers: { label: "Brace", icon: "fa-fire", colors: ["#ff9a2e", "#c2185b"], opacity: 0.9, fx: true }
};

/** Which side of the screen the slab sits on; the title takes the other (centre: the title goes over the slab's foot). */
export const CUTIN_SIDES = {
  left: { label: "Sinistra", icon: "fa-align-left" },
  center: { label: "Centro", icon: "fa-align-center" },
  right: { label: "Destra", icon: "fa-align-right" }
};

/** How the slab arrives. Each has keyframes `cs-slab-<id>` / `cs-text-<id>` and a class `.cs-enter-<id>` in the CSS. */
export const CUTIN_ENTRANCES = {
  slide: { label: "Scorri", icon: "fa-arrow-right-long" },
  zoom: { label: "Zoom", icon: "fa-magnifying-glass-plus" },
  wipe: { label: "Taglio", icon: "fa-scissors" },
  drop: { label: "Caduta", icon: "fa-arrow-down-long" },
  flash: { label: "Lampo", icon: "fa-bolt" }
};

/** Screen shake: amplitude in px. The index is what is stored in `move.shake`. */
export const CUTIN_SHAKES = [
  { label: "Nessuno", amp: 0 },
  { label: "Lieve", amp: 5 },
  { label: "Medio", amp: 10 },
  { label: "Forte", amp: 18 }
];

export const OPACITY_MIN = 0.15;

/** Defaults and limits of the numeric / text options. `RANGES[key]` is [min, max]. */
export const LOOK_DEFAULTS = {
  side: "right", enter: "slide", duration: 3600, shake: 0,
  textColor: "#ffffff", veil: 1, titleSize: 1, tilt: -4, font: "", sound: ""
};
export const RANGES = { duration: [2000, 8000], veil: [0, 1], titleSize: [0.6, 1.4], tilt: [-10, 10] };

const COLOR = /^#[0-9a-f]{3,8}$/i;
const COLOR6 = /^#[0-9a-f]{6}$/i;

/** Font families Foundry knows (the ones in its font menus), for the picker and to check a saved name. */
export const cutinFonts = () => Object.keys(CONFIG.fontDefinitions ?? {}).sort();

/** The font of a move: its own if Foundry still knows it, else null (the interface font stands). */
export function fontOf(move) {
  return typeof move?.font === "string" && cutinFonts().includes(move.font) ? move.font : null;
}

/** The skin of a move: the one chosen for its pair, else the classic one. */
export function skinOf(move) {
  return CUTIN_SKINS[move?.skin] ? move.skin : "classic";
}

/** The slab's [primary, accent] colours of a move: its own (valid ones) else the skin's. */
export function colorsOf(move) {
  const own = Array.isArray(move?.colors) && move.colors.length === 2 && move.colors.every(c => COLOR.test(c));
  return own ? move.colors : CUTIN_SKINS[skinOf(move)].colors;
}

/** Slab opacity of a move: its own if valid, else the skin's. */
export function opacityOf(move) {
  const own = Number(move?.opacity);
  if (move?.opacity != null && own >= OPACITY_MIN && own <= 1) return own;
  return CUTIN_SKINS[skinOf(move)].opacity;
}

/** The style of a move: the one chosen for its pair, else by file type (a jpg is taken for a sketch on white). */
export function styleOf(move) {
  if (CUTIN_STYLES[move?.style]) return move.style;
  return /\.jpe?g(\?|$)/i.test(move?.art ?? "") ? "sketch" : "color";
}

const numberOf = (move, key) => {
  const [min, max] = RANGES[key];
  const value = Number(move?.[key]);
  return move?.[key] != null && Number.isFinite(value) && value >= min && value <= max ? value : LOOK_DEFAULTS[key];
};

/** Everything a cut-in can be told, resolved: what the look window edits and `buildCutin` draws. */
export function lookOf(move) {
  const shake = Number(move?.shake);
  return {
    style: styleOf(move),
    skin: skinOf(move),
    opacity: opacityOf(move),
    colors: [...colorsOf(move)],
    font: fontOf(move) ?? "",
    side: CUTIN_SIDES[move?.side] ? move.side : LOOK_DEFAULTS.side,
    enter: CUTIN_ENTRANCES[move?.enter] ? move.enter : LOOK_DEFAULTS.enter,
    duration: numberOf(move, "duration"),
    shake: Number.isInteger(shake) && shake >= 0 && shake < CUTIN_SHAKES.length ? shake : 0,
    textColor: COLOR6.test(move?.textColor ?? "") ? move.textColor : LOOK_DEFAULTS.textColor,
    veil: numberOf(move, "veil"),
    titleSize: numberOf(move, "titleSize"),
    tilt: numberOf(move, "tilt"),
    sound: typeof move?.sound === "string" ? move.sound : ""
  };
}

/**
 * The name of a union move as it is now. The setting keeps the name the item had when it was assigned, which goes stale
 * when the item is renamed (a hidden "???" that is later given its real name), so the item itself is asked first.
 */
export function currentMoveName(move) {
  let name = null;
  try { name = move?.uuid ? fromUuidSync(move.uuid)?.name : null; } catch { /* a pack not indexed yet */ }
  return name || move?.name || "";
}

Hooks.once("init", () => {
  game.settings.register(MODULE_ID, "unionCutin", {
    name: "Mossa unione: animazione a schermo",
    hint: "Mostra l'art a tutto schermo quando una coppia usa la sua mossa unione.",
    scope: "client",
    config: true,
    type: Boolean,
    default: true
  });
  game.settings.register(MODULE_ID, "unionCutinSound", {
    name: "Mossa unione: suono",
    hint: "Riproduce il suono scelto per la mossa quando parte l'animazione. Spegnilo per tenere solo l'animazione.",
    scope: "client",
    config: true,
    type: Boolean,
    default: true
  });
});

Hooks.once("ready", () => {
  game.socket.on(SOCKET_CHANNEL, message => {
    if (message?.type === "union-cutin" && typeof message.key === "string") playUnionCutin(message.key);
  });
});

let chain = Promise.resolve();

/**
 * Plays the cut-in of the pair `key` here and, with `broadcast`, on every other client too (the socket doesn't echo
 * to the sender). Cut-ins queue up, so two moves in a row play one after the other. `move` replaces the saved one,
 * to try an art or a style without assigning anything (never with `broadcast`).
 */
export function playUnionCutin(key, { broadcast = false, move: override } = {}) {
  const move = override ?? game.settings.get(MODULE_ID, "unionMoves")?.[key];
  if (typeof move?.art !== "string" || !move.art) return;
  if (broadcast && !override) game.socket.emit(SOCKET_CHANNEL, { type: "union-cutin", key });
  if (!game.settings.get(MODULE_ID, "unionCutin")) return;
  chain = chain.then(() => show(key, move)).catch(error => console.error(`${MODULE_ID} | ${error.message}`));
}

const make = (tag, className, text) => {
  const el = document.createElement(tag);
  el.className = className;
  if (text) el.textContent = text;
  return el;
};

/**
 * Builds the cut-in element of a pair (not attached to anything). With `preview` it is the resting frame, with no
 * entrance, no flash and no sound, drawn at the size of the window so the look window can scale it down (`cs-static`).
 * Returns null when the art can't be loaded.
 */
export async function buildCutin(key, move, { preview = false } = {}) {
  // The art is loaded before the clock starts, so a slow file doesn't eat the animation.
  const art = new Image();
  art.src = move.art;
  try { await art.decode(); } catch { return null; }

  // "Title - 3 PU - Alsa/Diane" (the naming of union moves): the title stands alone, the cost goes on its own.
  const label = currentMoveName(move);
  const match = label.trim().match(/^(.+?)\s+-\s+(\d+\s*PU)\s+-\s+.+$/i);
  const title = match?.[1] ?? label;
  const cost = match?.[2] ?? "";
  const pair = key.split("|").map(id => game.actors.get(id)).filter(Boolean).map(shortName).join(" × ");

  const look = lookOf(move);
  art.className = "cs-cutin-art";
  art.alt = "";

  // A sketch lives inside the clipped slab (so its white takes the slab's colour and is cut with it); finished art
  // sits beside the slab, unclipped.
  const bg = make("div", "cs-cutin-slab-bg");
  const slab = make("div", "cs-cutin-slab");
  if (SKETCHY.has(look.style)) bg.append(art);
  else slab.append(art);
  slab.prepend(bg);

  const text = make("div", "cs-cutin-text");
  const meta = make("div", "cs-cutin-meta");
  if (pair) meta.append(make("span", "cs-cutin-pair", pair));
  if (cost) meta.append(make("span", "cs-cutin-cost", cost));
  text.append(meta, make("strong", "cs-cutin-title", title));

  const root = make("div", `cs-cutin cs-style-${look.style} cs-skin-${look.skin} cs-side-${look.side} cs-enter-${look.enter}${preview ? " cs-static" : ""}`);
  root.setAttribute("aria-hidden", "true");
  const set = (name, value) => root.style.setProperty(name, String(value));
  set("--cs-ms", `${look.duration}ms`);
  set("--cs-a", look.colors[0]);
  set("--cs-b", look.colors[1]);
  set("--cs-slab-opacity", look.opacity);
  set("--cs-text", look.textColor);
  set("--cs-veil", look.veil);
  set("--cs-title-scale", look.titleSize);
  set("--cs-tilt", `${look.tilt}deg`);
  set("--cs-amp", `${CUTIN_SHAKES[look.shake].amp}px`);
  set("--cs-dir", look.side === "left" ? -1 : 1);
  if (look.font) set("--cu-font", `"${look.font}"`);

  if (look.skin === "stars") bg.after(make("div", "cs-cutin-stars"));
  else if (CUTIN_SKINS[look.skin].fx) bg.after(make("div", "cs-cutin-fx"));
  root.append(make("div", "cs-cutin-veil"), slab, text);
  if (look.enter === "flash" && !preview) root.append(make("div", "cs-cutin-flash"));
  return root;
}

async function show(key, move) {
  const root = await buildCutin(key, move);
  if (!root) return;
  document.body.append(root);

  const { sound, duration } = lookOf(move);
  if (sound && game.settings.get(MODULE_ID, "unionCutinSound")) {
    try {
      foundry.audio.AudioHelper.play({ src: sound, volume: game.settings.get("core", "globalInterfaceVolume"), autoplay: true, loop: false }, false);
    } catch (error) { console.warn(`${MODULE_ID} | ${error.message}`); }
  }

  await new Promise(resolve => setTimeout(resolve, duration + 100));
  root.remove();
}
