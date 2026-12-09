import { genesisActor, hybridFormOn } from "./alsa-data.js";

// The Genesis actor wears her soft leather in human and cat form and her hard leather in hybrid form (the hybrid
// form meets the hard leather's requirement). Whenever an effect of hers changes, the armor of the current form is put
// on and the other taken off. Only the active GM writes, so a change is made once.

const SOFT = "pelle morbida";
const HARD = "pelle dura";
const same = (item, name) => String(item.name ?? "").trim().toLowerCase() === name;

/** Whether this armor is one of the two of the forms (the others are never hidden). */
export const isFormArmor = item => item?.type === "armor" && (same(item, SOFT) || same(item, HARD));

/** Whether the armor is the one of the form the actor is in now (soft leather, or hard leather in hybrid form). */
export const isCurrentFormArmor = (actor, item) => same(item, HARD) ? hybridFormOn(actor) : same(item, SOFT) ? !hybridFormOn(actor) : true;

let timer = null;
let busy = false;
let lastTouch = 0;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

// Every armor change makes the system add or remove its encumbrance effect ("Ingombro") by find-then-act after an
// await. Two changes at once trip over each other ("ActiveEffect ... does not exist"), so the armors change one at a
// time, the one taken off first, each after the system has finished reacting to the previous one.
for (const hook of ["createActiveEffect", "updateActiveEffect", "deleteActiveEffect", "updateItem"]) Hooks.on(hook, () => { lastTouch = Date.now(); });
async function settle() {
  const started = Date.now();
  while (Date.now() - lastTouch < 500 && Date.now() - started < 4000) await sleep(100);
}

async function dress() {
  const actor = genesisActor();
  if (!actor || game.users.activeGM?.id !== game.user.id || busy) return;
  const hybrid = hybridFormOn(actor);
  const changes = [];
  for (const item of actor.items) {
    if (item.type !== "armor") continue;
    const want = same(item, HARD) ? hybrid : same(item, SOFT) ? !hybrid : null;
    if (want !== null && Boolean(item.system.wear) !== want) changes.push({ item, want });
  }
  busy = true;
  try {
    await settle();
    for (const { item, want } of changes.sort((a, b) => Number(a.want) - Number(b.want))) {
      await item.update({ "system.wear": want });
      await settle();
    }
  } finally {
    busy = false;
  }
  // A form changed while this ran: look again.
  if (changes.length) dressSoon();
}

/** Waits for the burst of changes of a form switch to settle, then dresses once. */
function dressSoon(effect) {
  if (effect && effect.parent?.id !== genesisActor()?.id && effect.parent?.parent?.id !== genesisActor()?.id) return;
  clearTimeout(timer);
  timer = setTimeout(() => dress().catch(error => console.warn("clustersomnia | armor of the forms", error)), 300);
}

Hooks.once("ready", () => dressSoon());
for (const hook of ["createActiveEffect", "updateActiveEffect", "deleteActiveEffect"]) Hooks.on(hook, dressSoon);
// An armor added later (or renamed) is put on right too.
for (const hook of ["createItem", "deleteItem"]) Hooks.on(hook, item => { if (item.type === "armor") dressSoon(); });
