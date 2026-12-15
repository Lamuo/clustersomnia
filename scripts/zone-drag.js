/**
 * Dragging a token across zones shows what the move costs before it is dropped.
 *
 * - on the map: a line from the token through the zones it would cross, a numbered stop in each;
 * - beside the token: a tag with the cost in movements (one per zone left, two for difficult ground), the way of moving
 *   that suffices (Move, Run, Run + Move), the zone it ends in, and warnings: free attacks on leaving, a black zone, a
 *   status that keeps it from moving, a full zone.
 *
 * Nothing is blocked here (the tag only tells), except what the zone limit already refuses at the drop. Foundry binds a
 * token's drag callbacks when the token is drawn, so the wrappers are installed at `setup`, before the scene is.
 */
import { zoneOf, linkGraph, shortestPath, regionCenter, isDifficult, freeAttacksOn } from "./zone-data.js";
import { CANT_MOVE, freeAttackers } from "./zones.js";
import { waysFor } from "./zone-fast.js";

const t = key => game.i18n.localize(`CLUSTERSOMNIA.Zones.${key}`);

const INK = 0x14100f;
const EMBER = 0xf2c46b;
const ASH = 0xcbd5e1;
const BLOOD = 0xf87171;

const NUMBER_FONT = '"Modesto Condensed", "Signika", sans-serif';
const TEXT_FONT = "Signika, sans-serif";

let layer = null;

function container() {
  if (!canvas.interface) return null;
  if (!layer || layer.destroyed) {
    layer = new PIXI.Container();
    layer.name = "clustersomnia-zone-drag";
    layer.eventMode = "none";
    // The interface layers sort by zIndex (tokens 200 ... controls 1000): the tag goes over all of them.
    layer.zIndex = 2000;
    canvas.interface.addChild(layer);
  }
  return layer;
}

function clear() {
  if (!layer || layer.destroyed) return;
  for (const child of layer.removeChildren()) child.destroy({ children: true });
}

const hex = color => `#${color.toString(16).padStart(6, "0")}`;

function text(value, { size, color, font = TEXT_FONT, weight = "normal" }) {
  const label = new PIXI.Text(value, new PIXI.TextStyle({
    fontFamily: font, fontSize: size, fontWeight: weight, fill: hex(color), stroke: hex(INK), strokeThickness: 0
  }));
  // The layer is in map coordinates, so the text is scaled by the zoom and by `screenScale`: draw its texture finer than
  // one pixel per pixel or it looks grainy.
  label.resolution = Math.min(4, Math.max(2, (window.devicePixelRatio || 1) * 2));
  label.updateText(true);
  return label;
}

/**
 * How much to scale what is drawn so it keeps its size on the screen whatever the zoom of the map (the layer is in
 * map coordinates): about one at the usual zoom, more when zoomed out, never tiny.
 */
const screenScale = () => Math.min(3, Math.max(0.75, 1 / canvas.stage.scale.x));

/** A numbered stop on the line. */
function stop(root, point, number, color, radius, k) {
  const r = radius * k;
  const disc = new PIXI.Graphics();
  disc.lineStyle(3 * k, color, 0.8);
  disc.beginFill(INK, 0.85);
  disc.drawCircle(0, 0, r);
  disc.endFill();
  disc.position.set(point.x, point.y);
  root.addChild(disc);
  const label = text(String(number), { size: r * 1.15, color, font: NUMBER_FONT, weight: "bold" });
  label.anchor.set(0.5);
  label.position.set(point.x, point.y);
  root.addChild(label);
}

/** The tag: a big number (or a mark) on the left, the name of the zone and a few short lines under it on the right, set
 * just above `at` (the top of the token's preview). `big` null draws the text alone; each of `lines` is
 * { text, warn } (warn = red).
 */
function tag(root, at, { big, title, lines = [], tone }, k) {
  const pad = 11;
  const gap = 11;
  const parts = [];
  let x = pad;

  // The measure sits on the left, centred on the height of the box. A PIXI text box has more room above the capitals than
  // below the baseline, so everything is placed by where the ink is (fractions of the font size, measured for these
  // faces): the first capital line starts `pad` from the top, the last baseline ends `pad` from the bottom.
  const INK_TOP = { name: 0.2155, line: 0.1875 };
  const BASELINE = { name: 0.8103, line: 0.8036 };
  // Where the ink of the number is centred in its text box, measured on the rendered tag (digits and the × mark differ).
  const NUMBER_CENTER = typeof big === "number" ? 0.45 : 0.475;
  const NUMBER_INK = 0.7;
  let number = null;
  if (big !== null) {
    number = text(String(big), { size: 40, color: tone, font: NUMBER_FONT, weight: "bold" });
    parts.push(number);
    x += number.width + gap;
  }
  const NAME_SIZE = 19;
  const LINE_SIZE = 15;
  const name = text(title, { size: NAME_SIZE, color: 0xf4efe6, weight: "600" });
  name.position.set(x, pad - INK_TOP.name * NAME_SIZE);
  parts.push(name);
  let cursor = name.y + name.height;
  let baseline = name.y + BASELINE.name * NAME_SIZE;
  let width = name.width;
  for (const { text: value, warn } of lines) {
    const small = text(value, { size: LINE_SIZE, color: warn ? BLOOD : ASH });
    small.position.set(x, cursor + 1);
    parts.push(small);
    cursor += small.height + 1;
    baseline = small.y + BASELINE.line * LINE_SIZE;
    width = Math.max(width, small.width);
  }

  const w = x + width + pad;
  // Equal ink margins; a number taller than the text block makes the box grow around it.
  const inkHeight = Math.max(baseline - pad, number ? NUMBER_INK * 40 : 0);
  // Descenders (g, p) hang below the baseline and are light: a little less room under the last line than over the first.
  const h = inkHeight + pad * 2 + 2;
  if (number) number.position.set(pad, h / 2 - NUMBER_CENTER * 40);
  if (inkHeight > baseline - pad) {
    // The text block is the shorter one: centre it too.
    const shift = (inkHeight - (baseline - pad)) / 2;
    for (const part of parts) if (part !== number) part.y += shift;
  }
  const back = new PIXI.Graphics();
  back.lineStyle(1.5, tone, 0.6);
  back.beginFill(INK, 0.82);
  back.drawRoundedRect(0, 0, w, h, 8);
  back.endFill();

  const group = new PIXI.Container();
  group.addChild(back, ...parts);
  group.scale.set(k);
  // Above the token, so it never covers the line or the last stop; a little to the right when there is no room above.
  group.position.set(at.x, Math.max(0, at.y - h * k - 26 * k));
  root.addChild(group);
}

/** What dragging `token` (the placeable) to where its clone stands would do, drawn on the layer. */
function preview(token, event) {
  const root = container();
  if (!root) return;
  clear();

  const doc = token.document;
  const scene = doc.parent;
  const clone = event.interactionData?.clones?.[0];
  if (!scene || !clone || !scene.regions.size) return;

  const grid = canvas.grid.size;
  const half = { x: doc.width * grid / 2, y: doc.height * grid / 2 };
  const here = { x: doc.x + half.x, y: doc.y + half.y };
  const there = { x: clone.document.x + half.x, y: clone.document.y + half.y };

  const regions = [...scene.regions];
  const startIds = regions.filter(region => region.tokens.has(doc)).map(region => region.id);
  const under = regions.filter(region => region.object?.testPoint(there, doc.elevation));
  if (!under.length) return;

  const byId = new Map(regions.map(region => [region.id, region]));
  const blocked = new Set(regions.filter(region => zoneOf(region).terrain === "blocked").map(region => region.id));
  const goals = under.filter(region => !blocked.has(region.id));
  const k = screenScale();
  const tagAt = { x: clone.document.x, y: clone.document.y };
  const actor = doc.actor;

  // A way is never through a black zone (the graph without it).
  const open = new Map();
  for (const [id, next] of linkGraph(scene)) {
    if (!blocked.has(id)) open.set(id, new Set([...next].filter(other => !blocked.has(other))));
  }

  // The zone it ends in: the end of the shortest chain, else (no chain) the first zone under it.
  const path = startIds.length && goals.length ? shortestPath(open, startIds, goals.map(region => region.id)) : null;
  const target = path ? byId.get(path.at(-1)) : (goals[0] ?? under[0]);
  const full = (() => {
    const { limit } = zoneOf(target);
    return limit && !target.tokens.has(doc) && target.tokens.size >= limit ? `${target.tokens.size}/${limit}` : null;
  })();
  const fullLines = full ? [{ text: game.i18n.format("CLUSTERSOMNIA.Zones.DragFull", { count: full }), warn: true }] : [];

  const dashed = () => {
    const line = new PIXI.Graphics();
    line.lineStyle(6 * k, BLOOD, 0.85);
    const length = Math.hypot(there.x - here.x, there.y - here.y);
    for (let at = 0; at < length; at += 34 * k) {
      const a = at / length;
      const b = Math.min(at + 18 * k, length) / length;
      line.moveTo(here.x + (there.x - here.x) * a, here.y + (there.y - here.y) * a);
      line.lineTo(here.x + (there.x - here.x) * b, here.y + (there.y - here.y) * b);
    }
    root.addChild(line);
  };

  // Not in any zone yet: nothing to count, only where it goes.
  if (!startIds.length) {
    return tag(root, tagAt, { big: null, title: game.i18n.format("CLUSTERSOMNIA.Zones.DragEnter", { zone: target.name }),
      lines: fullLines, tone: full ? BLOOD : ASH }, k);
  }

  // Already there.
  if (path && path.length === 1) {
    return tag(root, tagAt, { big: 0, title: game.i18n.format("CLUSTERSOMNIA.Zones.DragStay", { zone: target.name }),
      lines: fullLines, tone: full ? BLOOD : ASH }, k);
  }

  // Black ground: nobody goes in.
  if (!goals.length) {
    dashed();
    return tag(root, tagAt, { big: "×", title: target.name, lines: [{ text: t("DragBlockedZone"), warn: true }], tone: BLOOD }, k);
  }

  // Something keeps it from moving at all.
  const cantMove = CANT_MOVE.find(status => actor?.statuses?.has(status));
  if (cantMove) {
    const status = CONFIG.statusEffects.find(entry => entry.id === cantMove);
    dashed();
    return tag(root, tagAt, {
      big: "×", title: target.name, tone: BLOOD,
      lines: [{ text: game.i18n.format("CLUSTERSOMNIA.Zones.DragCannotMove", { status: game.i18n.localize(status?.name ?? cantMove) }), warn: true }]
    }, k);
  }

  // No chain of links joins them.
  if (!path) {
    dashed();
    return tag(root, tagAt, { big: "×", title: target.name, lines: [{ text: t("DragNoLink"), warn: true }, ...fullLines], tone: BLOOD }, k);
  }

  // A chain: the line runs from the token through the centre of each zone it crosses.
  const left = path.slice(0, -1);
  const stops = path.slice(1).map(id => regionCenter(byId.get(id))).filter(Boolean);

  // What it costs, in movements: one for each zone left, two for a zone of difficult ground.
  const harder = left.filter(id => isDifficult(zoneOf(byId.get(id))));
  const cost = left.length + harder.length;

  // Which way of moving is enough (`waysFor`: a move, running, running and moving; a Fast creature reaches one more while
  // its double is available; a slowed one can only run and move; in a fast turn of a fight, no run + move).
  const { fast, doubledLast, way: pickWay } = waysFor(doc);
  const way = pickWay(cost);

  const tooFar = !way;
  const tone = tooFar || full ? BLOOD : EMBER;

  const lines = [{ text: tooFar ? t("ModeTooFar") : t(`Mode_${way.id}`), warn: tooFar }];
  if (harder.length) lines.push({ text: t("DragDifficult"), warn: false });
  // A Fast creature's double: one zone more with a move, a run or run + move, while the last movement was not a double.
  if (fast && ((!doubledLast && ((way?.id === "move" && cost === 2) || (way?.id === "run" && cost === 3))) || (way?.id === "runMove" && cost === 4))) lines.push({ text: t("DragFast"), warn: false });
  // Free attacks: the creatures of the other side in the zones it leaves, unless it is retreating.
  if (freeAttacksOn()) {
    const watchers = freeAttackers(doc, left);
    if (watchers.length) {
      lines.push(actor?.statuses?.has("retreat")
        ? { text: t("DragRetreat"), warn: false }
        : { text: t("DragFree"), warn: true });
    }
  }
  lines.push(...fullLines);

  const line = new PIXI.Graphics();
  line.lineStyle({ width: 4 * k, color: tone, alpha: 0.55, cap: PIXI.LINE_CAP.ROUND, join: PIXI.LINE_JOIN.ROUND });
  line.moveTo(here.x, here.y);
  for (const point of stops) line.lineTo(point.x, point.y);
  line.lineTo(there.x, there.y);
  root.addChild(line);
  // Each stop shows the movements spent so far (leaving difficult ground counts two), so the last one equals the tag.
  let spent = 0;
  stops.forEach((point, i) => {
    spent += 1 + (isDifficult(zoneOf(byId.get(left[i]))) ? 1 : 0);
    stop(root, point, spent, tone, i === stops.length - 1 ? 19 : 15, k);
  });

  tag(root, tagAt, { big: cost, title: target.name, lines, tone }, k);
}

Hooks.once("setup", () => {
  const proto = (CONFIG.Token.objectClass ?? Token).prototype;
  const move = proto._onDragLeftMove;
  if (typeof move !== "function") return console.warn("clustersomnia | Token drag not found: the zone move preview is off");

  proto._onDragLeftMove = function (event) {
    const result = move.call(this, event);
    try {
      preview(this, event);
    } catch (error) {
      console.error("clustersomnia | zone move preview", error);
    }
    return result;
  };

  // However the drag ends, the tag goes.
  for (const name of ["_onDragLeftDrop", "_onDragLeftCancel", "_onDragEnd"]) {
    const original = proto[name];
    if (typeof original !== "function") continue;
    proto[name] = function (...args) {
      clear();
      return original.apply(this, args);
    };
  }
});

Hooks.on("canvasTearDown", () => {
  layer = null;
});
