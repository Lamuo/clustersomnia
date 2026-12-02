# Coppie di armi: l'attacco con due armi

Una **coppia di armi** è un'arma vera dell'attore che ne rappresenta due: si usa come qualunque arma dalla scheda, e tira l'attacco con due armi delle regole (un colpo con la mano principale e il danno della secondaria, oppure un colpo per mano contro due bersagli). In chat escono **due card sole**: una per il tiro, con le due armi in colonne affiancate, e una per il danno. Indice di tutta la documentazione: [../README.md](../README.md).

Il tiro vero lo fa sempre il sistema (`rollItemAttack`, una volta per mano), quindi i bonus, gli effetti, gli stili, Genesis e Gigantomachia di Alsa valgono come per un attacco normale. Il modulo ne raccoglie le card e le riunisce: vedi [§5](#5-la-card-del-tiro) e [§6](#6-la-card-del-danno).

## Indice

1. [Le regole](#1-le-regole)
2. [Creare e gestire le coppie](#2-creare-e-gestire-le-coppie)
3. [Configurare una coppia](#3-configurare-una-coppia)
   - [Gli effetti sulla secondaria](#gli-effetti-sulla-secondaria)
4. [Tirare la coppia](#4-tirare-la-coppia)
5. [La card del tiro](#5-la-card-del-tiro)
6. [La card del danno](#6-la-card-del-danno)
7. [Strumenti delle card di danno](#7-strumenti-delle-card-di-danno)
8. [Alsa e le coppie](#8-alsa-e-le-coppie)
9. [Dati salvati](#9-dati-salvati)
10. [Limiti noti](#10-limiti-noti)
11. [Come si estende](#11-come-si-estende)
12. [Dove tocca il codice](#12-dove-tocca-il-codice)

---

## 1. Le regole

| Bersagli | Cosa si tira |
| --- | --- |
| **1** | **un solo tiro** con la mano principale, con svantaggi (predefinito **2**). Se colpisce, al danno normale si aggiunge il **danno dell'arma secondaria**: solo il danno dell'arma, per la taglia attuale dell'attaccante, senza gli effetti (salvo che la coppia dica altrimenti, [§3](#3-configurare-una-coppia)) |
| **2** | **un tiro per mano**, ciascuno con svantaggi (predefinito **3**): il primo contro il primo bersaglio, il secondo contro il secondo |

Perizia e Maestria valgono come sempre, perché il tiro è quello del sistema. Con uno scudo, questo perde la difesa fino a fine round: è una regola da tavolo, il modulo non la applica. I due valori degli svantaggi si cambiano nelle impostazioni del modulo (**Coppia di armi: svantaggi a 1 / 2 bersagli**, mondo, 0-9) e, per una coppia sola, nella sua configurazione.

Il numero di bersagli lo decide la finestra di tiro: con due o più bersagli presi di mira o selezionati parte in modalità 2, altrimenti in modalità 1; si può cambiare nella finestra.

## 2. Creare e gestire le coppie

Nel tab combattimento della scheda del personaggio, nell'intestazione delle armi, un pulsante con le spade incrociate (prima dell'occhio di Alsa e del «+») apre la finestra **Coppie di armi**.

- **Elenco.** Per ogni coppia: le due mani con immagine e nome, **Scambia le mani**, **Configura** (l'ingranaggio, apre la scheda dell'oggetto) ed **Elimina**. La finestra si aggiorna da sola quando cambiano gli oggetti o gli effetti (la mano «Forma» segue la forma attuale).
- **Crea coppia.** Due menu, **principale** e **secondaria**, e il pulsante. Sono ammesse le armi **a una mano o da mano secondaria** non ingombranti (un'arma senza mani indicate, come il pugno, conta a una mano); le coppie stesse e le armi a due mani sono escluse. Si può mettere la **stessa arma** in entrambe le mani.
- **La mano «Forma».** Per un attore che ha la lista armi per forma ([../genesis](../genesis/README.md), §9) c'è una voce in più, **Forma attuale (mani nude)**: la mano segue l'arma della forma in uso. Serve ad Alsa: una coppia «Forma + Forma» sono due attacchi a mani nude.
- **La riga sulla scheda.** Come ogni arma, la coppia sta nella lista del tab combattimento. La riga mostra il nome della coppia, l'immagine (la **tua**, se ne hai scelta una; altrimenti quella dell'arma principale), il danno «a + b» delle due armi, il pannello info con le due mani, gli svantaggi veri, gli extra e la nota, e l'ingranaggio prima del cestino. Usarla (il tiro) apre la finestra di tiro.

Scambiare le mani cambia anche il nome (salvo un nome tuo), porta con sé gli extra di ogni mano e cambia l'icona solo se era ancora quella dell'arma principale.

## 3. Configurare una coppia

La coppia è un'arma vera: la sua **scheda** (ingranaggio, oppure apri l'oggetto) ha il nome, l'immagine, la **descrizione** e gli effetti come ogni arma. Sotto il **Danno** compaiono i blocchi della coppia (al posto di «Danno per taglia», che per una coppia non c'è):

| Blocco | Campi |
| --- | --- |
| **1 bersaglio** | **Svantaggi di base** (il valore del modulo come suggerimento); per la **Principale**: boon/bane extra e danno extra; per la **Secondaria**: danno extra (non tira, quindi niente boon/bane) |
| **2 bersagli** | gli stessi, e la Secondaria ha anche boon/bane extra |
| **Opzioni della coppia** | **Effetti sulla secondaria** (apre la finestra degli effetti, qui sotto; il numero accanto conta le scelte fatte) e la **Nota in chat** |

Ogni campo salva appena lo cambi; un campo **vuoto vale il valore di base**. I numeri negativi sono ammessi ovunque: nei boon/bane sono svantaggi, nel danno extra si scrivono come formula (`-1d6`, `+1d6+2`). Il **nome** che scrivi nella scheda diventa il nome della coppia sulla riga e in chat; riscrivere «Arma + Arma» lo fa tornare automatico. La **descrizione** della scheda è il sottotitolo della mossa nella card del tiro ([§5](#5-la-card-del-tiro)).

### Gli effetti sulla secondaria

Il pulsante **Effetti sulla secondaria** apre una finestra con tutti gli effetti dell'attore che cambiano un attacco (passive, buff, debuff: quelli che toccano boon/bane, modificatori, danno o effetti extra), con la loro etichetta («Tiro +1», «Danno +1d6») e, in grigio, quelli ora spenti. Ogni riga ha **due interruttori**: **1 bersaglio** e **2 bersagli**, e dicono se quell'effetto vale **anche per la mano secondaria** in quel caso. La mano principale ha sempre tutti gli effetti. Un puntino rosso su un interruttore segna una scelta tua (diversa dal predefinito); **Ripristina** le toglie tutte.

| Caso | Cosa fa un effetto acceso per la secondaria | Predefinito |
| --- | --- | --- |
| **1 bersaglio** | la secondaria non tira: l'effetto aggiunge il suo **danno** (i valori `system.bonuses.attack.damage.weapon` e `.all` che porta) alla riga di danno della secondaria. Gli effetti che non cambiano il danno hanno l'interruttore spento e bloccato | nessuno |
| **2 bersagli** | la secondaria tira da sé e il sistema le applica tutto: un effetto **spento** viene escluso dal suo tiro (boon/bane, modificatore) e dal suo danno. L'esclusione vale solo per quell'attacco: l'attore viene ricalcolato senza quegli effetti, in memoria, e subito dopo rimesso com'era; non si scrive nulla sul database | tutti |

Per esempio: «Prodezza in combattimento» spenta a un bersaglio e accesa a due bersagli vale per la sola principale nel primo caso e per entrambe le mani nel secondo. Il modulo **non gestisce da solo** gli effetti «per il prossimo tiro»: fanno quello che fa il sistema (il primo attacco li consuma), e se serve decidere lo si fa a mano con questi interruttori. L'«Origine del danno» della secondaria mostra solo gli effetti che le valgono.

## 4. Tirare la coppia

Usare la coppia apre la finestra **Attacco con due armi**:

- il pulsante **1 bersaglio / 2 bersagli** e il testo della regola con gli svantaggi veri;
- una colonna per mano, con boon/bane e modificatore (chip −3…+3, −5…+5 e i campi) e, sotto, le **righe di Alsa** (stile, Zero, Genesis, Gigantomachia) della sua arma, ciascuna mano con la **sua** scelta ([§8](#8-alsa-e-le-coppie));
- «Extra della coppia: …» sotto ogni mano, con quello che la configurazione le aggiunge in questa modalità;
- a un bersaglio la mano secondaria non tira: la sua colonna dice che conta solo il suo danno;
- un avviso se è ancora attivo un effetto «Due Armi» vecchio (conterebbe in più delle regole della coppia: va spento a mano).

**Tira** controlla le munizioni delle due armi (e le consuma alla fine), poi: a un bersaglio un tiro con la principale, a due bersagli un tiro per mano (i bersagli vengono impostati per ciascun tiro e rimessi dopo). I boon/bane della configurazione si sommano a quelli della finestra, e gli svantaggi della coppia entrano come «Due armi» nell'elenco dei bonus.

## 5. La card del tiro

Un solo messaggio, costruito da `scripts/pair-card.js`:

<div style="width:300px;border:1px solid #6b6252;border-radius:4px;background:#e6dcc6;color:#191813;font:12px/1.3 sans-serif;padding:8px"><div style="display:flex;gap:8px;align-items:center;padding:4px 5px;border-top:1px solid #000;border-bottom:1px solid #000;background:rgba(0,0,0,.1)"><span style="width:40px;height:40px;background:#3a7d2a;border-radius:3px"></span><div><b>Attacco:</b> Zanne Velenose + Pugno<br/><b>Bersaglio:</b> Quark, Lady Diane</div></div><div style="margin:6px 0 2px;font-style:italic">Una raffica di morsi e pugni, senza tregua.</div><div style="font-size:11px;color:#4a4540">Due armi · 2 bersagli · svantaggi: 3</div><div style="display:grid;grid-template-columns:1fr 1fr;gap:0 8px;margin-top:6px"><div><div style="display:flex;gap:6px;align-items:center"><span style="width:28px;height:28px;background:#3a7d2a;border:1px solid #666;border-radius:3px"></span><div style="line-height:1.15"><small style="opacity:.7">Mano principale</small><br/><b>Zanne Velenose</b></div></div><div style="margin-top:4px;text-align:center"><span style="display:inline-block;width:34px;height:34px;border:3px solid #a22223;border-radius:3px"></span> vs <span style="display:inline-block;width:34px;height:34px;border:1px solid #7a7971;border-radius:3px"></span></div><div style="margin-top:6px;padding:4px 5px;border:1px solid #666;border-radius:3px;background:#bbb;opacity:.55">&#9744; Danno (1d6+1+…)</div></div><div style="border-left:1px solid rgba(0,0,0,.28);padding-left:8px"><div style="display:flex;gap:6px;align-items:center"><span style="width:28px;height:28px;background:#c4552b;border:1px solid #666;border-radius:3px"></span><div style="line-height:1.15"><small style="opacity:.7">Mano secondaria</small><br/><b>Testata</b></div></div><div style="margin-top:4px;text-align:center"><span style="display:inline-block;width:34px;height:34px;border:3px solid darkgreen;border-radius:3px"></span> vs <span style="display:inline-block;width:34px;height:34px;border:1px solid #7a7971;border-radius:3px"></span></div><div style="margin-top:6px;padding:4px 5px;border:1px solid #666;border-radius:3px;background:#bbb">&#9745; Contundente Danno (1d3+1)</div></div></div><div style="margin-top:8px;padding:5px;border:1px solid #666;border-radius:3px;background:#bbb;text-align:center">Tira il danno · principale + secondaria</div></div>

- **Intestazione.** Il **titolo è il nome della coppia** e la sua **descrizione** è il sottotitolo in corsivo. La riga sotto dice «Due armi · numero di bersagli · svantaggi: n», poi l'eventuale nota della coppia.
- **Una colonna per mano**, con l'immagine, il nome (quello dell'attacco di Alsa se c'è: «Calcio di Fuoco»), il tiro contro la difesa, i bonus del tiro e la descrizione di **quell'arma**, cioè quella che la card avrebbe mostrato (con Alsa, la descrizione dello stile e degli elementi). Le colonne vanno una sopra l'altra se la card è troppo stretta per due da almeno 120px.
- **A un bersaglio** la colonna della secondaria non ha il tiro: ha una nota, la descrizione dell'arma (o quella dello stile scelto per lei: un calcio ha la sua) e il suo danno.
- **Le righe di danno** stanno sotto la propria mano, con «Aggiungi danno» per mano. Ognuna ha una **spunta**: tira solo le righe spuntate. Partono spuntate tutte, tranne quelle di un attacco che ha **mancato**. Un clic sulla riga la spunta o la toglie (non tira niente).
- Il pulsante in fondo, **Tira il danno · principale + secondaria**, dice quali mani tirano e si spegne se non c'è nulla di spuntato.

La card si costruisce **intercettando** le card che il sistema sta per creare (un hook `preCreateChatMessage` registrato per ultimo, a `ready` + 400 ms, perché quelli di Alsa e degli altri pezzi abbiano già ritoccato il contenuto): il messaggio originale viene annullato e le sue parti entrano nella card unica; i tiri (`rolls`), l'oratore e la modalità di tiro vengono dal primo. Per questo Dice So Nice e il suono partono una volta sola.

## 6. La card del danno

Il pulsante tira, una alla volta, le righe spuntate. Non rifà i calcoli del sistema: **clicca per lui** ogni riga (un clic sintetico sull'intestazione), così valgono anche gli effetti «prossimo tiro di danno» che il sistema consuma, l'opzione del danno costante e gli hook `DL.RollDamage`. Ogni card di danno che ne esce viene intercettata come quella del tiro e le parti confluiscono in **un solo messaggio**:

- l'intestazione con il nome della coppia a sinistra e **Tiro di danno: totale** a destra;
- una colonna per mano, con una riga per ogni tiro (tipo di danno e totale; i dadi nel tooltip) e, se il tiro ne ha, **Origine del danno** ([§7](#7-strumenti-delle-card-di-danno)) e «Danno dimezzato corrisponde a…» di Alsa; il totale della mano se ha più righe;
- i pulsanti per applicare il danno, nelle tre versioni del sistema ma corti: **Applica**, **Doppio**, **Metà** (il testo intero del sistema è nel tooltip). **A un bersaglio** sono tre, sul totale delle due mani, sotto le colonne; **a due bersagli** sono tre per mano, dentro la sua colonna, perché i bersagli sono diversi. Si usano come sempre: con il bersaglio selezionato, solo per il GM.

**Il «+» che manca.** Il sistema incolla i valori degli effetti al danno uno dopo l'altro come testo, e il «+» lo mette solo davanti al primo. Un effetto scritto «1d6» e non «+1d6» dopo un altro dà `…+1d61d6`, che Foundry legge come **un dado a 61 facce**. Nelle card delle coppie il modulo rimette il «+» mancante nella formula (e nel testo della riga) prima del tiro, con `fixGlue` di `damage-sources.js`; fuori dalle coppie il problema resta finché non si corregge il valore dell'effetto. Per trovare gli effetti da correggere basta cercare, nei cambi `system.bonuses.attack.damage.*`, i valori che non iniziano per `+` o `-`.

## 7. Strumenti delle card di danno

Tre pezzi che valgono per **ogni** card di attacco e di danno, non solo per le coppie. Ognuno si aggancia con `renderChatMessage` e controlla di non essersi già aggiunto.

| Pezzo | Cosa fa | File |
| --- | --- | --- |
| **Chip dei vantaggi** | nell'elenco «Vantaggi/Svantaggi Attacco» il sistema non somma mai i bonus: un chip rosso, verde o grigio accanto al titolo mostra il **saldo** (−3, +1, 0); il tooltip dà boon e bane. Legge le righe «• +1 (Fonte)» e non cambia nulla della card | `scripts/roll-boons.js` |
| **Origine del danno** | sotto il tiro, la lista «• 1d6 = 4 (Fonte)» con da dove viene ogni parte del danno: l'arma, ogni effetto che ha aggiunto, i dadi aggiunti a mano, gli extra della coppia («Coppia»). Si ricostruisce guardando l'attore **al clic** (i valori degli effetti incollati vengono tagliati uno per uno) e si salva nel flag `clustersomnia.damageSources` del messaggio. Se la formula non torna (danno costante, un meno prima di un dado, un tiro cieco) la lista semplicemente non c'è. Una parte sola non dice nulla su una card normale, ma **nelle coppie compare sempre**, anche per la sola arma secondaria | `scripts/damage-sources.js` (`split`, `capture`, `breakdown`, `fixGlue`) |
| **Aggiungi danno** | un pulsante prima della riga di danno apre un selettore, largo come la card: d6 e +1 sempre visibili, gli altri dadi (d3 … d12) dietro «Altri». Clic sinistro aggiunge, destro toglie, e **si può andare sotto zero** (un debuff che toglie danno). Ciò che si sceglie si aggiunge alla formula della riga (`data-damage`, attributo `data-cs-extra`) e si azzera dopo il tiro: vale per il prossimo | `scripts/damage-add.js` |

Nelle card delle coppie ogni mano ha il suo pulsante «Aggiungi danno», e la card si azzera da sola dopo il tiro (`resetAdded`), invece del reset al clic.

## 8. Alsa e le coppie

Le righe di Alsa (stile, Zero, Genesis, Gigantomachia) compaiono sotto ogni mano della finestra di tiro, con una differenza: le scelte sono tenute **per arma e per mano** (chiave `id#main` o `id#off`, `alsaKey`), non per arma. Così con la **stessa arma in entrambe le mani** (due pugni, «Forma + Forma») ognuna tiene la sua scelta, e la seconda non ricade sul pugno. Il tiro avvisa Alsa di quale mano sta partendo (`setAlsaSlot`) subito prima di `rollItemAttack`.

- A **due bersagli** ogni mano tira con le sue scelte e la card le mostra: «Testata di Sangue d'Aria» e «Artigli di Sangue di Fuoco».
- A **un bersaglio** la secondaria non tira: la sua colonna usa nome, icona, tipo di danno e **descrizione** che le darebbe la scelta (`alsaFlavor`, che restituisce `name`, `damageType`, `description`, `icon`), e le opzioni speciali di Gigantomachia (Grumi, Raggio, Spuntoni) non le sono offerte, solo quelle di racconto.
- Le righe di danno speciali (Grumo 1 e 2, Altri bersagli del Raggio, Agilità fallita degli Spuntoni) si **sommano** alla riga principale, quindi partono spuntate; quelle da dimezzare mostrano «Danno dimezzato corrisponde a…» nella card del danno.
- Zero e i flag «ultima scelta» valgono per attore, quindi dopo un tiro entrambe le mani partono dalla stessa scelta.

La guida di Alsa è [../genesis](../genesis/README.md).

## 9. Dati salvati

| Cosa | Dove | Contenuto |
| --- | --- | --- |
| La coppia | oggetto arma dell'attore, flag `clustersomnia.pair` | `{ main, off, config }`: le mani sono l'`id` di un'arma dell'attore oppure `"@form"` (la forma attuale) |
| La configurazione | `pair.config` | `{ name, banes: {1,2}, hands: { main, off: { boons: {1,2}, damage: {1,2} } }, effects, offBonuses, note }`; i valori vuoti sono quelli di base |
| Gli effetti sulla secondaria | `pair.config.effects` | `{ 1: { on: [...], off: [...] }, 2: { on: [...], off: [...] } }`: le chiavi (`effectKey`, vedi [../tracker/persistenza.md](../tracker/persistenza.md)) delle scelte che **differiscono dal predefinito**; sono liste perché una chiave ha dei punti dentro e un aggiornamento la leggerebbe come un percorso. `offBonuses` è il vecchio interruttore «bonus al danno»: non c'è più nella scheda, ma una coppia che lo aveva acceso parte con tutti gli effetti di danno accesi a un bersaglio |
| Svantaggi di base | impostazioni di mondo `pairBanesOne` (2) e `pairBanesTwo` (3) | 0-9 |
| Origine del danno | flag del messaggio `clustersomnia.damageSources` | `[{ label, formula, value }]` |
| Il resto | niente: nome, immagine e descrizione sono quelli dell'oggetto; le spunte e le scelte di Alsa non si salvano | |

Le coppie vivono sull'attore, quindi seguono l'attore e i suoi permessi: chi può modificare l'oggetto può configurarle.

## 10. Limiti noti

- Il controllo delle afflizioni che bloccano l'attacco non è applicato alla coppia.
- Gli effetti a «un solo tiro» (prossimo tiro) li consuma solo il primo attacco, e il selettore degli effetti non li tratta in modo speciale: non li fa durare per due attacchi.
- Con extra di danno negativi il totale può scendere sotto zero e «Applica» lo userebbe così com'è.
- Il «+» mancante degli effetti si ripara solo nelle card delle coppie ([§6](#6-la-card-del-danno)).
- L'icona dello stile scelto per la secondaria, a un bersaglio, non porta il piccolo emblema dell'elemento che il tiro vero compone sopra.
- Le spunte tornano al valore di partenza se la chat si ridisegna dopo un ricarico.
- La pagina va ricaricata (F5) dopo un aggiornamento: una scheda aperta con il codice vecchio mescola le scelte delle due mani.

## 11. Come si estende

- **Un'altra opzione per mano.** Il campo in `pairConfig` (`weapon-pairs.js`, con il suo valore di base), il campo nel blocco della scheda (`pair-config.js`, `modeMarkup`), e dove si usa: i boon/bane in `rollPair` (`pair-roll.js`), il danno in `postAttack` (`pair-card.js`).
- **Un altro tipo di mano.** Una nuova forma di riferimento oltre all'id e a `"@form"` va risolta in `handWeapon` (`weapon-pairs.js`) e in `refLabel`.
- **Un'altra riga nella card.** Si aggiunge a `columnMarkup` o all'intestazione di `postAttack`; gli stili stanno in fondo a `styles/tracker.css` e **le classi `.cs-duo*` stanno sullo stesso elemento di `.demonlord`**: i selettori devono essere `.demonlord.cs-duo …`, non `.demonlord .cs-duo …`.
- **Altri pulsanti sulla card del danno.** Si aggiungono in `postDamage`; quelli che applicano il danno devono avere la classe `.apply-damage` e un figlio `.header[data-damage]`, che è quello che il sistema legge.
- Dopo aver cambiato il CSS o il codice, ricarica il mondo (F5); un nuovo foglio di stile in `module.json` si legge solo rilanciando il mondo.

## 12. Dove tocca il codice

| Cosa | Dove |
| --- | --- |
| dati della coppia, eleggibilità, configurazione con i valori di base, nome e icona proprio, finestra «Coppie di armi», riga sulla scheda | `scripts/weapon-pairs.js`, `templates/weapon-pairs.hbs` |
| la configurazione nella scheda dell'oggetto, il nome | `scripts/pair-config.js` (hook `renderDLBaseItemSheet` e `preUpdateItem`) |
| la finestra degli effetti sulla secondaria, le scelte, l'esclusione per un attacco | `scripts/pair-effects.js` (`PairEffectsApp`, `appliesToOff`, `offDamageParts`, `excludedFor`, `withSuppressed`), `templates/pair-effects.hbs`, `styles/tracker.css` (`.cs-fx-*`) |
| la finestra e il flusso del tiro, le munizioni | `scripts/pair-roll.js`, `templates/pair-roll.hbs` |
| le due card in chat, l'intercetto dei messaggi del sistema, il pulsante del danno, la riparazione del «+» e le parti dell'origine del danno (`settleCard`) | `scripts/pair-card.js` |
| chip dei vantaggi, origine del danno, aggiungi danno | `scripts/roll-boons.js`, `scripts/damage-sources.js`, `scripts/damage-add.js` |
| le righe di Alsa per mano | `scripts/alsa.js` (`mountAlsaRows` con `slot`, `alsaKey`, `setAlsaSlot`, `alsaFlavor`, `dropAlsaChoices`), `scripts/alsa-weapons.js` (`formWeapon`) |
| stili | `styles/tracker.css` (`.cs-pairs-*`, `.cs-pr-*`, `.cs-pair-sheet`, `.cs-duo*`, `.cs-boba-chip`, `.cs-add-*`, `.cs-damage-sources`), `styles/roll-dialog.css` |
| testi | `lang/it.json`, `lang/en.json` (`CLUSTERSOMNIA.Pairs*`, `Pair*`, `Duo*`, `Damage*`, `Roll*`) |
| caricamento | `scripts/module.js` |

Hook usati: `init` (impostazioni), `ready` (avvolgimento di `rollWeaponAttack` per le coppie, e l'hook che cattura le card del sistema), `renderActorSheet` (pulsante e righe), `renderDLBaseItemSheet` (configurazione), `preUpdateItem` (nome), `preCreateChatMessage` (catture) e `renderChatMessage` (chip, origine, aggiungi danno, pulsante del danno).
