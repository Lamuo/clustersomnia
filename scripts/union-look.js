import {
  CUTIN_STYLES, CUTIN_SKINS, CUTIN_SIDES, CUTIN_ENTRANCES, CUTIN_SHAKES, LOOK_DEFAULTS,
  lookOf, buildCutin, cutinFonts, currentMoveName, playUnionCutin
} from "./union-cutin.js";
import { setWorldSetting } from "./settings-relay.js";

const MODULE_ID = "clustersomnia";
const esc = value => Handlebars.Utils.escapeExpression(value);

/**
 * The look window of a union move: everything a pair can choose about its cut-in, in four tabs, under a live stage that
 * shows the result as it is edited (the real cut-in element at its resting frame, drawn at the size of the screen and
 * scaled down, so what is seen is what plays). Nothing is written until "Salva"; "Prova a schermo" plays it for real
 * on this screen, sound included. The data is the pair's entry in `unionMoves`, see union-cutin.js for the fields.
 */

const TABS = [
  { id: "art", label: "Immagine", icon: "fa-image" },
  { id: "band", label: "Fascia", icon: "fa-layer-group" },
  { id: "text", label: "Testo", icon: "fa-font" },
  { id: "motion", label: "Movimento", icon: "fa-bolt" }
];

/**
 * The sliders. `fromDraft` is what the slider shows for a value of the look, `toDraft` the way back; "Trasparenza" runs
 * the opposite way to the stored opacity, so that more to the right is more see-through.
 */
const SLIDERS = {
  opacity: { name: "Trasparenza", min: 0, max: 85, step: 5, toDraft: v => 1 - v / 100, fromDraft: d => Math.round((1 - d) * 100), text: v => `${v}%` },
  veil: { name: "Velo scuro", min: 0, max: 100, step: 5, toDraft: v => v / 100, fromDraft: d => Math.round(d * 100), text: v => `${v}%` },
  titleSize: { name: "Dimensione", min: 60, max: 140, step: 5, toDraft: v => v / 100, fromDraft: d => Math.round(d * 100), text: v => `${v}%` },
  tilt: { name: "Inclinazione", min: -10, max: 10, step: 1, toDraft: v => v, fromDraft: d => Math.round(d), text: v => `${v}°` },
  duration: { name: "Durata", min: 20, max: 80, step: 2, toDraft: v => v * 100, fromDraft: d => Math.round(d / 100), text: v => `${(v / 10).toFixed(1)} s` }
};

const seg = (field, table, extra = "") => `
  <div class="sl-seg ${extra}" data-field="${field}">
    ${Object.entries(table).map(([id, o]) => `
      <button type="button" class="sl-opt" data-value="${id}"><i class="fas ${o.icon}"></i><span>${o.label}</span></button>`).join("")}
  </div>`;

const skinGrid = () => `
  <div class="sl-seg sl-skins" data-field="skin">
    ${Object.entries(CUTIN_SKINS).map(([id, o]) => `
      <button type="button" class="sl-opt" data-value="${id}">
        <span class="sl-swatch" style="background: linear-gradient(135deg, ${o.colors[0]}, ${o.colors[1]})"></span>
        <span>${o.label}</span>
      </button>`).join("")}
  </div>`;

const slider = field => `
  <label class="sl-row">
    <span class="sl-name">${SLIDERS[field].name}</span>
    <input type="range" data-field="${field}" min="${SLIDERS[field].min}" max="${SLIDERS[field].max}" step="${SLIDERS[field].step}">
    <output></output>
  </label>`;

const row = (name, control) => `
  <div class="sl-row"><span class="sl-name">${name}</span>${control}</div>`;

function markup() {
  const shakes = Object.fromEntries(CUTIN_SHAKES.map((s, i) => [i, { label: s.label, icon: s.amp ? "fa-wave-square" : "fa-minus" }]));
  const fonts = cutinFonts().map(name => `<option value="${esc(name)}" style="font-family: '${esc(name)}'">${esc(name)}</option>`).join("");
  return `
  <div class="sl">
    <div class="sl-stage"><button type="button" class="sl-play"><i class="fas fa-play"></i> Prova a schermo</button></div>
    <nav class="sl-tabs">
      ${TABS.map(t => `<button type="button" class="sl-tab" data-tab="${t.id}"><i class="fas ${t.icon}"></i><span>${t.label}</span></button>`).join("")}
    </nav>
    <div class="sl-panels">
      <section class="sl-panel" data-tab="art">
        ${row("Art", seg("style", CUTIN_STYLES))}
        <div class="sl-row sl-tint">
          <span class="sl-name">Colori</span>
          <label class="sl-color"><input type="color" data-color="0"><span>Primario</span></label>
          <label class="sl-color"><input type="color" data-color="1"><span>Accent</span></label>
        </div>
        ${row("Skin", "")}
        ${skinGrid()}
      </section>
      <section class="sl-panel" data-tab="band">
        ${row("Lato", seg("side", CUTIN_SIDES))}
        ${slider("opacity")}
        ${slider("veil")}
      </section>
      <section class="sl-panel" data-tab="text">
        ${row("Font", `<select class="sl-font"><option value="">(predefinito)</option>${fonts}</select>`)}
        ${row("Colore", `<label class="sl-color"><input type="color" data-field="textColor"><span class="sl-hex"></span></label><button type="button" class="sl-reset" data-reset="textColor" title="Torna al bianco"><i class="fas fa-rotate-left"></i></button>`)}
        ${slider("titleSize")}
        ${slider("tilt")}
      </section>
      <section class="sl-panel" data-tab="motion">
        ${row("Entrata", seg("enter", CUTIN_ENTRANCES))}
        ${slider("duration")}
        ${row("Tremolio", seg("shake", shakes))}
        ${row("Suono", `<button type="button" class="sl-pick"><i class="fas fa-music"></i><span></span></button><button type="button" class="sl-reset" data-reset="sound" title="Togli il suono"><i class="fas fa-xmark"></i></button>`)}
      </section>
    </div>
  </div>`;
}

/** Opens the window for the pair `key`. `onSaved` runs after a successful save (the caller redraws). */
export async function openLookDialog(key, onSaved) {
  const saved = game.settings.get(MODULE_ID, "unionMoves")?.[key];
  if (!saved) return;

  const draft = lookOf(saved);
  // Opacity and colours follow the skin until the pair picks its own.
  const touched = { opacity: saved.opacity != null, colors: Array.isArray(saved.colors) };
  let tab = "art";

  const payload = () => ({
    style: draft.style, skin: draft.skin, opacity: draft.opacity,
    colors: draft.style === "tint" ? [...draft.colors] : undefined,
    side: draft.side, enter: draft.enter, duration: draft.duration, shake: draft.shake,
    textColor: draft.textColor, veil: draft.veil, titleSize: draft.titleSize, tilt: draft.tilt,
    font: draft.font || undefined, sound: draft.sound || undefined
  });
  const preview = () => ({ ...saved, ...payload() });

  const save = async () => {
    const moves = foundry.utils.deepClone(game.settings.get(MODULE_ID, "unionMoves") ?? {});
    const move = moves[key];
    if (!move) return;
    move.style = draft.style;
    move.skin = draft.skin;
    if (touched.opacity) move.opacity = Math.round(draft.opacity * 100) / 100;
    else delete move.opacity;
    if (draft.style === "tint") move.colors = [...draft.colors];
    else delete move.colors;
    // Anything left at its default is not stored, so the saved data holds only what the pair chose.
    for (const [name, fallback] of Object.entries(LOOK_DEFAULTS)) {
      const value = draft[name];
      if (value === fallback || value === "") delete move[name];
      else move[name] = typeof value === "number" ? Math.round(value * 100) / 100 : value;
    }
    try { await setWorldSetting("unionMoves", moves); } catch { return; }
    onSaved?.();
  };

  await foundry.applications.api.DialogV2.wait({
    window: { title: `Aspetto: ${currentMoveName(saved)}`, icon: "fas fa-swatchbook" },
    position: { width: 600 },
    content: markup(),
    rejectClose: false,
    render: (_event, dialog) => {
      // Foundry passes the dialog element itself here (the application in other versions).
      const root = dialog.element ?? dialog;
      const $ = selector => root.querySelector(selector);
      const $$ = selector => [...root.querySelectorAll(selector)];

      // --- the live stage: the real cut-in at screen size, scaled to the width of the box.
      const stage = $(".sl-stage");
      stage.style.aspectRatio = `${window.innerWidth} / ${window.innerHeight}`;
      const fit = () => stage.style.setProperty("--stage-scale", String(stage.clientWidth / window.innerWidth));
      new ResizeObserver(fit).observe(stage);
      fit();
      let run = 0;
      let timer = 0;
      const drawStage = async () => {
        const mine = ++run;
        const frame = await buildCutin(key, preview(), { preview: true });
        if (!frame || mine !== run) return;
        stage.querySelector(".cs-cutin")?.remove();
        stage.prepend(frame);
      };
      const queueStage = () => { clearTimeout(timer); timer = setTimeout(drawStage, 60); };

      // --- draft -> controls
      const sync = () => {
        for (const group of $$(".sl-seg")) {
          for (const opt of group.querySelectorAll(".sl-opt")) {
            opt.classList.toggle("on", String(draft[group.dataset.field]) === opt.dataset.value);
          }
        }
        for (const input of $$("input[type=range]")) {
          const ui = SLIDERS[input.dataset.field];
          const value = ui.fromDraft(draft[input.dataset.field]);
          input.value = value;
          input.nextElementSibling.textContent = ui.text(value);
        }
        for (const input of $$("input[data-color]")) input.value = draft.colors[Number(input.dataset.color)];
        $(".sl-tint").hidden = draft.style !== "tint";
        $("input[data-field=textColor]").value = draft.textColor;
        $(".sl-hex").textContent = draft.textColor;
        $(".sl-font").value = draft.font;
        $(".sl-pick span").textContent = draft.sound ? decodeURIComponent(draft.sound.split("/").pop()) : "Scegli un file audio…";
        $("[data-reset=sound]").hidden = !draft.sound;
        for (const t of $$(".sl-tab")) t.classList.toggle("on", t.dataset.tab === tab);
        for (const p of $$(".sl-panel")) p.hidden = p.dataset.tab !== tab;
        queueStage();
      };

      // --- controls -> draft
      for (const t of $$(".sl-tab")) t.addEventListener("click", () => { tab = t.dataset.tab; sync(); });
      for (const opt of $$(".sl-opt")) {
        opt.addEventListener("click", () => {
          const field = opt.closest("[data-field]").dataset.field;
          draft[field] = field === "shake" ? Number(opt.dataset.value) : opt.dataset.value;
          if (field === "skin") {
            if (!touched.opacity) draft.opacity = CUTIN_SKINS[draft.skin].opacity;
            if (!touched.colors) draft.colors = [...CUTIN_SKINS[draft.skin].colors];
          }
          sync();
        });
      }
      for (const input of $$("input[type=range]")) {
        input.addEventListener("input", () => {
          const field = input.dataset.field;
          if (field === "opacity") touched.opacity = true;
          draft[field] = SLIDERS[field].toDraft(Number(input.value));
          sync();
        });
      }
      for (const input of $$("input[data-color]")) {
        input.addEventListener("input", () => {
          touched.colors = true;
          draft.colors[Number(input.dataset.color)] = input.value;
          queueStage();
        });
      }
      $("input[data-field=textColor]").addEventListener("input", event => { draft.textColor = event.target.value; sync(); });
      $(".sl-font").addEventListener("change", event => { draft.font = event.target.value; sync(); });
      for (const button of $$("[data-reset]")) {
        button.addEventListener("click", () => { draft[button.dataset.reset] = LOOK_DEFAULTS[button.dataset.reset]; sync(); });
      }
      $(".sl-pick").addEventListener("click", () => {
        new FilePicker({
          type: "audio",
          current: draft.sound || `modules/${MODULE_ID}/art/union/`,
          callback: path => { draft.sound = path; sync(); }
        }).browse();
      });
      $(".sl-play").addEventListener("click", () => playUnionCutin(key, { move: preview() }));

      sync();
    },
    buttons: [
      { action: "save", label: "Salva", icon: "fas fa-check", default: true, callback: save },
      { action: "cancel", label: "Annulla", icon: "fas fa-xmark" }
    ]
  });
}
