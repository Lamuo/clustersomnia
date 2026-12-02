// "Add damage": a small button before a card's damage line opens a picker with d6 and a flat +1 and, behind
// "Others", the remaining dice (d3 ... d12). The picker is as wide as the card.
// Left click on a chip adds one, right click takes one away, and every pick can go below zero (a debuff). What is picked is appended to the line's own formula
// (`data-damage`, which is what the system rolls when the line is clicked) and shown in its label, then it is cleared
// once the roll has been made: it is for the next roll only. Only the card's first damage line gets the button.
// scripts/damage-sources.js reads `data-cs-extra` to list the added dice as their own source.

const DICE = [3, 4, 6, 8, 10, 12];
const FLAT_MAX = 99;
const emptyState = () => ({ flat: 0, ...Object.fromEntries(DICE.map(faces => [faces, 0])) });

// Every pick can go below zero (a debuff that takes damage away): "+2d6-1d3-1".
const signed = n => `${n < 0 ? "-" : "+"}${Math.abs(n)}`;
function extraOf(state) {
  const dice = DICE.filter(faces => state[faces] !== 0).map(faces => `${signed(state[faces])}d${faces}`);
  return dice.join("") + (state.flat !== 0 ? signed(state.flat) : "");
}

// Writes the pick into the line the system will read, remembering the original so it can be put back.
function write(line, state) {
  const header = line.children[0];
  const label = header?.lastElementChild;
  if (!header || !label) return;
  if (header.dataset.csBase === undefined) {
    header.dataset.csBase = header.dataset.damage;
    header.dataset.csLabel = label.textContent;
  }
  const extra = extraOf(state);
  header.dataset.damage = header.dataset.csBase + extra;
  if (extra) header.dataset.csExtra = extra; else delete header.dataset.csExtra;
  const original = header.dataset.csLabel;
  label.textContent = extra ? (/\)\s*$/.test(original) ? original.replace(/\)\s*$/, `${extra})`) : `${original} ${extra}`) : original;
}

let openPicker = null;
function closePicker() {
  openPicker?.remove();
  openPicker = null;
  document.removeEventListener("pointerdown", onOutside, true);
  document.removeEventListener("keydown", onKey, true);
  document.getElementById("chat-log")?.removeEventListener("wheel", closePicker);
}
const onOutside = event => { if (openPicker && !openPicker.contains(event.target) && !event.target.closest?.(".cs-add-damage")) closePicker(); };
const onKey = event => { if (event.key === "Escape") closePicker(); };

function mount(line) {
  const state = emptyState();
  const t = key => game.i18n.localize(`CLUSTERSOMNIA.${key}`);

  const row = Object.assign(document.createElement("div"), { className: "cs-add-damage-row" });
  const button = Object.assign(document.createElement("button"), { type: "button", className: "cs-add-damage" });
  const hand = line.dataset.csHand;
  const suffix = hand && !line.closest(".cs-duo") && line.closest(".demonlord")?.querySelector('[data-cs-hand="off"]') ? ` (${t(hand === "off" ? "PairsOffShort" : "PairsMainShort")})` : "";
  button.append(Object.assign(document.createElement("i"), { className: "fas fa-dice-d6" }), ` ${t("DamageAdd")}${suffix}`);
  const chip = Object.assign(document.createElement("span"), { className: "cs-add-damage-chip" });
  chip.hidden = true;
  row.append(button, chip);
  line.before(row);

  const refresh = () => {
    write(line, state);
    const extra = extraOf(state);
    chip.hidden = !extra;
    chip.textContent = extra.replace(/-/g, "−");
    chip.classList.toggle("is-neg", extra.startsWith("-") && !/\+/.test(extra));
    button.classList.toggle("is-set", Boolean(extra));
  };
  const reset = () => { Object.keys(state).forEach(key => { state[key] = 0; }); refresh(); };
  resets.set(line, reset);

  button.addEventListener("click", event => {
    event.stopPropagation();
    if (openPicker?.owner === button) return closePicker();
    closePicker();

    const picker = Object.assign(document.createElement("div"), { className: "cs-add-picker" });
    picker.owner = button;
    // The usual picks (d6 and +1) are always there; the other dice sit behind "Others" to keep the picker small.
    const main = Object.assign(document.createElement("div"), { className: "cs-add-chips" });
    const more = Object.assign(document.createElement("div"), { className: "cs-add-chips cs-add-more" });
    const badges = new Map();
    const makeChip = option => {
      const el = Object.assign(document.createElement("button"), { type: "button", className: "cs-add-die", textContent: option.text });
      const badge = Object.assign(document.createElement("span"), { className: "cs-add-count" });
      el.append(badge);
      badges.set(option.key, { el, badge });
      const step = by => {
        state[option.key] = Math.max(-option.max, Math.min(option.max, state[option.key] + by));
        paint();
        refresh();
      };
      el.addEventListener("click", () => step(1));
      el.addEventListener("contextmenu", event => { event.preventDefault(); step(-1); });
      return el;
    };
    const dieOption = faces => ({ key: faces, text: `d${faces}`, max: 20 });
    const others = DICE.filter(faces => faces !== 6);
    const toggle = Object.assign(document.createElement("button"), { type: "button", className: "cs-add-die cs-add-toggle" });
    const toggleBadge = Object.assign(document.createElement("span"), { className: "cs-add-count" });
    let open = others.some(faces => state[faces] !== 0);
    main.append(makeChip(dieOption(6)), makeChip({ key: "flat", text: "+1", max: FLAT_MAX }), toggle);
    more.append(...others.map(faces => makeChip(dieOption(faces))));

    const paint = () => {
      for (const [key, { el, badge }] of badges) {
        badge.textContent = state[key] > 0 ? state[key] : state[key] < 0 ? `−${-state[key]}` : "";
        el.classList.toggle("is-set", state[key] > 0);
        el.classList.toggle("is-neg", state[key] < 0);
      }
      const hidden = others.reduce((sum, faces) => sum + Math.abs(state[faces]), 0);
      toggle.replaceChildren(t("DamageAddOthers"), Object.assign(document.createElement("i"), { className: `fas fa-chevron-${open ? "up" : "down"}` }), toggleBadge);
      toggleBadge.textContent = !open && hidden ? hidden : "";
      toggle.classList.toggle("is-set", !open && hidden > 0);
      more.hidden = !open;
    };
    toggle.addEventListener("click", () => { open = !open; paint(); place(); });

    const hint = Object.assign(document.createElement("div"), { className: "cs-add-hint", textContent: t("DamageAddHint") });
    const clear = Object.assign(document.createElement("button"), { type: "button", className: "cs-add-clear", textContent: t("DamageAddReset") });
    clear.addEventListener("click", () => { reset(); paint(); });
    const foot = Object.assign(document.createElement("div"), { className: "cs-add-foot" });
    foot.append(hint, clear);
    picker.append(main, more, foot);
    paint();

    // As wide as the card the line belongs to, starting at its edge; above the button when there is no room below.
    const place = () => {
      const card = line.getBoundingClientRect();
      const rect = button.getBoundingClientRect();
      picker.style.width = `${card.width}px`;
      picker.style.left = `${Math.max(8, Math.min(card.left, window.innerWidth - card.width - 8))}px`;
      const below = rect.bottom + 4 + picker.offsetHeight <= window.innerHeight;
      picker.style.top = `${below ? rect.bottom + 4 : rect.top - picker.offsetHeight - 4}px`;
    };
    document.body.append(picker);
    place();
    openPicker = picker;
    document.addEventListener("pointerdown", onOutside, true);
    document.addEventListener("keydown", onKey, true);
    document.getElementById("chat-log")?.addEventListener("wheel", closePicker, { passive: true });
  });
}

const resets = new WeakMap();

// The roll clears the pick, but only after the system has read the line: this click is still being delivered.
document.addEventListener("click", event => {
  const line = event.target.closest?.(".chat-message .roll-damage");
  // A pair's card rolls its lines itself (scripts/pair-card.js) and clears them with resetAdded when it is done.
  if (line?.closest(".cs-duo")) return;
  const reset = line && resets.get(line);
  if (reset && line.children[0]?.dataset.csExtra) setTimeout(reset, 0);
}, true);

/** Clears what was added by hand to a line (used once its roll has been made). */
export function resetAdded(line) {
  resets.get(line)?.();
}

Hooks.on("renderChatMessage", (_message, html) => {
  const root = html[0] ?? html;
  // One button per card section and per hand: a pair's card has a damage line for each hand (data-cs-hand) and each
  // gets its own; every other card gets one, before its first damage line.
  const seen = new Set();
  const parents = new Map();
  for (const line of root.querySelectorAll(".roll-damage")) {
    if (!parents.has(line.parentElement)) parents.set(line.parentElement, parents.size);
    const key = `${parents.get(line.parentElement)}|${line.dataset.csHand ?? ""}`;
    if (seen.has(key) || !line.children[0]?.dataset.damage) continue;
    seen.add(key);
    if (line.previousElementSibling?.classList.contains("cs-add-damage-row")) continue;
    mount(line);
  }
});
