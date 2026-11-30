# Finestre flottanti, popout e controlli di scena

Le finestre che il modulo mette sopra la mappa (quickref delle regole, abilità Unione, manuale, inventario di gruppo), il meccanismo che le stacca in una finestra del browser per il secondo schermo, i pulsanti nei controlli di scena che le accendono e la cartella `art/`. Indice del modulo: [../README.md](../README.md).

I disegni di questa guida sono HTML inline ricostruito sui valori del CSS vero (`styles/quickref.css`, `styles/union-meter.css`, la pagina del quickref): sono fermi, e le icone di Foundry sono sostituite da segni semplici.

## Indice

1. [Le finestre in breve](#1-le-finestre-in-breve)
2. [`floatingWindow`: la finestra flottante](#2-floatingwindow-la-finestra-flottante)
3. [Controlli di scena](#3-controlli-di-scena)
4. [Quickref](#4-quickref)
5. [Abilità Unione](#5-abilità-unione)
6. [Manuale](#6-manuale)
7. [Inventario di gruppo](#7-inventario-di-gruppo)
8. [Popout: staccare una finestra](#8-popout-staccare-una-finestra)
9. [Popout delle schede attore](#9-popout-delle-schede-attore)
10. [Impostazioni, flag e hook](#10-impostazioni-flag-e-hook)
11. [Cartella `art/`](#11-cartella-art)
12. [Dove tocca il codice](#12-dove-tocca-il-codice)

---

## 1. Le finestre in breve

Quattro finestre sono costruite da `floatingWindow` (`scripts/quickref.js`). Tutte si accendono con un'impostazione **per client** (quindi ognuno vede solo le sue), si spostano e si ridimensionano, e si staccano in una finestra del browser.

| Finestra | `id` | Impostazione "mostra" (client, predefinito) | Posizione e misura salvate in | Misura iniziale (min) | Angolo iniziale (`right`, `top`) | Chiave popout | Pulsanti, da sinistra |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Quickref | `clustersomnia-quickref` | `quickrefShow` (spento) | `quickrefBox` | 420×560 (280×240) | 330, 80 | `quickref` | scarica, manuale, chiudi |
| Abilità Unione | `clustersomnia-unionrules` | `unionRulesShow` (spento) | `unionRulesBox` | 360×300 (260×200) | 330, 160 | `unionrules` | chiudi |
| Manuale | `clustersomnia-manual` | `manualShow` (spento, **non** nelle impostazioni del modulo) | `manualBox` | 620×640 (320×240) | 770, 80 | `manual` | scarica, chiudi |
| Inventario di gruppo | `clustersomnia-inventory` | `inventoryShow` (spento) | `inventoryBox` | 400×520 (300×220) | 330, 120 | `inventory` | chiudi |

- Il quickref, le abilità Unione e l'inventario hanno un pulsante nei [controlli di scena](#3-controlli-di-scena); il manuale si apre dal pulsante con il libro del quickref (e si chiude con la sua X).
- Le finestre nascono alla prima apertura del mondo (`ready`), nascoste; accendere l'impostazione le mostra, spegnerla le nasconde e chiude l'eventuale finestra staccata.
- Stanno sopra le card del party (`z-index` 62 contro 60).

---

## 2. `floatingWindow`: la finestra flottante

`floatingWindow({ id, showSetting, boxSetting, popoutKey, title, size, corner, content, buttons, onShow })` costruisce il guscio comune: lo stesso delle card del party (classe `cu-floating`, linguetta, maniglie) più la fila di pulsanti della finestra (classe `cq-host`). Restituisce la funzione `show`, da dare come `onChange` all'impostazione "mostra".

**Aspetto**

<div style="position:relative;width:380px;margin:26px 0 28px"><div style="position:absolute;left:0px;bottom:100%;width:44px;height:16px;margin-bottom:2px;box-sizing:border-box;display:flex;align-items:center;justify-content:center;font:9px/1 sans-serif;color:#e8dcc4;background:rgba(21,14,13,.85);border:1px solid #e8dcc4;border-radius:8px 8px 0 0;">&#8801;&#8801;</div><div style="position:absolute;left:48px;bottom:100%;width:24px;height:16px;margin-bottom:2px;box-sizing:border-box;display:flex;align-items:center;justify-content:center;font:9px/1 sans-serif;color:#e8dcc4;background:rgba(21,14,13,.85);border:1px solid #e8dcc4;border-radius:8px 8px 0 0;">&#8599;</div><div style="position:absolute;left:76px;bottom:100%;width:24px;height:16px;margin-bottom:2px;box-sizing:border-box;display:flex;align-items:center;justify-content:center;font:9px/1 sans-serif;color:#e8dcc4;background:rgba(21,14,13,.85);border:1px solid #e8dcc4;border-radius:8px 8px 0 0;">&#8595;</div><div style="position:absolute;left:104px;bottom:100%;width:24px;height:16px;margin-bottom:2px;box-sizing:border-box;display:flex;align-items:center;justify-content:center;font:9px/1 sans-serif;color:#e8dcc4;background:rgba(21,14,13,.85);border:1px solid #e8dcc4;border-radius:8px 8px 0 0;">&#9636;</div><div style="position:absolute;left:132px;bottom:100%;width:24px;height:16px;margin-bottom:2px;box-sizing:border-box;display:flex;align-items:center;justify-content:center;font:9px/1 sans-serif;color:#e8dcc4;background:rgba(21,14,13,.85);border:1px solid #e8dcc4;border-radius:8px 8px 0 0;">&#10005;</div><div style="position:relative;width:380px;height:120px;box-sizing:border-box;border:1px solid #38333c;border-radius:8px;background:rgba(18,16,22,.95);color:#e8e4dc;font-family:-apple-system,'Segoe UI',sans-serif;font-size:12px;overflow:hidden"><div style="padding:10px 12px;color:#948d82">contenuto della finestra: un iframe, il manuale, l'inventario&hellip;<br/><span style="font-size:11px">si ridimensiona dall'angolo in basso a destra; la linguetta con le manopole sta sopra, a sinistra</span></div></div><div style="position:absolute;right:0;top:100%;width:18px;height:18px;margin-top:2px;box-sizing:border-box;border:1px solid #e8dcc4;border-radius:0 0 8px 0;background:linear-gradient(135deg,transparent 0 45%,#e8dcc4 45% 55%,transparent 55% 70%,#e8dcc4 70% 80%,transparent 80%),rgba(21,14,13,.85)"></div></div>

| Parte | Cosa fa |
| --- | --- |
| Linguetta a sinistra (`cu-grip`) | si trascina per spostare la finestra; doppio clic: torna all'angolo e alla misura iniziali |
| Freccia (`cu-popout`) | stacca la finestra in una finestra del browser, vedi [§8](#8-popout-staccare-una-finestra) |
| Pulsanti della finestra (`cq-btn`) | uno per voce di `buttons`, uno slot ciascuno dopo la freccia (28 px di passo); icone FontAwesome, `title` come tooltip |
| Contenuto | quello di `content`: un iframe, il manuale, il pannello dell'inventario |
| Angolo in basso a destra (`cu-resize`) | si trascina per ridimensionare; doppio clic: come sulla linguetta, torna all'angolo e alla misura iniziali |

Il guscio è trasparente al puntatore; solo linguetta, pulsanti, maniglia e contenuto lo ricevono. Linguetta e pulsanti sono semitrasparenti (opacità 0,35) e si accendono quando il puntatore è sulla finestra.

**Comportamento**

- **Primo uso.** Senza posizione salvata la finestra si mette accanto alla barra laterale (`right`/`top` dell'angolo iniziale); se in una finestra stretta cade fuori dal bordo sinistro, viene riportata dentro.
- **Spostare.** La finestra non esce dalla pagina: tiene sempre 22 px liberi sopra, per la linguetta (`placeWithin`, `GRIP_ROOM`).
- **Ridimensionare.** L'angolo in alto a sinistra resta fermo e la finestra cresce a destra e in basso, mai più grande del bordo della pagina (4 px a destra, 24 px sotto) né più piccola del minimo della tabella. Il contenuto si riadatta (non è uno zoom).
- **Salvare.** Alla fine di ogni spostamento o ridimensionamento la finestra salva `{ left, top, width, height }` nell'impostazione `boxSetting` di questo client. Alla riapertura la misura è limitata alla pagina (larghezza ≤ finestra del browser, altezza ≤ finestra meno 40 px).
- **Durante il trascinamento** la finestra mostra un contorno tratteggiato e il contenuto smette di ricevere il puntatore (un iframe sotto il puntatore se ne mangerebbe i movimenti: si cattura il puntatore sulla maniglia).
- **Acceso/spento.** Spento: la finestra si nasconde e l'eventuale finestra staccata si chiude. Acceso: `onShow(host)` poi il posizionamento.
- **Staccata**, la finestra riempie la finestra del browser (`fill: true`, vedi §8) e linguetta, maniglia e pulsanti spariscono; alla chiusura torna dov'era (`place`).

**Come si aggiunge una finestra**

```js
import { floatingWindow } from "./quickref.js";

const showFoo = floatingWindow({
  id: "clustersomnia-foo",
  showSetting: "fooShow",
  boxSetting: "fooBox",
  popoutKey: "foo",                 // chiave in unionPopouts e nome della finestra del browser
  title: "Foo",                     // titolo della finestra staccata
  size: { width: 400, height: 520, minWidth: 300, minHeight: 220 },
  corner: { right: 330, top: 120 }, // dove nasce, a partire dal bordo destro della pagina
  content: `<div class="foo-panel">…</div>`,
  buttons: [{ icon: "fas fa-xmark", title: "Chiudi", click: () => game.settings.set("clustersomnia", "fooShow", false) }],
  onShow: host => { /* disegna o aggiorna: gira a ogni accensione */ }
});

Hooks.once("init", () => {
  game.settings.register("clustersomnia", "fooShow", { scope: "client", config: true, type: Boolean, default: false, onChange: showFoo });
  game.settings.register("clustersomnia", "fooBox", { scope: "client", config: false, type: Object, default: {} });
});
```

- Il contenuto deve prendersi lo spazio (`flex: 1 1 auto; min-height: 0`) e il puntatore (`pointer-events: auto`: il guscio non lo riceve), come `.cq-manual` e `.ci-panel` in `styles/quickref.css`.
- Aggiungi il suo selettore a `.cq-host.dragging …` (contenuto senza puntatore mentre si trascina) e a `.cq-host.cu-detached …` (senza angoli arrotondati da staccata).
- Per il pulsante nei controlli di scena aggiungi una voce a `TOGGLES` (§3). Il file va importato da `scripts/module.js`.

---

## 3. Controlli di scena

`scripts/party-toggle.js` aggiunge cinque pulsanti in fondo alla colonna dei controlli di scena (a sinistra), uno per ogni impostazione "mostra". Il pulsante e l'impostazione dicono sempre la stessa cosa: la X di una finestra, le impostazioni del modulo o il pulsante stesso cambiano la stessa impostazione e il pulsante si ridisegna.

**Aspetto**

<table><tr><th align="left">spento</th><th align="left">acceso</th><th align="left">impostazione</th><th align="left">tooltip (acceso / spento)</th></tr><tr><td><span style="display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;box-sizing:border-box;margin-right:6px;background:#111;border:1px solid #555;border-radius:4px;vertical-align:middle"><svg viewBox="0 0 24 24" width="18" height="18" fill="#bbb"><circle cx="8" cy="8" r="3.2"/><circle cx="16.5" cy="9" r="2.6"/><path d="M2 20c0-4 3-6 6-6s6 2 6 6z"/><path d="M14 20c0-2 1-4 3-4.5 3 0 5 1.8 5 4.5z"/></svg></span></td><td><span style="display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;box-sizing:border-box;margin-right:6px;background:#111;border:1px solid #ff6400;border-radius:4px;box-shadow:0 0 6px #ff6400;vertical-align:middle"><svg viewBox="0 0 24 24" width="18" height="18" fill="#fff"><circle cx="8" cy="8" r="3.2"/><circle cx="16.5" cy="9" r="2.6"/><path d="M2 20c0-4 3-6 6-6s6 2 6 6z"/><path d="M14 20c0-2 1-4 3-4.5 3 0 5 1.8 5 4.5z"/></svg></span></td><td><code>unionShow</code></td><td>Party: nascondi il tracker<br/><sub>Party: mostra il tracker</sub></td></tr><tr><td><span style="display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;box-sizing:border-box;margin-right:6px;background:#111;border:1px solid #555;border-radius:4px;vertical-align:middle"><svg viewBox="0 0 24 24" width="18" height="18" fill="#bbb"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-5 3.5-8 8-8s8 3 8 8z"/></svg></span></td><td><span style="display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;box-sizing:border-box;margin-right:6px;background:#111;border:1px solid #ff6400;border-radius:4px;box-shadow:0 0 6px #ff6400;vertical-align:middle"><svg viewBox="0 0 24 24" width="18" height="18" fill="#fff"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-5 3.5-8 8-8s8 3 8 8z"/></svg></span></td><td><code>unionShowMine</code></td><td>Card personale: nascondi<br/><sub>Card personale: mostra</sub></td></tr><tr><td><span style="display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;box-sizing:border-box;margin-right:6px;background:#111;border:1px solid #555;border-radius:4px;vertical-align:middle"><svg viewBox="0 0 24 24" width="18" height="18" fill="#bbb"><path d="M12 6C9 4 5 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1z"/></svg></span></td><td><span style="display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;box-sizing:border-box;margin-right:6px;background:#111;border:1px solid #ff6400;border-radius:4px;box-shadow:0 0 6px #ff6400;vertical-align:middle"><svg viewBox="0 0 24 24" width="18" height="18" fill="#fff"><path d="M12 6C9 4 5 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1z"/></svg></span></td><td><code>quickrefShow</code></td><td>Quickref regole: nascondi<br/><sub>Quickref regole: mostra</sub></td></tr><tr><td><span style="display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;box-sizing:border-box;margin-right:6px;background:#111;border:1px solid #555;border-radius:4px;vertical-align:middle"><svg viewBox="0 0 24 24" width="18" height="18" fill="#bbb"><path d="M3 9l9-4 9 4v10H3z"/><path d="M3 9l4 3h10l4-3" fill="none" stroke="#111" stroke-width="1.2"/></svg></span></td><td><span style="display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;box-sizing:border-box;margin-right:6px;background:#111;border:1px solid #ff6400;border-radius:4px;box-shadow:0 0 6px #ff6400;vertical-align:middle"><svg viewBox="0 0 24 24" width="18" height="18" fill="#fff"><path d="M3 9l9-4 9 4v10H3z"/><path d="M3 9l4 3h10l4-3" fill="none" stroke="#111" stroke-width="1.2"/></svg></span></td><td><code>inventoryShow</code></td><td>Inventario di gruppo: nascondi<br/><sub>Inventario di gruppo: mostra</sub></td></tr><tr><td><span style="display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;box-sizing:border-box;margin-right:6px;background:#111;border:1px solid #555;border-radius:4px;vertical-align:middle"><svg viewBox="0 0 24 24" width="18" height="18" fill="#bbb"><path d="M2 11l5-4 5 2 5-2 5 4-5 6-3-1-2 2-4-3-3 2z"/></svg></span></td><td><span style="display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;box-sizing:border-box;margin-right:6px;background:#111;border:1px solid #ff6400;border-radius:4px;box-shadow:0 0 6px #ff6400;vertical-align:middle"><svg viewBox="0 0 24 24" width="18" height="18" fill="#fff"><path d="M2 11l5-4 5 2 5-2 5 4-5 6-3-1-2 2-4-3-3 2z"/></svg></span></td><td><code>unionRulesShow</code></td><td>Abilità Unione: nascondi<br/><sub>Abilità Unione: mostra</sub></td></tr></table>

<sub>Il pulsante acceso ha la classe `active`, `aria-pressed="true"` e il tooltip "nascondi"; spento ha il tooltip "mostra". L'arancione è l'evidenziazione di Foundry per i controlli attivi.</sub>

- I pulsanti sono `li.scene-control` con `role="button"` e la classe del loro `id` (`clustersomnia-…-toggle`). Si aggiungono a ogni `renderSceneControls`, dopo che Foundry ha legato i suoi gestori, così Foundry non li vede.
- Foundry v12 non ha un hook per le impostazioni client: a `ready` il modulo avvolge l'`onChange` di ogni impostazione di `TOGGLES` per ridisegnare il pulsante (`#controls .<id>`) dopo il suo `onChange`. Un'impostazione non registrata viene saltata.
- Le prime due (`unionShow`, `unionShowMine`) sono quelle del party e della card personale, documentate in [../union-meter](../union-meter/README.md); sono accese di base, le altre tre spente.

**Come si aggiunge un pulsante**: una voce in `TOGGLES` con `setting` (un'impostazione client booleana già registrata, con il suo `onChange`), `id`, `icon` (classi FontAwesome) e i due tooltip `on` / `off`.

---

## 4. Quickref

Una pagina HTML sola (`quickref/sotdl-quickref-cluster-v2.html`, 121 regole) mostrata in un `iframe` trasparente della finestra `clustersomnia-quickref`. La stessa pagina si apre anche da sola fuori da Foundry. L'iframe si carica **solo la prima volta** che la finestra viene accesa (`?embed=1`); per rivedere la pagina dopo una modifica serve ricaricare il mondo (F5).

**Aspetto**

<table><tr valign="top"><td><div style="position:relative;width:400px;margin:26px 0 28px"><div style="position:absolute;left:0px;bottom:100%;width:44px;height:16px;margin-bottom:2px;box-sizing:border-box;display:flex;align-items:center;justify-content:center;font:9px/1 sans-serif;color:#e8dcc4;background:rgba(21,14,13,.85);border:1px solid #e8dcc4;border-radius:8px 8px 0 0;">&#8801;&#8801;</div><div style="position:absolute;left:48px;bottom:100%;width:24px;height:16px;margin-bottom:2px;box-sizing:border-box;display:flex;align-items:center;justify-content:center;font:9px/1 sans-serif;color:#e8dcc4;background:rgba(21,14,13,.85);border:1px solid #e8dcc4;border-radius:8px 8px 0 0;">&#8599;</div><div style="position:absolute;left:76px;bottom:100%;width:24px;height:16px;margin-bottom:2px;box-sizing:border-box;display:flex;align-items:center;justify-content:center;font:9px/1 sans-serif;color:#e8dcc4;background:rgba(21,14,13,.85);border:1px solid #e8dcc4;border-radius:8px 8px 0 0;">&#8595;</div><div style="position:absolute;left:104px;bottom:100%;width:24px;height:16px;margin-bottom:2px;box-sizing:border-box;display:flex;align-items:center;justify-content:center;font:9px/1 sans-serif;color:#e8dcc4;background:rgba(21,14,13,.85);border:1px solid #e8dcc4;border-radius:8px 8px 0 0;">&#9636;</div><div style="position:absolute;left:132px;bottom:100%;width:24px;height:16px;margin-bottom:2px;box-sizing:border-box;display:flex;align-items:center;justify-content:center;font:9px/1 sans-serif;color:#e8dcc4;background:rgba(21,14,13,.85);border:1px solid #e8dcc4;border-radius:8px 8px 0 0;">&#10005;</div><div style="position:relative;width:400px;height:230px;box-sizing:border-box;border:1px solid #38333c;border-radius:8px;background:rgba(18,16,22,.95);color:#e8e4dc;font-family:-apple-system,'Segoe UI',sans-serif;font-size:12px;overflow:hidden"><div style="padding:10px 12px"><div style="margin:0 auto 8px;max-width:230px;padding:5px 14px;border-radius:16px;border:1px solid #38333c;background:#1c191f;color:#948d82;font-size:12px">Cerca una regola&hellip;</div><div style="text-align:center;margin-bottom:4px"><span style="display:inline-block;margin:0 5px 0 0;padding:3px 12px;border-radius:14px;border:1px solid #a02222;background:#a02222;color:#fff;font:700 10px/1.3 sans-serif;text-transform:uppercase;letter-spacing:.05em">Regole Base</span><span style="display:inline-block;margin:0 5px 0 0;padding:3px 12px;border-radius:14px;border:1px solid #38333c;background:#1c191f;color:#948d82;font:700 10px/1.3 sans-serif;text-transform:uppercase;letter-spacing:.05em">Regole Avanzate</span><span style="display:inline-block;margin:0 5px 0 0;padding:3px 12px;border-radius:14px;border:1px solid #38333c;background:#1c191f;color:#948d82;font:700 10px/1.3 sans-serif;text-transform:uppercase;letter-spacing:.05em">Regole Ishi</span><span style="display:inline-block;margin:0 5px 0 0;padding:3px 12px;border-radius:14px;border:1px solid #38333c;background:#1c191f;color:#948d82;font:700 10px/1.3 sans-serif;text-transform:uppercase;letter-spacing:.05em">Regole Rare</span></div><div style="margin-top:10px;border-top:1px solid rgba(232,228,220,.45);padding-top:4px;font:700 11px/1 sans-serif;text-transform:uppercase;letter-spacing:.06em;color:#e8e4dc;text-shadow:0 1px 2px #000">Attacchi</div><span style="display:inline-block;margin:6px 6px 0 0;padding:4px 12px;border-radius:14px;background:#a02222;color:#fff;font-size:13px;white-space:nowrap">Mischia</span><span style="display:inline-block;margin:6px 6px 0 0;padding:4px 12px;border-radius:14px;background:#a02222;color:#fff;font-size:13px;white-space:nowrap">Distanza</span><span style="display:inline-block;margin:6px 6px 0 0;padding:4px 12px;border-radius:14px;background:#a02222;color:#fff;font-size:13px;white-space:nowrap">Due armi</span><span style="display:inline-block;margin:6px 6px 0 0;padding:4px 12px;border-radius:14px;background:#a02222;color:#fff;font-size:13px;white-space:nowrap">Tocco</span><span style="display:inline-block;margin:6px 6px 0 0;padding:4px 12px;border-radius:14px;background:#a02222;color:#fff;font-size:13px;white-space:nowrap">Carica</span><div style="margin-top:10px;border-top:1px solid rgba(232,228,220,.45);padding-top:4px;font:700 11px/1 sans-serif;text-transform:uppercase;letter-spacing:.06em;color:#e8e4dc;text-shadow:0 1px 2px #000">Azioni</div><span style="display:inline-block;margin:6px 6px 0 0;padding:4px 12px;border-radius:14px;background:#a02222;color:#fff;font-size:13px;white-space:nowrap">Attacco</span><span style="display:inline-block;margin:6px 6px 0 0;padding:4px 12px;border-radius:14px;background:#a02222;color:#fff;font-size:13px;white-space:nowrap">Concentrarsi</span><span style="display:inline-block;margin:6px 6px 0 0;padding:4px 12px;border-radius:14px;background:#a02222;color:#fff;font-size:13px;white-space:nowrap">Difendersi</span><span style="display:inline-block;margin:6px 6px 0 0;padding:4px 12px;border-radius:14px;background:#a02222;color:#fff;font-size:13px;white-space:nowrap">Aiutare</span><div style="text-align:right;margin-top:10px;font-size:9px;color:#e8e4dc">Quickref v2</div></div></div><div style="position:absolute;right:0;top:100%;width:18px;height:18px;margin-top:2px;box-sizing:border-box;border:1px solid #e8dcc4;border-radius:0 0 8px 0;background:linear-gradient(135deg,transparent 0 45%,#e8dcc4 45% 55%,transparent 55% 70%,#e8dcc4 70% 80%,transparent 80%),rgba(21,14,13,.85)"></div></div></td><td style="padding-left:18px"><div style="position:relative;width:300px;padding:14px;box-sizing:border-box;background:rgba(0,0,0,.72);border-radius:6px"><div style="background:#1c191f;color:#e8e4dc;border-top:4px solid #a02222;border-radius:6px;padding:11px 14px 13px;box-shadow:0 8px 30px rgba(0,0,0,.4)"><div style="font:700 15px/1.2 Georgia,serif;color:#a02222;margin-bottom:7px">Attacco da Mischia</div><p style="margin:0 0 6px;font-size:12px">Tiro per colpire con Forza (Agilit&agrave; se l'arma &egrave; finesse) contro la Difesa del bersaglio entro <u style="color:#a02222">portata</u>, oppure scegli una delle opzioni seguenti.</p><p style="margin:0 0 6px;font-size:12px"><b>Allungato:</b> +1 metro di portata, ma 1 svantaggio al tiro.</p><p style="margin:0;font-size:12px;border-left:3px solid #a02222;padding-left:7px;color:#948d82"><b style="color:#e8e4dc">In zone:</b> puoi colpire qualsiasi bersaglio nella tua zona, la portata si ignora.</p><div style="margin-top:9px;font-size:10px;font-style:italic;color:#948d82">Core Rulebook, p. 53&ndash;68</div></div></div><br/><sub>la finestra di una regola, aperta da una voce dell'indice</sub></td></tr></table>

**La pagina**

| Parte | Cosa è |
| --- | --- |
| Barra del titolo | titolo e interruttore del tema (chiaro/scuro) |
| Ricerca (`#q`) | filtra le voci di tutte le schede; vedi sotto |
| Quattro schede | *Regole Base* (53 voci: Fondamenti, Attacchi, Azioni, Innescate, Stati, Salute & Morte), *Regole Avanzate* (24: Manovre, Magia, Movimento, Ambiente), *Regole Ishi* (39: Zone, Specializzazioni, Unione, Tattiche & Tecniche, Spirit Orb, Incubo & Corallo Bianco), *Regole Rare* (5: Oggetti da Attacco, Sociale) |
| Voci dell'indice | `li > a href="#id"` dentro `ul.index`: pillole con l'accento `#a02222` |
| Regole | un `div.modal#id` per voce (121, tante quante le voci): si aprono con `:target`, senza JavaScript |
| Selettore Unione | in *Regole Ishi*, sezione Unione: vedi [§5](#5-abilità-unione) |
| Versione | `#version` ("Quickref v2") e `<meta name="version" content="2">` |

- **Aprire e chiudere una regola.** Clic su una voce o su un collegamento interno (`#altra-regola`) apre il suo popup; clic fuori, `Esc` o il tasto indietro lo chiudono (`#_`). Incorporato non si aggiungono voci alla cronologia: sarebbe quella di Foundry (si usa `location.replace`).
- **Ricerca.** Cerca nel nome della voce da 1 carattere e nel testo della regola da 3; il titolo di una sezione (da 2 caratteri) mostra la sezione per intero. Mentre si cerca le schede spariscono e si guardano tutte insieme. `/` porta il cursore nella ricerca, `Esc` la svuota. Il testo di una regola si legge dal popup a cui punta la voce, quindi **una regola senza voce nell'indice non si trova**.
- **Cosa si ricorda** (`localStorage` della pagina): tema `sotdl-quickref-theme`, scheda aperta `sotdl-quickref-tab`, la propria specializzazione nel selettore Unione `sotdl-quickref-union`.
- **Incorporato (`?embed=1`).** Sfondo trasparente, tema sempre scuro (non si legge né si salva il tema), titolo nascosto, testi "nudi" con un'ombra per leggersi sulla mappa. L'`iframe` ha `color-scheme: dark` come la pagina: se i due divergono il browser dipinge il riquadro opaco.
- **Fuori da Foundry** la pagina registra un service worker (`sw-cluster.js`) e carica font da Google Fonts (Cinzel, Source Sans 3).

**Come si aggiunge una regola**

1. Metti la voce nell'indice giusto, dentro la sezione (`fieldset`) della scheda a cui appartiene:
   ```html
   <li><a href="#carica-a-testa-bassa">Carica a testa bassa</a></li>
   ```
2. Aggiungi il suo popup in fondo, con gli altri (stesso `id`, minuscolo con trattini, unico nella pagina):
   ```html
   <div class="modal" id="carica-a-testa-bassa">
     <a href="#_" class="modal-close"></a>
     <div class="modal-dialog">
       <h2>Carica a testa bassa</h2>
       <p>Testo della regola. Rimanda a un'altra con <a href="#carica">Carica</a>.</p>
       <p class="zone"><b>In zone:</b> come funziona nelle zone.</p>
       <cite>Core Rulebook, p. 60</cite>
     </div>
   </div>
   ```
3. Tabelle: dentro `div.tablewrap` (scorre da sola sul telefono); `table.num` centra le colonne numeriche.
4. Ricarica il mondo e prova: la voce, il popup, i collegamenti e la ricerca.

Se aggiungi una sezione o una scheda nuova ricorda che `showTab`, `TABS` e le cinque voci per scheda (`tabBtn…`, `tab-…`) sono scritti a mano nella pagina. Qualunque file che la pagina carica accanto a sé (manifest, icone) va nella cartella `quickref/`.

---

## 5. Abilità Unione

La finestra `clustersomnia-unionrules` mostra **lo stesso file** con `?embed=1&only=union`: la pagina nasconde ricerca, schede, versione e ogni sezione tranne quella con il selettore, e apre la scheda *Regole Ishi*. Resta il selettore della coppia.

**Aspetto**

<div style="position:relative;width:340px;margin:26px 0 28px"><div style="position:absolute;left:0px;bottom:100%;width:44px;height:16px;margin-bottom:2px;box-sizing:border-box;display:flex;align-items:center;justify-content:center;font:9px/1 sans-serif;color:#e8dcc4;background:rgba(21,14,13,.85);border:1px solid #e8dcc4;border-radius:8px 8px 0 0;">&#8801;&#8801;</div><div style="position:absolute;left:48px;bottom:100%;width:24px;height:16px;margin-bottom:2px;box-sizing:border-box;display:flex;align-items:center;justify-content:center;font:9px/1 sans-serif;color:#e8dcc4;background:rgba(21,14,13,.85);border:1px solid #e8dcc4;border-radius:8px 8px 0 0;">&#8599;</div><div style="position:absolute;left:76px;bottom:100%;width:24px;height:16px;margin-bottom:2px;box-sizing:border-box;display:flex;align-items:center;justify-content:center;font:9px/1 sans-serif;color:#e8dcc4;background:rgba(21,14,13,.85);border:1px solid #e8dcc4;border-radius:8px 8px 0 0;">&#10005;</div><div style="position:relative;width:340px;height:150px;box-sizing:border-box;border:1px solid #38333c;border-radius:8px;background:rgba(18,16,22,.95);color:#e8e4dc;font-family:-apple-system,'Segoe UI',sans-serif;font-size:12px;overflow:hidden"><div style="padding:10px 12px"><div style="font:600 10px/1 sans-serif;text-transform:uppercase;letter-spacing:.05em;color:#e8e4dc;text-shadow:0 1px 2px #000">Abilit&agrave; Unione</div><div style="margin-top:7px"><span style="display:inline-block;min-width:62px;font:700 10px/1 sans-serif;text-transform:uppercase;letter-spacing:.05em;color:#e8e4dc;text-shadow:0 1px 2px #000">Tu</span><span style="display:inline-block;margin:0 5px 0 0;padding:3px 11px;border-radius:14px;font-size:12px;border:1px solid #a02222;background:#a02222;color:#fff">Vigoroso</span><span style="display:inline-block;margin:0 5px 0 0;padding:3px 11px;border-radius:14px;font-size:12px;border:1px solid #38333c;background:#1c191f;color:#e8e4dc">Rapido</span><span style="display:inline-block;margin:0 5px 0 0;padding:3px 11px;border-radius:14px;font-size:12px;border:1px solid #38333c;background:#1c191f;color:#e8e4dc">Arcano</span><span style="display:inline-block;margin:0 5px 0 0;padding:3px 11px;border-radius:14px;font-size:12px;border:1px solid #38333c;background:#1c191f;color:#e8e4dc">Spirituale</span></div><div style="margin-top:7px"><span style="display:inline-block;min-width:62px;font:700 10px/1 sans-serif;text-transform:uppercase;letter-spacing:.05em;color:#e8e4dc;text-shadow:0 1px 2px #000">Alleato</span><span style="display:inline-block;margin:0 5px 0 0;padding:3px 11px;border-radius:14px;font-size:12px;border:1px solid #38333c;background:#1c191f;color:#e8e4dc">Vigoroso</span><span style="display:inline-block;margin:0 5px 0 0;padding:3px 11px;border-radius:14px;font-size:12px;border:1px solid #38333c;background:#1c191f;color:#e8e4dc">Rapido</span><span style="display:inline-block;margin:0 5px 0 0;padding:3px 11px;border-radius:14px;font-size:12px;border:1px solid #a02222;background:#a02222;color:#fff">Arcano</span><span style="display:inline-block;margin:0 5px 0 0;padding:3px 11px;border-radius:14px;font-size:12px;border:1px solid #38333c;background:#1c191f;color:#e8e4dc">Spirituale</span></div><div style="margin-top:10px;font-size:14px;text-shadow:0 1px 2px #000,0 0 6px #000"><u style="font-weight:700;color:#fff">Magimpatto</u> &mdash; stessa zona</div></div></div><div style="position:absolute;right:0;top:100%;width:18px;height:18px;margin-top:2px;box-sizing:border-box;border:1px solid #e8dcc4;border-radius:0 0 8px 0;background:linear-gradient(135deg,transparent 0 45%,#e8dcc4 45% 55%,transparent 55% 70%,#e8dcc4 70% 80%,transparent 80%),rgba(21,14,13,.85)"></div></div>

- Si scelgono la propria specializzazione (**Tu**) e quella dell'alleato tra Vigoroso (V), Rapido (R), Arcano (A) e Spirituale (S); un secondo clic sulla stessa la toglie. Con le due scelte compare l'abilità, come collegamento che apre la sua regola, e dove si usa.
- La coppia si ordina in `VRAS`, quindi A+V e V+A sono la stessa. Le dieci:

| Coppia | Abilità | Dove |
| --- | --- | --- |
| V+V | Bolide | stessa zona |
| V+R | Sferzata | stessa zona |
| V+A | Magimpatto | stessa zona |
| V+S | Terrificare | zone adiacenti |
| R+R | Richiamo | zone adiacenti |
| R+A | Sfinimento | zone adiacenti |
| R+S | Infusione | stessa zona |
| A+A | Amplificazione | stessa zona |
| A+S | Aura Malefica | stessa zona |
| S+S | Aura Benedetta | stessa zona |

- Nella finestra dedicata la scheda aperta non viene salvata (non tocca quella ricordata dal quickref).
- Il contenuto delle regole è documentato in [../rules](../rules/README.md); la tabella delle coppie è `UNIONS` nello script della pagina.

---

## 6. Manuale

Il regolamento della campagna (`regole/clustersomnia-regolamento.md`, 16 sezioni numerate) mostrato dentro Foundry come pagina scorrevole. Il contenuto è documentato in [../rules](../rules/README.md); qui il meccanismo.

**Aspetto**

<div style="position:relative;width:400px;margin:26px 0 28px"><div style="position:absolute;left:0px;bottom:100%;width:44px;height:16px;margin-bottom:2px;box-sizing:border-box;display:flex;align-items:center;justify-content:center;font:9px/1 sans-serif;color:#e8dcc4;background:rgba(21,14,13,.85);border:1px solid #e8dcc4;border-radius:8px 8px 0 0;">&#8801;&#8801;</div><div style="position:absolute;left:48px;bottom:100%;width:24px;height:16px;margin-bottom:2px;box-sizing:border-box;display:flex;align-items:center;justify-content:center;font:9px/1 sans-serif;color:#e8dcc4;background:rgba(21,14,13,.85);border:1px solid #e8dcc4;border-radius:8px 8px 0 0;">&#8599;</div><div style="position:absolute;left:76px;bottom:100%;width:24px;height:16px;margin-bottom:2px;box-sizing:border-box;display:flex;align-items:center;justify-content:center;font:9px/1 sans-serif;color:#e8dcc4;background:rgba(21,14,13,.85);border:1px solid #e8dcc4;border-radius:8px 8px 0 0;">&#8595;</div><div style="position:absolute;left:104px;bottom:100%;width:24px;height:16px;margin-bottom:2px;box-sizing:border-box;display:flex;align-items:center;justify-content:center;font:9px/1 sans-serif;color:#e8dcc4;background:rgba(21,14,13,.85);border:1px solid #e8dcc4;border-radius:8px 8px 0 0;">&#10005;</div><div style="position:relative;width:400px;height:250px;box-sizing:border-box;border:1px solid #38333c;border-radius:8px;background:rgba(18,16,22,.95);color:#e8e4dc;font-family:-apple-system,'Segoe UI',sans-serif;font-size:12px;overflow:hidden"><div style="padding:12px 16px;line-height:1.45;font-size:13px"><div style="font-size:21px;font-weight:700;line-height:1.2;margin-bottom:4px">Clustersomnia &mdash; Regolamento</div><p style="margin:0 0 8px">Regolamento della campagna, basato su <i>Shadow of the Demon Lord</i>.</p><div style="font-size:17px;font-weight:700;color:#e06a5a;border-bottom:1px solid #38333c;padding-bottom:3px;margin:12px 0 6px">Indice</div><div style="margin-left:14px"><u style="color:#e06a5a">1. Fondamenti</u></div><div style="margin-left:14px"><u style="color:#e06a5a">2. Stati</u></div><div style="margin-left:14px"><u style="color:#e06a5a">3. Portata, distanza e visibilit&agrave;</u></div><div style="margin-left:14px"><u style="color:#e06a5a">4. Punti Fabula</u></div><div style="margin-left:14px;color:#948d82">&hellip;</div></div></div><div style="position:absolute;right:0;top:100%;width:18px;height:18px;margin-top:2px;box-sizing:border-box;border:1px solid #e8dcc4;border-radius:0 0 8px 0;background:linear-gradient(135deg,transparent 0 45%,#e8dcc4 45% 55%,transparent 55% 70%,#e8dcc4 70% 80%,transparent 80%),rgba(21,14,13,.85)"></div></div>

- **Caricamento.** Il file si legge una volta per sessione e si converte con `showdown` (l'ha già Foundry per i diari), con le opzioni di Foundry più `tables` e `noHeaderId` (gli id dei titoli finirebbero nella pagina di Foundry). Se il caricamento fallisce compare "Non riesco a caricare il regolamento (…)" e si riprova alla prossima accensione.
- **Indice.** I collegamenti dell'indice (`#1-fondamenti`…) fanno scorrere la finestra fino al titolo senza toccare l'indirizzo di Foundry. Il titolo si trova con `slug`: il testo del titolo in minuscolo, senza i segni che non sono lettere, cifre, spazi o trattini, con gli spazi trasformati in trattini, come fa GitHub (`3. Portata, distanza e visibilità` → `3-portata-distanza-e-visibilità`).
- **Scarica.** Il pulsante con la freccia crea **una pagina HTML sola** dal manuale già reso (`clustersomnia-regolamento.html`): titoli con il loro id (l'indice funziona nel file), tabelle in un contenitore che scorre da sé, un foglio di stile incorporato (scuro o chiaro secondo il browser, nero su bianco in stampa, 860 px di larghezza). Il quickref si scarica invece com'è, file HTML.
- **Aggiungere una sezione al manuale**: un `## 17. Titolo` e la sua riga nell'indice `[17. Titolo](#17-titolo)`; il collegamento deve essere lo `slug` del titolo, altrimenti il clic non trova niente.

---

## 7. Inventario di gruppo

Gli oggetti che il gruppo non ha ancora diviso, in una finestra con cartelle, ricerca e monete. Non è una lista del modulo: è un **attore vero** (flag `partyInventory`), quindi schede, trascinamento e importazioni dai compendi funzionano come su un personaggio.

**Aspetto**

<div style="position:relative;width:400px;margin:26px 0 28px"><div style="position:absolute;left:0px;bottom:100%;width:44px;height:16px;margin-bottom:2px;box-sizing:border-box;display:flex;align-items:center;justify-content:center;font:9px/1 sans-serif;color:#e8dcc4;background:rgba(21,14,13,.85);border:1px solid #e8dcc4;border-radius:8px 8px 0 0;">&#8801;&#8801;</div><div style="position:absolute;left:48px;bottom:100%;width:24px;height:16px;margin-bottom:2px;box-sizing:border-box;display:flex;align-items:center;justify-content:center;font:9px/1 sans-serif;color:#e8dcc4;background:rgba(21,14,13,.85);border:1px solid #e8dcc4;border-radius:8px 8px 0 0;">&#8599;</div><div style="position:absolute;left:76px;bottom:100%;width:24px;height:16px;margin-bottom:2px;box-sizing:border-box;display:flex;align-items:center;justify-content:center;font:9px/1 sans-serif;color:#e8dcc4;background:rgba(21,14,13,.85);border:1px solid #e8dcc4;border-radius:8px 8px 0 0;">&#10005;</div><div style="position:relative;width:400px;height:330px;box-sizing:border-box;border:1px solid #38333c;border-radius:8px;background:rgba(18,16,22,.95);color:#e8e4dc;font-family:-apple-system,'Segoe UI',sans-serif;font-size:12px;overflow:hidden"><div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:8px 10px;border-bottom:1px solid #38333c"><b style="font-size:15px;color:#e06a5a">Inventario di gruppo</b><span style="flex:1 1 90px;min-width:70px;padding:3px 7px;background:#26222b;border:1px solid #4a4450;border-radius:4px;color:#948d82">Cerca&hellip;</span><span style="display:inline-block;padding:3px 7px;font-size:12px;color:#e8e4dc;background:#26222b;border:1px solid #4a4450;border-radius:4px">+ Oggetto</span><span style="display:inline-block;padding:3px 7px;font-size:12px;color:#e8e4dc;background:#26222b;border:1px solid #4a4450;border-radius:4px">&#9707; Cartella</span></div><div style="display:flex;gap:6px;padding:6px 10px;border-bottom:1px solid #38333c"><div style="flex:1 1 0;display:flex;flex-direction:column;gap:2px"><span style="display:flex;align-items:center;gap:4px;font-size:12px;color:#b9b2a8"><span style="width:11px;height:11px;border-radius:50%;background:#e2b13c;display:inline-block"></span>Oro</span><span style="text-align:right;padding:2px 4px;background:#26222b;border:1px solid #4a4450;border-radius:4px">24</span></div><div style="flex:1 1 0;display:flex;flex-direction:column;gap:2px"><span style="display:flex;align-items:center;gap:4px;font-size:12px;color:#b9b2a8"><span style="width:11px;height:11px;border-radius:50%;background:#c3ccd6;display:inline-block"></span>Argento</span><span style="text-align:right;padding:2px 4px;background:#26222b;border:1px solid #4a4450;border-radius:4px">130</span></div><div style="flex:1 1 0;display:flex;flex-direction:column;gap:2px"><span style="display:flex;align-items:center;gap:4px;font-size:12px;color:#b9b2a8"><span style="width:11px;height:11px;border-radius:50%;background:#c4733f;display:inline-block"></span>Rame</span><span style="text-align:right;padding:2px 4px;background:#26222b;border:1px solid #4a4450;border-radius:4px">12</span></div></div><div style="padding:6px 8px 10px"><div style="display:flex;align-items:center;gap:6px;min-height:28px;margin-top:2px;padding:2px 4px;border-radius:4px;font-weight:700;background:rgba(255,255,255,.05);"><span style="color:#e0b05a;width:1.2em">&#9662;</span><span style="color:#f1ede6">Pozioni</span><span style="font-size:12px;font-weight:400;color:#c2baad">3</span><span style="margin-left:auto"><span style="display:inline-block;padding:2px 5px;font-size:12px;color:#d6cfc3;opacity:1">+</span><span style="display:inline-block;padding:2px 5px;font-size:12px;color:#d6cfc3;opacity:1">&#9707;</span><span style="display:inline-block;padding:2px 5px;font-size:12px;color:#d6cfc3;opacity:1">&#9998;</span><span style="display:inline-block;padding:2px 5px;font-size:12px;color:#d6cfc3;opacity:1">&#10005;</span></span></div><div style="margin-left:9px;padding-left:9px;border-left:1px solid #38333c"><div style="display:flex;align-items:center;gap:6px;min-height:28px;padding:2px 4px;border-radius:4px;background:rgba(255,255,255,.06);"><span style="flex:0 0 24px;width:24px;height:24px;box-sizing:border-box;border:1px solid #4a4450;border-radius:3px;background:linear-gradient(135deg,#b23a2f,#e06a5a)"></span><span style="color:#f1ede6;white-space:nowrap">Pozione di cura</span><span style="font-size:12px;color:#c2baad;margin-left:6px">Oggetto</span><span style="display:inline-flex;align-items:center;gap:2px;margin-left:auto"><span style="display:inline-block;width:20px;text-align:center;padding:2px 0;background:#26222b;border:1px solid #4a4450;border-radius:4px">&minus;</span><span style="display:inline-block;width:38px;text-align:center;padding:2px 0;background:#26222b;border:1px solid #4a4450;border-radius:4px">3</span><span style="display:inline-block;width:20px;text-align:center;padding:2px 0;background:#26222b;border:1px solid #4a4450;border-radius:4px">+</span></span><span style="display:inline-block;padding:2px 5px;font-size:12px;color:#d6cfc3;opacity:1">&#10005;</span></div><div style="display:flex;align-items:center;gap:6px;min-height:28px;margin-top:2px;padding:2px 4px;border-radius:4px;font-weight:700;background:rgba(255,255,255,.05);outline:1px dashed #e06a5a;outline-offset:-1px;"><span style="color:#e0b05a;width:1.2em">&#9662;</span><span style="color:#f1ede6">Veleni</span><span style="font-size:12px;font-weight:400;color:#c2baad">1</span><span style="margin-left:auto"><span style="display:inline-block;padding:2px 5px;font-size:12px;color:#d6cfc3;opacity:1">+</span><span style="display:inline-block;padding:2px 5px;font-size:12px;color:#d6cfc3;opacity:1">&#9707;</span><span style="display:inline-block;padding:2px 5px;font-size:12px;color:#d6cfc3;opacity:1">&#9998;</span><span style="display:inline-block;padding:2px 5px;font-size:12px;color:#d6cfc3;opacity:1">&#10005;</span></span></div><div style="margin-left:9px;padding-left:9px;border-left:1px solid #38333c"><div style="display:flex;align-items:center;gap:6px;min-height:28px;padding:2px 4px;border-radius:4px;"><span style="flex:0 0 24px;width:24px;height:24px;box-sizing:border-box;border:1px solid #4a4450;border-radius:3px;background:linear-gradient(135deg,#3a7a2f,#8fb85a)"></span><span style="color:#f1ede6;white-space:nowrap">Fiala di veleno</span><span style="font-size:12px;color:#c2baad;margin-left:6px">Oggetto</span><span style="display:inline-flex;align-items:center;gap:2px;margin-left:auto"><span style="display:inline-block;width:20px;text-align:center;padding:2px 0;background:#26222b;border:1px solid #4a4450;border-radius:4px">&minus;</span><span style="display:inline-block;width:38px;text-align:center;padding:2px 0;background:#26222b;border:1px solid #4a4450;border-radius:4px">1</span><span style="display:inline-block;width:20px;text-align:center;padding:2px 0;background:#26222b;border:1px solid #4a4450;border-radius:4px">+</span></span><span style="display:inline-block;padding:2px 5px;font-size:12px;color:#d6cfc3;opacity:0">&#10005;</span></div></div></div><div style="display:flex;align-items:center;gap:6px;min-height:28px;margin-top:2px;padding:2px 4px;border-radius:4px;font-weight:700;background:rgba(255,255,255,.05);"><span style="color:#e0b05a;width:1.2em">&#9662;</span><span style="color:#f1ede6">Varie</span><span style="font-size:12px;font-weight:400;color:#c2baad">0</span><span style="margin-left:auto"><span style="display:inline-block;padding:2px 5px;font-size:12px;color:#d6cfc3;opacity:1">+</span><span style="display:inline-block;padding:2px 5px;font-size:12px;color:#d6cfc3;opacity:1">&#9707;</span><span style="display:inline-block;padding:2px 5px;font-size:12px;color:#d6cfc3;opacity:1">&#9998;</span><span style="display:inline-block;padding:2px 5px;font-size:12px;color:#d6cfc3;opacity:1">&#10005;</span></span></div><div style="display:flex;align-items:center;gap:6px;min-height:28px;padding:2px 4px;border-radius:4px;"><span style="flex:0 0 24px;width:24px;height:24px;box-sizing:border-box;border:1px solid #4a4450;border-radius:3px;background:linear-gradient(135deg,#8a6a3a,#d9b06a)"></span><span style="color:#f1ede6;white-space:nowrap">Corda (15 m)</span><span style="font-size:12px;color:#c2baad;margin-left:6px">Oggetto</span><span style="display:inline-flex;align-items:center;gap:2px;margin-left:auto"><span style="display:inline-block;width:20px;text-align:center;padding:2px 0;background:#26222b;border:1px solid #4a4450;border-radius:4px">&minus;</span><span style="display:inline-block;width:38px;text-align:center;padding:2px 0;background:#26222b;border:1px solid #4a4450;border-radius:4px">1</span><span style="display:inline-block;width:20px;text-align:center;padding:2px 0;background:#26222b;border:1px solid #4a4450;border-radius:4px">+</span></span><span style="display:inline-block;padding:2px 5px;font-size:12px;color:#d6cfc3;opacity:0">&#10005;</span></div><div style="display:flex;align-items:center;gap:6px;min-height:28px;padding:2px 4px;border-radius:4px;"><span style="flex:0 0 24px;width:24px;height:24px;box-sizing:border-box;border:1px solid #4a4450;border-radius:3px;background:linear-gradient(135deg,#667,#bbc)"></span><span style="color:#f1ede6;white-space:nowrap">Spada lunga</span><span style="font-size:12px;color:#c2baad;margin-left:6px">Arma</span><span style="display:inline-block;padding:2px 5px;font-size:12px;color:#d6cfc3;opacity:0">&#10005;</span></div></div></div><div style="position:absolute;right:0;top:100%;width:18px;height:18px;margin-top:2px;box-sizing:border-box;border:1px solid #e8dcc4;border-radius:0 0 8px 0;background:linear-gradient(135deg,transparent 0 45%,#e8dcc4 45% 55%,transparent 55% 70%,#e8dcc4 70% 80%,transparent 80%),rgba(21,14,13,.85)"></div></div>

<sub>Esempio: gli oggetti sono inventati. A destra delle righe e delle cartelle compaiono, al passaggio del puntatore, gli strumenti (aggiungi oggetto, aggiungi sottocartella, rinomina, elimina). Il contorno tratteggiato è dove cadrebbe un trascinamento.</sub>

**L'attore**

- Lo crea **il GM attivo** alla prima apertura del mondo, se nessun attore ha il flag `partyInventory`: nome "Inventario di gruppo", tipo `vehicle` (il contenitore semplice del sistema, che non finisce mai nel party dei meter; se il sistema non lo avesse, il primo tipo disponibile), immagine `icons/svg/chest.svg`, permesso predefinito **Proprietario** per tutti. Per questo i giocatori aggiungono, modificano ed eliminano senza permessi di mondo.
- Si trova **dal flag**, mai per nome o id. È un attore normale: compare anche nella lista degli attori.
- Senza l'attore la finestra dice che si crea da sola la prima volta che il GM apre il mondo. Chi non è proprietario (se il permesso è stato cambiato) vede tutto in sola lettura: pulsanti e campi disattivati, niente strumenti di riga.

**Cartelle**

Gli oggetti embedded non hanno cartelle in Foundry: sono del modulo. L'elenco sta nel flag dell'attore `folders` (`[{ id, name, parent }]`, `id` casuale), la cartella di un oggetto nel flag dell'oggetto `folder` (`null` = livello alto). Una cartella o un oggetto che punta a una cartella sparita sta al livello alto.

| Azione | Come |
| --- | --- |
| Nuova cartella | pulsante *Cartella* (livello alto) o sulla cartella (sottocartella); si chiama "Nuova cartella" ed entra subito nella rinomina; se il genitore è chiuso si apre |
| Rinominare | strumento della cartella; `Invio` o clic fuori salva, `Esc` annulla, un nome vuoto non si salva |
| Eliminare | strumento della cartella, senza conferma: il contenuto **non si cancella**, oggetti e sottocartelle salgono di un livello |
| Aprire/chiudere | clic sul nome; le cartelle chiuse si ricordano per client (`inventoryCollapsed`) |
| Conteggio | numero di oggetti nella cartella e in tutte le sue sottocartelle |

Cartelle e oggetti sono ordinati per nome (confronto "naturale", `localeCompare` con la lingua del gioco e `numeric`).

**Oggetti**

- *Oggetto* (e lo strumento "+" di una cartella) apre il dialogo di creazione di Foundry (nome e tipo) con la cartella già impostata, poi si apre la scheda del sistema.
- Nome: apre la scheda. Tipo: l'etichetta del sistema. **Quantità** (`−`, campo, `+`; `system.quantity`, intero ≥ 0) solo per i tipi che hanno il campo. Elimina chiede conferma con il dialogo di Foundry.
- **Ricerca**: filtra per nome (anche parziale, senza maiuscole). Mentre si cerca le cartelle si aprono, quelle senza risultati spariscono e il conteggio segue il filtro.

**Trascinare**

| Da → a | Effetto |
| --- | --- |
| compendio, barra laterale o scheda → finestra | **copia** nell'inventario (nuovo id), nella cartella su cui si lascia, o al livello alto fuori dalle cartelle |
| riga dell'inventario → altra cartella | l'oggetto cambia cartella |
| riga dell'inventario → scheda, barra rapida, diario… | l'oggetto si **copia** lì e l'originale resta (si trascina con gli stessi dati di una scheda, `toDragData`) |
| cartella → altra cartella o livello alto | la cartella (con il suo contenuto) cambia genitore; non si può lasciare in sé stessa né in una sua sottocartella |

Lasciare su una riga conta come lasciare nella cartella che la contiene.

**Monete**

Oro, Argento e Rame (senza i *bits*), nel flag dell'attore `coins` (`{ gc, ss, cp }`, interi ≥ 0; il tipo `vehicle` non ha i campi del sistema). Clic sul nome: +1, clic destro: −1 (Maiusc: 10); il campo si può anche scrivere. Una raffica di clic diventa **una scrittura sola** (200 ms dopo l'ultimo), il campo mostra il valore subito, e il campo in cui si sta scrivendo non viene sovrascritto da un ridisegno.

L'icona davanti al nome è l'immagine scelta nelle impostazioni del modulo (`coinIconGold`, `coinIconSilver`, `coinIconCopper`, di mondo, vuote di base) o, finché non c'è, una moneta colorata (oro `#e2b13c`, argento `#c3ccd6`, rame `#c4733f`). Le stesse icone compaiono davanti a Oro/Argento/Rame nella sezione ricchezze di **ogni scheda attore** (si legge la moneta dal nome del campo `system.wealth.<moneta>`); cambiare l'immagine ridisegna le schede aperte.

**Aggiornamento.** La finestra si ridisegna (con 50 ms di attesa) quando cambiano oggetti o attore dell'inventario; durante una rinomina non si ridisegna. La lista mantiene la posizione di scorrimento.

---

## 8. Popout: staccare una finestra

`scripts/popout.js` sposta un elemento in una finestra del browser (per il secondo schermo). **L'elemento stesso si sposta** nel documento della finestra: restano validi i suoi hook e gestori e continua ad aggiornarsi dal vivo; chiudendo la finestra torna nella pagina.

**Aspetto**

<table><tr valign="middle"><td><div style="width:260px;border:1px solid #777;border-radius:6px;overflow:hidden;font:11px/1 sans-serif;background:#2a2a2e;color:#ccc"><div style="padding:4px 8px">Foundry, monitor 1</div><div style="position:relative;width:260px;height:120px;background:#2b3a45"><div style="position:absolute;right:14px;top:30px"><div style="width:110px;height:70px;box-sizing:border-box;border:1px solid #e8dcc4;border-radius:8px;background:#150e0d;color:#e8dcc4;font:11px/1.2 sans-serif;display:flex;align-items:center;justify-content:center;text-align:center">finestra o card<br/>flottante</div></div></div></div></td><td><div style="font:22px/1 sans-serif;color:#aaa;padding:0 14px;align-self:center">&#8594;</div></td><td><div style="width:200px;border:1px solid #777;border-radius:6px;overflow:hidden;font:11px/1 sans-serif;background:#2a2a2e;color:#ccc"><div style="padding:4px 8px">popup, monitor 2: card</div><div style="position:relative;width:200px;height:120px;background:#120d0c"><div style="position:absolute;left:34px;top:0;width:132px;height:120px;display:flex;align-items:center;justify-content:center"><div style="width:132px;height:86px;box-sizing:border-box;border:1px solid #e8dcc4;border-radius:8px;background:#150e0d;color:#e8dcc4;font:11px/1.2 sans-serif;display:flex;align-items:center;justify-content:center;text-align:center">card adattata<br/>con <code>zoom</code></div></div></div></div><br/><sub>carte del party e personale (<code>fill: false</code>)</sub></td><td style="padding-left:10px"><div style="width:200px;border:1px solid #777;border-radius:6px;overflow:hidden;font:11px/1 sans-serif;background:#2a2a2e;color:#ccc"><div style="padding:4px 8px">popup, monitor 2: finestra</div><div style="position:relative;width:200px;height:120px;background:#120d0c"><div style="position:absolute;inset:0"><div style="width:200px;height:120px;box-sizing:border-box;border:1px solid #e8dcc4;border-radius:0;background:#150e0d;color:#e8dcc4;font:11px/1.2 sans-serif;display:flex;align-items:center;justify-content:center;text-align:center">riempie la finestra<br/>(<code>fill</code>)</div></div></div></div><br/><sub>quickref, manuale, inventario, schede (<code>fill: true</code>)</sub></td></tr></table>

| Funzione | Cosa fa |
| --- | --- |
| `popOut(el, key, onDock, { title, fill })` | stacca una finestra o una card. Se è già staccata porta in primo piano la sua finestra |
| `closePopout(el)` | chiude la finestra di un elemento che sta per sparire (da chiamare prima di rimuoverlo) |
| `popOutApp(app)` | stacca una scheda di Foundry, vedi §9 |
| `appWindow(app)` | la finestra del browser in cui è staccata una scheda, se c'è |

- **Finestra.** `window.open("", "clustersomnia-<key>", "popup=yes,width=…,height=…[,left=…,top=…]")`: misura e posizione sono quelle ricordate sotto `key` in `unionPopouts` (impostazione client, `{ [key]: { x, y, w, h } }`); la prima volta, la misura dell'elemento (più 24 px per le card; esatta con `fill`). Il nome fisso riusa la stessa finestra per la stessa chiave.
- **Stile.** Si copiano nella finestra tutti i `link[rel=stylesheet]` e `style` della testata **al momento dell'apertura**, la classe del `body` e uno sfondo scuro (`#120d0c`, senza margini né scorrimento).
- **Adattamento.** Le card si adattano con `zoom` del `body` (scala ogni pixel, spazi fissi compresi): `min(larghezza finestra / larghezza card, altezza finestra / altezza card)`, ricalcolato a ogni ridimensionamento. Con `fill: true` (quickref, manuale, inventario, schede) l'elemento riempie la finestra con il suo CSS (`cu-detached`) e il contenuto si riadatta.
- **Chiusura.** Alla chiusura (`pagehide`) l'elemento torna nel `body` della pagina, si salva `{ x, y, w, h }` della finestra e si chiama `onDock` (il posizionamento di prima). Chiudere la pagina di Foundry chiude le finestre staccate.
- **Chiavi in uso**: `stack` (il party flottante), `clustersomnia-mine` (la card personale), `quickref`, `unionrules`, `manual`, `inventory`, `sheet` (tutte le schede attore).

**Limiti da conoscere**

- Il browser deve consentire i popup per il sito; altrimenti compare un avviso. L'**app desktop** di Foundry non apre finestre esterne (avviso): per il popout apri il mondo dal browser (`http://localhost:30000`).
- Gli stili aggiunti dopo l'apertura non arrivano nella finestra.
- Nella finestra staccata `document.getElementById` non trova l'elemento (sta in un altro documento): si usa la finestra ottenuta con `window.open("", "clustersomnia-<chiave>")`. I tooltip di Foundry (`data-tooltip`) non compaiono lì; `title` sì.
- Menu, dialoghi e schede di oggetti aperti da una finestra staccata compaiono nella finestra principale.

---

## 9. Popout delle schede attore

`scripts/sheet-popout.js` aggiunge a **ogni scheda attore** (compresa quella del PG) un pulsante all'inizio dell'intestazione (`clustersomnia-popout`, freccia): stacca la scheda in una finestra del browser o, se è già staccata, la riporta.

**Aspetto**

<div><div style="width:420px;box-sizing:border-box;padding:6px 10px;display:flex;align-items:center;gap:10px;background:#222;border:1px solid #444;border-radius:5px 5px 0 0;color:#eee;font:13px/1 sans-serif"><b style="flex:1">Alsa Dominic Windsong</b><span title="">&#8599;</span><span>&#9881; Impostazioni</span><span>&#10005; Chiudi</span></div><div style="width:420px;height:46px;box-sizing:border-box;background:#d8d2c4;border:1px solid #444;border-top:0;color:#555;font:11px/1 sans-serif;padding:8px 10px">la scheda<br/><br/>il pulsante &#8599; (<code>clustersomnia-popout</code>) &egrave; il primo delle intestazioni</div></div>

- La scheda è un'applicazione di Foundry (V1): `popOutApp` ne sposta `app.element` nella finestra, che la riempie (`cu-app-detached`: posizione, misura e trascinamento di Foundry non valgono più, niente maniglia, intestazione senza cursore di trascinamento). Misura iniziale: quella della scheda.
- Il menu del tasto destro del browser è disattivato nella finestra (copre i controlli con il tasto destro, come le munizioni −1); i gestori del tasto destro della scheda continuano a funzionare.
- Chiudere la scheda mentre è staccata chiude la finestra (`close<ClasseDellaScheda>`); chiudere la finestra riporta la scheda nella pagina solo se è ancora aperta.
- Tutte le schede usano la chiave `sheet`: il nome della finestra e la posizione ricordata sono condivisi.

---

## 10. Impostazioni, flag e hook

**Impostazioni** (tutte nello spazio `clustersomnia`)

| Chiave | Scope | Nelle impostazioni | Predefinito | Cosa è |
| --- | --- | --- | --- | --- |
| `quickrefShow` | client | sì | `false` | mostra il quickref (`onChange`: `show` della finestra) |
| `unionRulesShow` | client | sì | `false` | mostra le abilità Unione |
| `inventoryShow` | client | sì | `false` | mostra l'inventario di gruppo |
| `manualShow` | client | no | `false` | mostra il manuale (dal pulsante del quickref) |
| `quickrefBox`, `manualBox`, `unionRulesBox`, `inventoryBox` | client | no | `{}` | `{ left, top, width, height }` dell'ultima posizione |
| `inventoryCollapsed` | client | no | `{ ids: [] }` | le cartelle dell'inventario chiuse su questo client |
| `unionPopouts` | client | no | `{}` | `{ [chiave]: { x, y, w, h } }` delle finestre staccate (registrata in `union-meter.js`) |
| `coinIconGold`, `coinIconSilver`, `coinIconCopper` | mondo | sì | `""` | immagine della moneta (selettore file); vuoto = moneta colorata |

`unionShow` e `unionShowMine` (i pulsanti 1 e 2 di §3) sono di `union-meter.js`.

**Flag**

| Flag | Dove | Valore |
| --- | --- | --- |
| `clustersomnia.partyInventory` | attore | `true` sull'inventario di gruppo |
| `clustersomnia.folders` | attore inventario | `[{ id, name, parent }]` |
| `clustersomnia.coins` | attore inventario | `{ gc, ss, cp }` |
| `clustersomnia.folder` | oggetto dell'inventario | id della cartella, o `null` |

**Hook**: `init` (impostazioni), `ready` (costruzione delle finestre; creazione dell'attore; avvolgimento degli `onChange` dei pulsanti), `renderSceneControls`, `getActorSheetHeaderButtons`, `renderActorSheet` (icone delle monete), `createItem` / `updateItem` / `deleteItem` e `createActor` / `updateActor` / `deleteActor` (solo per l'inventario). Nessun messaggio sul socket: tutto sta nelle impostazioni client e nei dati dell'attore.

---

## 11. Cartella `art/`

Tutte le immagini del modulo, con una regola di struttura: **una sola cartella di profondità**. Quali cartelle legge il codice e quali le impostazioni è nel suo [art/README.md](../../art/README.md); le art dell'animazione delle mosse unione sono spiegate in [art/union/README.md](../../art/union/README.md). Le icone delle monete dell'inventario si scelgono nelle impostazioni del modulo (cartella `art/currency/`).

---

## 12. Dove tocca il codice

| Cosa | Dove |
| --- | --- |
| guscio delle finestre, quickref, abilità Unione, manuale, scarica | `scripts/quickref.js` (`floatingWindow`, `showQuickref`, `showUnionRules`, `showManual`, `downloadManual`, `slug`) |
| inventario di gruppo | `scripts/party-inventory.js` (`inventoryActor`, `draw`, `onClick`, `onDrop`, `changeCoin`) |
| popout | `scripts/popout.js` (`popOut`, `popOutApp`, `closePopout`, `appWindow`) |
| pulsante delle schede | `scripts/sheet-popout.js` |
| pulsanti dei controlli di scena | `scripts/party-toggle.js` (`TOGGLES`) |
| grip, maniglie, popout delle card e delle finestre staccate | `styles/union-meter.css` (`.cu-floating`, `.cu-detached`, `.cu-app-detached`) |
| finestre, manuale, inventario | `styles/quickref.css` (`.cq-host`, `.cq-manual`, `.ci-*`) |
| pagina del quickref | `quickref/sotdl-quickref-cluster-v2.html` (la `v1` non è usata dal modulo) |
| regolamento | `regole/clustersomnia-regolamento.md` |
| raffica di clic delle monete | `burst`, `pendingBurst` in `scripts/persistence.js` |
