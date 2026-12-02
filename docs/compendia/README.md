# Compendi, permessi e relay

I sette compendi del tavolo, come si modificano, chi può modificarli e le toppe che lasciano lavorare i Trusted sul mondo senza permessi di GM (cartelle, voci, trascinamenti, impostazioni). Indice generale: [../README.md](../README.md). Installazione e requisiti del modulo: [README del repository](../../README.md).

I disegni di questa guida sono HTML inline ricostruiti sui valori del CSS e dei dati: sono fermi.

## Indice

1. [I compendi e il flusso di lavoro](#1-i-compendi-e-il-flusso-di-lavoro)
2. [Permessi dei pack](#2-permessi-dei-pack)
3. [Filtri dei compendi](#3-filtri-dei-compendi)
4. [Menu e trascinamenti dei compendi](#4-menu-e-trascinamenti-dei-compendi)
5. [Documenti e cartelle del mondo per i Trusted](#5-documenti-e-cartelle-del-mondo-per-i-trusted)
6. [Relay delle impostazioni del mondo](#6-relay-delle-impostazioni-del-mondo)
7. [Il canale socket](#7-il-canale-socket)
8. [La cartella art](#8-la-cartella-art)
9. [Dove tocca il codice](#9-dove-tocca-il-codice)

---

## 1. I compendi e il flusso di lavoro

### I pack del modulo

Sono dichiarati in `module.json` (`packs`), tutti per il sistema `demonlord`:

| Compendio | `name` | Cartella | Tipo | Sistema |
| --- | --- | --- | --- | --- |
| Spells | `spells` | `packs/spells/` | Item | `demonlord` |
| Paths | `paths` | `packs/paths/` | Item | `demonlord` |
| Ancestries | `ancestries` | `packs/ancestries/` | Item | `demonlord` |
| Party | `party` | `packs/party/` | Actor | `demonlord` |
| Items | `items` | `packs/items/` | Item | `demonlord` |
| Languages and Professions | `languages-and-professions` | `packs/languages-and-professions/` | Item | `demonlord` |
| Features and Talents | `features-and-talents` | `packs/features-and-talents/` | Item | `demonlord` |

### Sorgente e output

`packs/` è un **output**: sono database LevelDB che Foundry apre direttamente. La **sorgente** da modificare a mano è `src/packs/`, un file YAML per documento, in cartelle che rispecchiano le cartelle del compendio. Due strade per cambiare un compendio, entrambe valide: l'interfaccia di Foundry (poi `packs:extract`) oppure lo YAML (poi `packs:compile`).

<table><tr valign="middle"><td style="border:1px solid rgba(128,128,128,.45);border-radius:6px;padding:8px 12px;font-size:13px;line-height:1.35;border-color:#6dbe45;text-align:center;min-width:150px"><b>src/packs/&lt;pack&gt;/</b><br/><span style="font-size:11px;opacity:.75">YAML, una file per documento</span></td><td style="text-align:center;padding:0 10px;font-size:12px;white-space:nowrap"><code>npm run packs:compile</code><br/><span style="font-size:20px;line-height:1">&rarr;</span><br/><span style="opacity:.75">reconcile + compilePack</span></td><td style="border:1px solid rgba(128,128,128,.45);border-radius:6px;padding:8px 12px;font-size:13px;line-height:1.35;border-color:#9b9b9b;text-align:center;min-width:150px"><b>packs/&lt;pack&gt;/</b><br/><span style="font-size:11px;opacity:.75">LevelDB, binario</span></td><td style="text-align:center;padding:0 10px;font-size:12px;white-space:nowrap">Foundry<br/><span style="font-size:20px;line-height:1">&rarr;</span><br/><span style="opacity:.75">carica il compendio</span></td><td style="border:1px solid rgba(128,128,128,.45);border-radius:6px;padding:8px 12px;font-size:13px;line-height:1.35;border-color:#4aa3ff;text-align:center;min-width:150px"><b>Mondo</b><br/><span style="font-size:11px;opacity:.75">compendi del modulo</span></td></tr><tr><td></td><td style="text-align:center;padding:0 10px;font-size:12px;white-space:nowrap"><span style="opacity:.75"><code>npm run packs:extract</code></span><br/><span style="font-size:20px;line-height:1">&larr;</span></td><td></td><td></td><td></td></tr></table>

| Cosa | Ruolo | In git |
| --- | --- | --- |
| `src/packs/` | sorgente YAML | testo, `eol=lf` (`.gitattributes`) |
| `packs/<pack>/` | output LevelDB che Foundry carica | `binary` (`.gitattributes`): non si legge e i conflitti non si risolvono a mano |
| `packs/<pack>/LOCK`, `LOG`, `LOG.old` | Foundry li rigenera a ogni apertura | ignorati (`.gitignore`) |
| `packs/immagini/` | 23 immagini sciolte, non dichiarate in `module.json`: gli strumenti la saltano | tracciata |
| `packs/ancestries/536px-Concept_Viera.jpg`, `packs/items/Super Gattos.jpg` | due immagini rimaste dentro cartelle di pack: `compile` scrive nella cartella esistente, quindi sopravvivono | tracciate |
| `tools/packs.mjs`, `package.json`, `package-lock.json` | strumenti di sviluppo; **non** sono una build del modulo, Foundry carica `scripts/*.js` così come sono | tracciati; `node_modules/` ignorato |

Le immagini di `packs/` hanno una copia ordinata in `art/` (vedi [la cartella art](#8-la-cartella-art)); gli originali restano dove sono perché mondi e attori esistenti puntano ancora a quei percorsi.

**Stato attuale della sorgente.** In questa copia di lavoro `src/packs/` contiene le cartelle dei compendi ma **nessun file YAML**, e git non ne traccia (`git ls-files src/packs` è vuoto). Finché non si lancia `npm run packs:extract` (con Foundry chiuso) non c'è nulla da modificare a mano: i dati vivono solo in `packs/`.

### I comandi

Una volta, `npm install` (dipendenze di sviluppo: `@foundryvtt/foundryvtt-cli` ^3.0.4 e `js-yaml` ^4.1.0; il pacchetto è `private` e di tipo `module`).

| Comando | Cosa fa |
| --- | --- |
| `npm run packs:extract` | per ogni pack di `module.json`: svuota `src/packs/<name>` e ci estrae il compendio in YAML, con le cartelle come directory (`extractPack` con `yaml`, `folders`, `clean`). Stampa quanti documenti ha estratto. Salta un pack se `packs/<name>` non esiste |
| `npm run packs:compile` | per ogni pack: prima **riconcilia** lo YAML con le directory, poi lo compila in `packs/<name>` (`compilePack` con `yaml` e `recursive`). Salta un pack se `src/packs/<name>` non esiste e suggerisce di estrarre prima |

Entrambi leggono l'elenco dei pack da `module.json`: un pack nuovo non richiede modifiche agli strumenti. I tipi supportati dalla riconciliazione sono `Item` (collezione `items`) e `Actor` (collezione `actors`); un altro tipo fa fallire `compile` con un errore.

**Riconciliazione.** `compilePack` legge `folder` e `_key` direttamente dallo YAML e ignora dove sta il file, quindi spostare un file tra directory, da solo, non arriverebbe a Foundry. Per questo `compile` riscrive in place, prima di impacchettare, i documenti che non concordano con la loro posizione:

- `folder` diventa l'`_id` della cartella (`_Folder.yml`) della directory in cui il file sta; nella radice del pack è `null`. Per una cartella, `folder` è la sua cartella *genitore*.
- `_key` diventa `!items!<_id>` o `!actors!<_id>`; per le cartelle `!folders!<_id>`.
- ogni riscrittura è stampata (`<file>: folder -> <id|(root)>`, poi `reconciled N document(s) in <pack> against their directory`) e finisce nel `git diff`, non solo dentro il binario. Un file senza `_id` fa fallire il comando. La riscrittura usa `js-yaml`, quindi può cambiare anche la formattazione del file.

### Com'è fatta `src/packs`

<pre style="margin:0">src/packs/&lt;pack&gt;/
├─ _Folder.yml            (solo nelle cartelle: nome, tipo, ordinamento)
├─ Documento_&lt;id&gt;.yml     (un documento nella radice del pack)
└─ Sentieri_&lt;id&gt;/          (una cartella del compendio)
    ├─ _Folder.yml
    ├─ Documento_&lt;id&gt;.yml
    └─ Sotto_&lt;id&gt;/…</pre>

Il nome di una directory è il nome della cartella ripulito, più `_` e il suo `_id` di 16 caratteri (per esempio `Abilit__Unione_8X0RvNaTbnK3ew2E`). `_Folder.yml` descrive la cartella: `_id`, `_key: "!folders!<id>"`, `name`, `type` (quello del pack: `Item` o `Actor`), `sorting`, `sort`. L'ordine dentro una cartella è l'intero `sort`.

### Regole per modificare

- **Non cambiare mai un `_id`**, di documenti o di cartelle: sono la base di ogni UUID, collegamento di attore ed effetto. Cambiarlo rompe i riferimenti senza avvisare.
- **Spostare un documento o una cartella = spostare il file o la directory.** La riconciliazione fa il resto al prossimo `compile`.
- **Rinominare una directory non fa niente**: il nome mostrato di una cartella è il campo `name` del suo `_Folder.yml`; il prossimo `extract` rinomina la directory per coerenza.
- **Una cartella nuova** è una directory con un `_Folder.yml` e un `_id` nuovo di 16 caratteri alfanumerici, `_key: "!folders!<id>"`, `name`, `type` del pack, `sorting` e `sort`.
- **Chiudere Foundry** (o almeno il mondo) prima di lanciare uno dei due comandi, e ricaricare il mondo dopo un `compile`. Entrambi aprono il database: anche `extract`, che non modifica i dati, fa partire il recupero del log di LevelDB e riscrive `.log` e `MANIFEST-*`, sporcando `packs/` in git a dati invariati.
- **Non lavorare sulle due direzioni insieme**: l'ultima eseguita sovrascrive l'altra.
- **Mai `rm -rf` su una cartella di pack** (contiene anche le immagini rimaste dentro).

### Cosa dichiara `module.json` per quest'area

| Voce | Valore |
| --- | --- |
| `socket` | `true`: serve ai relay (vedi [il canale socket](#7-il-canale-socket)) |
| `compatibility` | minimo 12, verificato 12 |
| `esmodules` | `scripts/module.js`, che importa gli altri script |
| `styles` | `tracker.css`, `union-meter.css`, `compendium-filters.css`, `roll-dialog.css`, `quickref.css` (un file CSS nuovo si legge solo rilanciando il mondo, non con F5) |
| `languages` | `en` → `lang/en.json` (88 chiavi), `it` → `lang/it.json` (107 chiavi) |
| `packs` | i sette compendi sopra, ognuno con il suo `ownership` |

---

## 2. Permessi dei pack

<table><tr><th align="left">Ruolo</th><th align="left">Livello sui pack</th><th align="left">Cosa può fare nei compendi del modulo</th></tr><tr><td><b>Giocatore</b></td><td><span style="display:inline-block;padding:1px 9px;border-radius:9999px;font-size:12px;font-weight:600;white-space:nowrap;color:color-mix(in srgb,#9b9b9b 55%,#e6e6e6);background:color-mix(in srgb,#9b9b9b 18%,transparent);border:1px solid color-mix(in srgb,#9b9b9b 55%,transparent);">OBSERVER</span></td><td>consultare e importare nel mondo; non modificare</td></tr><tr><td><b>Trusted Player</b></td><td><span style="display:inline-block;padding:1px 9px;border-radius:9999px;font-size:12px;font-weight:600;white-space:nowrap;color:color-mix(in srgb,#6dbe45 55%,#e6e6e6);background:color-mix(in srgb,#6dbe45 18%,transparent);border:1px solid color-mix(in srgb,#6dbe45 55%,transparent);">OWNER</span></td><td>creare, modificare, cancellare documenti e cartelle (pack sbloccato): è il ruolo di chi costruisce i contenuti</td></tr><tr><td><b>Assistant GM</b></td><td><span style="display:inline-block;padding:1px 9px;border-radius:9999px;font-size:12px;font-weight:600;white-space:nowrap;color:color-mix(in srgb,#6dbe45 55%,#e6e6e6);background:color-mix(in srgb,#6dbe45 18%,transparent);border:1px solid color-mix(in srgb,#6dbe45 55%,transparent);">OWNER</span></td><td>come Trusted</td></tr><tr><td><b>GM</b></td><td><span style="display:inline-block;padding:1px 9px;border-radius:9999px;font-size:12px;font-weight:600;white-space:nowrap;color:color-mix(in srgb,#4aa3ff 55%,#e6e6e6);background:color-mix(in srgb,#4aa3ff 18%,transparent);border:1px solid color-mix(in srgb,#4aa3ff 55%,transparent);">sempre</span></td><td>tutto ciò che Foundry consente al GM (un pack bloccato va sbloccato per modificarlo)</td></tr></table>

I sette pack hanno lo **stesso** blocco `ownership` in `module.json`:

```json
"ownership": { "PLAYER": "OBSERVER", "TRUSTED": "OWNER", "ASSISTANT": "OWNER" }
```

- **Il Trusted Player è il ruolo di chi costruisce i contenuti**: può creare, modificare e cancellare qualunque documento di un compendio, anche quello canonico. L'ownership è del pack intero, le cartelle non hanno un campo `ownership`.
- Se il GM imposta i permessi di un compendio dentro il mondo, quel valore ha la precedenza su quello del modulo.
- L'ownership del pack è anche ciò che fa funzionare, senza toppe, la creazione di cartelle e la modifica di voci nei compendi per i Trusted. Le toppe di [menu e trascinamenti](#4-menu-e-trascinamenti-dei-compendi) coprono quello che Foundry riserva al GM nell'interfaccia pur permettendolo al server.
- Un compendio **bloccato** (il lucchetto di Foundry) va sbloccato per modificarlo: le voci di menu e i trascinamenti aggiunti dal modulo lo rispettano, GM compreso.

---

## 3. Filtri dei compendi

Sotto la ricerca per nome di ogni compendio **del modulo** (`metadata.packageName === "clustersomnia"`; gli altri compendi non cambiano) compare una barra di filtri che si combina con la ricerca di Foundry. Non ci sono impostazioni da configurare.

**Aspetto**

<table><tr valign="top"><td style="padding-right:20px"><div style="background:#23221f;color:#f0f0e0;border:1px solid #111;border-radius:5px;padding:8px;width:430px;max-width:100%;font-family:sans-serif"><div style="font-weight:700;margin-bottom:6px">Spells</div><div style="margin-bottom:6px;padding:3px 8px;background:rgba(0,0,0,.45);border:1px solid #4b4a44;border-radius:3px;font-size:12px;color:#c9c7b8">fire &nbsp;<span style="opacity:.6">(la ricerca per nome di Foundry, invariata)</span></div><div><span style="display:inline-block;box-sizing:border-box;height:26px;min-width:104px;padding:0 8px;margin-right:4px;background:rgba(0,0,0,.45);color:#f0f0e0;border:1px solid #4b4a44;border-radius:3px;font-size:12px;line-height:24px;white-space:nowrap">Type: all<span style="float:right;opacity:.7;margin-left:8px">&#9662;</span></span><span style="display:inline-block;box-sizing:border-box;height:26px;min-width:104px;padding:0 8px;margin-right:4px;background:rgba(0,0,0,.45);color:#f0f0e0;border:1px solid #ff6400;border-radius:3px;font-size:12px;line-height:24px;white-space:nowrap">Tradition: Air<span style="float:right;opacity:.7;margin-left:8px">&#9662;</span></span><span style="display:inline-block;box-sizing:border-box;height:26px;min-width:104px;padding:0 8px;margin-right:4px;background:rgba(0,0,0,.45);color:#f0f0e0;border:1px solid #4b4a44;border-radius:3px;font-size:12px;line-height:24px;white-space:nowrap">Rank: all<span style="float:right;opacity:.7;margin-left:8px">&#9662;</span></span><span style="display:inline-block;box-sizing:border-box;height:26px;padding:0 8px;background:#ff6400;color:#fff;border:1px solid #ff6400;border-radius:3px;font-size:12px;line-height:24px">Text</span></div><div style="text-align:right;font-size:11px;color:#c9c7b8;margin-top:4px">12 / 120</div></div><br/><sub>finestra del compendio con la barra dei filtri (valori d'esempio)</sub></td><td><div style="width:190px;background:#1c1b19;color:#f0f0e0;border:1px solid #ff6400;border-radius:3px;box-shadow:0 4px 12px rgba(0,0,0,.6);font-size:12px;font-family:sans-serif"><div style="margin:4px;padding:2px 6px;height:20px;background:rgba(255,255,255,.08);border:1px solid #4b4a44;color:#c9c7b8">Find tradition...</div><div style="padding:3px 10px;white-space:nowrap;">all</div><div style="padding:3px 10px;white-space:nowrap;background:#ff6400;color:#fff;">Air</div><div style="padding:3px 10px;white-space:nowrap;">Alchemy</div><div style="padding:3px 10px;white-space:nowrap;">Alteration</div><div style="padding:3px 10px;white-space:nowrap;">Anarchy</div></div><br/><sub>lista aperta: con più di 10 voci compare il campo di ricerca</sub></td></tr></table>

| Controllo | Campo dell'indice | Quando compare |
| --- | --- | --- |
| *Type* | `type` | se il pack ha almeno **due** tipi diversi |
| *Tradition* | `system.tradition` | se almeno una voce del pack ha un valore |
| *Rank* | `system.rank` | se almeno una voce del pack ha un valore |
| *Text* | `system.description` | sempre: allarga la ricerca per nome (e la ricerca di Foundry) al testo della descrizione |
| `12 / 120` | – | quando un filtro o la ricerca è attivo: voci visibili su voci totali |

Come si comporta:

- I filtri e la ricerca di Foundry si sommano: una voce che non passa riceve la classe `clustersomnia-filtered` (`display: none !important`). Una voce che passa solo per la descrizione resta visibile anche se Foundry ha nascosto il suo nome.
- Le cartelle senza voci visibili si nascondono; con un filtro attivo, quelle che ne hanno visibili si aprono da sole.
- Lo stato (valori scelti, testo, *Text*) è per finestra e sopravvive ai ridisegni, che nei compendi avvengono a ogni modifica.
- Le opzioni di una lista sono i valori presenti nel pack, in ordine alfabetico con i numeri ordinati come numeri. La voce *all* toglie il filtro.
- Le liste sono un menu proprio, non un `<select>`: la rotellina scorre al 35% del passo del browser (quella del sistema è troppo veloce con decine di voci), con più di 10 voci compare un campo di ricerca, si chiude con Esc o cliccando fuori. La lista aperta è attaccata a `<body>`, perché la finestra del compendio taglia l'overflow.
- Il testo delle descrizioni non è nell'indice di base: viene caricato alla prima ricerca con *Text* attivo (`getIndex` con il campo `system.description`). I campi di *Tradition* e *Rank* sono caricati una volta all'avvio (`ready`) per ogni pack del modulo.

**Come si estende.** Un filtro nuovo è una voce di `SELECT_FIELDS` in `scripts/compendium-filters.js`: `{ key, path, label }`, con `path` un campo dell'indice (`system.…`). Compare da solo nei pack dove almeno una voce lo ha; il caricamento all'avvio lo include da solo. Lo stile è in `styles/compendium-filters.css` (colori del tema di Foundry con valori di riserva).

---

## 4. Menu e trascinamenti dei compendi

Foundry controlla `game.user.isGM` nei menu contestuali dei compendi (rinominare o eliminare una cartella, eliminare una voce) e nell'accettare i trascinamenti, anche se il server consente già a un proprietario del pack di scrivere. `scripts/folder-permissions.js` allinea l'interfaccia al server: chi è **proprietario del pack** (`pack.testUserPermission(utente, "OWNER")`) fa quello che fa il GM.

**Aspetto**

<table><tr valign="top"><td style="padding-right:24px"><div style="background:#23221f;color:#f0f0e0;border:1px solid #111;border-radius:4px;width:250px;font-size:13px;font-family:sans-serif;padding:3px 0"><div style="padding:4px 14px;white-space:nowrap;">Edit Folder</div><div style="padding:4px 14px;white-space:nowrap;">Rename <span style="font-size:10px;padding:0 5px;border-radius:9999px;background:rgba(109,190,69,.25);color:#b5e29a">aggiunta dal modulo</span></div><div style="padding:4px 14px;white-space:nowrap;">Delete Folder</div></div><sub>menu di una cartella</sub></td><td style="padding-right:24px"><div style="background:#23221f;color:#f0f0e0;border:1px solid #111;border-radius:4px;width:250px;font-size:13px;font-family:sans-serif;padding:3px 0"><div style="padding:4px 14px;white-space:nowrap;">Import Entry</div><div style="padding:4px 14px;white-space:nowrap;">Rename <span style="font-size:10px;padding:0 5px;border-radius:9999px;background:rgba(109,190,69,.25);color:#b5e29a">aggiunta dal modulo</span></div><div style="padding:4px 14px;white-space:nowrap;">Clone <span style="font-size:10px;padding:0 5px;border-radius:9999px;background:rgba(109,190,69,.25);color:#b5e29a">aggiunta dal modulo</span></div><div style="padding:4px 14px;white-space:nowrap;">Delete Entry</div></div><sub>menu di una voce</sub></td></tr></table>

| Azione | Chi | Condizione |
| --- | --- | --- |
| trascinare nella finestra del compendio | GM, proprietario | il GM sempre; il proprietario con il pack sbloccato |
| *Edit Folder* e *Delete Folder* | GM, proprietario | nessun controllo sul lucchetto: lo fa il server |
| *Rename* di una cartella (aggiunta) | GM, proprietario | pack sbloccato (anche per il GM) |
| *Delete Entry* di una voce | GM, proprietario | pack sbloccato (anche per il GM) |
| *Rename* di una voce (aggiunta) | GM, proprietario | pack sbloccato (anche per il GM), e non un pack di avventure |
| *Clone* di una voce (aggiunta) | GM, proprietario | come *Rename*; crea una copia `<nome> (Copy)` nello stesso pack e avvisa con una notifica |

Le voci aggiunte hanno le etichette in inglese (*Rename*, *Clone*, *(Copy)*), come quelle di Foundry. Le toppe valgono per **ogni** compendio su cui l'utente è proprietario, non solo per quelli del modulo.

**Cartelle nuove nei compendi del modulo.** Foundry mostra una cartella solo se lei o un discendente contiene almeno una voce visibile: una cartella vuota, appena creata, sparirebbe subito dalla barra laterale. Quando un utente crea una cartella in un pack `clustersomnia.*`, il suo client ci crea dentro una voce segnaposto (tipo preso dalla prima voce indicizzata con un tipo, altrimenti il primo tipo del documento che non sia quello di base; nome predefinito di Foundry).

---

## 5. Documenti e cartelle del mondo per i Trusted

Il server rifiuta a un Trusted di creare cartelle e, senza il permesso del mondo, documenti. Due strumenti: una regola di privacy per ciò che crea da solo, e un **relay** che fa eseguire al GM attivo ciò che il Trusted non può.

### Privacy dei documenti nuovi

<div style="border:1px solid rgba(128,128,128,.45);border-radius:6px;padding:8px 12px;font-size:13px;line-height:1.35;max-width:560px"><b>Nuovo attore creato da un Trusted, senza cartella</b><br/><span style="font-size:12px;opacity:.8">ownership scritta alla creazione:</span><br/><span style="display:inline-block;margin:2px 4px 2px 0;padding:1px 8px;border-radius:4px;font-size:12px;border:1px solid rgba(128,128,128,.45)">default: <span style="display:inline-block;padding:1px 9px;border-radius:9999px;font-size:12px;font-weight:600;white-space:nowrap;color:color-mix(in srgb,#9b9b9b 55%,#e6e6e6);background:color-mix(in srgb,#9b9b9b 18%,transparent);border:1px solid color-mix(in srgb,#9b9b9b 55%,transparent);">0 &middot; nessuno</span></span><span style="display:inline-block;margin:2px 4px 2px 0;padding:1px 8px;border-radius:4px;font-size:12px;border:1px solid rgba(128,128,128,.45)">l'autore: <span style="display:inline-block;padding:1px 9px;border-radius:9999px;font-size:12px;font-weight:600;white-space:nowrap;color:color-mix(in srgb,#6dbe45 55%,#e6e6e6);background:color-mix(in srgb,#6dbe45 18%,transparent);border:1px solid color-mix(in srgb,#6dbe45 55%,transparent);">OWNER</span></span><br/><span style="font-size:12px;opacity:.8">il GM vede tutto comunque; con una cartella scelta a mano, l'ownership resta quella normale</span></div>

Gli hook `preCreateActor`, `preCreateItem` e `preCreateJournalEntry` (`folder-permissions.js`) scrivono nell'ownership del documento `{ default: 0, <idUtente>: OWNER }` quando:

- l'autore ha il ruolo **Trusted** (esattamente: Assistant e GM no), e
- la creazione non ha una cartella (`data.folder` vuoto). Se il Trusted sceglie apposta una cartella, anche condivisa, la scelta non viene toccata.

### Il relay delle cartelle e delle voci

`scripts/folder-relay.js`, senza dipendenze (niente socketlib): il Trusted manda una richiesta sul canale del modulo, il client del **GM attivo** (`game.users.activeGM`) la esegue e risponde. Il GM esegue le stesse funzioni direttamente, senza socket.

<table><tr><th align="center">client del Trusted</th><th></th><th align="center">client del GM attivo</th></tr><tr valign="middle"><td style="border:1px solid rgba(128,128,128,.45);border-radius:6px;padding:8px 12px;font-size:13px;line-height:1.35;border-color:#ffa726;vertical-align:top;width:34%"><b>1.</b> clic su Elimina, Rinomina, o un trascinamento: <code>requestFromGM(azione, dati)</code></td><td style="text-align:center;font-size:11px;white-space:nowrap;padding:0 6px"><span style="font-size:18px;line-height:1">&rarr;</span><br/><code>{type: "request", requestId, action, payload, requesterId}</code></td><td style="border:1px solid rgba(128,128,128,.45);border-radius:6px;padding:8px 12px;font-size:13px;line-height:1.35;border-color:#4aa3ff;vertical-align:top;width:34%"><b>2.</b> solo se è il GM attivo: controlla che il richiedente sia Trusted ed esegue <code>EXECUTORS[azione]</code></td></tr><tr valign="middle"><td style="border:1px solid rgba(128,128,128,.45);border-radius:6px;padding:8px 12px;font-size:13px;line-height:1.35;border-color:#ffa726;vertical-align:top;width:34%"><b>4.</b> la promessa si risolve (o viene respinta con il messaggio)</td><td style="text-align:center;font-size:11px;white-space:nowrap;padding:0 6px"><span style="font-size:18px;line-height:1">&larr;</span><br/><code>{type: "response", requestId, targetUserId, result | error}</code></td><td style="border:1px solid rgba(128,128,128,.45);border-radius:6px;padding:8px 12px;font-size:13px;line-height:1.35;border-color:#4aa3ff;vertical-align:top;width:34%"><b>3.</b> risponde con il risultato o con l'errore</td></tr></table><sub>senza GM connesso la richiesta non parte (avviso); se il GM non risponde entro 8 secondi si annulla</sub>

**Azioni** (`EXECUTORS`), tutte eseguite dal GM per conto di un richiedente Trusted:

| Azione | Dati | Cosa fa | Controlli |
| --- | --- | --- | --- |
| `createFolder` | `type`, `data` | crea la cartella, le mette il flag `clustersomnia.createdBy` = id del richiedente, ci crea una voce segnaposto privata (richiedente `OWNER`, `default: 0`) | – |
| `updateFolder` | `folderId`, `changes` | aggiorna la cartella | il flag `createdBy` deve essere il richiedente |
| `deleteFolder` | `folderId`, `deleteSubfolders`, `deleteContents` | elimina la cartella (il menu manda `false` e `false`); se non esiste, non fa niente | `createdBy` come sopra |
| `createEntry` | `documentType`, `data` | crea il documento: toglie `_id`, ownership privata al richiedente, cartella azzerata se non esiste nel mondo, `fromCompendium: true` | tipo di documento valido |
| `createFolderTree` | `documentType`, `folders`, `documents` | crea cartelle (con gli stessi id, flag `createdBy`, senza `pack`, genitore azzerato se sconosciuto) e poi i documenti (stessi id, ownership privata) | tipo di documento valido |
| `deleteEntry` | `documentType`, `documentId` | elimina il documento; se non esiste, non fa niente | il richiedente è `OWNER` del documento |

Il segnaposto serve perché anche le cartelle del mondo sono invisibili finché vuote: senza almeno una voce visibile, nemmeno chi l'ha creata la vedrebbe.

**Cosa cambia per un Trusted nell'interfaccia** (per il GM resta tutto di Foundry):

| Punto | Cosa fa la toppa |
| --- | --- |
| `Folder.testUserPermission` | un Trusted può aprire la finestra di una cartella *non ancora salvata* o creata da lui (flag `createdBy`); i compendi non sono toccati |
| `FolderConfig._updateObject` | salvare la finestra di una cartella del mondo passa dal relay (`createFolder` o `updateFolder`); senza nome mette quello predefinito; un errore diventa una notifica |
| menu di una cartella del mondo | *Edit Folder* e *Delete Folder* compaiono solo sulle cartelle create da lui; l'eliminazione chiede conferma e passa dal relay |
| menu di una voce del mondo | *Delete* compare solo se è `OWNER` del documento; passa dal relay dopo conferma |
| trascinare una voce da un compendio in una cartella del mondo (`_createDroppedEntry`) | se l'utente non può creare quel tipo di documento, passa da `createEntry`; poi attende fino a 2 s (20 × 100 ms) che il documento arrivi dalla sincronizzazione normale |
| trascinare una cartella intera dal compendio (`_createDroppedFolderContent`) | passa da `createFolderTree`, con i documenti completi presi dal pack; attende fino a 2 s l'ultima cartella |
| `_canDragDrop` di `ItemDirectory` e `ActorDirectory` | un Trusted può sempre trascinare lì: senza, il trascinamento non arrivava al relay. Le altre directory (diari…) non sono toccate |

**Limiti**

- Serve un GM connesso: senza, la richiesta non parte (avviso *Nessun GM connesso: operazione annullata.*). Se il GM non risponde entro 8 secondi la richiesta si annulla (*Timeout: il GM non ha risposto in tempo*).
- Il relay vale per il ruolo **Trusted** (il controllo è `role === TRUSTED`, nell'interfaccia e quando il GM riceve la richiesta): una richiesta di un Assistant GM verrebbe respinta.
- Un Trusted modifica solo le cartelle che ha creato lui (flag `createdBy`) e cancella solo documenti di cui è proprietario.
- Gli errori tornano al richiedente come messaggio, in una notifica `clustersomnia | <messaggio>`: *Richiedente non Trusted*, *Cartella non trovata*, *Non è una tua cartella*, *Tipo di documento non valido*, *Non sei owner di questo documento*.

**Come si estende.** Un'azione nuova è una voce di `EXECUTORS` (riceve `payload` e l'id del richiedente: i controlli vanno dentro, perché il GM esegue con i suoi permessi) e una chiamata `requestFromGM("nomeAzione", dati)` dove il Trusted la fa partire. Un tipo di documento nuovo nei trascinamenti richiede solo che `CONFIG[<tipo>].documentClass` esista.

---

## 6. Relay delle impostazioni del mondo

Foundry lascia scrivere un'impostazione di mondo solo a chi ha il permesso *Modify Configuration Settings* (il GM), ma le finestre dell'unione (costi, mosse, immagini delle bolle) sono usate anche dai Trusted. `setWorldSetting(chiave, valore)` (`scripts/settings-relay.js`) la salva direttamente se l'utente può, altrimenti chiede al client del GM attivo. Ciò che si salva è letto da **tutti** i client (percorsi di immagini, uuid di oggetti), quindi il GM non salva mai ciò che gli arriva senza averlo controllato.

<table><tr valign="middle"><td style="border:1px solid rgba(128,128,128,.45);border-radius:6px;padding:8px 12px;font-size:13px;line-height:1.35;border-color:#9b9b9b;text-align:center"><code>setWorldSetting(chiave, valore)</code></td><td><span style="font-size:18px;line-height:1">&rarr;</span></td><td style="border:1px solid rgba(128,128,128,.45);border-radius:6px;padding:8px 12px;font-size:13px;line-height:1.35;border-color:#6dbe45;text-align:center">GM, o chi ha <i>Modify Configuration Settings</i>?<br/><b>sì</b>: <code>game.settings.set</code></td><td>&nbsp;</td><td></td></tr><tr><td></td><td></td><td style="text-align:center;font-size:12px">no &darr;</td><td></td><td></td></tr><tr valign="middle"><td></td><td></td><td style="border:1px solid rgba(128,128,128,.45);border-radius:6px;padding:8px 12px;font-size:13px;line-height:1.35;border-color:#ffa726;text-align:center">messaggio <code>setting-set</code> sul canale del modulo</td><td><span style="font-size:18px;line-height:1">&rarr;</span></td><td style="border:1px solid rgba(128,128,128,.45);border-radius:6px;padding:8px 12px;font-size:13px;line-height:1.35;border-color:#4aa3ff;text-align:center">GM attivo: richiedente GM o Trusted+, chiave in <code>VALIDATORS</code>, valore valido &rarr; <code>game.settings.set</code>, poi <code>setting-result</code></td></tr></table>

| Passo | Dettaglio |
| --- | --- |
| chi scrive direttamente | GM, o chi ha `SETTINGS_MODIFY` |
| chi può chiedere | GM, o ruolo **Trusted o superiore** (`role >= TRUSTED`) |
| chi esegue | solo il client del GM attivo; gli altri ignorano la richiesta |
| messaggi | `setting-set` (`requestId`, `key`, `value`, `userId`) e `setting-result` (`requestId`, `targetUserId`, `error?`) |
| tempo massimo | 8000 ms, poi *Il GM non ha risposto in tempo.* |
| errori | *Non hai il permesso di modificare queste impostazioni.*, *Valore non valido: il GM non lo salva.*, *Nessun GM connesso: modifica annullata.* (avviso); gli errori diventano una notifica `clustersomnia \| <messaggio>` e la promessa viene respinta |

### Le impostazioni ammesse (`VALIDATORS`)

Una chiave che non è in `VALIDATORS` non passa dal relay. Sono registrate come impostazioni di mondo in `scripts/union-meter.js`.

| Chiave | Contenuto | Controllo | Chi la scrive |
| --- | --- | --- | --- |
| `unionDefaultCost` | costo predefinito di una coppia | intero da 1 a 100 | `UnionConfigApp` |
| `unionCosts` | oggetto `chiaveCoppia → costo` | chiavi coppia valide, costi interi 1–100 | `UnionConfigApp` |
| `unionImages` | oggetto `idAttore → percorso` | id da 16 caratteri alfanumerici, percorsi validi | `UnionConfigApp` |
| `unionMoves` | oggetto `chiaveCoppia → mossa` | vedi sotto | `UnionConfigApp` (schede Mosse e Animazione, `union-look.js`) |

- Una **chiave coppia** è `<idA>|<idB>`, due id da 16 caratteri alfanumerici.
- Un **percorso** è una stringa di 1–399 caratteri senza schema (`http:`, `data:`…) e che non comincia con `//`: nessun client può far puntare un'immagine o un suono a un altro sito.

**Campi di una mossa** (`unionMoves[coppia]`): qualunque campo non elencato fa respingere tutto il valore (`MOVE_KEYS`).

| Campo | Controllo |
| --- | --- |
| `uuid`, `name` | obbligatori; stringhe sotto 200 e sotto 300 caratteri |
| `img`, `art`, `sound` | percorso |
| `style`, `skin` | stringa sotto 30 caratteri (non confrontata con gli stili noti) |
| `opacity` | numero da 0,15 a 1 |
| `colors` | due colori `#` + 3–8 cifre esadecimali |
| `side` | `left`, `center` o `right` |
| `enter` | `slide`, `zoom`, `wipe`, `drop` o `flash` |
| `duration` | numero da 2000 a 8000 |
| `shake` | 0, 1, 2 o 3 |
| `textColor` | `#rrggbb` |
| `veil` | numero da 0 a 1 |
| `titleSize` | numero da 0,6 a 1,4 |
| `tilt` | numero da −10 a 10 |
| `font` | da 1 a 60 caratteri tra lettere, cifre, `_`, spazio, `-` e `'` |

I campi opzionali, se assenti, sono accettati. Il significato di ognuno è in [../../art/union/README.md](../../art/union/README.md); i punti, le coppie usate e i comandi del meter passano da un altro messaggio (`union-op`), documentato in [../union-meter/README.md](../union-meter/README.md).

### Come si aggiunge un'impostazione

1. Registrala come impostazione di mondo (`scope: "world"`).
2. Aggiungi la funzione di controllo a `VALIDATORS`: riceve **tutto** il valore e deve restituire `true` solo se ogni parte è valida.
3. Nella finestra scrivi con `setWorldSetting(chiave, valore)` al posto di `game.settings.set`; resta una promessa, quindi la finestra può attendere la risposta del GM.
4. Se l'impostazione è un oggetto di mosse e aggiungi un campo, mettilo in `MOVE_KEYS` **e** nel controllo di `unionMoves`: altrimenti un Trusted vede il salvataggio respinto, mentre il GM no.
5. Prova con un utente Trusted: il GM scrive in locale e non passa dal relay, quindi non mostra mai un controllo mancante.

Le finestre che la usano sono voci di menu `restricted` (`union-meter.js`): un non-GM le raggiunge solo se quel flag è falso.

---

## 7. Il canale socket

`module.json` ha `socket: true`: il modulo usa un solo canale, `module.clustersomnia`, e ogni messaggio ha un campo `type`. Tutti i client ricevono tutti i messaggi; ogni gestore agisce solo sui `type` che conosce.

| `type` | Chi lo manda | Chi lo gestisce | Documentato in |
| --- | --- | --- | --- |
| `request`, `response` | Trusted, GM attivo | `folder-relay.js` | [sezione 5](#il-relay-delle-cartelle-e-delle-voci) |
| `setting-set`, `setting-result` | Trusted+, GM attivo | `settings-relay.js` | [sezione 6](#6-relay-delle-impostazioni-del-mondo) |
| `gm-eval`, `gm-eval-result` | utenti elencati, GM attivo | `gm-console.js` | [../genesis/README.md](../genesis/README.md) |
| `union-op` | Trusted+ | `union-meter.js` (GM attivo) | [../union-meter/README.md](../union-meter/README.md) |
| `union-cutin` | chi usa la mossa | tutti | [../../art/union/README.md](../../art/union/README.md) |

Un messaggio di richiesta lo gestisce solo il client del GM attivo; la risposta è indirizzata (`targetUserId`) al solo richiedente.

---

## 8. La cartella art

Tutte le immagini del modulo. Una sola regola di struttura: **al massimo una cartella di profondità** (`art/spells/`, non `art/spells/fire/`); se una cartella si affolla si divide con un prefisso nel nome del file, non con sottocartelle. La guida completa è [../../art/README.md](../../art/README.md).

| Cartella | Contenuto | Chi la legge |
| --- | --- | --- |
| `pg/<nome>/` | ritratti, token e art della scheda, una cartella per PG | nessuno script |
| `bubbles/` | i volti delle bolle del meter | `bubbleImage` in `union-meter.js` |
| `union/` | art delle animazioni delle mosse unione | i percorsi stanno in `unionMoves` |
| `spells/`, `ancestries/`, `paths/`, `talents/`, `items/` | icone e art che rispecchiano i compendi | nessuno script |
| `currency/`, `effects/`, `ui/` | monete, effetti visivi e icone di stato, grafica dell'interfaccia | scelte dalle impostazioni o dai documenti |
| `gm/` | roba da GM (mostri, PNG, arredi, mappe, handout) | nessuno script |

Le immagini si scelgono dal selettore file di Foundry e il percorso finisce nel documento che le usa. Le immagini rimaste in `packs/immagini/` hanno una copia in `art/` con nomi regolari (tabella nella guida della cartella).

---

## 9. Dove tocca il codice

| Cosa | Dove |
| --- | --- |
| estrazione, compilazione, riconciliazione dei pack | `tools/packs.mjs` (`extract`, `compile`, `reconcile`) |
| dipendenze e comandi `packs:*` | `package.json` |
| elenco e permessi dei pack, `socket`, lingue, stili | `module.json` |
| binari e testo, file ignorati | `.gitattributes`, `.gitignore` |
| filtri dei compendi | `scripts/compendium-filters.js` (`SELECT_FIELDS`, `createDropdown`, hook `renderCompendium`), `styles/compendium-filters.css` |
| privacy dei documenti nuovi, segnaposto nei compendi, menu e trascinamenti dei compendi | `scripts/folder-permissions.js` (`autoScopeOwnership`, `canManagePack`, `Compendium.prototype._canDragDrop`, `_getFolderContextOptions`, `_getEntryContextOptions`) |
| relay di cartelle, voci e trascinamenti del mondo | `scripts/folder-relay.js` (`EXECUTORS`, `requestFromGM`, toppe di `Folder`, `FolderConfig`, `DocumentDirectory`) |
| relay delle impostazioni | `scripts/settings-relay.js` (`VALIDATORS`, `MOVE_KEYS`, `setWorldSetting`) |
| caricamento degli script | `scripts/module.js` importa `folder-permissions`, `folder-relay` e `compendium-filters`; `settings-relay` si carica tramite le finestre che lo importano (`union-config-app`, `union-moves`, `union-look`) |
