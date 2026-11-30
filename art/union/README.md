# Animazione della mossa unione

Quando una coppia di PG usa la sua mossa unione dal meter, su **tutti** gli schermi compare per qualche istante un'art a tutto schermo con il titolo della mossa, come le ultimate dei gacha. Questa cartella è dove tenere le art. Questa guida spiega come configurarla, come cambiarne l'aspetto e come ritoccare il codice.

## Come funziona, in breve

1. Un'art è assegnata a una **coppia** (non a una mossa): se cambi la mossa della coppia, l'art resta.
2. Chi clicca la mossa sul meter fa partire `useUnionMove` (`scripts/union-moves.js`), che chiama `playUnionCutin(key, { broadcast: true })` e poi tira.
3. `playUnionCutin` (`scripts/union-cutin.js`) manda sul socket del modulo solo `{ type: "union-cutin", key }`, con `key` = id dei due PG ordinati e uniti da `|`. Ogni client legge **da solo** art, nome e colori dall'impostazione `unionMoves`: nessun percorso arriva mai da un altro client.
4. Ogni client costruisce un `div.cs-cutin`, lo anima per `DURATION_MS` (3600 ms) e lo rimuove. Più animazioni di fila si mettono in coda.
5. Senza art non parte nulla. Ogni giocatore può spegnerla dalle impostazioni del modulo (*Mossa unione: animazione a schermo*, per client). Il suono si spegne a parte (*Mossa unione: suono*, per client), tenendo l'animazione.

## Configurarla (dall'interfaccia)

*Impostazioni modulo → Mossa unione: assegna mosse*. Sulle celle con una mossa, al passaggio del mouse:

| Bottone | Azione |
| --- | --- |
| immagine | sceglie l'art (clic); tasto destro la toglie |
| penna / tavolozza | cambia lo stile, vedi sotto |
| triangolo | anteprima, **solo sul tuo schermo** |

Le art vanno bene ovunque dentro i dati di Foundry; questa cartella (`art/union/`) è solo un posto comodo. File grandi: 1500–2500 px sul lato lungo bastano, l'art viene caricata prima di partire.

## Stili

Uno stile decide come sta l'art nella scena. Sono due, ed è la coppia a sceglierlo:

- **Schizzo** (penna): per un disegno su fondo bianco, anche jpg. Il bianco prende il colore della fascia (`mix-blend-mode: multiply`), restano le linee, ed è tagliato dalla fascia obliqua.
- **Colori** (tavolozza): per l'art finita, mostrata com'è, senza fusione e senza ritaglio, alta più dello schermo, così i personaggi possono uscire dalla fascia. Deve avere **sfondo trasparente** (PNG o WebP); con un jpg si vedrebbe il suo fondo.

- **Tinta** (secchiello): come lo Schizzo, ma i due colori della fascia (primario e accent) li scegli tu nella finestra dell'aspetto; con gli altri due stili i colori sono quelli della skin.

## La finestra dell'aspetto

Dal pulsante con la tavolozza sulla cella della mossa si apre una finestra con in cima l'**anteprima dal vivo** (la fascia vera, a riposo, in miniatura: cambia mentre scegli) e quattro schede. *Prova a schermo* fa partire l'animazione vera sul tuo schermo, suono compreso. Non si salva niente finché non premi *Salva*; ciò che resta al valore di base non viene scritto. Tutto sta in `unionMoves[coppia]`; il codice della finestra è `scripts/union-look.js`.

| Scheda | Cosa si sceglie | Campo |
| --- | --- | --- |
| Immagine | stile dell'art (con *Tinta*: colore primario e accent) e skin | `style`, `colors`, `skin` |
| Fascia | lato (sinistra, centro, destra), trasparenza (0-85%), velo scuro | `side`, `opacity`, `veil` |
| Testo | font (quelli di Foundry, `CONFIG.fontDefinitions`), colore, dimensione (60-140%), inclinazione (±10°) | `font`, `textColor`, `titleSize`, `tilt` |
| Movimento | entrata (Scorri, Zoom, Taglio, Caduta, Lampo), durata (2-8 s), tremolio (nessuno-forte), suono | `enter`, `duration`, `shake`, `sound` |

`lookOf(move)` in `union-cutin.js` restituisce tutto già risolto (valori mancanti o non validi tornano al base: `LOOK_DEFAULTS`, `RANGES`).

## Skin e trasparenza

La skin decide com'è fatta la fascia, indipendentemente dallo stile: Classica, Stelle, Mezzatinta, Griglia, Raggi, Riflesso, Brace (`CUTIN_SKINS`; ognuna ha colori e trasparenza di partenza). Una skin nuova è una voce lì più un blocco CSS `.cs-skin-<id>` (con `fx: true` ha un livello `.cs-cutin-fx` da disegnare; animare solo `transform`/`opacity`). La trasparenza sfuma tutta la fascia, art compresa (serve un fondo solido per la fusione dello schizzo); non toccata, vale quella della skin.

## Aggiungere un'opzione

- **Entrata**: una voce in `CUTIN_ENTRANCES`, i keyframes `cs-slab-<id>` e `cs-text-<id>` e la classe `.cs-enter-<id>` nel CSS (imposta `--cs-slab-name`, `--cs-text-name` e, se serve, `--cs-shake-delay`).
- **Lato**: una voce in `CUTIN_SIDES` e il blocco `.cs-side-<id>` (imposta `--cs-clip`, la forma della fascia).
- **Qualsiasi altro campo**: aggiungilo a `lookOf` / `LOOK_DEFAULTS`, a `buildCutin` (una variabile CSS sulla radice), alla finestra e, per i Trusted, a `MOVE_KEYS` e al validatore in `settings-relay.js`.
- Il tremolio usa la proprietà `translate`, a parte da `transform`, quindi si somma a qualunque entrata. Con "riduci movimento" l'animazione è una semplice dissolvenza e il tremolio è spento.

Se per una coppia non è stato scelto uno stile, vale la regola `styleOf`: jpg → Schizzo, tutto il resto → Colori.

## Colori della fascia (solo da codice)

Ogni coppia può avere due colori suoi, `colors: [a, b]` (gradiente della fascia, `a` anche nei nomi, `b` nel costo e nell'ombra del titolo). Non ci sono controlli nell'interfaccia: si impostano da console del browser, da GM:

```js
const key = [idA, idB].sort().join("|");           // gli id dei due PG, ordinati
const moves = foundry.utils.deepClone(game.settings.get("clustersomnia", "unionMoves"));
moves[key].colors = ["#ff5a8a", "#ffb000"];        // esadecimali; per toglierli: delete moves[key].colors
await game.settings.set("clustersomnia", "unionMoves", moves);
```

Senza `colors` valgono quelli dello stile (`CUTIN_STYLES[id].colors`). Valori non validi vengono ignorati.

I dati di una coppia in `unionMoves[key]`: `{ uuid, name, img, art?, style?, colors? }`.

## Provare senza assegnare niente

Dalla console, con un'art qualsiasi (non viene trasmessa agli altri):

```js
const { playUnionCutin } = await import("/modules/clustersomnia/scripts/union-cutin.js");
playUnionCutin("idA|idB", { move: {
  name: "Notte in due - 3 PU - Diane/Quark",
  art: "modules/clustersomnia/art/union/diane-quark.jpg",
  style: "sketch",            // o "color"
  colors: ["#2de0c4", "#6a2cff"]
} });
```

`name` usa la convenzione delle mosse unione, `Titolo - N PU - ...`: il titolo va in grande e il costo in una pillola a parte. Gli id nella chiave servono solo per i nomi dei PG; con id inesistenti non compare la coppia.

## Creare uno stile nuovo

Uno stile sono **due pezzi**:

1. **Una voce in `CUTIN_STYLES`** (`scripts/union-cutin.js`):
   ```js
   export const CUTIN_STYLES = {
     ...
     fiamma: { label: "Fiamma", icon: "fa-fire", colors: ["#ff7a18", "#b3001b"] }
   };
   ```
   `label` e `icon` (classe FontAwesome) compaiono nel bottone della cella; il bottone scorre gli stili nell'ordine dell'oggetto.
2. **Un blocco CSS** in `styles/union-meter.css`, con il selettore `.cs-style-fiamma`, che dice come sta l'art:
   ```css
   .cs-style-fiamma .cs-cutin-art { inset: auto 0 0 0; height: 100vh; }
   ```
   Il JS decide solo dove mettere l'immagine: per `sketch` dentro `.cs-cutin-slab-bg` (clippato), per tutti gli altri accanto, dentro `.cs-cutin-slab` (non clippato). Per un comportamento diverso (altro contenitore, altri elementi) estendi `show()` in `union-cutin.js`.

Dopo aver cambiato il CSS ricarica il mondo (F5). Se aggiungi un **file** CSS nuovo a `module.json` serve rilanciare il mondo.

### Gli elementi della scena

```
div.cs-cutin.cs-style-<id>            fisso a tutto schermo, z-index 9000, pointer-events: none
├─ div.cs-cutin-veil                  velo scuro
├─ div.cs-cutin-slab                  si muove (cs-slab); contiene:
│   ├─ div.cs-cutin-slab-bg           fascia obliqua col gradiente (clip-path)
│   │   └─ img.cs-cutin-art           (stile sketch: qui dentro)
│   └─ img.cs-cutin-art               (altri stili: qui, fuori dal clip)
└─ div.cs-cutin-text                  titolo, coppia e costo (cs-text)
    ├─ div.cs-cutin-meta > .cs-cutin-pair + .cs-cutin-cost
    └─ strong.cs-cutin-title
```

Variabili CSS sulla radice: `--cs-a`, `--cs-b` (colori) e `--cs-ms` (durata, la imposta lo script).

### Tempi e movimento

- La durata è `DURATION_MS` in `union-cutin.js`: lo script la passa al CSS come `--cs-ms` e rimuove la scena subito dopo, quindi basta cambiarla lì. Le percentuali dei keyframe (`cs-veil`, `cs-slab`, `cs-art`, `cs-text`, in fondo a `union-meter.css`) sono relative alla durata totale: la scena entra nel primo ~17-24%, resta, e dal 88% esce.
- Regola di performance del modulo: **le animazioni possono toccare solo `transform` e `opacity`**, mai `box-shadow`, `filter`, `clip-path` ecc. Il `clip-path` della fascia è statico.
- Con *riduci movimento* attivo (`prefers-reduced-motion`) restano solo le dissolvenze (`cs-fade`).
- L'animazione è a un solo passaggio, non c'è nulla che giri in loop: l'impostazione "effetti leggeri" non la riguarda.

## Dove tocca il codice

| Cosa | Dove |
| --- | --- |
| scena, stili, socket, coda | `scripts/union-cutin.js` |
| quando parte | `useUnionMove` in `scripts/union-moves.js` (prima del tiro, senza aspettarlo) |
| scelta art/stile nella cella | `UnionMovesApp` (`pickArt`, `cycleStyle`, `playArt`) e `templates/union-moves.hbs` |
| dati | impostazione di mondo `unionMoves`, per coppia |
| stile e animazioni | `styles/union-meter.css`, sezione *Union move cut-in* |
| impostazione per client | `unionCutin`, registrata in `union-cutin.js` |

Per cambiare il momento in cui parte (per esempio solo a tiro riuscito) sposta la chiamata a `playUnionCutin` in `useUnionMove`. Per un suono, aggiungilo in `show()` accanto alla creazione della radice, con `foundry.audio.AudioHelper.play({ src, volume }, false)`.
