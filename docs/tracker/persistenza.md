# Persistenza: dove stanno i dati

Come il pannello e i suoi pezzi salvano e leggono i dati ([README dell'area](README.md), indice generale in [../README.md](../README.md)): l'attore del mondo, l'attore reale, i flag, le chiavi degli effetti, le scritture a raffica, le descrizioni degli stati e la migrazione dal vecchio modulo.

## Indice

1. [Attore del mondo e attore reale](#attore-reale-e-attore-del-mondo)
2. [Il namespace dei flag](#il-namespace-dei-flag)
3. [Chiavi degli effetti](#chiavi-degli-effetti)
4. [Scritture a raffica](#scritture-a-raffica)
5. [Descrizioni degli stati](#descrizioni-degli-stati)
6. [Migrazione dal vecchio modulo](#migrazione-dal-vecchio-modulo)
7. [Regole per chi scrive codice](#regole-per-chi-scrive-codice)
8. [Dove tocca il codice](#dove-tocca-il-codice)

---

## Attore reale e attore del mondo

Aprendo il pannello da un token **non collegato** (un mostro, per esempio) l'attore è una copia sintetica del token: un flag scritto lì finisce nei dati della scena e sparisce con il token o con la scena. Per questo ci sono due funzioni:

| Funzione | Restituisce | Quando serve |
| --- | --- | --- |
| `persistenceActor(actor)` | l'attore del **mondo** (`token.baseActor`) per un token, l'attore stesso altrimenti | ogni flag del pannello: contatori, effetti scelti, tag, specializzazioni, firma, card, spareggio |
| `realActor(actor)` | per un `character`, l'attore del mondo; per ogni altro attore, l'attore stesso | i numeri veri: PV e scudo |

La seconda esiste perché un PG ha **un solo** insieme di PV e di scudo, sull'attore del mondo, qualunque token o scheda lo mostri o lo modifichi: scheda, card, Tracker e tutti i suoi token devono concordare (la copia del token si scosterebbe al primo ritocco). Un mostro invece tiene i numeri del proprio token, così ogni token non collegato si fa male da solo.

## Il namespace dei flag

Tutti i flag sono nel namespace `clustersomnia` (costante `FLAG_NAMESPACE`, ripetuta in ogni script). `my-tracker` è il namespace **vecchio**, di un modulo a sé ormai eliminato: non si scrive più lì. L'elenco dei flag è in [README.md](README.md#4-dati-salvati-flag-e-impostazioni).

Per cancellare una chiave da un flag-oggetto non basta `setFlag`, che unisce: si usa `-=chiave` (come per i tag) e per sostituire tutto un oggetto `==chiave` (come per la firma).

## Chiavi degli effetti

`effectKey(effect)` dà un identificatore indipendente da scena e token:

| Dove sta l'effetto | Chiave |
| --- | --- |
| su un oggetto | `Item.<idOggetto>.ActiveEffect.<idEffetto>` |
| sull'attore | `ActiveEffect.<idEffetto>` |

**Mai salvare `effect.uuid` per un attore-token**: contiene l'id della scena e del token e non coinciderebbe altrove. Le letture accettano ancora gli uuid interi, per i vecchi dati.

| Funzione | Cosa fa |
| --- | --- |
| `displayedEffects(actor)` | gli effetti che il tracker è impostato a mostrare (flag `displayedEffectIds`), tra quelli applicabili all'attore |
| `tokenEffects(actor)` | gli effetti che un token mostra come piccole icone: i temporanei, con durata o stato (Ferito, Prono…), non disattivati. Le card tengono l'attore del mondo ma un token non collegato ha gli stati sulla propria copia: se la scena ne ha uno per quell'attore, valgono i suoi effetti |

## Scritture a raffica

Un pulsante più/meno non scrive a ogni clic. `burst(chiave, valoreSalvato, calcola, { paint, write, done, delay = 200 })`:

1. **mostra subito** il risultato (`paint`);
2. aspetta `delay` (200 ms) dall'**ultimo** clic;
3. fa **una sola scrittura** del valore finale (`write`).

I clic si sommano sul valore in attesa, non su quello salvato; chi ridisegna deve mostrare `pendingBurst(chiave)` finché esiste, così una risposta vecchia del server non fa tornare indietro il numero. Se non cambia niente (`valore === base`) non succede nulla.

Le chiavi della raffica (una serie per chiave, quindi serie diverse non si disturbano):

- `temp`, il carattere `|` e l'uuid dell'attore reale: i PV temporanei (Tracker e casella sulla scheda condividono la serie);
- `counter`, `|`, l'id dell'attore del mondo, `|`, l'id del contatore (`counterKey`, usata anche dalle card);
- `tag`, `|`, l'id dell'attore del mondo, `|`, l'id del tag: un tag a mano.

`stepCounter(actor, id, delta)` è la funzione del contatore: tiene il valore tra 0 e il massimo (nessun massimo = nessun tetto) e **rilegge l'array alla scrittura**, così un nome cambiato o un altro contatore modificato nel frattempo non viene sovrascritto. È usata dal Tracker e dalle card del party.

I PV rimasti, al contrario, si scrivono subito (nessuna raffica).

## Descrizioni degli stati

`statusDescription(effect)` dà il testo da mostrare per un effetto o uno stato, cercandolo in quest'ordine:

1. la **descrizione dell'effetto**. Se è una chiave di traduzione del sistema (`DL.…`, come Ferito, Incapacitato, Disabilitato, Morente, che il sistema costruisce con una chiave che i suoi file di lingua non definiscono), la risolve: la chiave stessa se esiste, altrimenti `DL.<stato>Text`;
2. per ogni stato dell'effetto, la descrizione dello **stato di sistema** (`CONFIG.statusEffects`), e se manca quella dello stato simile: il sistema descrive le afflizioni ma non gli stati semplici accanto (34 su 67 senza testo), quindi alcuni **prendono in prestito** quella dell'afflizione che dice la stessa cosa;
3. la chiave `CLUSTERSOMNIA.StatusDesc.<id>` dei file di lingua del modulo;
4. niente: il suggerimento mostra solo il nome.

| Stato semplice | Prende il testo di |
| --- | --- |
| `sleep` | `asleep` |
| `stun` | `stunned` |
| `prone` | `prone` |
| `blind` | `blinded` |
| `deaf` | `deafened` |
| `fear` | `frightened` |
| `disease` | `diseased` |
| `poison` | `poisoned` |
| `unconscious` | `unconscious` |

## Migrazione dal vecchio modulo

I dati del tracker stavano nel namespace di un modulo a parte, `my-tracker`, che non esiste più: Foundry rifiuta letture e scritture contro un modulo mancante. Al `ready`, **solo per il GM**, `module.js` passa in rassegna gli attori del mondo e, per ognuno con dati vecchi, copia:

| Da | A | Se |
| --- | --- | --- |
| `flags.my-tracker.counters` | `flags.clustersomnia.counters` | quello nuovo non c'è ancora |
| `flags.my-tracker.displayedEffectIds` | `flags.clustersomnia.displayedEffectIds` | quello nuovo non c'è ancora |

La migrazione non cancella i dati vecchi e non sovrascrive quelli nuovi; ripassa a ogni avvio e non fa nulla se non c'è niente da copiare.

## Regole per chi scrive codice

- I flag del pannello vanno sull'**attore del mondo** (`persistenceActor`), non sull'attore di un token.
- I PV e lo scudo vanno sull'**attore reale** (`realActor`).
- Non salvare `effect.uuid`: usa `effectKey`.
- Un valore che cambia a clic ripetuti passa da `burst`; non scrivere a ogni clic.
- Il namespace è `clustersomnia`; non scrivere in `my-tracker`.

## Dove tocca il codice

| Cosa | Dove |
| --- | --- |
| attore del mondo / reale, raffiche, chiavi, descrizioni | `scripts/persistence.js` |
| migrazione e punto d'ingresso del modulo | `scripts/module.js` |
