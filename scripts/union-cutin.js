import { shortName } from "./union-meter.js";

const MODULE_ID = "clustersomnia";
const SOCKET_CHANNEL = "module.clustersomnia";

/**
 * Union move cut-in: when a pair uses its move, everyone gets a full-screen "ultimate" splash for a moment, like the
 * gacha games do. The art belongs to the pair: `unionMoves[pairKey].art` (picked in the Animazione tab of UnionConfigApp, world setting), so
 * the socket message carries only the pair key and each client reads the art and the names itself (nothing a client
 * sends is ever used as a path). A move without art plays nothing. One-shot animation of `transform` / `opacity` only.
 *
 * What a pair can choose (all stored on `unionMoves[key]`, edited in the Animazione tab, union-look.js):
 *  - style / skin (the "Texture") / opacity / colors: see below.
 *  - side: where the slab sits. enter / enterDir, exit / exitDir, enterMs / holdMs / exitMs, ease: how it comes in and
 *    goes out, and the three parts of the timeline. flash, shake, artDrift: a white flash, the screen trembling, the art
 *    gliding sideways (`artDrift` is left out while it follows the entrance, see `autoArtDrift`).
 *  - font, textColor, titleSize, titleFx, tilt: the title (`titleFx`: with the slab, or slamming in after it).
 *  - veil, veilTint: the dark veil behind everything, and whether it is tinted with the slab's colours.
 *  - sound: an audio file played on each client when the cut-in starts.
 * `lookOf(move)` returns all of them resolved (invalid or missing values fall back to the defaults).
 */

/**
 * Cut-in styles: what kind of picture the art is, and so how it sits in the scene. A style is a name here (label and
 * icon for the picker) plus a CSS block keyed by the class `.cs-style-<id>` on the root (union-meter.css). See
 * art/union/README.md.
 *  - sketch: a drawing on white ("Disegno su bianco"); the slab's colours show through the white (multiply), clipped to
 *            the slab.
 *  - color:  finished art with a transparent background ("Figura ritagliata"), shown as it is, free to spill out of the slab.
 * The slab's colours are a choice of their own (`move.colors`, "Colori" in the look window), for both styles. A move saved
 * with the old style `tint` (a sketch with its own colours) reads as `sketch`: its colours are already stored.
 */
export const CUTIN_STYLES = {
  sketch: { label: "Disegno su bianco", icon: "fa-pen" },
  color: { label: "Figura ritagliata", icon: "fa-scissors" }
};

/** Styles whose art is a drawing on white, multiplied into the slab. */
const SKETCHY = new Set(["sketch"]);

/**
 * Cut-in textures: how the slab itself looks, independent of the art style. The look window calls them "Texture", because
 * "skin" is the word of the union meter; the field and the code keep `skin`, so saved data works as it is. Like a style it is a name here plus a CSS block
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

/**
 * How the slab moves in and out. One list serves both: an entrance plays a style from its "away" state to rest, an exit
 * plays one from rest to "away" (`mirror` = the entrance's own style, backwards). Only `dir` styles take a direction.
 *  - slide:  the slab slides in from a side (or from the top or bottom) and the title the other way.
 *  - center: the slab opens from its middle line outward.
 *  - zoom:   the slab and the title grow into place.
 *  - fade:   it appears where it is.
 * `away(style, dir, side)` below says what "away" is, in CSS values; the keyframes (`cs-slab-in`, `cs-slab-out`, ...)
 * only read them from variables on the root.
 */
export const CUTIN_MOTIONS = {
  slide: { label: "Scorri", icon: "fa-arrow-right-long", dir: true },
  center: { label: "Dal centro", icon: "fa-arrows-left-right" },
  zoom: { label: "Zoom", icon: "fa-magnifying-glass-plus" },
  fade: { label: "Dissolvenza", icon: "fa-circle-half-stroke" }
};
export const CUTIN_EXITS = { mirror: { label: "Come l'entrata", icon: "fa-rotate-left" }, ...CUTIN_MOTIONS };

/** Directions of a `slide`. `side` is the side the slab sits on (it follows `move.side`). They read after "Da" / "Verso". */
export const CUTIN_DIRS = {
  side: { label: "Suo lato", icon: "fa-location-arrow" },
  left: { label: "Sinistra", icon: "fa-arrow-left" },
  right: { label: "Destra", icon: "fa-arrow-right" },
  top: { label: "Alto", icon: "fa-arrow-up" },
  bottom: { label: "Basso", icon: "fa-arrow-down" }
};

/**
 * How the title arrives. `follow`: with the slab, as the entrance says. `slam`: the title waits for the slab to be in
 * place and then lands, big and with a little overshoot (and the shake, if any, lands with it).
 */
export const CUTIN_TITLEFX = {
  follow: { label: "Come la fascia", icon: "fa-link" },
  slam: { label: "Schianto", icon: "fa-burst" }
};

/** The character of the movement: the easing curve going in and coming out. */
export const CUTIN_EASES = {
  soft: { label: "Morbido", icon: "fa-wind", in: "cubic-bezier(0.16, 1, 0.3, 1)", out: "cubic-bezier(0.5, 0, 0.75, 0)" },
  linear: { label: "Lineare", icon: "fa-minus", in: "linear", out: "linear" },
  elastic: { label: "Elastico", icon: "fa-wave-square", in: "cubic-bezier(0.34, 1.56, 0.64, 1)", out: "cubic-bezier(0.36, 0, 0.66, -0.56)" }
};

const REST_CLIP = "inset(-50vh -50vw)";

/**
 * The "away" state of a style: where the slab (`t` transform, `o` opacity, `clip`) and the title (`tt`, `to`) are when
 * they are not on the scene. `mid` is the clip at the edge of the slab: the clip animates from `clip` to `mid` over most
 * of the time and from `mid` to the generous rest clip (room for art spilling out) at the end, so an opening or closing
 * clip is visible for its whole length instead of only at the last moment. `dir` is the direction of a slide; `side` is the slab's side, for `dir: "side"`.
 * The title always moves the other way from the slab, so the two cross.
 */
export function away(style, dir, side) {
  const to = dir === "side" || !CUTIN_DIRS[dir] ? (side === "left" ? "left" : "right") : dir;
  switch (style) {
    case "slide": {
      const sign = to === "left" || to === "top" ? -1 : 1;
      return to === "left" || to === "right"
        ? { t: `translateX(${sign * 30}vw)`, o: 0, clip: REST_CLIP, tt: `translateX(${-sign * 10}vw)`, to: 0 }
        : { t: `translateY(${sign * 105}%)`, o: 1, clip: REST_CLIP, tt: `translateY(${-sign * 3}vh)`, to: 0 };
    }
    case "zoom": return { t: "scale(1.4)", o: 0, clip: REST_CLIP, tt: "scale(0.7)", to: 0 };
    case "center": return { t: "none", o: 1, clip: "inset(-50vh 50% -50vh 50%)", mid: "inset(-50vh 0)", tt: "translateY(2vh)", to: 0 };
    default: return { t: "none", o: 0, clip: REST_CLIP, tt: "translateY(2vh)", to: 0 };
  }
}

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
  side: "right", enter: "slide", enterDir: "side", exit: "mirror", exitDir: "side",
  enterMs: 600, holdMs: 2550, exitMs: 450, ease: "soft", flash: false, shake: 0,
  textColor: "#ffffff", veil: 1, veilTint: false, titleSize: 1, titleFx: "follow", tilt: -4, font: "", sound: ""
};
export const RANGES = {
  enterMs: [200, 1500], holdMs: [500, 3500], exitMs: [200, 1500],
  veil: [0, 1], titleSize: [0.6, 1.4], tilt: [-10, 10]
};

/** Entrances of older versions, as what they are now (a saved move keeps working): wipe, drop and flash. */
const OLD_ENTERS = {
  wipe: { enter: "center" },
  drop: { enter: "slide", enterDir: "top", ease: "elastic" },
  flash: { enter: "fade", flash: true }
};

/** Total length of a cut-in: the three parts of the timeline. */
export const totalMs = look => look.enterMs + look.holdMs + look.exitMs;

/** Whether the art glides sideways when the move doesn't say: only with a slide that comes from a side. */
export const autoArtDrift = look => look.enter === "slide" && ["side", "left", "right"].includes(look.enterDir);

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
  if (move?.style === "tint") return "sketch";
  if (CUTIN_STYLES[move?.style]) return move.style;
  return /\.jpe?g(\?|$)/i.test(move?.art ?? "") ? "sketch" : "color";
}

const numberOf = (move, key, fallback = LOOK_DEFAULTS[key]) => {
  const [min, max] = RANGES[key];
  const value = Number(move?.[key]);
  return move?.[key] != null && Number.isFinite(value) && value >= min && value <= max ? value : fallback;
};

/** Everything a cut-in can be told, resolved: what the look window edits and `buildCutin` draws. */
export function lookOf(move) {
  const shake = Number(move?.shake);
  const legacy = OLD_ENTERS[move?.enter] ?? {};
  const own = key => legacy[key] ?? move?.[key];
  const pick = (key, table) => (table[own(key)] ? own(key) : LOOK_DEFAULTS[key]);

  // A move saved with a single `duration` (older versions) keeps its total: the entrance and the exit stay at their
  // defaults and the rest is the hold.
  const enterMs = numberOf(move, "enterMs");
  const exitMs = numberOf(move, "exitMs");
  const oldTotal = Number(move?.duration);
  const holdFallback = Number.isFinite(oldTotal) && oldTotal >= 2000 && oldTotal <= 8000
    ? Math.min(RANGES.holdMs[1], Math.max(RANGES.holdMs[0], oldTotal - enterMs - exitMs))
    : LOOK_DEFAULTS.holdMs;

  const look = {
    style: styleOf(move),
    skin: skinOf(move),
    opacity: opacityOf(move),
    colors: [...colorsOf(move)],
    font: fontOf(move) ?? "",
    side: CUTIN_SIDES[move?.side] ? move.side : LOOK_DEFAULTS.side,
    enter: pick("enter", CUTIN_MOTIONS),
    enterDir: pick("enterDir", CUTIN_DIRS),
    exit: pick("exit", CUTIN_EXITS),
    exitDir: pick("exitDir", CUTIN_DIRS),
    enterMs,
    holdMs: numberOf(move, "holdMs", holdFallback),
    exitMs,
    ease: pick("ease", CUTIN_EASES),
    flash: own("flash") === true,
    shake: Number.isInteger(shake) && shake >= 0 && shake < CUTIN_SHAKES.length ? shake : 0,
    textColor: COLOR6.test(move?.textColor ?? "") ? move.textColor : LOOK_DEFAULTS.textColor,
    veil: numberOf(move, "veil"),
    veilTint: own("veilTint") === true,
    titleSize: numberOf(move, "titleSize"),
    titleFx: pick("titleFx", CUTIN_TITLEFX),
    tilt: numberOf(move, "tilt"),
    sound: typeof move?.sound === "string" ? move.sound : ""
  };
  look.artDrift = typeof move?.artDrift === "boolean" ? move.artDrift : autoArtDrift(look);
  return look;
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

  const root = make("div", `cs-cutin cs-style-${look.style} cs-skin-${look.skin} cs-side-${look.side}${look.artDrift ? "" : " cs-art-still"}${look.titleFx === "slam" ? " cs-fx-slam" : ""}${look.veilTint ? " cs-veil-tint" : ""}${preview ? " cs-static" : ""}`);
  root.setAttribute("aria-hidden", "true");
  const set = (name, value) => root.style.setProperty(name, String(value));

  // The timeline: enter, hold, exit. The entrance plays from its "away" state to rest, the exit from rest to its own
  // "away" state (the entrance's, when the exit is `mirror`). Everything the keyframes need arrives as variables.
  set("--cs-ms", `${totalMs(look)}ms`);
  set("--cs-in", `${look.enterMs}ms`);
  set("--cs-out", `${look.exitMs}ms`);
  set("--cs-out-delay", `${look.enterMs + look.holdMs}ms`);
  // The shake lands with the slab, or with the title when it slams after the slab.
  set("--cs-shake-delay", `${Math.round(look.enterMs * (look.titleFx === "slam" ? 1.15 : 0.85))}ms`);
  set("--cs-flash-delay", `${Math.round(look.enterMs * 0.3)}ms`);
  set("--cs-ease-in", CUTIN_EASES[look.ease].in);
  set("--cs-ease-out", CUTIN_EASES[look.ease].out);
  const enterAway = away(look.enter, look.enterDir, look.side);
  const mirror = look.exit === "mirror";
  const exitAway = away(mirror ? look.enter : look.exit, mirror ? look.enterDir : look.exitDir, look.side);
  for (const [phase, state] of [["in", enterAway], ["out", exitAway]]) {
    set(`--cs-${phase}-t`, state.t);
    set(`--cs-${phase}-o`, state.o);
    set(`--cs-${phase}-clip`, state.clip);
    set(`--cs-${phase}-mid`, state.mid ?? REST_CLIP);
    set(`--cs-${phase}-tt`, `${state.tt} rotate(var(--cs-tilt))`);
    set(`--cs-${phase}-to`, state.to);
  }
  // A slamming title doesn't travel with the slab: its block only fades in, the title itself does the landing.
  if (look.titleFx === "slam") {
    set("--cs-in-tt", "rotate(var(--cs-tilt))");
    set("--cs-in-to", 0);
  }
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
  if (look.flash && !preview) root.append(make("div", "cs-cutin-flash"));
  return root;
}

async function show(key, move) {
  const root = await buildCutin(key, move);
  if (!root) return;
  document.body.append(root);

  const look = lookOf(move);
  const { sound } = look;
  if (sound && game.settings.get(MODULE_ID, "unionCutinSound")) {
    try {
      foundry.audio.AudioHelper.play({ src: sound, volume: game.settings.get("core", "globalInterfaceVolume"), autoplay: true, loop: false }, false);
    } catch (error) { console.warn(`${MODULE_ID} | ${error.message}`); }
  }

  await new Promise(resolve => setTimeout(resolve, totalMs(look) + 100));
  root.remove();
}
