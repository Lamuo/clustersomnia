/**
 * Draws the pictures and animations the GM gave to zones and auras.
 *
 * A zone can have a picture under the tokens (`look.bg`) and an animation over them (`look.fx`); every aura the zone
 * carries can add its own pair, drawn after the zone's (so an aura's picture lies over the zone's). Everything is cut to
 * the zone's shape, so a rectangle, a circle or a shape with holes all work. Over the picture (and still under the
 * tokens) every zone gets its colour and its border (`paint`).
 *
 * The layers are children of `canvas.primary`, the group that holds the tokens, because only there can something sit
 * *between* the ground and the tokens: the picture goes at sort layer 400 (above the scene, below tiles and tokens),
 * the colour and border at 450, the animation at 800 (above the tokens), and the lighting and fog still cover both.
 *
 * The drawing is rebuilt per region, and only when what it shows changed (its shape, its look, the looks of its auras):
 * a token moving does not restart anyone's animation.
 */
import { MODULE_ID, LIBRARY_SETTING, zoneOf, libraryOf, zoneColors } from "./zone-data.js";
import { mediaTexture, releaseMedia } from "./zone-media.js";

// Under the tokens: the picture (400) and, over it, the colour and the border of the zone (450); over them: the animation.
const SORT_LAYERS = { bg: 400, frame: 450, fx: 800 };
const KINDS = Object.keys(SORT_LAYERS);

let layers = null;
let timer = null;
let chain = Promise.resolve();
const nodes = new Map(); // regionId -> { sig, bg, fx }
const stamps = new Map(); // regionId -> number, so a slow build that was overtaken is thrown away

function ensureLayers() {
  const group = canvas.primary;
  if (!group) return null;
  if (layers && KINDS.every(kind => layers[kind].parent === group && !layers[kind].destroyed)) return layers;
  layers = {};
  for (const [kind, sortLayer] of Object.entries(SORT_LAYERS)) {
    const container = new PIXI.Container();
    container.name = `clustersomnia-zone-${kind}`;
    container.eventMode = "none";
    // What `PrimaryCanvasGroup` sorts its children by.
    Object.assign(container, { elevation: 0, sortLayer, sort: 0, zIndex: 0 });
    group.addChild(container);
    layers[kind] = container;
  }
  group.sortDirty = true;
  return layers;
}

/** The zone's shape as flat point lists, holes included: used to tell when the shape changed. */
function outline(tree) {
  const out = [];
  const walk = list => {
    for (const node of list) {
      out.push([node.isHole ? "h" : "p", ...node.polygon.points]);
      walk(node.children);
    }
  };
  walk(tree.children);
  return out;
}

/** A mask in the zone's shape (holes cut out). */
function maskOf(tree) {
  const graphics = new PIXI.Graphics();
  const fill = list => {
    for (const node of list) {
      if (node.isHole) continue; // drawn by the polygon that contains it
      graphics.beginFill(0xffffff);
      graphics.drawPolygon(node.polygon.points);
      for (const hole of node.children) {
        graphics.beginHole();
        graphics.drawPolygon(hole.polygon.points);
        graphics.endHole();
      }
      graphics.endFill();
      for (const hole of node.children) fill(hole.children);
    }
  };
  fill(tree.children);
  return graphics;
}

/** A sprite covering the zone's box with a file, or null if the file cannot be loaded. */
async function spriteOf(layer, bounds, blend = "normal") {
  if (!layer.src) return null;
  const media = await mediaTexture(layer.src);
  if (!media?.texture?.valid) return null;
  const { texture } = media;
  const sprite = new PIXI.Sprite(texture);
  sprite.anchor.set(0.5);
  sprite.alpha = layer.alpha;
  if (blend === "add") sprite.blendMode = PIXI.BLEND_MODES.ADD;
  // "Cover": the file fills the box and is cropped by the mask, never stretched out of proportion.
  sprite.scale.set(Math.max(bounds.width / texture.width, bounds.height / texture.height));
  sprite.position.set(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  return sprite;
}

/** The colour inside the zone and its border, in the zone's shape (a hole stays a hole). */
function frameOf(tree, zone, colors) {
  const graphics = new PIXI.Graphics();
  graphics.eventMode = "none";
  const outlines = [];

  const fill = list => {
    for (const node of list) {
      if (node.isHole) continue;
      outlines.push(node.polygon.points);
      if (colors.alpha > 0) {
        graphics.beginFill(colors.fill, colors.alpha);
        graphics.drawPolygon(node.polygon.points);
        for (const hole of node.children) {
          graphics.beginHole();
          graphics.drawPolygon(hole.polygon.points);
          graphics.endHole();
          outlines.push(hole.polygon.points);
        }
        graphics.endFill();
      } else {
        for (const hole of node.children) outlines.push(hole.polygon.points);
      }
      for (const hole of node.children) fill(hole.children);
    }
  };
  fill(tree.children);

  if (zone.paint.line) {
    graphics.lineStyle({ width: zone.paint.width, color: colors.line, alpha: 0.9, join: PIXI.LINE_JOIN.ROUND });
    for (const points of outlines) graphics.drawPolygon(points);
  }
  return graphics;
}

async function buildRegion(region, zone, looks) {
  const object = region.object;
  const tree = object.polygonTree;
  const bounds = object.bounds;
  const built = {};

  if (zone.paint.line || (zoneColors(region, zone).alpha > 0)) {
    built.frame = frameOf(tree, zone, zoneColors(region, zone));
  }

  for (const kind of ["bg", "fx"]) {
    const container = new PIXI.Container();
    container.eventMode = "none";
    let any = false;
    for (const look of looks) {
      const sprite = await spriteOf(look[kind], bounds, kind === "fx" ? look.fx.blend : "normal");
      if (!sprite) continue;
      container.addChild(sprite);
      any = true;
    }
    if (!any) {
      container.destroy({ children: true });
      continue;
    }
    const mask = maskOf(tree);
    container.addChild(mask);
    container.mask = mask;
    built[kind] = container;
  }
  return built;
}

function dropNode(id) {
  const node = nodes.get(id);
  if (!node) return;
  for (const kind of KINDS) node[kind]?.destroy({ children: true });
  nodes.delete(id);
}

async function sync() {
  const scene = canvas.scene;
  const root = ensureLayers();
  if (!scene || !root || !canvas.regions?.placeables) return;

  const library = new Map(libraryOf().map(preset => [preset.id, preset]));
  const seen = new Set();

  for (const region of scene.regions) {
    const object = region.object;
    if (!object?.bounds || !object.polygonTree) continue;
    // A zone only the GM can see on the map stays that way.
    if (region.visibility === CONST.REGION_VISIBILITY.GAMEMASTER && !game.user.isGM) continue;

    const zone = zoneOf(region);
    const looks = [zone.look, ...zone.auras.map(id => library.get(id)?.look).filter(Boolean)];
    seen.add(region.id);

    // Everything that changes the drawing, so nothing else redraws it.
    const sig = JSON.stringify([outline(object.polygonTree), looks, zone.paint, zone.terrain, String(region.color)]);
    if (nodes.get(region.id)?.sig === sig) continue;

    const stamp = (stamps.get(region.id) ?? 0) + 1;
    stamps.set(region.id, stamp);
    const built = await buildRegion(region, zone, looks);
    // Overtaken by a newer change, or the scene is gone: throw it away.
    if (stamps.get(region.id) !== stamp || !layers || KINDS.some(kind => layers[kind].destroyed)) {
      for (const container of Object.values(built)) container.destroy({ children: true });
      continue;
    }
    dropNode(region.id);
    for (const kind of KINDS) if (built[kind]) layers[kind].addChild(built[kind]);
    nodes.set(region.id, { sig, ...built });
  }

  for (const id of [...nodes.keys()]) {
    if (seen.has(id)) continue;
    stamps.set(id, (stamps.get(id) ?? 0) + 1);
    dropNode(id);
  }
}

function schedule() {
  clearTimeout(timer);
  timer = setTimeout(() => {
    chain = chain.then(sync).catch(error => console.error("clustersomnia | zone looks", error));
  }, 80);
}

for (const name of ["canvasReady", "createRegion", "updateRegion", "deleteRegion", "refreshRegion"]) {
  Hooks.on(name, schedule);
}

// The library holds the auras' looks. The first save creates the setting, so "create" counts too.
for (const name of ["createSetting", "updateSetting", "deleteSetting"]) {
  Hooks.on(name, setting => {
    if (setting.key === `${MODULE_ID}.${LIBRARY_SETTING}`) schedule();
  });
}

Hooks.on("canvasTearDown", () => {
  clearTimeout(timer);
  releaseMedia();
  nodes.clear();
  stamps.clear();
  layers = null;
});
