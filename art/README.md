# Cartella art

Tutte le immagini del modulo. Una sola regola di struttura: **al massimo una cartella di profondità** (`spells/`, non `spells/fire/`). Se una cartella si affolla si divide con un prefisso nel nome del file (`fire-bolt.webp`, `fire-wall.webp`), non con altre sottocartelle: le cartelle annidate sono scomode da scegliere nel selettore file e fanno rompere i percorsi quando si sposta qualcosa.

```
art/
├─ pg/               una cartella per PG: ritratti, token, art della scheda
│   ├─ alsa/  black/  diane/  edgar/  quark/  vishara/  zoe/
├─ bubbles/          LETTE DAL CODICE: i volti delle bolle del meter
├─ union/            LETTE DALLE IMPOSTAZIONI: art dell'animazione delle mosse unione (vedi union/README.md)
│
├─ spells/           icone e art delle magie
├─ ancestries/       stirpi
├─ paths/            percorsi (novice / expert / master)
├─ talents/          talenti e privilegi
├─ items/            oggetti, armi, armature
├─ currency/         monete (le icone di oro/argento/rame dell'inventario di gruppo si scelgono nelle impostazioni del modulo)
├─ effects/          effetti visivi e sfondi di effetti (glitch, galaxy…), icone degli stati
├─ ui/               grafica dell'interfaccia del modulo
│
└─ gm/               roba da GM
    ├─ monsters/  npcs/  props/ (mobili e arredi)  maps/  handouts/
```

Le cartelle comuni rispecchiano i compendi (`packs/`), così si trova subito dove cercare l'icona di una magia o di un talento. Se ne serve una nuova, creala allo stesso livello (`art/<nome>/`) e aggiungila qui.

## Cartelle che il codice si aspetta

Non rinominarle né spostarne i file senza cambiare anche il codice:

| Cartella | Chi la usa |
| --- | --- |
| `bubbles/` | `bubbleImage` in `scripts/union-meter.js` (`art/bubbles/<nome>.jpg`; i nomi diversi stanno in `BUBBLE_FILES`, l'elenco in `DEFAULT_BUBBLES`) |
| `union/` | niente: i percorsi sono salvati nell'impostazione `unionMoves` (e in `unionImages` per le bolle scelte a mano) |

Tutto il resto è libero: nessuno script legge `pg/`, `spells/`, `gm/`… Le immagini si scelgono dal selettore file di Foundry, e il percorso finisce dentro il documento che le usa.

## Copie dai vecchi percorsi

Le immagini aggiunte nel tempo stavano fuori da `art/`, soprattutto in `packs/immagini/` (e due dentro cartelle di pack). Sono state **copiate** qui con nomi regolari; gli originali non sono stati toccati, perché mondi e attori esistenti puntano ancora ai vecchi percorsi (retrocompatibilità). Per le cose nuove usa questi, e quando riassegni un'immagine in un documento scegli la copia qui.

| Vecchio percorso | Copia |
| --- | --- |
| `packs/immagini/Alsa.png` | `pg/alsa/alsa-token-256.png` |
| `packs/immagini/AlsaGato.png` | `pg/alsa/alsa-cat-token.png` |
| `packs/immagini/aaaae.png` | `pg/alsa/alsa-cat-art.png` |
| `packs/immagini/salsa.jpg` | `pg/alsa/alsa-portrait.jpg` |
| `packs/immagini/cinturaalsa.jpg` | `pg/alsa/alsa-belt.jpg` |
| `packs/immagini/Quark.jpg` | `pg/quark/quark-portrait.jpg` |
| `packs/immagini/Quark_Gato.jpg` | `pg/quark/quark-cat.jpg` |
| `packs/immagini/Quark_token.png` | `pg/quark/quark-token.png` |
| `packs/immagini/Quark_Gato_token.png` | `pg/quark/quark-cat-token.png` |
| `packs/immagini/edgartoken.png` | `pg/edgar/edgar-token.png` |
| `packs/immagini/vishara.jpg` | `pg/vishara/vishara-portrait.jpg` |
| `packs/immagini/med.png` | `pg/zoe/zoe-token.png` |
| `packs/immagini/Zoe_DnD.png` | `pg/zoe/zoe-art.png` (5 MB: da convertire in WebP) |
| `packs/immagini/33.png` | `talents/monks-trio.png` |
| `packs/immagini/5.png` | `talents/monk-staff.png` |
| `packs/immagini/Icon31.png` | `talents/knight-pixel.png` |
| `packs/immagini/palla.png` | `talents/orb.png` |
| `packs/immagini/palladeserto.png` | `talents/sand-orb.png` |
| `packs/immagini/photo_2025-09-09_22-56-48.jpg` | `spells/boot-glow.jpg` |
| `packs/immagini/amogo.jpg` | `ui/union-heart-thorns.jpg` |
| `packs/ancestries/536px-Concept_Viera.jpg` | `ancestries/viera-concept.jpg` |
| `packs/items/Super Gattos.jpg` | `items/super-gattos.jpg` |

Già presenti in `art/` e quindi non copiati: `alsa-bubble.jpg` (`bubbles/`), `alsa-token.png` e `alsa-token-big.png` (`pg/alsa/`): erano identici.

La cartella di destinazione di alcuni file (talento, magia, interfaccia) è una scelta dedotta dal contenuto: spostali se non è quella giusta, vale la regola qui sotto.

## Regole sui file

- Nomi in minuscolo, con trattini, **senza spazi né accenti** (`vishara-black.jpg`, non `Vishara e Black.jpg`): finiscono dentro URL.
- Formato: **WebP** per l'art finita, **PNG** quando serve la trasparenza e non c'è WebP, jpg solo per schizzi e foto. L'animazione delle mosse unione vuole PNG/WebP trasparente per lo stile "Colori".
- Dimensioni: icone 256 px, token 512 px, ritratti e art di scheda al massimo 2000 px sul lato lungo. Il modulo viene scaricato dai giocatori: ogni MB conta.
- Per PG: `<nome>-token.png`, `<nome>-portrait.webp`, e per il resto `<nome>-<cosa>.<ext>` (`alsa-token-big.png`).

## Spostare un file già in uso

Foundry **non aggiorna** i percorsi quando sposti un file: attori, oggetti, scene e impostazioni che lo usano restano a puntare al vecchio. Prima di spostare o rinominare, cerca chi lo usa. Dal terminale, con Foundry chiuso (la cartella è quella del mondo):

```bash
grep -rla "art/vecchio-percorso" "<Foundry>/Data/worlds/<mondo>/data"
```

Se non esce nulla, puoi spostarlo. Se esce qualcosa, riassegna l'immagine nel documento dal selettore file dopo lo spostamento. Per le bolle e le mosse unione puoi anche riassegnare dalle impostazioni del modulo.

Le immagini dei compendi (`packs/`) sono parte della sorgente: i percorsi stanno nei file YAML di `src/packs/`, cerca lì con lo stesso comando prima di cambiare qualcosa.

## Riservatezza (cosa non è)

Separare i PG in cartelle serve a lavorare e a non mescolare le cose, **non a nascondere niente**: tutto ciò che sta dentro un modulo viene servito a chiunque sia connesso al mondo, e un giocatore che conosce o indovina il percorso può aprirlo (anche in `gm/`, dove stanno per esempio le mappe e i mostri che non vuoi spoilerare). Per ciò che non deve vedere nessuno prima del momento giusto, tienilo fuori dal modulo (la cartella `Data/` del mondo o un file tuo) e importalo quando serve.
