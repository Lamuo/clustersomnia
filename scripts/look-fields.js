/**
 * The "Aspetto" fields shared by the zone window and the aura library: a file and an opacity for the picture under the
 * tokens (`bg`) and for the animation over them (`fx`, plus how it blends).
 *
 * The partial `templates/look-fields.hbs` draws them from `lookLayers(look)`; `wireLook(root, look, onChange)` connects
 * the inputs to a `look` object (the same shape `cleanLook` returns) held by the window as part of its draft.
 */
const PARTIAL = "modules/clustersomnia/templates/look-fields.hbs";

const VIDEO = /\.(webm|mp4|m4v|ogv)(\?.*)?$/i;

Hooks.once("init", () => loadTemplates([PARTIAL]));

/** The context the partial reads. */
export function lookLayers(look) {
  return ["bg", "fx"].map(id => ({
    id,
    label: `CLUSTERSOMNIA.Zones.Look_${id}`,
    hint: `CLUSTERSOMNIA.Zones.Look_${id}_hint`,
    src: look[id].src,
    isVideo: VIDEO.test(look[id].src),
    percent: Math.round(look[id].alpha * 100),
    hasBlend: id === "fx",
    blends: id === "fx"
      ? ["normal", "add"].map(value => ({
        value, label: `CLUSTERSOMNIA.Zones.Blend_${value}`, selected: look.fx.blend === value
      }))
      : []
  }));
}

/**
 * Connects the inputs inside `root` to `look`. `onChange` runs when the picture changes (a new file, or none), so the
 * window can redraw the preview; moving the slider or the blend only updates `look`.
 */
export function wireLook(root, look, onChange) {
  for (const row of root.querySelectorAll(".cs-look-layer")) {
    const layer = look[row.dataset.layer];
    if (!layer) continue;

    const setSrc = src => {
      layer.src = src.trim();
      onChange();
    };

    row.querySelector(".cs-look-thumb")?.addEventListener("click", () => {
      new FilePicker({ type: "imagevideo", current: layer.src, callback: setSrc }).browse();
    });
    row.querySelector('[data-field="src"]')?.addEventListener("change", event => setSrc(event.target.value));
    row.querySelector(".cs-look-clear")?.addEventListener("click", () => setSrc(""));

    const slider = row.querySelector('[data-field="alpha"]');
    slider?.addEventListener("input", () => {
      layer.alpha = Number(slider.value) / 100;
      row.querySelector(".cs-look-percent").textContent = `${slider.value}%`;
    });
    row.querySelector('[data-field="blend"]')?.addEventListener("change", event => {
      layer.blend = event.target.value;
    });
  }
}
