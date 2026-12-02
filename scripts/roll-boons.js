// The attack card lists where its boons and banes come from ("Vantaggi/Svantaggi Attacco": • +1 (Training), • +-2
// (Two weapons)...) but never adds them up. This puts a small chip with the balance on that heading's own line; the
// card's text and layout are untouched. Cards without such a list are left alone.

const ENTRY = /^\s*•\s*\+?\s*(-?\d+)/;
const signed = n => (n < 0 ? "−" : n > 0 ? "+" : "") + Math.abs(n);

Hooks.on("renderChatMessage", (_message, html) => {
  const root = html[0] ?? html;
  for (const body of root.querySelectorAll(".description .body")) {
    if (body.querySelector(".cs-boba-chip")) continue;
    let boons = 0, banes = 0, heading = null;
    for (const node of body.childNodes) {
      if (node.nodeType !== Node.TEXT_NODE) continue;
      const match = node.textContent.match(ENTRY);
      if (match) {
        const n = Number(match[1]);
        if (n > 0) boons += n; else banes -= n;
      } else if (!heading && node.textContent.trim()) heading = node;
    }
    if (!heading || (!boons && !banes)) continue;

    const net = boons - banes;
    const chip = Object.assign(document.createElement("span"), {
      className: `cs-boba-chip ${net > 0 ? "cs-boba-boon" : net < 0 ? "cs-boba-bane" : "cs-boba-even"}`,
      textContent: signed(net),
      title: `${game.i18n.localize("CLUSTERSOMNIA.RollBoons")} ${signed(boons)}, ${game.i18n.localize("CLUSTERSOMNIA.RollBanes")} ${signed(-banes)}`
    });
    heading.after(chip);
  }
});
