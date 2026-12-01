import {
  CUTIN_STYLES, CUTIN_SKINS, CUTIN_SIDES, CUTIN_MOTIONS, CUTIN_EXITS, CUTIN_DIRS, CUTIN_EASES, CUTIN_SHAKES, CUTIN_TITLEFX,
  LOOK_DEFAULTS, RANGES, lookOf, autoArtDrift, totalMs, buildCutin, cutinFonts, currentMoveName, playUnionCutin
} from "./union-cutin.js";
import { setWorldSetting } from "./settings-relay.js";

const MODULE_ID = "clustersomnia";
const esc = value => Handlebars.Utils.escapeExpression(value);

/**
 * The look window of a union move: everything a pair can choose about its cut-in, in four tabs, under a live stage that
 * shows the result as it is edited (the real cut-in element at its resting frame, drawn at the size of the screen and
 * scaled down, so what is seen is what plays). Nothing is written until "Salva"; "Prova a schermo" plays it for real
 * on this screen, sound included. The data is the pair's entry in `unionMoves`, see union-cutin.js for the fields.
 *
 * The strip under the panels copies the look of this pair, pastes it into another one (a look is everything but the art and
 * the art's style: those depend on the picture) and applies it to every other pair at once.
 *
 * The "Animazione" tab has a timeline (enter, hold, exit) on a fixed scale of MAX_TOTAL ms, dragged by the right edge of
 * each part, and below it the style of the entrance and of the exit (one list for both), the direction when the style has
 * one, and the other options of the movement.
 */

const TABS = [
  { id: "art", label: "Immagine", icon: "fa-image" },
  { id: "band", label: "Fascia", icon: "fa-layer-group" },
  { id: "text", label: "Testo", icon: "fa-font" },
  { id: "motion", label: "Animazione", icon: "fa-bolt" }
];

/** The timeline: the three parts, the scale it is drawn on and the size of one step of the handles. */
const PARTS = ["enterMs", "holdMs", "exitMs"];
const MAX_TOTAL = PARTS.reduce((sum, part) => sum + RANGES[part][1], 0);
const STEP_MS = 50;
const PART_NAMES = { enterMs: "Entra", holdMs: "Resta", exitMs: "Esce" };

/**
 * The sliders. `fromDraft` is what the slider shows for a value of the look, `toDraft` the way back; "Trasparenza" runs
 * the opposite way to the stored opacity, so that more to the right is more see-through.
 */
const SLIDERS = {
  opacity: { name: "Trasparenza", min: 0, max: 85, step: 5, toDraft: v => 1 - v / 100, fromDraft: d => Math.round((1 - d) * 100), text: v => `${v}%` },
  veil: { name: "Velo scuro", min: 0, max: 100, step: 5, toDraft: v => v / 100, fromDraft: d => Math.round(d * 100), text: v => `${v}%` },
  titleSize: { name: "Dimensione", min: 60, max: 140, step: 5, toDraft: v => v / 100, fromDraft: d => Math.round(d * 100), text: v => `${v}%` },
  tilt: { name: "Inclinazione", min: -10, max: 10, step: 1, toDraft: v => v, fromDraft: d => Math.round(d), text: v => `${v}°` }
};

/** The look copied last, kept for this session: `{ look, touched }` (what the window holds, and which values are the pair's own). */
let clipboard = null;

const round2 = value => Math.round(value * 100) / 100;

/**
 * Writes a look onto a stored move (never its art style: that depends on the picture). The slab's colours are stored only
 * when the pair chose them; otherwise it takes the texture's. What is left at its default is not stored, so the data holds
 * only what was chosen.
 */
function writeLook(move, look, touched) {
  move.skin = look.skin;
  if (touched.opacity) move.opacity = round2(look.opacity);
  else delete move.opacity;
  if (touched.colors) move.colors = [...look.colors];
  else delete move.colors;
  if (touched.artDrift) move.artDrift = look.artDrift;
  else delete move.artDrift;
  delete move.duration;
  for (const [name, fallback] of Object.entries(LOOK_DEFAULTS)) {
    const value = look[name];
    if (value === fallback || value === "") delete move[name];
    else move[name] = typeof value === "number" ? round2(value) : value;
  }
  // A direction is kept only where its style has one.
  if (!CUTIN_MOTIONS[look.enter]?.dir) delete move.enterDir;
  if (look.exit !== "slide") delete move.exitDir;
}

/** Where the slab's colours come from: the texture's own, or the pair's. A control of the window, not a stored field. */
const COLOR_MODES = {
  auto: { label: "Della texture", icon: "fa-swatchbook" },
  custom: { label: "Scelti da te", icon: "fa-palette" }
};

const seconds = ms => `${Number((ms / 1000).toFixed(2))} s`.replace(".", ",");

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

const row = (name, control, attrs = "") => `
  <div class="sl-row" ${attrs}><span class="sl-name">${name}</span>${control}</div>`;

const toggle = (field, label) => `
  <label class="sl-switch"><input type="checkbox" data-bool="${field}"><span>${label}</span></label>`;

/** The timeline: three blocks and a handle on the right edge of each, drawn from the draft by `syncTime`. */
const timeline = () => `
  <div class="sl-time">
    <div class="sl-track">
      <div class="sl-block in" data-part="enterMs"></div>
      <div class="sl-block hold" data-part="holdMs"></div>
      <div class="sl-block out" data-part="exitMs"></div>
      ${PARTS.map(part => `<button type="button" class="sl-grip" data-grip="${part}" role="slider" aria-label="${PART_NAMES[part]}: durata" aria-valuemin="${RANGES[part][0]}" aria-valuemax="${RANGES[part][1]}"></button>`).join("")}
    </div>
    <div class="sl-ruler"></div>
    <div class="sl-readout">
      <span><i style="background: rgb(45 224 196 / 0.38)"></i>Entra <b data-out="enterMs"></b></span>
      <span><i style="background: rgb(255 255 255 / 0.18)"></i>Resta <b data-out="holdMs"></b></span>
      <span><i style="background: rgb(45 224 196 / 0.2)"></i>Esce <b data-out="exitMs"></b></span>
      <span>Totale <b data-out="total"></b></span>
    </div>
  </div>`;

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
        ${row("Texture", "")}
        ${skinGrid()}
        ${row("Colori", seg("colorMode", COLOR_MODES))}
        <div class="sl-row sl-tint">
          <span class="sl-name"></span>
          <label class="sl-color"><input type="color" data-color="0"><span>Primario</span></label>
          <label class="sl-color"><input type="color" data-color="1"><span>Accent</span></label>
        </div>
      </section>
      <section class="sl-panel" data-tab="band">
        ${row("Posizione", seg("side", CUTIN_SIDES))}
        ${slider("opacity")}
        ${slider("veil")}
        ${row("", toggle("veilTint", "Velo colorato come la fascia"))}
      </section>
      <section class="sl-panel" data-tab="text">
        ${row("Font", `<select class="sl-font"><option value="">(predefinito)</option>${fonts}</select>`)}
        ${row("Titolo", seg("titleFx", CUTIN_TITLEFX))}
        ${row("Colore", `<label class="sl-color"><input type="color" data-field="textColor"><span class="sl-hex"></span></label><button type="button" class="sl-reset" data-reset="textColor" title="Torna al bianco"><i class="fas fa-rotate-left"></i></button>`)}
        ${slider("titleSize")}
        ${slider("tilt")}
      </section>
      <section class="sl-panel" data-tab="motion">
        ${timeline()}
        ${row("Entra", seg("enter", CUTIN_MOTIONS))}
        ${row("Da", seg("enterDir", CUTIN_DIRS), 'data-row="enterDir"')}
        ${row("Esce", seg("exit", CUTIN_EXITS))}
        ${row("Verso", seg("exitDir", CUTIN_DIRS), 'data-row="exitDir"')}
        ${row("Suono", `<button type="button" class="sl-pick"><i class="fas fa-music"></i><span></span></button><button type="button" class="sl-reset" data-reset="sound" title="Togli il suono"><i class="fas fa-xmark"></i></button>`)}
        <details class="sl-more">
          <summary><span>Altro</span><span class="sl-summary"></span></summary>
          <div class="sl-more-body">
            ${row("Carattere", seg("ease", CUTIN_EASES))}
            ${row("Tremolio", seg("shake", shakes))}
            ${row("Effetti", `<div class="sl-switches">${toggle("flash", "Lampo bianco all'arrivo")}${toggle("artDrift", "L'art scivola di lato")}</div>`)}
          </div>
        </details>
      </section>
    </div>
    <div class="sl-tools">
      <button type="button" class="sl-tool" data-tool="copy"><i class="fas fa-copy"></i><span>Copia aspetto</span></button>
      <button type="button" class="sl-tool" data-tool="paste"><i class="fas fa-paste"></i><span>Incolla aspetto</span></button>
      <button type="button" class="sl-tool" data-tool="all"><i class="fas fa-clone"></i><span>Applica a tutte le coppie</span></button>
    </div>
  </div>`;
}

/** Opens the window for the pair `key`. `onSaved` runs after a successful save (the caller redraws). */
export async function openLookDialog(key, onSaved) {
  const saved = game.settings.get(MODULE_ID, "unionMoves")?.[key];
  if (!saved) return;

  const draft = lookOf(saved);
  // Opacity, colours and the art's glide follow the skin / the entrance until the pair picks its own.
  const touched = { opacity: saved.opacity != null, colors: Array.isArray(saved.colors), artDrift: typeof saved.artDrift === "boolean" };
  let tab = "art";

  const payload = () => ({
    style: draft.style, skin: draft.skin, opacity: draft.opacity,
    colors: touched.colors ? [...draft.colors] : undefined,
    side: draft.side, enter: draft.enter, enterDir: draft.enterDir, exit: draft.exit, exitDir: draft.exitDir,
    enterMs: draft.enterMs, holdMs: draft.holdMs, exitMs: draft.exitMs, ease: draft.ease, flash: draft.flash,
    artDrift: touched.artDrift ? draft.artDrift : undefined, shake: draft.shake,
    textColor: draft.textColor, veil: draft.veil, veilTint: draft.veilTint, titleSize: draft.titleSize, titleFx: draft.titleFx, tilt: draft.tilt,
    font: draft.font || undefined, sound: draft.sound || undefined
  });
  // `duration` and the old entrance names belong to older versions: the draft already holds what they meant.
  const preview = () => ({ ...saved, duration: undefined, ...payload() });

  const save = async () => {
    const moves = foundry.utils.deepClone(game.settings.get(MODULE_ID, "unionMoves") ?? {});
    const move = moves[key];
    if (!move) return;
    move.style = draft.style;
    writeLook(move, draft, touched);
    try { await setWorldSetting("unionMoves", moves); } catch { return; }
    onSaved?.();
  };

  // Copy, paste, apply to all. A snapshot holds the draft and which of its values are the pair's own.
  const snapshot = () => ({ look: foundry.utils.deepClone(draft), touched: { ...touched } });
  const paste = () => {
    if (!clipboard) return;
    for (const [name, value] of Object.entries(clipboard.look)) {
      if (name !== "style") draft[name] = Array.isArray(value) ? [...value] : value;
    }
    Object.assign(touched, clipboard.touched);
  };
  const applyToAll = async () => {
    const moves = foundry.utils.deepClone(game.settings.get(MODULE_ID, "unionMoves") ?? {});
    const targets = Object.keys(moves).filter(other => other !== key);
    if (!targets.length) return ui.notifications.info("Nessun'altra coppia ha una mossa assegnata.");
    const many = targets.length === 1 ? "1 altra coppia" : `${targets.length} altre coppie`;
    const ok = await foundry.applications.api.DialogV2.confirm({
      window: { title: "Applica a tutte le coppie", icon: "fas fa-clone" },
      content: `<p>L'aspetto che vedi qui sostituisce quello di ${many}. A ciascuna restano la mossa, l'art e lo stile dell'art.</p><p>Se hai scelto i colori della fascia vanno a tutte; altrimenti ogni coppia torna ai colori della sua texture.</p>`,
      yes: { label: "Applica", icon: "fas fa-check" },
      no: { label: "Annulla" },
      rejectClose: false
    });
    if (!ok) return;
    const { look, touched: own } = snapshot();
    for (const other of targets) writeLook(moves[other], look, own);
    try { await setWorldSetting("unionMoves", moves); } catch { return; }
    ui.notifications.info(`Aspetto applicato a ${many}.`);
  };

  await foundry.applications.api.DialogV2.wait({
    window: { title: `Aspetto: ${currentMoveName(saved)}`, icon: "fas fa-swatchbook" },
    position: { width: 700 },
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

      // --- the timeline: ruler once, blocks and handles from the draft (the stage doesn't depend on the timing)
      const ruler = $(".sl-ruler");
      for (let s = 1; s * 1000 <= MAX_TOTAL; s++) {
        const tick = document.createElement("span");
        tick.style.left = `${(s * 1000 / MAX_TOTAL) * 100}%`;
        tick.textContent = `${s} s`;
        ruler.append(tick);
      }
      const syncTime = () => {
        let start = 0;
        for (const part of PARTS) {
          const ms = draft[part];
          const block = $(`.sl-block[data-part=${part}]`);
          block.style.left = `${(start / MAX_TOTAL) * 100}%`;
          block.style.width = `${(ms / MAX_TOTAL) * 100}%`;
          block.textContent = seconds(ms);
          start += ms;
          const grip = $(`.sl-grip[data-grip=${part}]`);
          grip.style.left = `${(start / MAX_TOTAL) * 100}%`;
          grip.setAttribute("aria-valuenow", String(ms));
          grip.setAttribute("aria-valuetext", seconds(ms));
          $(`[data-out=${part}]`).textContent = seconds(ms);
        }
        $("[data-out=total]").textContent = seconds(totalMs(draft));
      };

      // --- draft -> controls
      const sync = () => {
        draft.colorMode = touched.colors ? "custom" : "auto";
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
        for (const input of $$("input[data-bool]")) input.checked = Boolean(draft[input.dataset.bool]);
        $(".sl-tint").hidden = !touched.colors;
        // A direction only for the styles that have one.
        $("[data-row=enterDir]").hidden = !CUTIN_MOTIONS[draft.enter]?.dir;
        $("[data-row=exitDir]").hidden = draft.exit !== "slide";
        $("input[data-field=textColor]").value = draft.textColor;
        $(".sl-hex").textContent = draft.textColor;
        $(".sl-font").value = draft.font;
        $(".sl-pick span").textContent = draft.sound ? decodeURIComponent(draft.sound.split("/").pop()) : "Scegli un file audio…";
        $("[data-reset=sound]").hidden = !draft.sound;
        for (const t of $$(".sl-tab")) t.classList.toggle("on", t.dataset.tab === tab);
        for (const p of $$(".sl-panel")) p.hidden = p.dataset.tab !== tab;
        // "Altro" says what is set inside it, so folded it doesn't hide a change.
        const set = [];
        if (draft.ease !== LOOK_DEFAULTS.ease) set.push(CUTIN_EASES[draft.ease].label.toLowerCase());
        if (draft.shake) set.push(`tremolio ${CUTIN_SHAKES[draft.shake].label.toLowerCase()}`);
        if (draft.flash) set.push("lampo");
        if (touched.artDrift) set.push(draft.artDrift ? "art che scivola" : "art ferma");
        $(".sl-summary").textContent = set.length ? `· ${set.join(", ")}` : "";
        $("[data-tool=paste]").disabled = !clipboard;
        syncTime();
        queueStage();
      };

      // --- controls -> draft
      for (const t of $$(".sl-tab")) t.addEventListener("click", () => { tab = t.dataset.tab; sync(); });
      for (const opt of $$(".sl-opt")) {
        opt.addEventListener("click", () => {
          const field = opt.closest("[data-field]").dataset.field;
          if (field === "colorMode") {
            touched.colors = opt.dataset.value === "custom";
            if (!touched.colors) draft.colors = [...CUTIN_SKINS[draft.skin].colors];
            sync();
            return;
          }
          draft[field] = field === "shake" ? Number(opt.dataset.value) : opt.dataset.value;
          if (field === "skin") {
            if (!touched.opacity) draft.opacity = CUTIN_SKINS[draft.skin].opacity;
            if (!touched.colors) draft.colors = [...CUTIN_SKINS[draft.skin].colors];
          }
          if ((field === "enter" || field === "enterDir") && !touched.artDrift) draft.artDrift = autoArtDrift(draft);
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
      for (const input of $$("input[data-bool]")) {
        input.addEventListener("change", () => {
          draft[input.dataset.bool] = input.checked;
          if (input.dataset.bool === "artDrift") touched.artDrift = true;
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

      // The handles: pointer drag (mouse, touch, pen) and keys. Each one changes the length of its own part, so what
      // comes after it shifts; the values are rounded to STEP_MS and kept inside RANGES.
      const track = $(".sl-track");
      for (const grip of $$(".sl-grip")) {
        const part = grip.dataset.grip;
        const [min, max] = RANGES[part];
        const setMs = ms => {
          draft[part] = Math.min(max, Math.max(min, Math.round(ms / STEP_MS) * STEP_MS));
          syncTime();
        };
        grip.addEventListener("pointerdown", event => {
          event.preventDefault();
          grip.setPointerCapture(event.pointerId);
          grip.classList.add("drag");
          const x0 = event.clientX;
          const v0 = draft[part];
          const move = ev => setMs(v0 + ((ev.clientX - x0) / track.clientWidth) * MAX_TOTAL);
          const up = () => {
            grip.classList.remove("drag");
            grip.removeEventListener("pointermove", move);
            grip.removeEventListener("pointerup", up);
            grip.removeEventListener("pointercancel", up);
          };
          grip.addEventListener("pointermove", move);
          grip.addEventListener("pointerup", up);
          grip.addEventListener("pointercancel", up);
        });
        grip.addEventListener("keydown", event => {
          const big = event.shiftKey ? 5 : 1;
          const delta = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[event.key];
          if (delta) setMs(draft[part] + delta * big * STEP_MS);
          else if (event.key === "Home") setMs(min);
          else if (event.key === "End") setMs(max);
          else return;
          event.preventDefault();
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

      // "Altro" starts open when something inside it is not at its default.
      $(".sl-more").open = draft.ease !== LOOK_DEFAULTS.ease || draft.shake > 0 || draft.flash || touched.artDrift;

      const copyButton = $("[data-tool=copy]");
      copyButton.addEventListener("click", () => {
        clipboard = snapshot();
        const label = copyButton.querySelector("span");
        label.textContent = "Copiato";
        setTimeout(() => { label.textContent = "Copia aspetto"; }, 1200);
        sync();
      });
      $("[data-tool=paste]").addEventListener("click", () => { paste(); sync(); });
      $("[data-tool=all]").addEventListener("click", applyToAll);

      sync();
    },
    buttons: [
      { action: "save", label: "Salva", icon: "fas fa-check", default: true, callback: save },
      { action: "cancel", label: "Annulla", icon: "fas fa-xmark" }
    ]
  });
}
