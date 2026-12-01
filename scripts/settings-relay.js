const MODULE_ID = "clustersomnia";
const SOCKET_CHANNEL = "module.clustersomnia";

/**
 * World settings written by users who can't write them. Foundry lets only users with "Modify Configuration Settings"
 * (the GM) change a world setting, but the union windows (costs, moves, bubble images) are used by Trusted players too.
 * `setWorldSetting(key, value)` saves it directly when the user may, and otherwise asks the active GM's client, which
 * checks the request and saves it (the answer comes back, so the window can wait for it). Only the settings listed in
 * VALIDATORS can go this way, each with its value checked: what is saved is read by every client (image paths,
 * item uuids), so the GM never saves what a client sends without looking at it.
 */
const ID = "[A-Za-z0-9]{16}";
const PAIR = new RegExp(`^${ID}\\|${ID}$`);
const ACTOR = new RegExp(`^${ID}$`);
const COLOR = /^#[0-9a-f]{3,8}$/i;
const MOVE_KEYS = ["uuid", "name", "img", "art", "style", "skin", "opacity", "font", "colors",
  "side", "enter", "enterDir", "exit", "exitDir", "enterMs", "holdMs", "exitMs", "ease", "flash", "artDrift",
  "duration", "shake", "textColor", "veil", "veilTint", "titleSize", "titleFx", "tilt", "sound"];
const DIRS = ["side", "left", "right", "top", "bottom"];
// `duration` and the entrances wipe / drop / flash are those of older versions: still accepted, so a move saved by
// them doesn't make every later save of the map fail.
const ENTERS = ["slide", "center", "zoom", "fade", "wipe", "drop", "flash"];

const isPlain = value => Boolean(value) && typeof value === "object" && !Array.isArray(value);
// A file path of the data folder: no scheme, no "//", so nothing a client sends can point a picture at another site.
const isPath = value => typeof value === "string" && value.length > 0 && value.length < 400
  && !/^[a-z][a-z0-9+.-]*:/i.test(value) && !value.startsWith("//");
const inRange = (value, min, max) => value === undefined || (typeof value === "number" && value >= min && value <= max);
const costOf = value => Number.isInteger(value) && value >= 1 && value <= 100;

const VALIDATORS = {
  unionDefaultCost: costOf,
  unionCosts: value => isPlain(value) && Object.entries(value).every(([key, cost]) => PAIR.test(key) && costOf(cost)),
  unionImages: value => isPlain(value) && Object.entries(value).every(([id, src]) => ACTOR.test(id) && isPath(src)),
  unionMoves: value => isPlain(value) && Object.entries(value).every(([key, move]) =>
    PAIR.test(key) && isPlain(move) && Object.keys(move).every(name => MOVE_KEYS.includes(name))
    && typeof move.uuid === "string" && move.uuid.length < 200
    && typeof move.name === "string" && move.name.length < 300
    && (move.img === undefined || isPath(move.img))
    && (move.art === undefined || isPath(move.art))
    && (move.style === undefined || (typeof move.style === "string" && move.style.length < 30))
    && (move.skin === undefined || (typeof move.skin === "string" && move.skin.length < 30))
    && inRange(move.duration, 2000, 8000) && inRange(move.veil, 0, 1) && inRange(move.titleSize, 0.6, 1.4) && inRange(move.tilt, -10, 10)
    && (move.side === undefined || ["left", "center", "right"].includes(move.side))
    && (move.enter === undefined || ENTERS.includes(move.enter))
    && (move.exit === undefined || ["mirror", "slide", "center", "zoom", "fade"].includes(move.exit))
    && (move.enterDir === undefined || DIRS.includes(move.enterDir)) && (move.exitDir === undefined || DIRS.includes(move.exitDir))
    && inRange(move.enterMs, 200, 1500) && inRange(move.holdMs, 500, 3500) && inRange(move.exitMs, 200, 1500)
    && (move.ease === undefined || ["soft", "linear", "elastic"].includes(move.ease))
    && (move.flash === undefined || typeof move.flash === "boolean") && (move.artDrift === undefined || typeof move.artDrift === "boolean")
    && (move.veilTint === undefined || typeof move.veilTint === "boolean")
    && (move.titleFx === undefined || ["follow", "slam"].includes(move.titleFx))
    && (move.shake === undefined || [0, 1, 2, 3].includes(move.shake))
    && (move.textColor === undefined || /^#[0-9a-f]{6}$/i.test(move.textColor))
    && (move.sound === undefined || isPath(move.sound))
    && (move.font === undefined || (typeof move.font === "string" && /^[\w \-']{1,60}$/.test(move.font)))
    && (move.opacity === undefined || (typeof move.opacity === "number" && move.opacity >= 0.15 && move.opacity <= 1))
    && (move.colors === undefined || (Array.isArray(move.colors) && move.colors.length === 2 && move.colors.every(c => COLOR.test(c)))))
};

const mayWrite = () => game.user.isGM || game.user.can("SETTINGS_MODIFY");
const canAsk = user => Boolean(user) && (user.isGM || user.role >= CONST.USER_ROLES.TRUSTED);

const pending = new Map();
let counter = 0;

Hooks.once("ready", () => {
  game.socket.on(SOCKET_CHANNEL, async message => {
    if (message?.type === "setting-set") {
      if (game.users.activeGM?.id !== game.user.id) return;
      let error;
      try {
        if (!canAsk(game.users.get(message.userId))) throw new Error("Non hai il permesso di modificare queste impostazioni.");
        const valid = VALIDATORS[message.key];
        if (!valid || !valid(message.value)) throw new Error("Valore non valido: il GM non lo salva.");
        await game.settings.set(MODULE_ID, message.key, message.value);
      } catch (err) {
        error = err.message ?? String(err);
      }
      game.socket.emit(SOCKET_CHANNEL, { type: "setting-result", requestId: message.requestId, targetUserId: message.userId, error });
    } else if (message?.type === "setting-result" && message.targetUserId === game.user.id) {
      const request = pending.get(message.requestId);
      if (!request) return;
      pending.delete(message.requestId);
      if (message.error) request.reject(new Error(message.error));
      else request.resolve();
    }
  });
});

export function setWorldSetting(key, value, { timeout = 8000 } = {}) {
  if (mayWrite()) return game.settings.set(MODULE_ID, key, value);
  if (!game.users.activeGM) {
    const error = new Error("Nessun GM connesso: modifica annullata.");
    ui.notifications.warn(`${MODULE_ID} | ${error.message}`);
    return Promise.reject(error);
  }
  const requestId = `${game.user.id}-${++counter}`;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      pending.delete(requestId);
      reject(new Error("Il GM non ha risposto in tempo."));
    }, timeout);
    pending.set(requestId, {
      resolve: () => { clearTimeout(timer); resolve(); },
      reject: error => { clearTimeout(timer); reject(error); }
    });
    game.socket.emit(SOCKET_CHANNEL, { type: "setting-set", requestId, key, value, userId: game.user.id });
  }).catch(error => {
    ui.notifications.error(`${MODULE_ID} | ${error.message}`);
    throw error;
  });
}
