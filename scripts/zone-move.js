/**
 * Move zones on the map, like tokens.
 *
 * With the Regions layer open and the default Select tool, grab a zone and drag it. Only the Region's shapes change; its
 * id, name and flags stay, so the zone settings and every link to it come along. Tokens do not follow (membership is
 * recomputed by Foundry and the zone rules reconcile on their own). A click selects (Shift adds to the selection);
 * dragging a selected zone moves the whole selection together, keeping the distances between them. Shift while dragging
 * snaps the move to half a grid square; Escape cancels. The drawing tools are left alone.
 */
const MIN_PIXELS = 4;

const active = () => game.user.isGM && canvas.regions?.active && game.activeTool === "select";

/** A scene point from the pointer event (`canvas.mousePosition` is not reliable for synthetic or fast input). */
function scenePoint(event) {
  const view = document.getElementById("board").getBoundingClientRect();
  return canvas.stage.worldTransform.applyInverse({ x: event.clientX - view.left, y: event.clientY - view.top });
}

/** The zone under a point, the smallest one when several overlap. */
function zoneAt(point) {
  let best = null;
  let bestArea = Infinity;
  for (const object of canvas.regions.placeables) {
    if (!object.testPoint(point, 0)) continue;
    const b = object.bounds;
    const area = b.width * b.height;
    if (area < bestArea) { best = object; bestArea = area; }
  }
  return best;
}

/** A shape of a Region moved by (dx, dy), as plain data. */
function shifted(shape, dx, dy) {
  const data = foundry.utils.deepClone(shape);
  if (data.type === "polygon") data.points = data.points.map((value, index) => value + (index % 2 ? dy : dx));
  else {
    data.x += dx;
    data.y += dy;
  }
  return data;
}

/* -------------------------------------------- */
/*  Preview                                      */
/* -------------------------------------------- */

let ghost = null;

function drawGhost(objects, dx, dy) {
  if (!ghost || ghost.destroyed) {
    ghost = new PIXI.Graphics();
    ghost.eventMode = "none";
    canvas.interface.addChild(ghost);
  }
  ghost.clear();
  ghost.lineStyle(4, 0xfacc15, 0.95);
  ghost.beginFill(0xfacc15, 0.12);
  for (const object of objects) {
    for (const raw of object.document.shapes) {
      const s = shifted(raw.toObject(), dx, dy);
      if (s.type === "rectangle") ghost.drawRect(s.x, s.y, s.width, s.height);
      else if (s.type === "circle") ghost.drawCircle(s.x, s.y, s.radius);
      else if (s.type === "ellipse") ghost.drawEllipse(s.x, s.y, s.radiusX, s.radiusY);
      else if (s.type === "polygon") ghost.drawPolygon(s.points);
    }
  }
  ghost.endFill();
}

function clearGhost() {
  ghost?.destroy();
  ghost = null;
}

/* -------------------------------------------- */
/*  Dragging                                     */
/* -------------------------------------------- */

let drag = null;

function offsetOf(event) {
  const now = scenePoint(event);
  let dx = now.x - drag.start.x;
  let dy = now.y - drag.start.y;
  if (event.shiftKey) {
    const step = canvas.grid.size / 2;
    dx = Math.round(dx / step) * step;
    dy = Math.round(dy / step) * step;
  }
  return { dx, dy };
}

function onMove(event) {
  if (!drag) return;
  if (!drag.moved && Math.hypot(event.clientX - drag.clientX, event.clientY - drag.clientY) < MIN_PIXELS) return;
  drag.moved = true;
  const { dx, dy } = offsetOf(event);
  drag.offset = { dx, dy };
  drawGhost(drag.objects, dx, dy);
}

function stop() {
  window.removeEventListener("pointermove", onMove, true);
  window.removeEventListener("pointerup", onUp, true);
  window.removeEventListener("keydown", onKey, true);
  document.getElementById("board").style.cursor = "";
  clearGhost();
  drag = null;
}

async function onUp(event) {
  const state = drag;
  if (!state) return;
  const offset = state.moved ? offsetOf(event) : null;
  stop();
  if (!offset || (!offset.dx && !offset.dy)) return;
  const updates = state.objects.map(object => ({
    _id: object.document.id,
    shapes: object.document.shapes.map(shape => shifted(shape.toObject(), offset.dx, offset.dy))
  }));
  await canvas.scene.updateEmbeddedDocuments("Region", updates);
}

function onKey(event) {
  if (event.key !== "Escape") return;
  event.preventDefault();
  event.stopPropagation();
  stop();
}

function wire() {
  const board = document.getElementById("board");
  if (!board || board._csMoveWired) return;
  board._csMoveWired = true;
  // Capture phase on the canvas itself: runs before Foundry's own handlers, which never see this click.
  board.addEventListener("pointerdown", event => {
    if (event.button !== 0 || !active()) return;
    const hit = zoneAt(scenePoint(event));
    if (!hit) return;
    event.stopImmediatePropagation();
    event.preventDefault();
    if (!hit.controlled) hit.control({ releaseOthers: !event.shiftKey });
    else if (event.shiftKey && !drag) { hit.release(); return; }

    const objects = canvas.regions.controlled.filter(object => !object.document.locked);
    if (!objects.length) return;
    drag = { objects, start: scenePoint(event), clientX: event.clientX, clientY: event.clientY, moved: false };
    board.style.cursor = "grabbing";
    window.addEventListener("pointermove", onMove, true);
    window.addEventListener("pointerup", onUp, true);
    window.addEventListener("keydown", onKey, true);
  }, true);
}

Hooks.on("canvasReady", wire);
Hooks.on("canvasTearDown", stop);
