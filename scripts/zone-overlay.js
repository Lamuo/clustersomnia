/**
 * What the table sees of the zones' settings, and the one rule that stops a move:
 *
 * - links: a dashed line between the centres of two linked zones ("one can pass here");
 * - limit: "n/limit" in the corner of a zone that has one (red when full);
 * - the limit itself: a player's token cannot be moved into a full zone (`preUpdateToken`); the GM can, with a warning.
 *
 * The drawing is a plain PIXI container in `canvas.interface`, rebuilt after every change that could alter it.
 */
import { zoneOf, linkedPairs, regionCenter } from "./zone-data.js";

const t = key => game.i18n.localize(`CLUSTERSOMNIA.Zones.${key}`);

let layer = null;
let timer = null;

function container() {
  if (!canvas.interface) return null;
  if (!layer || layer.destroyed) {
    layer = new PIXI.Container();
    layer.name = "clustersomnia-zones";
    layer.eventMode = "none";
    canvas.interface.addChild(layer);
  }
  return layer;
}

function dashed(g, a, b, dash = 26, gap = 18) {
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  if (!length) return;
  const ux = (b.x - a.x) / length;
  const uy = (b.y - a.y) / length;
  for (let at = 0; at < length; at += dash + gap) {
    const end = Math.min(at + dash, length);
    g.moveTo(a.x + ux * at, a.y + uy * at);
    g.lineTo(a.x + ux * end, a.y + uy * end);
  }
}

function draw() {
  const scene = canvas.scene;
  const root = container();
  if (!scene || !root) return;
  for (const child of root.removeChildren()) child.destroy({ children: true });

  const links = new PIXI.Graphics();
  for (const [a, b] of linkedPairs(scene)) {
    const from = regionCenter(a);
    const to = regionCenter(b);
    if (!from || !to) continue;
    links.lineStyle(6, 0xffffff, 0.6);
    dashed(links, from, to);
    links.lineStyle(0);
    links.beginFill(0xffffff, 0.75);
    links.drawCircle(from.x, from.y, 11);
    links.drawCircle(to.x, to.y, 11);
    links.endFill();
  }
  root.addChild(links);

  for (const region of scene.regions) {
    const { limit } = zoneOf(region);
    const bounds = region.object?.bounds;
    if (!limit || !bounds) continue;
    const count = region.tokens.size;
    const label = new PIXI.Text(`${count}/${limit}`, new PIXI.TextStyle({
      fontFamily: "Signika, sans-serif", fontSize: 30, fontWeight: "bold",
      fill: count >= limit ? "#fca5a5" : "#ffffff", stroke: "#000000", strokeThickness: 5
    }));
    label.position.set(bounds.x + 12, bounds.y + 8);
    root.addChild(label);
  }
}

function redraw() {
  clearTimeout(timer);
  timer = setTimeout(draw, 50);
}

for (const name of [
  "canvasReady", "createRegion", "updateRegion", "deleteRegion",
  "createToken", "updateToken", "deleteToken"
]) Hooks.on(name, redraw);

Hooks.on("canvasTearDown", () => {
  clearTimeout(timer);
  layer = null;
});

/* -------------------------------------------- */
/*  The limit                                    */
/* -------------------------------------------- */

// Runs on the client that moves the token, so the player who is refused is the one who sees why. Only the end of the
// move is checked, against who is in the zone now: two tokens dragged together into the last place both get through.
Hooks.on("preUpdateToken", (token, change) => {
  if (!("x" in change || "y" in change || "elevation" in change)) return;
  const scene = token.parent;
  if (!scene || scene !== canvas.scene) return;

  const grid = canvas.grid.size;
  const point = {
    x: (change.x ?? token.x) + token.width * grid / 2,
    y: (change.y ?? token.y) + token.height * grid / 2
  };
  const elevation = change.elevation ?? token.elevation;

  for (const region of scene.regions) {
    const { limit } = zoneOf(region);
    if (!limit || region.tokens.has(token) || region.tokens.size < limit) continue;
    if (!region.object?.testPoint(point, elevation)) continue;

    const message = game.i18n.format("CLUSTERSOMNIA.Zones.Full", { zone: region.name, limit });
    if (game.user.isGM) {
      ui.notifications.warn(`${message} ${t("GmOverride")}`);
      continue;
    }
    ui.notifications.warn(message);
    return false;
  }
});
