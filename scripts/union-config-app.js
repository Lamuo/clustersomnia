import { pairKey, unionParty, pairCost, requestOperation, bubbleImage, defaultBubble, shortName } from "./union-meter.js";
import { unionMoves } from "./union-moves.js";
import { currentMoveName } from "./union-cutin.js";
import { createLookState, commitLook, mountLookEditor } from "./union-look.js";
import { setWorldSetting } from "./settings-relay.js";

const { ApplicationV2, HandlebarsApplicationMixin, DialogV2 } = foundry.applications.api;

const MODULE_ID = "clustersomnia";
const TABS = ["costs", "moves", "anim"];

/**
 * The one window for everything about union moves, in three tabs:
 *  - Costi: the base cost, a cost per pair, the used marks and the image beside the bar of each PG;
 *  - Mosse: the move assigned to each pair (drag an item from a compendium onto its cell);
 *  - Animazione: for a pair with a move, the art and the whole look of its full-screen cut-in (union-look.js).
 *
 * Costs, images and looks are drafts written together by "Salva" (a look draft is kept per pair while the window is
 * open, so switching pair loses nothing). The Mosse tab writes at once, like the used marks. Because several things
 * redraw the window, the typed costs are read before each render and put back after it.
 */
export class UnionConfigApp extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "sotdl-union-config",
    tag: "div",
    classes: ["sotdl-union-config-app"],
    window: {
      title: "Mossa unione",
      icon: "fas fa-link",
      resizable: true
    },
    position: {
      width: 960,
      height: 720
    },
    actions: {
      showTab: UnionConfigApp.#onTab,
      pickImage: UnionConfigApp.#onPickImage,
      resetImage: UnionConfigApp.#onResetImage,
      resetUsed: UnionConfigApp.#onResetUsed,
      toggleUsed: UnionConfigApp.#onToggleUsed,
      openMove: UnionConfigApp.#onOpenMove,
      clearMove: UnionConfigApp.#onClearMove,
      goAnim: UnionConfigApp.#onGoAnim,
      pickPair: UnionConfigApp.#onPickPair,
      setFilter: UnionConfigApp.#onSetFilter,
      save: UnionConfigApp.#onSave,
      close: UnionConfigApp.#onCancel
    }
  };

  static PARTS = {
    body: {
      template: "modules/clustersomnia/templates/union-config.hbs"
    }
  };

  tab = "costs";
  pair = null;
  /** The Animazione list: which pairs it shows ("all", "noart", "art") and the text typed in the search. */
  filter = "all";
  query = "";
  /** Look drafts by pair key (createLookState). */
  #looks = new Map();
  /** Typed costs not saved yet: `{ defaultCost, costs: { [pairKey]: value } }`. */
  #pending = null;
  #mounted = null;
  /** The pairs with a move by key, for the editor's heading. */
  #info = {};

  /* -------------------------------------------- */
  /*  Data                                         */
  /* -------------------------------------------- */

  async _prepareContext(_options) {
    const defaultCost = Number(this.#pending?.defaultCost) || game.settings.get(MODULE_ID, "unionDefaultCost");
    const used = game.settings.get(MODULE_ID, "unionState").used ?? [];
    const moves = unionMoves();
    const party = unionParty();
    const people = party.map(actor => ({ id: actor.id, name: actor.name, img: actor.img, short: shortName(actor) }));

    // Staircase matrices: each pair appears once, above the diagonal. Costs and moves share the shape.
    const columns = people.slice(1);
    const pairs = [];
    const staircase = cell => people.slice(0, -1).map((actor, i) => ({
      actor,
      cells: columns.map((other, j) => (j < i ? {} : cell(actor, other)))
    }));
    const rows = staircase((actor, other) => {
      const key = pairKey(actor.id, other.id);
      const cost = Number(this.#pending?.costs?.[key]) || pairCost(actor.id, other.id);
      return { key, cost, changed: cost !== defaultCost, used: used.includes(key), label: `${actor.name} + ${other.name}` };
    });
    const moveRows = staircase((actor, other) => {
      const key = pairKey(actor.id, other.id);
      const label = `${actor.name} + ${other.name}`;
      const move = moves[key] ? { ...moves[key], name: currentMoveName(moves[key]) } : null;
      if (move) {
        pairs.push({
          key, name: move.name, label, a: actor, b: other, art: move.art ?? "",
          short: `${actor.short} + ${other.short}`,
          find: `${move.name} ${label}`.toLowerCase()
        });
      }
      return { key, move, label };
    });

    if (!pairs.some(pair => pair.key === this.pair)) this.pair = pairs.find(p => moves[p.key].art)?.key ?? pairs[0]?.key ?? null;
    for (const pair of pairs) {
      pair.active = pair.key === this.pair;
      pair.dirty = Boolean(this.#looks.get(pair.key)?.dirty);
    }

    const total = people.length * (people.length - 1) / 2;
    const counts = {
      all: pairs.length,
      art: pairs.filter(pair => pair.art).length,
      noart: pairs.filter(pair => !pair.art).length,
      noMove: total - pairs.length,
      oneNoMove: total - pairs.length === 1
    };

    // Bubble images are edited in place and written to the setting only on save.
    this.images ??= Object.fromEntries(party.map(actor => [actor.id, bubbleImage(actor)]));
    const images = party.map(actor => ({ id: actor.id, name: actor.name, short: shortName(actor), src: this.images[actor.id] }));
    this.#info = Object.fromEntries(pairs.map(pair => [pair.key, pair]));
    return { defaultCost, columns, rows, moveRows, pairs, counts, images };
  }

  /** Reads the cost inputs, so a render doesn't lose what was typed. */
  #capture() {
    const base = this.element?.querySelector("input[name=defaultCost]");
    if (!base) return;
    this.#pending = { defaultCost: base.value, costs: {} };
    for (const input of this.element.querySelectorAll("input[data-pair]")) this.#pending.costs[input.dataset.pair] = input.value;
  }

  async render(options, _options) {
    this.#capture();
    return super.render(options, _options);
  }

  /** Whether anything differs from what is saved: costs, images or a look. */
  #hasPending() {
    if ([...this.#looks.values()].some(state => state.dirty)) return true;
    const base = this.element?.querySelector("input[name=defaultCost]");
    if (base && Number(base.value) !== game.settings.get(MODULE_ID, "unionDefaultCost")) return true;
    for (const input of this.element?.querySelectorAll("input[data-pair]") ?? []) {
      const [a, b] = input.dataset.pair.split("|");
      if (Number(input.value) !== pairCost(a, b)) return true;
    }
    return Object.entries(this.images ?? {}).some(([id, src]) => src !== bubbleImage(game.actors.get(id)));
  }

  /* -------------------------------------------- */
  /*  Rendering                                    */
  /* -------------------------------------------- */

  _onRender(_context, _options) {
    this._stateHook ??= Hooks.on("updateSetting", setting => {
      if (setting.key === `${MODULE_ID}.unionState`) this.#syncUsed();
    });
    this.#mounted = null;
    this.#showTab(this.tab);
    this.#wireCosts();
    this.#wireMoves();
    this.#wireNav();
    this.#syncDirty();
  }

  #wireCosts() {
    const base = this.element.querySelector("input[name=defaultCost]");
    if (!base) return;
    const inputs = [...this.element.querySelectorAll(".suc-cell input")];

    // Cells that differ from the base cost light up while typing, not only after saving.
    const syncChanged = () => {
      for (const input of inputs) {
        input.closest(".suc-cell").classList.toggle("changed", Number(input.value) !== Number(base.value));
      }
    };
    base.addEventListener("input", syncChanged);
    syncChanged();

    for (const input of [base, ...inputs]) {
      input.addEventListener("focus", () => input.select());
      input.addEventListener("keydown", event => {
        if (event.key === "Enter") this.element.querySelector("[data-action=save]").click();
      });
    }
    for (const input of inputs) {
      input.addEventListener("input", syncChanged);
      this.#hover(input, input.closest("td"));
    }
  }

  /** The search box, the filters and the arrow keys of the Animazione list. */
  #wireNav() {
    const find = this.element.querySelector(".suc-find");
    if (!find) return;
    find.value = this.query;
    find.addEventListener("input", () => { this.query = find.value; this.#applyFilter(); });
    // Up and down move through the pairs that are shown, like a list box.
    this.element.querySelector(".suc-pairs").addEventListener("keydown", event => {
      const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
      if (!step) return;
      const shown = [...this.element.querySelectorAll(".suc-pairs li:not([hidden]) .suc-pair")];
      const next = shown[shown.findIndex(button => button.dataset.pair === this.pair) + step];
      if (!next) return;
      event.preventDefault();
      next.focus();
      next.click();
    });
    this.#applyFilter();
    this.#markPair();
  }

  #applyFilter() {
    const query = this.query.trim().toLowerCase();
    let shown = 0;
    for (const item of this.element.querySelectorAll(".suc-pairs li")) {
      const art = item.dataset.art === "1";
      const hidden = (this.filter === "art" && !art) || (this.filter === "noart" && art)
        || (query && !item.dataset.find.includes(query));
      item.hidden = Boolean(hidden);
      if (!hidden) shown++;
    }
    for (const button of this.element.querySelectorAll(".suc-filter")) {
      const on = button.dataset.filter === this.filter;
      button.classList.toggle("on", on);
      button.setAttribute("aria-pressed", String(on));
    }
    this.element.querySelector(".suc-nomatch").hidden = shown > 0;
  }

  static #onSetFilter(_event, target) {
    this.filter = target.dataset.filter;
    this.#applyFilter();
  }

  /** Hovering or focusing a cell marks both PGs of the pair in the headers. */
  #hover(target, cell, events = [["mouseenter", true], ["mouseleave", false], ["focus", true], ["blur", false]]) {
    const mark = on => {
      cell.closest("tr").querySelector("th")?.classList.toggle("hot", on);
      cell.closest("table").tHead.rows[0].cells[cell.cellIndex]?.classList.toggle("hot", on);
    };
    for (const [type, on] of events) target.addEventListener(type, () => mark(on));
  }

  #wireMoves() {
    for (const zone of this.element.querySelectorAll(".sum-drop")) {
      zone.addEventListener("dragover", event => {
        event.preventDefault();
        zone.classList.add("over");
      });
      zone.addEventListener("dragleave", () => zone.classList.remove("over"));
      zone.addEventListener("drop", event => this.#onDrop(event, zone));
      this.#hover(zone, zone.closest("td"), [["mouseenter", true], ["mouseleave", false]]);
    }
  }

  /* -------------------------------------------- */
  /*  Tabs                                         */
  /* -------------------------------------------- */

  #showTab(tab) {
    if (!TABS.includes(tab)) tab = "costs";
    this.tab = tab;
    for (const button of this.element.querySelectorAll(".suc-tab")) {
      const on = button.dataset.tab === tab;
      button.classList.toggle("on", on);
      button.setAttribute("aria-selected", String(on));
    }
    for (const pane of this.element.querySelectorAll(".suc-pane")) pane.hidden = pane.dataset.pane !== tab;
    if (tab === "anim") {
      this.#mountEditor();
      this.#markPair();
    }
  }

  /** The look editor of the chosen pair; built when the tab is shown, once per render and pair. */
  #mountEditor() {
    const host = this.element.querySelector("[data-editor]");
    if (!host || !this.pair || this.#mounted === this.pair) return;
    const key = this.pair;
    let state = this.#looks.get(key);
    if (!state) {
      state = createLookState(key);
      if (!state) return;
      this.#looks.set(key, state);
    }
    this.#mounted = key;
    mountLookEditor(host, key, state, {
      onChange: () => this.#syncDirty(),
      // The other pairs were rewritten on the server: their drafts are stale.
      onApplied: targets => { for (const other of targets) this.#looks.delete(other); this.#syncDirty(); }
    });
  }

  /** The dots that say a look has unsaved changes: on the tab and on each pair. */
  #syncDirty() {
    let any = false;
    for (const dot of this.element.querySelectorAll("[data-dirty]")) {
      const dirty = Boolean(this.#looks.get(dot.dataset.dirty)?.dirty);
      dot.hidden = !dirty;
      any ||= dirty;
    }
    const tabDot = this.element.querySelector(".suc-tab .suc-pending");
    if (tabDot) tabDot.hidden = !any;
  }

  static #onTab(_event, target) {
    this.#showTab(target.dataset.tab);
  }

  static #onGoAnim(_event, target) {
    this.pair = target.closest(".sum-drop").dataset.pair;
    this.#markPair();
    this.#showTab("anim");
  }

  static #onPickPair(_event, target) {
    this.pair = target.dataset.pair;
    this.#markPair();
    this.#mountEditor();
  }

  #markPair() {
    for (const button of this.element.querySelectorAll(".suc-pair")) {
      const on = button.dataset.pair === this.pair;
      button.classList.toggle("on", on);
      button.setAttribute("aria-selected", String(on));
      if (on) button.scrollIntoView({ block: "nearest" });
    }
    // The heading over the editor says whose animation it is.
    const head = this.element.querySelector("[data-head]");
    const info = this.#info[this.pair];
    if (!head || !info) return;
    head.replaceChildren();
    const duo = Object.assign(document.createElement("span"), { className: "suc-duo" });
    for (const actor of [info.a, info.b]) duo.append(Object.assign(document.createElement("img"), { src: actor.img, alt: "" }));
    const text = Object.assign(document.createElement("span"), { className: "suc-pair-text" });
    text.append(Object.assign(document.createElement("b"), { textContent: info.name }));
    text.append(Object.assign(document.createElement("small"), { textContent: info.label }));
    head.append(duo, text);
  }

  /* -------------------------------------------- */
  /*  Costs                                        */
  /* -------------------------------------------- */

  #setImage(actorId, src) {
    this.images[actorId] = src;
    this.element.querySelector(`.suc-image[data-actor="${actorId}"] img`).src = src;
  }

  static #onPickImage(_event, target) {
    const actorId = target.closest(".suc-image").dataset.actor;
    new FilePicker({
      type: "image",
      current: this.images[actorId],
      callback: path => this.#setImage(actorId, path)
    }).browse();
  }

  static #onResetImage(_event, target) {
    const actorId = target.closest(".suc-image").dataset.actor;
    this.#setImage(actorId, defaultBubble(game.actors.get(actorId)));
  }

  static async #onResetUsed(_event, _target) {
    await requestOperation("resetUsed");
    ui.notifications.info("Mosse unione usate azzerate.");
    this.#syncUsed();
  }

  static async #onToggleUsed(_event, target) {
    await requestOperation("toggleUsed", { key: target.dataset.pair });
    this.#syncUsed();
  }

  /** Repaints the used marks from the saved state without re-rendering (the typed costs are not saved yet). */
  #syncUsed() {
    const used = game.settings.get(MODULE_ID, "unionState").used ?? [];
    for (const button of this.element?.querySelectorAll(".suc-used") ?? []) {
      const on = used.includes(button.dataset.pair);
      button.closest(".suc-cell").classList.toggle("used", on);
      button.setAttribute("aria-pressed", String(on));
      button.title = on ? "Usata: clicca per azzerarla" : "Pronta: clicca per segnarla come usata";
    }
  }

  /* -------------------------------------------- */
  /*  Moves                                        */
  /* -------------------------------------------- */

  async #onDrop(event, zone) {
    event.preventDefault();
    zone.classList.remove("over");
    const data = TextEditor.getDragEventData(event);
    if (data?.type !== "Item") return ui.notifications.warn("Trascina qui un oggetto (talento, magia, arma…) da un compendio.");
    const item = await Item.implementation.fromDropData(data);
    if (!item) return;
    const key = zone.dataset.pair;
    const moves = foundry.utils.deepClone(unionMoves());
    // The art and the look belong to the pair: changing the move keeps them.
    moves[key] = { ...moves[key], uuid: item.uuid, name: item.name, img: item.img };
    await setWorldSetting("unionMoves", moves);
    this.#looks.delete(key);
    this.render();
  }

  static async #onClearMove(_event, target) {
    const key = target.closest(".sum-drop").dataset.pair;
    const moves = foundry.utils.deepClone(unionMoves());
    delete moves[key];
    await setWorldSetting("unionMoves", moves);
    this.#looks.delete(key);
    this.render();
  }

  static async #onOpenMove(_event, target) {
    const move = unionMoves()[target.closest(".sum-drop").dataset.pair];
    (await fromUuid(move?.uuid))?.sheet.render(true);
  }

  /* -------------------------------------------- */
  /*  Save and close                               */
  /* -------------------------------------------- */

  static async #onSave(_event, _target) {
    const baseInput = this.element.querySelector("input[name=defaultCost]");
    if (baseInput) {
      const current = game.settings.get(MODULE_ID, "unionDefaultCost");
      const defaultCost = Math.min(100, Math.max(1, Math.round(Number(baseInput.value)) || current));
      if (defaultCost !== current) await setWorldSetting("unionDefaultCost", defaultCost);
      const costs = {};
      for (const input of this.element.querySelectorAll("input[data-pair]")) {
        const cost = Math.max(1, Math.round(Number(input.value)) || defaultCost);
        if (cost !== defaultCost) costs[input.dataset.pair] = cost;
      }
      await setWorldSetting("unionCosts", costs);
    }

    const images = {};
    for (const [actorId, src] of Object.entries(this.images ?? {})) {
      if (src !== defaultBubble(game.actors.get(actorId))) images[actorId] = src;
    }
    await setWorldSetting("unionImages", images);

    const dirty = [...this.#looks].filter(([, state]) => state.dirty);
    if (dirty.length) {
      const moves = foundry.utils.deepClone(unionMoves());
      for (const [key, state] of dirty) if (moves[key]) commitLook(moves[key], state);
      await setWorldSetting("unionMoves", moves);
    }

    ui.notifications.info("Mossa unione: salvato.");
    this.#looks.clear();
    this.#pending = null;
    this.images = undefined;
    this.render();
  }

  static #onCancel(_event, _target) {
    this.close();
  }

  /** Closing with unsaved changes asks first. */
  async close(options = {}) {
    if (!options.force && this.rendered && this.#hasPending()) {
      const ok = await DialogV2.confirm({
        window: { title: "Modifiche non salvate", icon: "fas fa-triangle-exclamation" },
        content: "<p>Ci sono modifiche non salvate (costi, immagini o animazione). Chiudere comunque?</p>",
        yes: { label: "Chiudi senza salvare" },
        no: { label: "Torna alla finestra", default: true },
        rejectClose: false
      });
      if (!ok) return this;
    }
    return super.close(options);
  }

  async _onClose(options) {
    if (this._stateHook !== undefined) Hooks.off("updateSetting", this._stateHook);
    this._stateHook = undefined;
    this.#looks.clear();
    this.#pending = null;
    this.images = undefined;
    return super._onClose(options);
  }
}
