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
  return new PIXI.Text(value, new PIXI.TextStyle({
    fontFamily: font, fontSize: size, fontWeight: weight, fill: hex(color), stroke: hex(INK), strokeThickness: 0
  }));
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
  disc.lineStyle(5 * k, color, 1);
  disc.beginFill(INK, 0.95);
  disc.drawCircle(0, 0, r);
  disc.endFill();
  disc.position.set(point.x, point.y);
  root.addChild(disc);
  const label = text(String(number), { size: r * 1.15, color, font: NUMBER_FONT, weight: "bold" });
  label.anchor.set(0.5);
  label.position.set(point.x, point.y);
  root.addChild(label);
}

/**
 * The tag: a big number (or a mark) on the left, the name of the zone and a few short lines under it on the right, set
 * just above `at` (the top of the token's preview). `big` null draws the text alone; each of `lines` is
 * { text, warn } (warn = red).
 */
function tag(root, at, { big, title, lines = [], tone }, k) {
  const pad = 14;
  const gap = 12;
  const parts = [];
  let x = pad;
  let height = 0;

  if (big !== null) {
    const number = text(String(big), { size: 58, color: tone, font: NUMBER_FONT, weight: "bold" });
    number.position.set(x, pad - 8);
    parts.push(number);
    x += number.width + gap;
    height = Math.max(height, number.height - 8);
  }
  const name = text(title, { size: 22, color: 0xf4efe6, weight: "600" });
  name.position.set(x, pad);
  parts.push(name);
  let columnHeight = name.height;
  let width = name.width;
  for (const { text: value, warn } of lines) {
    const small = text(value, { size: 17, color: warn ? BLOOD : ASH });
    small.position.set(x, pad + columnHeight + 1);
    parts.push(small);
    columnHeight += small.height + 1;
    width = Math.max(width, small.width);
  }
  height = Math.max(height, columnHeight);

  const w = x + width + pad;
  const h = height + pad * 2;
  const back = new PIXI.Graphics();
  back.lineStyle(3, tone, 0.95);
  back.beginFill(INK, 0.93);
  back.drawRoundedRect(0, 0, w, h, 10);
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

  // Which way of moving is enough: a move (two zones if Fast), running (two), running and moving (three); slowed
  // creatures can only leave a zone by running and moving.
  const fast = Number(actor?.system?.characteristics?.speed) >= 14;
  const ways = [{ id: "move", reach: fast ? 2 : 1 }, { id: "run", reach: 2 }, { id: "runMove", reach: 3 }]
    .filter(way => !actor?.statuses?.has("slowed") || way.id === "runMove");
  const way = ways.find(entry => entry.reach >= cost);

  const tooFar = !way;
  const tone = tooFar || full ? BLOOD : EMBER;

  const lines = [{ text: tooFar ? t("ModeTooFar") : t(`Mode_${way.id}`), warn: tooFar }];
  if (harder.length) lines.push({ text: t("DragDifficult"), warn: false });
  if (fast && way?.id === "move" && cost === 2) lines.push({ text: t("DragFast"), warn: false });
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
  line.lineStyle({ width: 8 * k, color: tone, alpha: 0.95, cap: PIXI.LINE_CAP.ROUND, join: PIXI.LINE_JOIN.ROUND });
  line.moveTo(here.x, here.y);
  for (const point of stops) line.lineTo(point.x, point.y);
  line.lineTo(there.x, there.y);
  root.addChild(line);
  stops.forEach((point, i) => stop(root, point, i + 1, tone, i === stops.length - 1 ? 28 : 22, k));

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
