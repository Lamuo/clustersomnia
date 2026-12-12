/**
 * Zones: the scene's Regions double as the zones of a fight (the table plays by zones, not by squares).
 *
 * - Side: every combatant is an ally or an enemy, cycled from a button in the Combat Tracker (flag `side` on the
 *   combatant; without it a character is an ally and anything else an enemy).
 * - Flanking (talent "Affiancamento"): +1 attack modifier per other ally sharing a zone with the holder, at most 2.
 * - Surrounding (talent "Accerchiamento"): the holder picks an enemy sharing a zone with them (Token HUD button);
 *   while they share it and another ally is in it, the holder's attacks on that enemy get one boon.
 *
 * - Auras (zone-data.js, edited in zone-config-app.js): boons or banes a zone gives to whoever is in it, by side.
 *
 * Flanking, the surround mark and the auras are effects the module owns (flag `auto`, one kind per effect); the GM's
 * client rebuilds them from scratch after every change ("reconcile") instead of reacting to each enter/leave, so a
 * doubled or missed event never leaves a wrong effect, and the work is serialised (see `run`).
 */
import { MODULE_ID, LIBRARY_SETTING, zoneOf, libraryOf, presetChanges, zoneEffects } from "./zone-data.js";

const SIDE_FLAG = "side";
const SURROUND_FLAG = "surround";
const AUTO_FLAG = "auto";

const FLANK_TALENT = "Affiancamento";
const SURROUND_TALENT = "Accerchiamento";
const FLANK_MAX = 2;
const FLANK_KEY = "system.bonuses.attack.modifier.all";

const t = key => game.i18n.localize(`CLUSTERSOMNIA.Zones.${key}`);

/* -------------------------------------------- */
/*  Sides                                        */
/* -------------------------------------------- */

/** "ally" or "enemy": the combatant's flag, else characters are allies and everything else enemies. */
export function sideOf(combatant) {
  const side = combatant?.getFlag(MODULE_ID, SIDE_FLAG);
  if (side === "ally" || side === "enemy") return side;
  return combatant?.actor?.type === "character" ? "ally" : "enemy";
}

/** The side of a token: its combatant's in the fight on its scene, else by what its actor is. */
export function sideOfToken(token) {
  const combat = game.combat?.scene?.id === token.parent?.id ? game.combat : null;
  const combatant = combat?.combatants.find(entry => entry.tokenId === token.id);
  if (combatant) return sideOf(combatant);
  return token.actor?.type === "character" ? "ally" : "enemy";
}

/** Statuses that keep a creature from moving or from taking a free attack (rulebook, section 2). */
export const CANT_MOVE = ["stunned", "surprised", "unconscious", "asleep", "compelled", "immobilized", "dead", "dying", "incapacitated"];

/**
 * The opponents of `token` standing in any of `zoneIds` who could take a free attack at it: combatants of the other
 * side, not defeated and able to act. A token that is not in the fight has none.
 */
export function freeAttackers(token, zoneIds) {
  const scene = token.parent;
  const combat = game.combat?.scene?.id === scene?.id ? game.combat : null;
  if (!combat || !combat.combatants.some(entry => entry.tokenId === token.id)) return [];
  const side = sideOfToken(token);
  const out = [];
  for (const entry of combat.combatants) {
    const other = scene.tokens.get(entry.tokenId);
    if (!other || other.id === token.id || entry.isDefeated || sideOf(entry) === side) continue;
    if (CANT_MOVE.some(status => other.actor?.statuses?.has(status))) continue;
    if (scene.regions.some(region => zoneIds.includes(region.id) && region.tokens.has(other))) out.push(other);
  }
  return out;
}

const SIDE_UI = {
  ally: { icon: "fa-shield-halved", color: "#4ade80" },
  enemy: { icon: "fa-hand-fist", color: "#f87171" }
};

Hooks.on("renderCombatTracker", (app, html) => {
  const root = html instanceof HTMLElement ? html : html[0];
  const combat = app.viewed;
  if (!root || !combat) return;
  for (const li of root.querySelectorAll("li.combatant[data-combatant-id]")) {
    const combatant = combat.combatants.get(li.dataset.combatantId);
    const controls = li.querySelector(".combatant-controls");
    if (!combatant || !controls) continue;

    const side = sideOf(combatant);
    const button = document.createElement("a");
    button.classList.add("combatant-control", "cs-side");
    button.setAttribute("role", "button");
    button.dataset.tooltip = t(side === "ally" ? "SideAlly" : "SideEnemy");
    button.innerHTML = `<i class="fas ${SIDE_UI[side].icon}" style="color:${SIDE_UI[side].color}"></i>`;
    if (game.user.isGM) {
      button.addEventListener("click", event => {
        event.preventDefault();
        event.stopPropagation();
        combatant.setFlag(MODULE_ID, SIDE_FLAG, side === "ally" ? "enemy" : "ally");
      });
    }
    controls.prepend(button);
  }
});

/* -------------------------------------------- */
/*  Who is where                                 */
/* -------------------------------------------- */

const hasTalent = (actor, name) =>
  !!actor?.items?.some(item => item.type === "talent" && item.name.trim().toLowerCase() === name.toLowerCase());

const talentOf = (actor, name) =>
  actor?.items?.find(item => item.type === "talent" && item.name.trim().toLowerCase() === name.toLowerCase());

/**
 * The fight as it is now: one entry per combatant standing on the viewed scene, with its side and the ids of the
 * zones (Regions) it is in. `region.tokens` is already up to date inside the update hooks.
 */
function snapshot() {
  const scene = canvas.scene;
  const combat = game.combat?.scene?.id === scene?.id ? game.combat : null;
  const members = new Map();
  if (!scene || !combat) return { scene, members };
  for (const combatant of combat.combatants) {
    const token = scene.tokens.get(combatant.tokenId);
    if (!token) continue;
    const zones = new Set(scene.regions.filter(region => region.tokens.has(token)).map(region => region.id));
    members.set(token.id, { token, actor: token.actor, side: sideOf(combatant), zones });
  }
  return { scene, members };
}

const sharedZones = (a, b) => [...a.zones].filter(id => b.zones.has(id));

/** Other allies of `member` that share at least one zone with it. */
function alliesSharing(members, member) {
  return [...members.values()].filter(other =>
    other !== member && other.side === member.side && sharedZones(member, other).length);
}

/** Can `member` surround `target` right now? `reason` says why not (for the table), `null` when it can. */
function surroundCheck(members, member, target) {
  if (!member || !target) return "NoTarget";
  if (!hasTalent(member.actor, SURROUND_TALENT)) return "NoTalent";
  if (target.side === member.side) return "NotEnemy";
  const together = sharedZones(member, target);
  if (!together.length) return "NotTogether";
  // Another ally (not necessarily the one who made it possible) must be in the zone they share.
  const helped = [...members.values()].some(other =>
    other !== member && other.side === member.side && together.some(id => other.zones.has(id)));
  return helped ? null : "NoAlly";
}

/* -------------------------------------------- */
/*  Reconciling the owned effects                */
/* -------------------------------------------- */

const isActiveGM = () => game.users.activeGM?.isSelf === true;

const managed = (actor, kind) => actor.effects.filter(effect => effect.getFlag(MODULE_ID, AUTO_FLAG) === kind);

const signature = changes => JSON.stringify(changes.map(c => [c.key, c.mode, String(c.value)]));

/**
 * Makes the actor hold exactly the module's effects in `wanted` (Map: kind -> {name, img, origin, changes}) and no other
 * module effect: stale ones and duplicates of a kind are deleted, missing ones created, changed ones updated.
 */
async function settleAll(actor, wanted) {
  const kept = new Map();
  const stale = [];
  for (const effect of actor.effects) {
    const kind = effect.getFlag(MODULE_ID, AUTO_FLAG);
    if (!kind) continue;
    if (!wanted.has(kind) || kept.has(kind)) stale.push(effect.id);
    else kept.set(kind, effect);
  }
  if (stale.length) {
    // Another window of the same GM may have removed it first: that is the result we wanted anyway.
    try {
      await actor.deleteEmbeddedDocuments("ActiveEffect", stale);
    } catch (error) {
      if (!/does not exist/i.test(String(error?.message))) throw error;
    }
  }

  const missing = [];
  for (const [kind, data] of wanted) {
    const keep = kept.get(kind);
    if (!keep) {
      missing.push({
        ...data, transfer: false, disabled: false,
        // "character" = a hand-made effect: it counts as temporary for the tags and the sheet even when
        // every-effect tags are off.
        flags: { sourceType: "character", [MODULE_ID]: { [AUTO_FLAG]: kind } }
      });
    } else if (keep.name !== data.name || (data.img && keep.img !== data.img)
      || signature(keep.changes) !== signature(data.changes)) {
      await keep.update({ name: data.name, img: data.img, changes: data.changes });
    }
  }
  if (missing.length) await actor.createEmbeddedDocuments("ActiveEffect", missing);
}

async function reconcile() {
  const { scene, members } = snapshot();
  if (!scene) return;
  // Each zone's auras as library presets (an id the library no longer has is skipped).
  const library = new Map(libraryOf().map(preset => [preset.id, preset]));
  const auraZones = scene.regions
    .map(region => ({ region, auras: zoneOf(region).auras.map(id => library.get(id)).filter(Boolean) }))
    .filter(zone => zone.auras.length);

  for (const token of scene.tokens) {
    const actor = token.actor;
    if (!actor) continue;
    const member = members.get(token.id);
    const wanted = new Map();

    // Flanking
    if (member && hasTalent(actor, FLANK_TALENT)) {
      const count = Math.min(alliesSharing(members, member).length, FLANK_MAX);
      if (count > 0) {
        const talent = talentOf(actor, FLANK_TALENT);
        wanted.set("flank", {
          name: `${t("FlankName")} +${count}`,
          img: talent?.img,
          origin: talent?.uuid,
          changes: [{ key: FLANK_KEY, mode: CONST.ACTIVE_EFFECT_MODES.ADD, value: String(count) }]
        });
      }
    }

    // Surrounding: the link lives on the token; a broken one is removed (the GM is the only writer).
    const targetId = token.getFlag(MODULE_ID, SURROUND_FLAG);
    if (targetId) {
      const target = members.get(targetId);
      if (member && target && !surroundCheck(members, member, target)) {
        const talent = talentOf(actor, SURROUND_TALENT);
        wanted.set("surround", {
          name: `${t("SurroundName")}: ${target.token.name}`,
          img: talent?.img,
          origin: talent?.uuid,
          changes: []
        });
      } else {
        await token.unsetFlag(MODULE_ID, SURROUND_FLAG);
      }
    }

    // The ground and the darkness of the zones it stands in: they touch everyone, whatever the side
    if (member) {
      for (const region of scene.regions) {
        if (!member.zones.has(region.id)) continue;
        for (const effect of zoneEffects(region)) {
          const { kind, ...data } = effect;
          wanted.set(kind, { ...data, origin: region.uuid });
        }
      }
    }

    // Auras of the zones it stands in, for its side
    if (member) {
      for (const { region, auras } of auraZones) {
        if (!member.zones.has(region.id)) continue;
        for (const aura of auras) {
          if (aura.who !== "all" && aura.who !== member.side) continue;
          if (!aura.effects.length) continue;
          wanted.set(`aura:${region.id}:${aura.id}`, {
            name: `${region.name}: ${aura.name}`,
            img: aura.img,
            origin: region.uuid,
            changes: presetChanges(aura)
          });
        }
      }
    }

    await settleAll(actor, wanted);
  }
}

// One reconcile at a time; changes that arrive meanwhile merge into one more pass (like health-guard.js).
let running = false;
let again = false;
async function run() {
  if (running) { again = true; return; }
  running = true;
  try {
    do {
      again = false;
      await reconcile();
    } while (again);
  } catch (error) {
    console.error(`${MODULE_ID} | zones`, error);
  } finally {
    running = false;
  }
}

let timer = null;
function requestReconcile() {
  if (!isActiveGM()) return;
  clearTimeout(timer);
  timer = setTimeout(run, 150);
}

for (const name of [
  "createToken", "updateToken", "deleteToken",
  "createRegion", "updateRegion", "deleteRegion",
  "createCombatant", "updateCombatant", "deleteCombatant",
  "createCombat", "deleteCombat", "updateCombat",
  "canvasReady"
]) Hooks.on(name, requestReconcile);

// An aura edited in the library changes every zone that uses it.
for (const hook of ["createSetting", "updateSetting", "deleteSetting"]) {
  Hooks.on(hook, setting => {
    if (setting.key === `${MODULE_ID}.${LIBRARY_SETTING}`) requestReconcile();
  });
}

// A talent gained or lost changes who may flank or surround.
for (const name of ["createItem", "deleteItem"]) {
  Hooks.on(name, item => { if (item.type === "talent") requestReconcile(); });
}

Hooks.once("ready", () => {
  requestReconcile();
  // The talent used to carry two hand-switched effects with the same key: left on, they would add to the automatic one.
  if (!isActiveGM()) return;
  const doubled = game.actors.filter(actor => talentOf(actor, FLANK_TALENT)?.effects.some(effect =>
    !effect.disabled && effect.changes.some(change => change.key === FLANK_KEY)));
  if (doubled.length) {
    ui.notifications.warn(game.i18n.format("CLUSTERSOMNIA.Zones.DoubledFlank", { names: doubled.map(a => a.name).join(", ") }));
  }
});

/* -------------------------------------------- */
/*  Surround: Token HUD button and the boon      */
/* -------------------------------------------- */

/** Sets (or clears, with no target) the surround link of a token toward the targeted token. */
async function toggleSurround(token) {
  const current = token.document.getFlag(MODULE_ID, SURROUND_FLAG);
  const target = game.user.targets.first();

  // No target, or the same one again: drop the link.
  if (current && (!target || target.document.id === current)) {
    await token.document.unsetFlag(MODULE_ID, SURROUND_FLAG);
    requestReconcileEverywhere();
    return;
  }
  const { members } = snapshot();
  const reason = surroundCheck(members, members.get(token.document.id), target && members.get(target.document.id));
  if (reason) return ui.notifications.warn(t(`Cant${reason}`));
  await token.document.setFlag(MODULE_ID, SURROUND_FLAG, target.document.id);
  requestReconcileEverywhere();
}

// The GM's client does the effect work; a player's change reaches it through the token update hook, so nothing to do.
const requestReconcileEverywhere = () => requestReconcile();

Hooks.on("renderTokenHUD", (hud, html) => {
  const token = hud.object;
  if (!token?.actor?.isOwner || !hasTalent(token.actor, SURROUND_TALENT)) return;
  const root = html instanceof HTMLElement ? html : html[0];
  const active = !!token.document.getFlag(MODULE_ID, SURROUND_FLAG);
  const button = document.createElement("div");
  button.classList.add("control-icon", "clustersomnia-surround-hud-button");
  if (active) button.classList.add("active");
  button.dataset.tooltip = t(active ? "SurroundOff" : "SurroundOn");
  button.innerHTML = `<i class="fas fa-bullseye"></i>`;
  button.addEventListener("click", async () => {
    await toggleSurround(token);
    hud.render();
  });
  (root.querySelector(".col.right") ?? root.querySelector(".col.left"))?.appendChild(button);
});

// The boon is only for attacks on the surrounded enemy, so it cannot be a plain effect on the attacker: it is added
// to the boons the attack is rolled with. (`rollItemAttack(item, boons, modifier)`; the system takes the first target.)
Hooks.once("ready", () => {
  const proto = CONFIG.Actor.documentClass.prototype;
  const original = proto.rollItemAttack;
  if (typeof original !== "function") return console.warn(`${MODULE_ID} | rollItemAttack not found: surround boon is off`);

  proto.rollItemAttack = async function (item, ...args) {
    const token = this.token ?? this.getActiveTokens()[0]?.document;
    const linked = token?.getFlag(MODULE_ID, SURROUND_FLAG);
    const target = game.user.targets.first();
    const surround = managed(this, "surround")[0];
    const note = { user: Number(args[0]) || 0, surround: null };
    if (linked && target?.document.id === linked && surround) {
      args[0] = note.user + 1;
      note.surround = surround.name;
    }
    // The system posts the card after the call returns (not awaited), so the note stays until the card takes it.
    attackNote = note;
    clearTimeout(attackNoteTimer);
    attackNoteTimer = setTimeout(() => { if (attackNote === note) attackNote = null; }, 5000);
    return original.call(this, item, ...args);
  };
});

// What the attack being rolled owes to the module, so its chat card can name it. The system lists only boons and
// shows any boon given to the roll as "Dialog Input"; the surround boon goes in that way, so the card renames it.
// The flank bonus (a plain modifier) is deliberately not listed.
let attackNote = null;
let attackNoteTimer = null;

Hooks.on("preCreateChatMessage", message => {
  const note = attackNote;
  if (!note?.surround) return;
  let html = message.content;
  if (typeof html !== "string") return;
  const escape = Handlebars.Utils.escapeExpression;
  const row = (value, label) => `&nbsp;&nbsp;&nbsp;&nbsp;• ${value} <i>(${escape(label)})</i><br>`;

  if (note.surround) {
    const input = game.i18n.localize("DL.DialogInput");
    const pattern = new RegExp(`(?:&nbsp;)*• [^<]*<i>\\(${input.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\)</i><br ?/?>`);
    if (!pattern.test(html)) return;
    // The user's own input stays as it was; the surround boon is its own line.
    const own = note.user ? row(note.user > 0 ? `+${note.user}` : note.user, input) : "";
    html = html.replace(pattern, () => own + row("+1", note.surround));
  }
  message.updateSource({ content: html });
  attackNote = null;
});
