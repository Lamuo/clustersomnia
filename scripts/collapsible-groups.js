const MODULE_ID = "clustersomnia";

/**
 * Collapsible groups on the actor sheets. In the talents and magic tabs the system lists the items under a heading
 * (a path or group of talents: "Unione", "Dia"...; a tradition of spells) as flat siblings, with no container. Each
 * heading becomes a button that hides the rows up to the next heading, with how many are inside in brackets. Which
 * groups are folded is remembered per client, by actor and group (client setting `groupsCollapsed`
 * `{ [actorId]: ["<tab>:<heading>"] }`), because the sheet is drawn again after every change.
 */
const TABS = ["talents", "magic"];
const HEADING = ".dl-text-header-lower";

const folded = () => game.settings.get(MODULE_ID, "groupsCollapsed") ?? {};

async function remember(actorId, key, collapsed) {
  const all = foundry.utils.deepClone(folded());
  const keys = new Set(all[actorId] ?? []);
  if (collapsed) keys.add(key);
  else keys.delete(key);
  if (keys.size) all[actorId] = [...keys];
  else delete all[actorId];
  await game.settings.set(MODULE_ID, "groupsCollapsed", all);
}

Hooks.once("init", () => {
  game.settings.register(MODULE_ID, "groupsCollapsed", { scope: "client", config: false, type: Object, default: {} });
});

Hooks.on("renderActorSheet", (sheet, html) => {
  const actorId = sheet.actor?.id;
  if (!actorId) return;
  const root = html[0] ?? html;
  const closed = new Set(folded()[actorId] ?? []);

  for (const tabName of TABS) {
    const tab = root.querySelector(`.tab[data-tab="${tabName}"]`);
    if (!tab) continue;
    for (const heading of tab.querySelectorAll(HEADING)) {
      if (heading.dataset.csGroup) continue;
      // The rows of the group: everything up to the next heading.
      const rows = [];
      for (let el = heading.nextElementSibling; el && !el.matches(`${HEADING}, .dl-text-header-upper`); el = el.nextElementSibling) {
        if (el.matches(".dl-item-row")) rows.push(el);
      }
      if (!rows.length) continue;

      const key = `${tabName}:${heading.textContent.trim()}`;
      heading.dataset.csGroup = key;
      heading.classList.add("cs-group-heading");
      heading.tabIndex = 0;
      heading.setAttribute("role", "button");
      const chevron = Object.assign(document.createElement("i"), { className: "fas fa-chevron-down cs-group-chevron" });
      const count = Object.assign(document.createElement("span"), { className: "cs-group-count", textContent: `(${rows.length})` });
      heading.prepend(chevron);
      heading.append(count);

      const apply = collapsed => {
        heading.classList.toggle("cs-group-collapsed", collapsed);
        heading.setAttribute("aria-expanded", String(!collapsed));
        heading.title = collapsed ? "Clicca per espandere" : "Clicca per comprimere";
        for (const row of rows) row.classList.toggle("cs-group-hidden", collapsed);
      };
      apply(closed.has(key));

      const toggle = () => {
        const collapsed = !heading.classList.contains("cs-group-collapsed");
        apply(collapsed);
        remember(actorId, key, collapsed);
      };
      heading.addEventListener("click", toggle);
      heading.addEventListener("keydown", event => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        toggle();
      });
    }
  }
});
