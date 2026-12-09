import { genesisActor, hybridFormOn } from "./alsa-data.js";

const MODULE_ID = "clustersomnia";

// The system answers every health change with `handleHealthChange`, which adds or removes the Injured and
// Incapacitated effects through `findAddEffect` ("is there none? then create it") and `findDeleteEffect` ("find it,
// then delete it"). Both look first and act after an await, and handleHealthChange itself updates the actor again (the
// `injured` flag), which starts it once more before it has finished. Overlapping runs therefore both create the same
// effect (two Injured on one PG) or both delete it ("ActiveEffect ... does not exist"). Here the handler runs one at a
// time per actor, and calls that arrive while it runs are merged into a single extra pass: it only syncs the effects
// with the current health, so repeating it once at the end is enough.
Hooks.once("ready", () => {
  const proto = CONFIG.Actor.documentClass.prototype;
  guard(proto, "handleHealthChange");
  // The same goes for `setEncumbrance` (the "Ingombro" effect, added and removed by find-then-act after every armor or
  // requirement change): two overlapping runs both delete it.
  guard(proto, "setEncumbrance", ignoreHardLeather);
});

/**
 * Alsa's hard leather is worn only in hybrid form (see alsa-armor.js). The moment the form goes off, its Strength
 * requirement is no longer met until the armor is swapped, which would flash an "Ingombro" effect: while she is not in
 * hybrid form the hard leather doesn't count for the encumbrance (in memory, for the duration of the call).
 */
async function ignoreHardLeather(actor, run) {
  if (actor.id !== genesisActor()?.id || hybridFormOn(actor)) return run();
  const worn = actor.items.filter(item => item.type === "armor" && /^pelle dura$/i.test(String(item.name).trim()) && item.system.wear);
  for (const item of worn) item.system.wear = false;
  try {
    return await run();
  } finally {
    for (const item of worn) item.system.wear = item._source.system.wear; // what is really saved (it may have changed meanwhile)
  }
}

function guard(proto, method, around = null) {
  const original = proto[method];
  if (typeof original !== "function") return console.warn(`${MODULE_ID} | ${method} not found: its guard is off`);

  const states = new WeakMap();

  proto[method] = function (...args) {
    const state = states.get(this) ?? { busy: false, again: false };
    states.set(this, state);
    // Already running: ask for another pass when it is done. The caller is not made to wait (the nested update the
    // handler makes itself would otherwise wait on the handler that is waiting on it).
    if (state.busy) {
      state.again = true;
      return Promise.resolve();
    }
    state.busy = true;
    return (async () => {
      try {
        do {
          state.again = false;
          if (around) await around(this, () => original.apply(this, args));
          else await original.apply(this, args);
        } while (state.again);
      } finally {
        state.busy = false;
      }
    })();
  };
}
