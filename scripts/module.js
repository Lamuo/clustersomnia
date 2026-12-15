import "./folder-permissions.js";
import "./folder-relay.js";
import "./gm-console.js";
import "./compendium-filters.js";
import "./prepared-spells.js";
import "./collapsible-groups.js";
import "./effect-tabs.js";
import "./union-meter.js";
import "./combat-party.js";
import "./personal-card.js";
import "./sheet-popout.js";
import "./quickref.js";
import "./party-inventory.js";
import "./party-toggle.js";
import "./weapon-size-damage.js";
import "./zones.js";
import "./zone-overlay.js";
import "./zone-summary.js";
import "./zone-move.js";
import "./zone-looks.js";
import "./zone-free-attacks.js";
import "./zone-fast.js";
import "./zone-area-app.js";
import "./item-area.js";
import "./zone-config-app.js";
import "./zone-drag.js";
import "./damage-types.js";
import "./challenge-requests.js";
import "./healing-options.js";
import "./health-guard.js";
import "./half-healing.js";
import "./roll-dialog.js";
import "./roll-boons.js";
import "./damage-sources.js";
import "./damage-add.js";
import "./weapon-pairs.js";
import "./pair-card.js";
import "./pair-roll.js";
import "./pair-config.js";
import "./temp-hp.js";
import "./token-bar.js";
import "./alsa.js";
import "./alsa-weapons.js";
import "./alsa-armor.js";
import "./actor-custom-app.js";
import "./attribute-pick.js";
import "./token-specializations.js";
import "./range-check.js";

const FLAG_NAMESPACE = "clustersomnia";
const LEGACY_FLAG_NAMESPACE = "my-tracker";

Hooks.once("init", () => {
  console.log(`${FLAG_NAMESPACE} | Initializing SotDL Tracker`);
});

// One-time migration: tracker data used to live under the standalone
// "my-tracker" module's flag scope. That module no longer exists, so
// Foundry rejects reads/writes against it — copy any leftover data across.
Hooks.once("ready", async () => {
  if (!game.user.isGM) return;
  for (const actor of game.actors) {
    const legacy = foundry.utils.getProperty(actor, `flags.${LEGACY_FLAG_NAMESPACE}`);
    if (!legacy) continue;

    const updates = {};
    if (legacy.counters !== undefined && foundry.utils.getProperty(actor, `flags.${FLAG_NAMESPACE}.counters`) === undefined) {
      updates[`flags.${FLAG_NAMESPACE}.counters`] = legacy.counters;
    }
    if (legacy.displayedEffectIds !== undefined && foundry.utils.getProperty(actor, `flags.${FLAG_NAMESPACE}.displayedEffectIds`) === undefined) {
      updates[`flags.${FLAG_NAMESPACE}.displayedEffectIds`] = legacy.displayedEffectIds;
    }
    if (Object.keys(updates).length) {
      await actor.update(updates);
    }
  }
});

// The Token HUD button for the Tracker is gone: the Tracker is the first tab of the panel opened by the Custom
// button (actor-custom-app.js).
