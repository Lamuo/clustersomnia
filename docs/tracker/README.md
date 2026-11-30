# Tracker e pannello dell'attore

Il pannello **Stato** di ogni attore: punti ferita, punti ferita temporanei, contatori personalizzati, effetti attivi, specializzazioni, firma e tag. In più, quello che ne segue sul tavolo: la barra dei PV sotto i token, i badge delle specializzazioni sul token e i suggerimenti sulle icone di stato. Indice generale della documentazione: [../README.md](../README.md).

I disegni sono HTML inline, ricostruiti sui valori del CSS e del codice: sono fermi (niente animazioni) e al posto delle icone FontAwesome usano forme semplici.

## Indice

1. [Che cosa c'è](#1-che-cosa-cè)
2. [Aprire il pannello](#2-aprire-il-pannello)
3. [Le guide dell'area](#3-le-guide-dellarea)
4. [Dati salvati: flag e impostazioni](#4-dati-salvati-flag-e-impostazioni)
5. [Come si estende](#5-come-si-estende)
6. [Dove tocca il codice](#6-dove-tocca-il-codice)

---

## 1. Che cosa c'è

| Pezzo | Che cosa fa | Dove è spiegato |
| --- | --- | --- |
| Scheda **Stato** | PV, PV temporanei, contatori, sezione Tag (opzionale), effetti scelti, dove mostrarli sulle card | [stato.md](stato.md) |
| Cerca effetti | finestra che sceglie quali effetti dell'attore compaiono nella scheda Stato | [stato.md](stato.md#cerca-effetti) |
| Scheda **Specializzazioni** | specializzazioni (anche più di una) e libreria del GM, firma, tag a mano | [specializzazioni.md](specializzazioni.md) |
| Punto di spareggio | puntino sugli attributi a pari merito, sulla scheda del PG | [specializzazioni.md](specializzazioni.md#punto-di-spareggio-sulla-scheda) |
| PV temporanei / scudo | numero in più sui PV, che il danno consuma per primo | [pv-e-token.md](pv-e-token.md#pv-temporanei-e-scudo) |
| Barra PV dei token | barra sotto il token, disegnata come quella delle card | [pv-e-token.md](pv-e-token.md#barra-pv-sotto-i-token) |
| Badge sul token | specializzazioni assegnate, in alto a destra | [pv-e-token.md](pv-e-token.md#badge-delle-specializzazioni-sul-token) |
| Suggerimenti sul token | nome e descrizione di stati e badge, al passaggio del mouse | [pv-e-token.md](pv-e-token.md#suggerimenti-sul-token) |
| Persistenza | dove stanno i dati, scritture a raffica, migrazione dal vecchio modulo | [persistenza.md](persistenza.md) |

Quello che il pannello salva viene letto anche dalle card del party dell'union meter (contatori, effetti, tag, firma, specializzazione): vedi [../union-meter/README.md](../union-meter/README.md).

---

## 2. Aprire il pannello

Il pannello è una finestra sola (`ActorCustomApp`) con due schede, **Stato** e **Specializzazioni**. Si apre in due modi, per chi possiede l'attore (`isOwner`), mostri compresi:

<table><tr valign="top"><td style="padding-right:18px"><div style="width:330px;max-width:100%;border:1px solid rgba(128,128,128,.45);border-radius:6px;background:#1c1a24;color:#dddddd;font:13px sans-serif"><div style="display:flex;align-items:center;gap:6px;padding:6px 10px"><b style="flex:1">Alsa Dominic Windsong</b><span style="display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:3px;border:1px solid #ff6400;background:rgba(255,100,0,.18)">&#10024;</span><span style="opacity:.6">&#10005;</span></div><div style="padding:10px;border-top:1px solid rgba(128,128,128,.45);opacity:.7">scheda dell&rsquo;attore: il pulsante sta nella barra del titolo</div></div><br/><sub>pulsante nella barra del titolo di ogni scheda</sub></td><td><div style="display:inline-flex;align-items:center;gap:10px;padding:10px;border:1px solid rgba(128,128,128,.45);border-radius:6px;background:#1c1a24;color:#dddddd;font:12px sans-serif"><span style="display:inline-block;width:70px;height:70px;border-radius:6px;background:url(../../art/pg/alsa/alsa-token.png) center/cover"></span><span style="display:flex;flex-direction:column"><span style="display:inline-flex;align-items:center;justify-content:center;width:32px;height:32px;border:1px solid rgba(128,128,128,.45);border-radius:4px;background:rgba(255,255,255,.06);margin-bottom:4px;font-size:11px">&#128065;</span><span style="display:inline-flex;align-items:center;justify-content:center;width:32px;height:32px;border:1px solid rgba(128,128,128,.45);border-radius:4px;background:rgba(255,255,255,.06);margin-bottom:4px;font-size:11px">&#9876;</span><span style="display:inline-flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:3px;border:1px solid #ff6400;background:rgba(255,100,0,.18)">&#10024;</span></span></div><br/><sub>pulsante nella colonna destra del Token HUD</sub></td></tr></table>

| Da dove | Come |
| --- | --- |
| Scheda dell'attore | pulsante con la bacchetta nella barra del titolo (hook `getActorSheetHeaderButtons`, in prima posizione). Suggerimento: «Stato: contatori, effetti, specializzazioni, firma, tag» |
| Token HUD | pulsante nella colonna destra (`.col.right`; se non c'è, la sinistra), classe `clustersomnia-custom-hud-button`. Suggerimento: «Stato» |

- **Una sola finestra per attore.** L'id è ricavato dall'uuid dell'attore del mondo (`ActorCustomApp.idFor`): riaprirla da un'altra strada, o da un altro token dello stesso mostro, porta in primo piano quella già aperta (`ActorCustomApp.open`).
- Titolo della finestra: il nome dell'attore. Misure di partenza: 400 px di larghezza, altezza automatica, ridimensionabile. Cambiando scheda l'altezza si adatta.
- Il pulsante del Token HUD che apriva il solo Tracker non esiste più: il Tracker è la prima scheda di questo pannello (nota in `module.js`).
- Il pannello **non** è per i soli GM: un giocatore lo apre sui propri attori. Solo la libreria delle specializzazioni è del GM (vedi [specializzazioni.md](specializzazioni.md#la-libreria-solo-gm)).

La finestra è costruita sopra `TrackerApp` (scheda Stato): `ActorCustomApp` la estende e ne eredita azioni, hook e gestori. `TrackerApp` da sola non viene aperta da nessuna parte.

Mentre la finestra è aperta si aggiorna da sola: registra gli hook `updateActor`, `createActiveEffect`, `updateActiveEffect`, `deleteActiveEffect`, `createItem` e `deleteItem` (solo per l'attore giusto) e li toglie alla chiusura.

---

## 3. Le guide dell'area

| File | Contenuto |
| --- | --- |
| [stato.md](stato.md) | la scheda Stato: PV, PV temporanei, contatori, tag, effetti, Cerca effetti, «cosa mostrare nelle card», tutti i clic rapidi |
| [specializzazioni.md](specializzazioni.md) | la scheda Specializzazioni: specializzazioni e libreria, firma, tag a mano, puntino di spareggio |
| [pv-e-token.md](pv-e-token.md) | PV temporanei sulla scheda, barra PV dei token, badge e suggerimenti sul token |
| [persistenza.md](persistenza.md) | attore del mondo, flag, scritture a raffica, effetti, descrizioni degli stati, migrazione |

---

## 4. Dati salvati: flag e impostazioni

Tutto sta sull'**attore del mondo** (anche aprendo il pannello da un token non collegato), nel namespace `clustersomnia`. Dettagli in [persistenza.md](persistenza.md).

| Flag | Contenuto | Chi lo scrive |
| --- | --- | --- |
| `counters` | `[{ id, name, value, max (o null), icon? }]` | scheda Stato |
| `displayedEffectIds` | `["Item.<id>.ActiveEffect.<id>", "ActiveEffect.<id>", …]` | Cerca effetti |
| `cardShow` | `{ "<chiave>": modo }`, con modo `"s"`, `"a"`, `"sa"` o `""` (vedi [stato.md](stato.md#cosa-mostrare-nelle-card)) | «Cosa mostrare nelle card» |
| `tags` | `{ "atk": 2, "def": -1 }`: passi di bonus (positivi) o penalità (negativi), da −10 a 10 | pulsanti dei tag |
| `specializations` | `["strength", "volante", …]`: gli id assegnati a mano | scheda Specializzazioni |
| `signature` | `{ name?, icon?, image? }` | scheda Specializzazioni |
| `primaryAttribute` | id dell'attributo scelto per rompere un pareggio | puntino sulla scheda |
| `tempHp` | numero intero > 0 (assente a zero). Sull'attore «reale», vedi [persistenza.md](persistenza.md#attore-reale-e-attore-del-mondo) | PV Temp., danno |

| Impostazione | Ambito | Default | Effetto |
| --- | --- | --- | --- |
| `trackerShowTags` | client | spenta | mostra la sezione Tag nella scheda Stato (altrimenti i pulsanti stanno nella scheda Specializzazioni). Vale alla prossima apertura |
| `tagsEveryEffect` | mondo | accesa | quali effetti contano per i tag automatici; vedi [../union-meter/README.md](../union-meter/README.md) |
| `specializationLibrary` | mondo (non in elenco) | le 10 voci di partenza | la libreria delle specializzazioni; la scrive solo il GM |

---

## 5. Come si estende

- **Un nuovo elemento nella scheda Stato**: una sezione in `templates/tracker.hbs`, i dati in `TrackerApp._prepareContext`, un'azione in `static DEFAULT_OPTIONS.actions` (metodo `static #privato`, firma `(event, target)`) e, se si salva, un flag sull'attore del mondo (`persistenceActor`). Se l'elemento compare anche sulle card, dagli una chiave in `cardRows` e leggila con `shownOnCard`.
- **Un clic ripetuto che scrive** (più/meno): non scrivere a ogni clic. Usa `burst(chiave, valoreSalvato, calcola, { paint, write })` di `persistence.js`: il numero cambia subito e la scrittura è una sola.
- **Una nuova categoria di tag**: una voce in `TAG_CATEGORIES` (`tags.js`); il pulsante compare da solo nel pannello.
- **Una specializzazione fissa** (oltre alle quattro per attributo): non si aggiunge nel codice ma dal pannello, nella libreria; per cambiare i valori di partenza, `DEFAULT_LIBRARY` in `tags.js` (vale solo finché il mondo non ha salvato la libreria).
- **Un nuovo flag sul pannello**: sull'attore del mondo, mai sul token (vedi [persistenza.md](persistenza.md#regole-per-chi-scrive-codice)), e mai nel vecchio namespace `my-tracker`.
- **Un'altra scheda del pannello**: una parte in `ActorCustomApp.PARTS`, un pulsante in `templates/actor-panel-nav.hbs` con `data-tab-target` uguale al `data-tab` della parte.

---

## 6. Dove tocca il codice

| Cosa | Dove |
| --- | --- |
| scheda Stato | `scripts/tracker-app.js` (`TrackerApp`), `templates/tracker.hbs` |
| finestra a due schede, libreria, firma | `scripts/actor-custom-app.js` (`ActorCustomApp`), `templates/actor-custom.hbs`, `templates/actor-panel-nav.hbs` |
| Cerca effetti | `scripts/effects-config-app.js`, `templates/effects-config.hbs` |
| dove mostrare ogni elemento sulle card | `scripts/card-visibility.js` |
| tag, specializzazioni, libreria, passo manuale | `scripts/tags.js` |
| attore del mondo, raffiche, effetti, descrizioni | `scripts/persistence.js` |
| PV temporanei | `scripts/temp-hp.js` |
| barra PV dei token | `scripts/token-bar.js` |
| badge e suggerimenti sul token | `scripts/token-specializations.js` |
| puntino di spareggio | `scripts/attribute-pick.js` |
| migrazione dal vecchio modulo, punto d'ingresso | `scripts/module.js` |
| stile | `styles/tracker.css` (tracker, `.cc-*`, `.sotdl-card-*`, `.cs-temphp`, `.cs-primary-dot`) |
| testi | `lang/it.json`, `lang/en.json` (chiavi `CLUSTERSOMNIA.*`) |
