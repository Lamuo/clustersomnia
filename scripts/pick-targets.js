import { sideOfToken } from "./zones.js";
import { zoneDistances } from "./zone-data.js";
import { drawTargets, postAreaCard } from "./zone-area-app.js";
import { rangeZonesOf, areaZonesOf, areaReachOf, areaWhoOf, templateInfo, distanceName, distanceTip } from "./item-area.js";
import { startZonePicker } from "./zone-picker.js";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

const t = (key, data) => (data ? game.i18n.format(`CLUSTERSOMNIA.PickTargets.${key}`, data) : game.i18n.localize(`CLUSTERSOMNIA.PickTargets.${key}`));
const imageOf = token => token.texture?.src || token.actor?.img || "icons/svg/mystery-man.svg";

/**
 * "Choose targets", the button an item's chat card shows in place of the map template. The item offers distances (how far
 * from the caster the area can ORIGINATE), impacts (how far from the origin it can reach) and numbers of zones it can
 * cover. The window shows what matters (what the item hits, how many creatures, who) and takes the choice of a distance,
 * an impact and a number; the zones themselves are clicked on the MAP (zone-picker.js): with a distance beyond the
 * caster's own zone the first click is the ORIGIN (it counts as the first zone of the area), and the rest must lie within
 * the impact of it; the ones that can be picked light up, the others say why they cannot when the pointer rests on them.
 * Then ONE draw picks who is hit among every creature of the chosen zones, each with the same chance (an area
 * hits friend and foe alike unless the item says it only reaches allies or enemies, and it spares its user unless it
 * says "everyone"). How many are hit is what the shape of the item's template gives under the active rule mode
 * (`areaMax`); with no template, all. The hit creatures become the user's targets and a card says who was hit and who
 * was spared.
 */
export class PickTargetsApp extends HandlebarsApplicationMixin(ApplicationV2) {
  /** One window at a time; `caster` is the token document of whoever used the item. */
  static open(item, caster) {
    const open = foundry.applications.instances.get("clustersomnia-pick-targets");
    if (open) open.close();
    return new PickTargetsApp({ item, caster }).render(true);
  }

  #picker = null;
  #steps = new Map();      // zones from the caster's own
  #areaSteps = new Map();  // zones from the origin: the caster's own zone, or the one picked
  #starts = [];

  constructor({ item, caster }) {
    super();
    this.item = item;
    this.caster = caster;
    const range = rangeZonesOf(item);
    const reach = areaReachOf(item);
    const areas = areaZonesOf(item);
    this.pick = { distance: range[0] ?? 0, reach: reach[0] ?? 0, count: areas[0] ?? 1, origin: null, zones: new Set(), hit: null };
    this.#refreshSteps();
  }

  static DEFAULT_OPTIONS = {
    id: "clustersomnia-pick-targets",
    tag: "div",
    classes: ["cs-pick-app"],
    window: { title: "CLUSTERSOMNIA.PickTargets.Title", icon: "fa-solid fa-bullseye" },
    // At the left, clear of the map's middle: the zones are clicked there.
    position: { width: 300, height: "auto", top: 90, left: 110 },
    actions: {
      distance: PickTargetsApp.#onDistance,
      reach: PickTargetsApp.#onReach,
      count: PickTargetsApp.#onCount,
      drop: PickTargetsApp.#onDrop,
      run: PickTargetsApp.#onRun
    }
  };

  static PARTS = {
    body: { template: "modules/clustersomnia/templates/pick-targets.hbs" }
  };

  get #who() { return areaWhoOf(this.item); }
  get #rangeOptions() { return rangeZonesOf(this.item); }
  get #reachOptions() { return areaReachOf(this.item); }
  /** The area starts somewhere other than the caster's own zone: its origin is clicked first. */
  get #needsOrigin() { return this.pick.distance > 0; }
  get #choosingOrigin() { return this.#needsOrigin && !this.pick.origin; }

  /** Where the area is measured from: the picked origin, or the caster's own zone. */
  #originIds() {
    if (!this.#needsOrigin) return this.#starts;
    return this.pick.origin ? [this.pick.origin] : [];
  }

  #refreshSteps() {
    const scene = canvas.scene;
    this.#starts = scene && this.caster ? scene.regions.filter(region => region.tokens.has(this.caster)).map(region => region.id) : [];
    this.#steps = scene ? zoneDistances(scene, this.#starts) : new Map();
    this.#areaSteps = scene ? zoneDistances(scene, this.#originIds()) : new Map();
  }

  #resetOrigin() {
    this.pick.origin = null;
    this.pick.zones.clear();
  }

  /** Creatures of the picked zones the item can reach, each once; the dead are left out, and the caster too unless the item hits everyone. */
  #candidates(zoneIds) {
    const scene = canvas.scene;
    const mine = this.caster ? sideOfToken(this.caster) : null;
    const who = this.#who;
    const wanted = who === "ally" ? mine : (mine === "ally" ? "enemy" : "ally");
    const seen = new Map();
    for (const id of zoneIds) {
      for (const token of scene.regions.get(id)?.tokens ?? []) {
        if (token.actor?.statuses?.has("dead")) continue;
        // "everyone" is the only choice that can hit the user too.
        if (token.id === this.caster?.id && who !== "everyone") continue;
        if ((who === "ally" || who === "enemy") && mine && sideOfToken(token) !== wanted) continue;
        seen.set(token.id, token);
      }
    }
    return [...seen.values()];
  }

  /** How many creatures the item's shape can hit, or Infinity when it has no shape. */
  get #max() {
    const info = templateInfo(this.item);
    return info ? info.count : Infinity;
  }

  /** What a zone is for the picker: pickable, picked, or out with the reason in a few words. */
  #stateOf(region) {
    const { pick } = this;
    const people = t("People", { count: this.#candidates([region.id]).length });
    const blocked = note => ({ kind: "blocked", title: region.name, note });
    if (!this.#starts.length) return blocked(t("WhyNoCaster"));

    if (this.#choosingOrigin) {
      const away = this.#steps.get(region.id);
      if (away === undefined) return blocked(t("WhyNoLink"));
      if (away > pick.distance) {
        const farthest = Math.max(0, ...this.#rangeOptions);
        return blocked(away <= farthest ? t("WhyNeedDistance", { steps: away, name: distanceName(this.#rangeOptions.find(value => value >= away)) }) : t("WhyFar", { steps: away, max: farthest }));
      }
      return { kind: "ok", title: region.name, note: `${t("Away", { steps: away })} · ${people} · ${t("ClickOrigin")}` };
    }

    if (this.#needsOrigin && region.id === pick.origin) {
      return { kind: "selected", title: region.name, badge: "★", note: `${t("OriginTag")} · ${people} · ${t("ClickChange")}` };
    }
    if (pick.zones.has(region.id)) {
      return { kind: "selected", title: region.name, note: `${people} · ${t("ClickDrop")}`, order: [...pick.zones].indexOf(region.id) + 1 };
    }
    const away = this.#areaSteps.get(region.id);
    if (away === undefined) return blocked(t("WhyNoLink"));
    if (away > pick.reach) {
      const farthest = Math.max(0, ...this.#reachOptions);
      return blocked(away <= farthest ? t("WhyNeedReach", { steps: away, name: distanceName(this.#reachOptions.find(value => value >= away)) }) : t("WhyReach", { steps: away, max: farthest }));
    }
    if (pick.zones.size >= pick.count) return blocked(t("WhyFull", { count: pick.count }));
    return { kind: "ok", title: region.name, note: `${t("Away", { steps: away })} · ${people} · ${t("ClickPick")}` };
  }

  #toggle(id) {
    const { pick } = this;
    if (this.#choosingOrigin) {
      // The origin is where the area lands, so it is the area's first zone.
      pick.origin = id;
      pick.zones = new Set([id]);
    } else if (this.#needsOrigin && id === pick.origin) {
      this.#resetOrigin();
    } else if (pick.zones.has(id)) {
      pick.zones.delete(id);
    } else if (pick.zones.size < pick.count) {
      pick.zones.add(id);
    }
    pick.hit = null;
    this.render();
  }

  async _prepareContext() {
    const scene = canvas.scene;
    const pick = this.pick;
    this.#refreshSteps();
    const choosing = this.#choosingOrigin;
    const reach = choosing ? [] : [...this.#areaSteps].filter(([, away]) => away <= pick.reach).map(([id]) => id);
    // A zone that fell out of reach (the impact was lowered) leaves the pick.
    if (!choosing) for (const id of [...pick.zones]) if (!reach.includes(id)) pick.zones.delete(id);
    const needed = choosing ? pick.count : Math.min(pick.count, reach.length);
    const candidates = this.#candidates(pick.zones);
    const max = this.#max;
    const all = max === Infinity;
    const range = this.#rangeOptions;
    const impacts = this.#reachOptions;
    const areas = areaZonesOf(this.item);
    const info = templateInfo(this.item);
    // "N areas" is up to N: the draw can start with any number of zones from one to N.
    const ready = !choosing && pick.zones.size >= 1 && candidates.length > 0;
    const option = (value, current) => ({ value, label: distanceName(value), tip: distanceTip(value), on: value === current });

    return {
      itemName: this.item.name,
      itemImg: this.item.img,
      casterName: this.caster?.name ?? "",
      noCaster: !this.#starts.length,
      shapeLine: info ? game.i18n.format("CLUSTERSOMNIA.ItemArea.PillShape", { shape: game.i18n.localize(`CLUSTERSOMNIA.Zones.Shape_${info.shape}`), size: info.size, count: info.count }) : t("NoShape"),
      who: game.i18n.localize(`CLUSTERSOMNIA.ItemArea.Who_${this.#who}`),
      showDistance: range.length > 0,
      showReach: impacts.length > 0,
      distances: range.map(value => option(value, pick.distance)),
      reaches: impacts.map(value => option(value, pick.reach)),
      counts: (areas.length ? areas : [1]).map(value => ({ value, label: String(value), on: value === pick.count })),
      fixedDistance: range.length <= 1,
      fixedReach: impacts.length <= 1,
      fixedCount: areas.length <= 1,
      pips: Array.from({ length: needed || pick.count }, (_, index) => ({ on: index < pick.zones.size })),
      picked: [...pick.zones].map((id, index) => ({ id, n: this.#needsOrigin && id === pick.origin ? "★" : index + 1, name: scene.regions.get(id)?.name ?? "", inside: this.#candidates([id]).length })),
      progress: choosing ? t("StepOrigin") : t("Progress", { picked: pick.zones.size, needed }),
      hint: !this.#starts.length ? t("WhyNoCaster") : choosing ? t("HintOrigin") : ready ? t("HintReady") : pick.zones.size >= 1 ? t("Empty") : t("HintPick", { reach: reach.length }),
      ready,
      maxText: all ? t("HitAll") : t("HitMax", { max }),
      preview: pick.zones.size && candidates.length ? t("Preview", { hits: all ? candidates.length : Math.min(max, candidates.length), count: candidates.length }) : "",
      empty: pick.zones.size > 0 && candidates.length === 0,
      tokens: candidates.map(token => ({
        id: token.id,
        name: token.name,
        img: imageOf(token),
        side: sideOfToken(token),
        hit: pick.hit?.includes(token.id) ?? false,
        spared: pick.hit ? !pick.hit.includes(token.id) : false
      }))
    };
  }

  _onFirstRender() {
    if (!canvas.scene) return;
    this.#picker = startZonePicker({
      scene: canvas.scene,
      elevation: this.caster?.elevation ?? 0,
      stateOf: region => this.#stateOf(region),
      onPick: id => this.#toggle(id)
    });
  }

  _onRender() {
    this.#picker?.redraw();
  }

  _onClose() {
    this.#picker?.stop();
    this.#picker = null;
  }

  static #onDistance(_event, target) {
    const pick = this.pick;
    pick.distance = Number(target.dataset.value);
    this.#refreshSteps();
    // The origin only stands while it is still within reach of the new distance.
    if (pick.distance === 0 || (pick.origin && (this.#steps.get(pick.origin) ?? Infinity) > pick.distance)) this.#resetOrigin();
    pick.hit = null;
    this.render();
  }

  static #onReach(_event, target) {
    this.pick.reach = Number(target.dataset.value);
    this.pick.hit = null;
    this.render();
  }

  static #onCount(_event, target) {
    this.pick.count = Number(target.dataset.value);
    // Fewer zones than are picked: the extra ones leave the pick, last chosen first.
    while (this.pick.zones.size > this.pick.count) this.pick.zones.delete([...this.pick.zones].at(-1));
    this.pick.hit = null;
    this.render();
  }

  static #onDrop(_event, target) {
    if (this.#needsOrigin && target.dataset.zone === this.pick.origin) this.#resetOrigin();
    else this.pick.zones.delete(target.dataset.zone);
    this.pick.hit = null;
    this.render();
  }

  static async #onRun() {
    const pick = this.pick;
    const candidates = this.#candidates(pick.zones);
    if (!candidates.length) return ui.notifications.warn(t("Empty"));
    const max = this.#max;
    // One draw over everybody in the picked zones, by the world setting `zoneDrawMode` (allies and enemies of the user).
    const hit = max === Infinity ? candidates : drawTargets(candidates, max, this.caster ? sideOfToken(this.caster) : null);
    pick.hit = hit.map(token => token.id);

    game.user.updateTokenTargets(pick.hit);
    game.user.broadcastActivity({ targets: pick.hit });

    const names = [...pick.zones].map(id => canvas.scene.regions.get(id)?.name).filter(Boolean).join(", ");
    await postAreaCard({ title: this.item.name, where: names, img: this.item.img, hit, candidates });
    // The result is in chat and on the targets: the window has done its job, and closing it hands the map back.
    this.close();
  }
}
