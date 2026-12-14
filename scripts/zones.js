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

/** Wraps symbols outside the text font (stars, arrows) so their fallback font cannot make the line taller. */
const calmGlyphs = html => html.replace(/[←-⯿\u{1f300}-\u{1faff}]+/gu, '<span class="cs-glyph">$&</span>');

// The same on the actor sheet's lists, where a name like "Accerchiamento: Black ★ Star" made its row taller.
Hooks.on("renderActorSheet", (_sheet, html) => {
  const root = html[0] ?? html;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const hits = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (/[←-⯿]/.test(node.textContent) && !node.parentElement.closest("input, textarea, select, .cs-glyph")) hits.push(node);
  }
  for (const node of hits) {
    const span = document.createElement("span");
    span.innerHTML = calmGlyphs(Handlebars.Utils.escapeExpression(node.textContent));
    node.replaceWith(...span.childNodes);
  }
});

const isActiveGM = () => game.users.activeGM?.isSelf === true;

const managed = (actor, kind) => actor.effects.filter(effect => effect.getFlag(MODULE_ID, AUTO_FLAG) === kind);

const signature = changes => JSON.stringify(changes.map(c => [c.key, c.mode, String(c.value)]));

/**
 * Flanking and surrounding live in the talents themselves (their own transferred effects, which the sheet lists with the
 * other talent effects and cannot delete): the module only switches them on and off. The talent's effects are adopted by
 * the flag `auto` (+ `step` for flanking); missing ones are created on the talent.
 * `state`: flank = how many allies (0-FLANK_MAX), surround = the target's name or null.
 */
async function settleTalentEffects(talent, kind, state) {
  if (!talent) return;
  const base = { sourceType: "talent", specialDuration: "None", notDeletable: true };
  const flagsOf = extra => ({ ...base, [MODULE_ID]: { [AUTO_FLAG]: kind, ...extra } });
  const mine = talent.effects.filter(effect => effect.getFlag(MODULE_ID, AUTO_FLAG) === kind);
  const creates = [];
  const updates = [];

  if (kind === "flank") {
    for (let step = 1; step <= FLANK_MAX; step++) {
      const effect = mine.find(e => e.getFlag(MODULE_ID, "step") === step)
        ?? talent.effects.find(e => !e.getFlag(MODULE_ID, AUTO_FLAG)
          && e.changes.some(c => c.key === FLANK_KEY && String(c.value) === String(step)));
      const disabled = step !== state;
      if (!effect) {
        creates.push({
          name: `${t("FlankName")} +${step}`, img: talent.img, transfer: true, disabled, flags: flagsOf({ step }),
          changes: [{ key: FLANK_KEY, mode: CONST.ACTIVE_EFFECT_MODES.ADD, value: String(step) }]
        });
      } else if (effect.disabled !== disabled || effect.getFlag(MODULE_ID, AUTO_FLAG) !== kind) {
        updates.push({ _id: effect.id, disabled, [`flags.${MODULE_ID}`]: { [AUTO_FLAG]: kind, step } });
      }
    }
  } else {
    // The boon is added to the roll against the linked enemy only, so the effect carries no change of its own.
    const effect = mine[0] ?? talent.effects.find(e => e.transfer) ?? talent.effects.contents[0];
    const name = state ? `${t("SurroundName")}: ${state}` : t("SurroundName");
    const disabled = !state;
    if (!effect) {
      creates.push({ name, img: talent.img, transfer: true, disabled, flags: flagsOf({}), changes: [] });
    } else if (effect.name !== name || effect.disabled !== disabled || effect.changes.length
      || effect.getFlag(MODULE_ID, AUTO_FLAG) !== kind) {
      updates.push({ _id: effect.id, name, disabled, changes: [], [`flags.${MODULE_ID}`]: { [AUTO_FLAG]: kind } });
    }
  }
  if (creates.length) await talent.createEmbeddedDocuments("ActiveEffect", creates);
  if (updates.length) await talent.updateEmbeddedDocuments("ActiveEffect", updates);
}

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

    // Flanking: the talent's own +1 / +2 effect is switched on (see settleTalentEffects)
    const flankTalent = talentOf(actor, FLANK_TALENT);
    if (flankTalent) {
      const count = member ? Math.min(alliesSharing(members, member).length, FLANK_MAX) : 0;
      await settleTalentEffects(flankTalent, "flank", count);
    }

    // Surrounding: the link lives on the token; a broken one is removed (the GM is the only writer).
    let surroundName = null;
    const targetId = token.getFlag(MODULE_ID, SURROUND_FLAG);
    if (targetId) {
      const target = members.get(targetId);
      if (member && target && !surroundCheck(members, member, target)) {
        surroundName = target.token.name;
      } else {
        await token.unsetFlag(MODULE_ID, SURROUND_FLAG);
      }
    }
    await settleTalentEffects(talentOf(actor, SURROUND_TALENT), "surround", surroundName);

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
    !effect.disabled && !effect.getFlag(MODULE_ID, AUTO_FLAG) && effect.changes.some(change => change.key === FLANK_KEY)));
  if (doubled.length) {
    ui.notifications.warn(game.i18n.format("CLUSTERSOMNIA.Zones.DoubledFlank", { names: doubled.map(a => a.name).join(", ") }));
  }
});

/* -------------------------------------------- */
/*  Surround: Token HUD button and the boon      */
/* -------------------------------------------- */

/** Sets (or clears, with no target) the surround link of a token toward the targeted token. */
async function toggleSurround(token, target = game.user.targets.first()) {
  const current = token.document.getFlag(MODULE_ID, SURROUND_FLAG);

  // No target, or the same one again: drop the link.
  if (current && (!target || target.document.id === current)) {
    await token.document.unsetFlag(MODULE_ID, SURROUND_FLAG);
    requestReconcileEverywhere();
    return;
  }
  const { members } = snapshot();
  const me = members.get(token.document.id);
  const them = target && members.get(target.document.id);
  // Say what is actually missing, with names: a bare "target an enemy" hid a missing fight or a wrong side.
  const names = { name: token.name, target: target?.name ?? "" };
  let reason;
  if (!target) reason = "NoTarget";
  else if (!members.size) reason = "NoFight";
  else if (!me) reason = "SelfNotInFight";
  else if (!them) reason = "TargetNotInFight";
  else reason = surroundCheck(members, me, them);
  if (reason) return ui.notifications.warn(game.i18n.format(`CLUSTERSOMNIA.Zones.Cant${reason}`, names));
  await token.document.setFlag(MODULE_ID, SURROUND_FLAG, target.document.id);
  requestReconcileEverywhere();
}

/**
 * For macros and windows: makes `token` surround `target` (both Token placeables), or drops the link with no target.
 * The surrounded enemy also becomes the user's target, because the boon only applies to attacks on it.
 * Returns true when the link was set.
 */
export async function setSurround(token, target = null) {
  if (!target) {
    if (token.document.getFlag(MODULE_ID, SURROUND_FLAG)) await toggleSurround(token, null);
    return false;
  }
  // Moving to another target is a set, so a link to the same one is not toggled off.
  if (token.document.getFlag(MODULE_ID, SURROUND_FLAG) === target.document.id) {
    target.setTarget(true, { releaseOthers: true });
    return true;
  }
  await toggleSurround(token, target);
  const ok = token.document.getFlag(MODULE_ID, SURROUND_FLAG) === target.document.id;
  if (ok) target.setTarget(true, { releaseOthers: true });
  return ok;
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
  // Name who it acts on, mirroring toggleSurround: the link is dropped with no target or the same one, else it moves.
  const linkedId = token.document.getFlag(MODULE_ID, SURROUND_FLAG);
  const aimed = game.user.targets.first();
  const dropping = active && (!aimed || aimed.document.id === linkedId);
  const who = dropping ? canvas.scene.tokens.get(linkedId)?.name : aimed?.name;
  button.dataset.tooltip = dropping
    ? (who ? game.i18n.format("CLUSTERSOMNIA.Zones.SurroundOffNamed", { name: who }) : t("SurroundOff"))
    : (who ? game.i18n.format("CLUSTERSOMNIA.Zones.SurroundOnNamed", { name: who }) : t("SurroundOn"));
  button.innerHTML = `<i class="fas fa-arrows-to-circle"></i>`;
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
    const surround = talentOf(this, SURROUND_TALENT)?.effects
      .find(e => !e.disabled && e.getFlag(MODULE_ID, AUTO_FLAG) === "surround");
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
  const row = (value, label) => `&nbsp;&nbsp;&nbsp;&nbsp;• ${value} <i>(${calmGlyphs(escape(label))})</i><br>`;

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
