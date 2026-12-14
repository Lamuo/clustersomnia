# Documentazione di ClusterSomnia

Guida a tutto ciò che il modulo aggiunge a Foundry VTT oltre ai compendi: cosa fa, come si usa, quali impostazioni e quali dati salva, dove sta nel codice e come si estende. **Prima di toccare una funzione, leggi la guida della sua area**: contiene i fatti precisi (nomi delle impostazioni e dei flag, valori di base, limiti, permessi) che il codice dà per scontati. Installazione e requisiti sono nel [README del repository](../README.md); le regole per chi lavora col codice (anche per Claude Code) sono in [CLAUDE.md](../CLAUDE.md).

I disegni delle guide sono HTML inline (solo attributi `style`, nessuno script), ricostruiti sui valori del CSS vero: sono fermi e non riproducono le animazioni.

## Indice

1. [Dove sta cosa](#1-dove-sta-cosa)
2. [Cerca per domanda](#2-cerca-per-domanda)
3. [Convenzioni da non dimenticare](#3-convenzioni-da-non-dimenticare)
4. [Come tenere aggiornate le guide](#4-come-tenere-aggiornate-le-guide)

---

## 1. Dove sta cosa

Una cartella per area, ognuna con un `README.md` che fa da indice dell'area. Le aree più grandi hanno guide a parte, elencate nel loro README.

| Area | Che cosa contiene | Guide |
| --- | --- | --- |
| `union-meter/` | I punti unione per PG, le card del gruppo (compatte, estese, personale, nel Combat Tracker), compagni pronti, costi e immagini delle coppie, skin del meter | [README](union-meter/README.md), [tags.md](union-meter/tags.md) (le frecce degli effetti sulle card) |
| `union-moves/` | La mossa unione di una coppia: assegnazione, uso dal meter, nome «Titolo - N PU - …», collegamento all'animazione | [README](union-moves/README.md); l'animazione e la finestra dell'aspetto (texture e colori, trasparenza, posizione, entrata e uscita con linea del tempo, tremolio, testo, suono) in [art/union/README.md](../art/union/README.md) |
| `tracker/` | Il pannello dell'attore: Tracker (PV, contatori, effetti), specializzazioni, firma, PV temporanei, barra e badge sul token, persistenza dei dati | [README](tracker/README.md), [stato.md](tracker/stato.md), [specializzazioni.md](tracker/specializzazioni.md), [pv-e-token.md](tracker/pv-e-token.md), [persistenza.md](tracker/persistenza.md) |
| `windows/` | Finestre flottanti (quickref, manuale, inventario di gruppo), popout in una finestra del browser, popout delle schede, pulsanti nei controlli di scena | [README](windows/README.md) |
| `genesis/` | Genesis, Gigantomachia e stili del Pugno di Alsa; la console GM `gm(...)` | [README](genesis/README.md), [gm-console.md](genesis/gm-console.md) |
| `weapon-pairs/` | Le coppie di armi (attacco con due armi): creazione, configurazione nella scheda dell'oggetto, finestra di tiro, le due card in chat (tiro e danno, una colonna per mano) e gli strumenti delle card di danno (chip dei vantaggi, origine del danno, aggiungi danno) | [README](weapon-pairs/README.md) |
| `zones/` | Le Regions come zone di combattimento: alleato/nemico nel Combat Tracker, affiancamento e accerchiamento automatici, libreria di aure riusabili per zona, limite di persone, collegamenti tra zone, anteprima dei movimenti mentre si trascina un token, distanza e area sugli oggetti con "Scegli bersagli" sulla mappa e controllo di portata, impostazioni della zona nella finestra della Regione | [README](zones/README.md) |
| `rules/` | I ritocchi al sistema Demon Lord: danno dell'arma per taglia, protezione degli effetti di salute, magie preparate, gruppi comprimibili, schede degli effetti per fonte, pulsanti nel dialogo di tiro, traduzioni | [README](rules/README.md) |
| `compendia/` | Compendi, `src/packs` e `tools/packs.mjs`, permessi dei pack, filtri, relay per i Trusted (cartelle, voci, impostazioni), canale socket | [README](compendia/README.md) |

Altre guide fuori da `docs/`, accanto ai file di cui parlano:

| File | Di cosa parla |
| --- | --- |
| [art/union/README.md](../art/union/README.md) | L'animazione delle mosse unione, con un disegno per ogni opzione e come aggiungerne di nuove |
| [skins/README.md](../skins/README.md) | Come si fa una skin del meter (`skin.json` e immagini), per chi disegna |
| [art/README.md](../art/README.md) | Come è organizzata la cartella delle immagini |

---

## 2. Cerca per domanda

| Voglio… | Vai a |
| --- | --- |
| cambiare l'aspetto di un PG sul meter, o i suoi punti unione | [union-meter](union-meter/README.md) |
| capire cosa significano le frecce colorate sulle card | [union-meter/tags.md](union-meter/tags.md) |
| assegnare una mossa a una coppia, o capire perché non parte | [union-moves](union-moves/README.md) |
| cambiare l'animazione di una mossa (texture, colori, entrata, suono, testo) | [art/union/README.md](../art/union/README.md) |
| aggiungere un contatore, scegliere gli effetti mostrati, usare i clic rapidi | [tracker/stato.md](tracker/stato.md) |
| assegnare specializzazioni, firma o tag manuali | [tracker/specializzazioni.md](tracker/specializzazioni.md) |
| capire dove vengono salvati i dati di un attore | [tracker/persistenza.md](tracker/persistenza.md) |
| usare i PV temporanei o la barra sotto il token | [tracker/pv-e-token.md](tracker/pv-e-token.md) |
| aprire il manuale, la quickref o l'inventario di gruppo | [windows](windows/README.md) |
| staccare una finestra o una scheda su un secondo schermo | [windows](windows/README.md) (popout) |
| usare Genesis o Gigantomachia di Alsa | [genesis](genesis/README.md) |
| creare una coppia di armi, o capire le card dell'attacco con due armi | [weapon-pairs](weapon-pairs/README.md) |
| capire da dove viene il danno, aggiungere dadi al tiro del danno, il chip dei vantaggi | [weapon-pairs §7](weapon-pairs/README.md#7-strumenti-delle-card-di-danno) |
| far eseguire codice al GM dalla console di un giocatore | [genesis/gm-console.md](genesis/gm-console.md) |
| mettere il danno per taglia su un'arma | [rules](rules/README.md) |
| capire cosa fanno le magie preparate o i gruppi comprimibili | [rules](rules/README.md) |
| aggiungere una chiave di traduzione | [rules](rules/README.md) (Traduzioni) |
| modificare un compendio, o ricompilare i pack | [compendia](compendia/README.md) |
| capire cosa può fare un giocatore Trusted | [compendia](compendia/README.md) (permessi e relay) |
| far scrivere un'impostazione di mondo a chi non è GM | [compendia](compendia/README.md) (relay delle impostazioni) |

---

## 3. Convenzioni da non dimenticare

Le regole valgono per tutto il modulo; i dettagli stanno nelle guide delle aree.

- **Nessuna build.** `scripts/*.js` sono moduli ES caricati direttamente da Foundry; i percorsi nel codice sono assoluti (`modules/clustersomnia/…`), quindi la cartella deve chiamarsi `clustersomnia`. Si prova ricaricando il mondo (F5). Un file CSS nuovo dichiarato in `module.json` richiede di rilanciare il mondo.
- **Finestre.** Quelle del modulo sono `ApplicationV2` con `HandlebarsApplicationMixin`: azioni in `DEFAULT_OPTIONS.actions` (metodi `static #privati`, firma `(event, target)`), template in `PARTS`, dati in `_prepareContext`. Le finestre flottanti e il popout hanno un meccanismo comune: [windows](windows/README.md).
- **Dati sugli attori.** Flag nel namespace `clustersomnia` (mai `my-tracker`, il vecchio modulo). Si scrivono sull'attore del mondo, non su quello sintetico di un token non collegato (`persistenceActor`); gli effetti si salvano con `effectKey`, non con l'uuid. Vedi [tracker/persistenza.md](tracker/persistenza.md).
- **Chi non è GM.** Foundry lascia scrivere le impostazioni di mondo solo a chi ha il permesso: per i Trusted il modulo le fa scrivere al client del GM, con i valori controllati chiave per chiave (`settings-relay.js`). Un campo nuovo di `unionMoves` va aggiunto anche al validatore. Vedi [compendia](compendia/README.md).
- **Prestazioni.** Le animazioni cicliche toccano solo `transform` e `opacity`; l'impostazione per client *effetti leggeri* spegne quelle delle card. Gli aggiornamenti delle card passano da `syncChildren`, che sostituisce un nodo solo se ciò che disegnerebbe è cambiato. Vedi [union-meter](union-meter/README.md).
- **Compendi.** `packs/` è un output: si modifica dalla UI di Foundry o dai file YAML in `src/packs/`, mai i due insieme. Non si cambia mai un `_id`. Vedi [compendia](compendia/README.md).
- **Testi.** Le chiavi di traduzione stanno in `lang/it.json` e `lang/en.json`; alcuni testi dell'interfaccia sono però scritti direttamente in italiano nel codice (vedi [rules](rules/README.md), Traduzioni).

---

## 4. Come tenere aggiornate le guide

1. **Cambi un comportamento descritto in una guida?** Aggiorna la guida nello stesso commit: impostazioni, flag, valori di base e limiti sono scritti lì per esteso.
2. **Aggiungi una funzione?** Mettila nell'area più vicina; se nessuna è adatta, non crearne una per una sola funzione: scegli la più vicina e aggiungi una sezione. Ogni guida segue lo stesso schema: scopo, indice, una sezione per funzione (cosa fa, come si usa, tabelle di opzioni e dati), un disegno **Aspetto**, **Come si estende** dove serve e in fondo **Dove tocca il codice**.
3. **Disegni.** Sono HTML inline scritto a mano sui valori del CSS: se cambi colori o misure nel CSS, ritocca il disegno corrispondente. Si usano solo attributi `style`: niente `<style>`, niente script, niente classi del modulo; le immagini sono quelle del repo con percorsi relativi. Una riga vuota dentro un blocco HTML lo spezza.
4. **Link.** Relativi, anche tra aree (`../tracker/README.md`).
5. **Anteprima.** I README si leggono bene nell'anteprima Markdown di un editor che accetta HTML inline. Su un server che ripulisce l'HTML (rimuove gli attributi `style`) i disegni arrivano senza stile: in quel caso va letto l'anteprima locale.
