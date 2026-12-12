// The attack card lists where its boons and banes come from ("Vantaggi/Svantaggi Attacco": • +1 (Training), • +-2
// (Two weapons)...) but never adds them up. This puts a small chip with the balance on that heading's own line; the
// card's text and layout are untouched. Cards without such a list are left alone.

const ENTRY = /^\s*•\s*\+?\s*([-−–]?\d+)/;
const signed = n => (n < 0 ? "−" : n > 0 ? "+" : "") + Math.abs(n);

Hooks.on("renderChatMessage", (_message, html) => {
  const root = html[0] ?? html;
  // A bane is written "+-2" or "+ -1d6": show it as a plain "-2" / "-1d6".
  // The true minus sign (U+2212) is as wide as "+", so the numbers of boons and banes line up.
  const tidy = text => text.replace(/\+\s*[-−]/g, "−");
  for (const el of root.querySelectorAll(".dice-formula")) {
    if (el.children.length === 0 && /\+\s*[-−]/.test(el.textContent)) el.textContent = tidy(el.textContent);
  }
  for (const body of root.querySelectorAll(".description .body")) {
    for (const node of body.childNodes) {
      if (node.nodeType === Node.TEXT_NODE && /•\s*\+?\s*[-−–]/.test(node.textContent)) {
        // The en dash is as wide as "+" in the chat font (the true minus is 0.65px wider and pushes the digit off).
        node.textContent = node.textContent.replace(/•(\s*)\+?\s*[-−–]/g, "•$1–");
      }
    }
  }
  for (const body of root.querySelectorAll(".description .body")) {
    if (body.querySelector(".cs-boba-chip")) continue;
    let boons = 0, banes = 0, heading = null;
    for (const node of body.childNodes) {
      if (node.nodeType !== Node.TEXT_NODE) continue;
      const match = node.textContent.match(ENTRY);
      if (match) {
        const n = Number(match[1].replace(/[−–]/, "-"));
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
