/**
 * Zone summary: what a zone does, in plain sentences.
 *
 * One card (`zoneCardHtml`) drawn as a tooltip on the map: rest the mouse on a zone (no token under it) and its card
 * appears beside the pointer.
 *
 * The data comes only from the zone's own settings (`zoneOf`), the aura library and the tokens standing in it, so
 * nothing here is stored. The zone's colour is the card's one accent: a thick edge, so the zone is told at a glance.
 */
import {
  MODULE_ID, zoneOf, zoneColors, terrainDef, libraryOf, describeEffect, linkGraph
} from "./zone-data.js";
import { sideOfToken } from "./zones.js";

const esc = Handlebars.Utils.escapeExpression;
const L = key => game.i18n.localize(`CLUSTERSOMNIA.ZoneCard.${key}`);
const Z = key => game.i18n.localize(`CLUSTERSOMNIA.Zones.${key}`);

const TERRAIN_ICON = {
  unfavorable: "fa-arrow-down", favorable: "fa-arrow-up", water: "fa-water",
  height: "fa-mountain", crouch: "fa-down-long", blocked: "fa-ban"
};

const hex = n => `#${Number(n).toString(16).padStart(6, "0")}`;

/* -------------------------------------------- */
/*  The data                                     */
/* -------------------------------------------- */

/** Everything the card says about a region: { id, name, color, count, limit, rows, auras, links, inside }. */
export function zoneInfo(region, { gm = false } = {}) {
  const zone = zoneOf(region);
  const scene = region.parent;
  const rows = [];

  if (zone.terrain) {
    const def = terrainDef(zone.terrain);
    rows.push({
      icon: TERRAIN_ICON[zone.terrain] ?? "fa-layer-group",
      tone: def?.boons > 0 ? "up" : def?.boons < 0 ? "down" : "",
      title: `${Z("Terrain")}: ${Z(`Terrain_${zone.terrain}`).toLowerCase()}`,
      text: L(`Terrain_${zone.terrain}`)
    });
  }
  if (zone.difficult && zone.terrain !== "water") {
    rows.push({ icon: "fa-shoe-prints", tone: "down", title: L("Difficult"), text: L("DifficultText") });
  }
  if (zone.obscure > 0) {
    rows.push({
      icon: "fa-eye-slash", tone: "down",
      title: `${Z("Obscure")}: ${Z(`Obscure_${zone.obscure}`).toLowerCase()}`,
      text: L(`Obscure_${zone.obscure}`)
    });
  }

  const library = new Map(libraryOf().map(preset => [preset.id, preset]));
  const auras = zone.auras.map(id => library.get(id)).filter(Boolean).map(aura => ({
    name: aura.name, img: aura.img, who: aura.who,
    effects: aura.effects.map(describeEffect)
  }));

  const graph = linkGraph(scene);
  const links = [...(graph.get(region.id) ?? [])].map(id => scene.regions.get(id)?.name).filter(Boolean);

  const inside = { ally: [], enemy: [] };
  for (const token of region.tokens) {
    if (token.hidden && !game.user.isGM) continue;
    const side = sideOfToken(token) === "enemy" ? "enemy" : "ally";
    const system = token.actor?.system?.characteristics?.health;
    const max = Number(system?.max);
    const hp = gm && Number.isFinite(max) && max > 0 ? `${Math.max(0, max - Number(system.value || 0))}/${max}` : "";
    inside[side].push({ name: token.name, hp });
  }

  return {
    id: region.id,
    name: region.name,
    color: hex(zoneColors(region, zone).line),
    count: region.tokens.size,
    limit: zone.limit,
    rows, auras, links, inside
  };
}

/* -------------------------------------------- */
/*  The card                                     */
/* -------------------------------------------- */

const WHO = { all: "WhoAll", ally: "WhoAlly", enemy: "WhoEnemy" };

/** The card's inner markup; `head: false` leaves out the name line (the panel's summary already has it). */
export function zoneCardHtml(info, { head: withHead = true } = {}) {
  const full = info.limit && info.count >= info.limit;
  const head = !withHead ? "" : `<header class="zc-head">
      <span class="zc-name">${esc(info.name)}</span>
      ${info.limit ? `<span class="zc-seats${full ? " full" : ""}" title="${esc(Z("Limit"))}">${info.count}/${info.limit}</span>` : ""}
    </header>`;

  const rows = info.rows.map(row => `<li class="zc-row ${row.tone}">
      <i class="fa-solid ${row.icon}"></i>
      <span><b>${esc(row.title)}</b> ${esc(row.text)}</span></li>`).join("");

  const auras = info.auras.map(aura => `<li class="zc-aura">
      <img src="${esc(aura.img)}" alt="" width="20" height="20">
      <span><b>${esc(aura.name)}</b>${aura.who !== "all" ? ` <em>${esc(L(WHO[aura.who]))}</em>` : ""}
        <span class="zc-fx">${aura.effects.map(fx => `<span class="zc-chip ${fx.tone}"><b>${esc(fx.value)}</b> ${esc(fx.label)}</span>`).join("")}</span>
      </span></li>`).join("");

  const empty = !rows && !auras ? `<p class="zc-none">${esc(L("Nothing"))}</p>` : "";

  const links = info.links.length
    ? `<p class="zc-links"><i class="fa-solid fa-route"></i> ${esc(L("LinkedTo"))} ${info.links.map(esc).join(", ")}</p>`
    : "";

  const side = (key, label) => info.inside[key].length
    ? `<p class="zc-side ${key}"><b>${esc(label)}</b> ${info.inside[key]
      .map(c => esc(c.name) + (c.hp ? ` <small>${esc(c.hp)}</small>` : "")).join(", ")}</p>`
    : "";
  const inside = side("ally", L("Allies")) + side("enemy", L("Enemies"));

  return `<div class="zc" style="--zc:${info.color}">${head}
    <ul class="zc-list">${rows}${auras}</ul>${empty}${links}${inside ? `<div class="zc-inside">${inside}</div>` : ""}</div>`;
}

/* -------------------------------------------- */
/*  Map tooltip                                  */
/* -------------------------------------------- */

const DWELL = 450;
let tip = null;
let dwellTimer = null;
let wired = false;

function hideTip() {
  clearTimeout(dwellTimer);
  tip?.remove();
  tip = null;
}

/** The zone under a scene point, the smallest when several overlap, or null. */
function zoneAt(point) {
  const scene = canvas.scene;
  if (!scene) return null;
  const hidden = CONST.REGION_VISIBILITY?.GAMEMASTER;
  let best = null;
  let bestArea = Infinity;
  for (const region of scene.regions) {
    if (!game.user.isGM && hidden !== undefined && region.visibility === hidden) continue;
    if (!region.object?.testPoint(point, 0)) continue;
    const b = region.object.bounds;
    const area = b.width * b.height;
    if (area < bestArea) { best = region; bestArea = area; }
  }
  return best;
}

function showTip(clientX, clientY) {
  if (!game.settings.get(MODULE_ID, "zoneHover")) return;
  // Not while a token is under the pointer, nor while the GM is editing Regions (the card would be in the way).
  if (canvas.tokens?.hover || canvas.activeLayer === canvas.regions) return;
  // The pointer in scene coordinates, from the event itself (`canvas.mousePosition` is not updated by every input).
  const view = document.getElementById("board")?.getBoundingClientRect();
  if (!view) return;
  const point = canvas.stage.worldTransform.applyInverse({ x: clientX - view.left, y: clientY - view.top });
  const region = zoneAt(point);
  if (!region) return;

  tip = document.createElement("div");
  tip.id = "clustersomnia-zonetip";
  tip.innerHTML = zoneCardHtml(zoneInfo(region, { gm: game.user.isGM }));
  document.body.append(tip);
  const box = tip.getBoundingClientRect();
  const left = Math.min(clientX + 18, window.innerWidth - box.width - 8);
  const top = Math.min(clientY + 18, window.innerHeight - box.height - 8);
  tip.style.left = `${Math.max(8, left)}px`;
  tip.style.top = `${Math.max(8, top)}px`;
}

function wireHover() {
  const board = document.getElementById("board");
  if (!board || wired === board) return;
  wired = board;
  board.addEventListener("pointermove", event => {
    hideTip();
    if (event.buttons) return;
    dwellTimer = setTimeout(() => showTip(event.clientX, event.clientY), DWELL);
  });
  for (const type of ["pointerleave", "pointerdown", "wheel"]) board.addEventListener(type, hideTip, { passive: true });
}

Hooks.on("canvasReady", wireHover);
Hooks.on("canvasTearDown", hideTip);

Hooks.once("init", () => {
  game.settings.register(MODULE_ID, "zoneHover", {
    name: "Zone: scheda al passaggio del mouse",
    hint: "Fermando il mouse su una zona della mappa (senza token sotto) compare la scheda con ciò che la zona fa.",
    scope: "client", config: true, type: Boolean, default: true
  });
});
