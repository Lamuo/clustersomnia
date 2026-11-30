import { shortName } from "./union-meter.js";

const MODULE_ID = "clustersomnia";
const SOCKET_CHANNEL = "module.clustersomnia";

/** Total length of the animation. Keep it in step with the keyframes in union-meter.css (`cs-*`). */
const DURATION_MS = 3600;

/**
 * Union move cut-in: when a pair uses its move, everyone gets a full-screen "ultimate" splash for a moment, like the
 * gacha games do. The art belongs to the pair: `unionMoves[pairKey].art` (picked in UnionMovesApp, world setting), so
 * the socket message carries only the pair key and each client reads the art and the names itself (nothing a client
 * sends is ever used as a path). A move without art plays nothing. One-shot animation of `transform` / `opacity` only.
 */
/**
 * Cut-in styles. A style is a name here (label, icon for the picker, default colours) plus a CSS block keyed by the
 * class `.cs-style-<id>` on the root (union-meter.css): what the art looks like and where it sits. To add one, add an
 * entry here and its CSS block; the cell's style button cycles through all of them. See art/union/README.md.
 *  - sketch: a drawing on white; the slab's colours show through the white (multiply), clipped to the slab.
 *  - color:  finished art, shown as it is, free to spill out of the slab.
 */
export const CUTIN_STYLES = {
  sketch: { label: "Schizzo", icon: "fa-pen", colors: ["#2de0c4", "#6a2cff"] },
  color: { label: "Colori", icon: "fa-palette", colors: ["#2de0c4", "#6a2cff"] }
};

/**
 * The name of a union move as it is now. The setting keeps the name the item had when it was assigned, which goes stale
 * when the item is renamed (a hidden "???" that is later given its real name), so the item itself is asked first.
 */
export function currentMoveName(move) {
  let name = null;
  try { name = move?.uuid ? fromUuidSync(move.uuid)?.name : null; } catch { /* a pack not indexed yet */ }
  return name || move?.name || "";
}

/** The style of a move: the one chosen for its pair, else by file type (a jpg is taken for a sketch on white). */
export function styleOf(move) {
  if (CUTIN_STYLES[move?.style]) return move.style;
  return /\.jpe?g(\?|$)/i.test(move?.art ?? "") ? "sketch" : "color";
}

const COLOR = /^#[0-9a-f]{3,8}$/i;

Hooks.once("init", () => {
  game.settings.register(MODULE_ID, "unionCutin", {
    name: "Mossa unione: animazione a schermo",
    hint: "Mostra l'art a tutto schermo quando una coppia usa la sua mossa unione.",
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

async function show(key, move) {
  // The art is loaded before the clock starts, so a slow file doesn't eat the animation.
  const art = new Image();
  art.src = move.art;
  try { await art.decode(); } catch { return; }

  // "Title - 3 PU - Alsa/Diane" (the naming of union moves): the title stands alone, the cost goes on its own.
  const label = currentMoveName(move);
  const match = label.trim().match(/^(.+?)\s+-\s+(\d+\s*PU)\s+-\s+.+$/i);
  const title = match?.[1] ?? label;
  const cost = match?.[2] ?? "";
  const pair = key.split("|").map(id => game.actors.get(id)).filter(Boolean).map(shortName).join(" × ");

  const make = (tag, className, text) => {
    const el = document.createElement(tag);
    el.className = className;
    if (text) el.textContent = text;
    return el;
  };

  const styleId = styleOf(move);
  art.className = "cs-cutin-art";
  art.alt = "";

  // A sketch lives inside the clipped slab (so its white takes the slab's colour and is cut with it); finished art
  // sits beside the slab, unclipped.
  const bg = make("div", "cs-cutin-slab-bg");
  const slab = make("div", "cs-cutin-slab");
  if (styleId === "sketch") bg.append(art);
  else slab.append(art);
  slab.prepend(bg);

  const text = make("div", "cs-cutin-text");
  const meta = make("div", "cs-cutin-meta");
  if (pair) meta.append(make("span", "cs-cutin-pair", pair));
  if (cost) meta.append(make("span", "cs-cutin-cost", cost));
  text.append(meta, make("strong", "cs-cutin-title", title));

  const root = make("div", `cs-cutin cs-style-${styleId}`);
  root.setAttribute("aria-hidden", "true");
  root.style.setProperty("--cs-ms", `${DURATION_MS}ms`);
  // Colours: the pair's own `colors` [a, b] if valid, else the style's.
  const own = Array.isArray(move.colors) && move.colors.length === 2 && move.colors.every(c => COLOR.test(c));
  const [colorA, colorB] = own ? move.colors : CUTIN_STYLES[styleId].colors;
  root.style.setProperty("--cs-a", colorA);
  root.style.setProperty("--cs-b", colorB);
  root.append(make("div", "cs-cutin-veil"), slab, text);
  document.body.append(root);

  await new Promise(resolve => setTimeout(resolve, DURATION_MS + 100));
  root.remove();
}
