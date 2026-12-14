import { regionCenter } from "./zone-data.js";

// Picking zones by clicking them on the map. `startZonePicker` draws over every zone of the scene what can be done with it
// and takes the left click while it runs:
//   ok        amber outline, a soft pulse: click to pick it
//   selected  filled amber, with the order it was picked in: click to drop it
//   blocked   dimmed grey: a click does nothing, and the tip beside the pointer says why in a few words
// The caller owns the rules: `stateOf(region)` says which of the three a zone is, and with what words. The picker only
// draws, tells which zone is under the pointer and reports clicks (`onPick(regionId)`). Everything is plain PIXI inside
// `canvas.interface` and one DOM tip: nothing is stored, and `stop()` leaves no trace.

const AMBER = 0xf2c46b;
const RED = 0xf87171;
const GREY = 0x94a3b8;
const INK = 0x0b0f17;

/** Line widths and text are drawn for the scale of the screen, so a zone's edge stays as thick when the map is zoomed. */
const screenScale = () => Math.min(3, Math.max(0.6, 1 / canvas.stage.scale.x));

/** Fills a region's shape (holes cut out) and, optionally, strokes it. */
function paint(graphics, tree, { fill, fillAlpha = 0, line, lineAlpha = 1, width = 3 }) {
  const outlines = [];
  const walk = list => {
    for (const node of list) {
      if (node.isHole) continue;
      outlines.push(node.polygon.points);
      if (fillAlpha > 0) {
        graphics.beginFill(fill, fillAlpha);
        graphics.drawPolygon(node.polygon.points);
        for (const hole of node.children) {
          graphics.beginHole();
          graphics.drawPolygon(hole.polygon.points);
          graphics.endHole();
        }
        graphics.endFill();
      }
      for (const hole of node.children) {
        outlines.push(hole.polygon.points);
        walk(hole.children);
      }
    }
  };
  walk(tree.children);
  if (line !== undefined) {
    graphics.lineStyle({ width, color: line, alpha: lineAlpha, join: PIXI.LINE_JOIN.ROUND });
    for (const points of outlines) graphics.drawPolygon(points);
  }
}

/**
 * @param {object} options
 * @param {Scene} options.scene
 * @param {number} [options.elevation]  where the pointer is tested (the user's own elevation)
 * @param {(region: RegionDocument) => {kind: "ok"|"selected"|"blocked", title: string, note?: string, order?: number, badge?: string}} options.stateOf
 * @param {(regionId: string) => void} options.onPick   a click on an "ok" or "selected" zone
 * @returns {{ redraw: () => void, stop: () => void }}
 */
export function startZonePicker({ scene, elevation = 0, stateOf, onPick }) {
  const layer = new PIXI.Container();
  layer.name = "clustersomnia-zone-picker";
  layer.eventMode = "none";
  // The interface layers sort by zIndex (tokens 200 ... controls 1000, the move preview 2000): above all of them.
  layer.zIndex = 2100;
  canvas.interface.addChild(layer);

  const tip = document.createElement("div");
  tip.className = "cs-zone-tip";
  tip.hidden = true;
  document.body.append(tip);

  const view = canvas.app.view;
  const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  let hovered = null;
  let pulsing = [];
  let pointer = { x: 0, y: 0 };
  let stopped = false;

  const regionsOf = () => scene.regions.filter(region => region.object?.polygonTree);

  /** The zone under a screen point; where several overlap, the smallest, which is the most specific. */
  const regionAt = event => {
    const point = canvas.canvasCoordinatesFromClient({ x: event.clientX, y: event.clientY });
    let best = null;
    let bestArea = Infinity;
    for (const region of regionsOf()) {
      if (!region.object.testPoint(point, elevation)) continue;
      const bounds = region.object.bounds;
      const area = bounds.width * bounds.height;
      if (area < bestArea) { best = region; bestArea = area; }
    }
    return best;
  };

  function redraw() {
    if (stopped) return;
    for (const child of layer.removeChildren()) child.destroy({ children: true });
    pulsing = [];
    const k = screenScale();
    for (const region of regionsOf()) {
      const state = stateOf(region);
      const over = hovered?.id === region.id;
      const graphics = new PIXI.Graphics();
      graphics.eventMode = "none";
      const tree = region.object.polygonTree;
      if (state.kind === "ok") {
        paint(graphics, tree, { fill: AMBER, fillAlpha: over ? 0.34 : 0.16, line: AMBER, lineAlpha: 0.95, width: (over ? 5 : 3) * k });
        pulsing.push(graphics);
      } else if (state.kind === "selected") {
        paint(graphics, tree, { fill: AMBER, fillAlpha: over ? 0.5 : 0.42, line: 0xfff3c9, lineAlpha: 1, width: 4.5 * k });
      } else {
        // Pushed back: a dark veil, and a red edge only while the pointer is on it.
        paint(graphics, tree, { fill: INK, fillAlpha: 0.38, line: over ? RED : GREY, lineAlpha: over ? 0.95 : 0.32, width: (over ? 4 : 2) * k });
      }
      layer.addChild(graphics);

      if (state.kind === "selected" && (state.badge || state.order)) {
        const center = regionCenter(region);
        if (center) {
          const badge = new PIXI.Container();
          const disc = new PIXI.Graphics();
          disc.beginFill(AMBER).lineStyle({ width: 2 * k, color: INK }).drawCircle(0, 0, 17 * k).endFill();
          const label = new PIXI.Text(String(state.badge ?? state.order), { fontFamily: "Signika, sans-serif", fontSize: 22 * k, fontWeight: "700", fill: INK });
          label.anchor.set(0.5);
          badge.addChild(disc, label);
          badge.position.set(center.x, center.y);
          layer.addChild(badge);
        }
      }
    }
  }

  function showTip() {
    if (!hovered) { tip.hidden = true; return; }
    const state = stateOf(hovered);
    tip.className = `cs-zone-tip ${state.kind}`;
    tip.replaceChildren();
    const title = document.createElement("b");
    title.textContent = state.title;
    tip.append(title);
    if (state.note) {
      const note = document.createElement("span");
      note.textContent = state.note;
      tip.append(note);
    }
    tip.hidden = false;
    // Beside the pointer, kept inside the window.
    const width = tip.offsetWidth;
    const height = tip.offsetHeight;
    tip.style.left = `${Math.min(pointer.x + 16, window.innerWidth - width - 8)}px`;
    tip.style.top = `${Math.min(pointer.y + 18, window.innerHeight - height - 8)}px`;
  }

  const onMove = event => {
    pointer = { x: event.clientX, y: event.clientY };
    const region = regionAt(event);
    if (region?.id !== hovered?.id) {
      hovered = region;
      redraw();
    }
    view.style.cursor = !hovered ? "" : stateOf(hovered).kind === "blocked" ? "not-allowed" : "pointer";
    showTip();
  };

  // While picking, the left click belongs to the picker: it must not select, move or deselect a token under it.
  const onDown = event => {
    if (event.button !== 0) return;
    event.stopImmediatePropagation();
    event.preventDefault();
    const region = regionAt(event);
    if (!region) return;
    const state = stateOf(region);
    if (state.kind !== "blocked") onPick(region.id);
  };
  const eat = event => { if (event.button === 0) event.stopImmediatePropagation(); };
  const onLeave = () => { hovered = null; tip.hidden = true; view.style.cursor = ""; redraw(); };

  const pulse = () => {
    if (calm) return;
    const wave = 0.72 + 0.28 * Math.sin(performance.now() / 380);
    for (const graphics of pulsing) graphics.alpha = wave;
  };

  view.addEventListener("pointermove", onMove);
  view.addEventListener("pointerleave", onLeave);
  view.addEventListener("pointerdown", onDown, true);
  view.addEventListener("pointerup", eat, true);
  view.addEventListener("click", eat, true);
  canvas.app.ticker.add(pulse);
  const panHook = Hooks.on("canvasPan", () => redraw());
  const tearHook = Hooks.once("canvasTearDown", () => stop());
  redraw();

  function stop() {
    if (stopped) return;
    stopped = true;
    view.removeEventListener("pointermove", onMove);
    view.removeEventListener("pointerleave", onLeave);
    view.removeEventListener("pointerdown", onDown, true);
    view.removeEventListener("pointerup", eat, true);
    view.removeEventListener("click", eat, true);
    view.style.cursor = "";
    canvas.app?.ticker?.remove(pulse);
    Hooks.off("canvasPan", panHook);
    Hooks.off("canvasTearDown", tearHook);
    tip.remove();
    if (!layer.destroyed) layer.destroy({ children: true });
  }

  return {
    redraw() { redraw(); if (hovered) showTip(); },
    stop
  };
}
