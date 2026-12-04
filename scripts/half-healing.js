const MODULE_ID = "clustersomnia";

// Half healing (the chat button "Apply half healing", and a right click on the healing rate box) heals the healing
// rate divided by two. The system leaves it as a fraction (rate 9 -> 4.5) and `increaseDamage` floors the NEW damage
// total, which turns the half into a bigger heal: 10 damage - 4.5 = 5.5 -> 5, so 5 points came back. The half is now
// rounded down before it is applied (rate 9 -> 4). Full healing is untouched.
Hooks.once("ready", () => {
  const proto = CONFIG.Actor.documentClass.prototype;
  const original = proto.applyHealing;
  if (typeof original !== "function" || typeof proto.increaseDamage !== "function") {
    return console.warn(`${MODULE_ID} | applyHealing not found: half healing rounding is off`);
  }

  proto.applyHealing = function (fullHealingRate, ...rest) {
    if (fullHealingRate) return original.call(this, fullHealingRate, ...rest);
    const rate = Number(this.system?.characteristics?.health?.healingrate) || 0;
    return this.increaseDamage(-Math.floor(rate / 2));
  };
});
