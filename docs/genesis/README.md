# Genesis, Gigantomachia e stili del Pugno (Alsa)

Le modalità di attacco del personaggio di Alsa: **Genesis** (un elemento sopra l'attacco), **Gigantomachia** (il sangue di Zoe, con quattro opzioni), gli **stili del Pugno** (come si descrive il colpo a mani nude, anche in forma Gatto e Ibrida) e **Zero** (i colpi di fuoco della mossa unione con Vishara). In più, la lista armi filtrata per forma e la **console GM** nata per chi mantiene queste patch. Indice generale della documentazione: [../README.md](../README.md).

Tutto lavora sul popup d'attacco del sistema `demonlord` e sulla card in chat: cambia **come appare** l'attacco (nome, icona, descrizione, tipo di danno) e, solo per tre opzioni di Gigantomachia, anche le righe del danno. Non scrive mai niente sull'arma.

I disegni di questa guida sono HTML inline, ricostruiti sui valori del CSS vero (`styles/roll-dialog.css`, `styles/tracker.css`): sono fermi. Le icone vere sono quelle di Foundry (`icons/...`) e del sistema (`systems/demonlord/...`), che non stanno nel repo: nei disegni sono campioni di colore piatti.

## Indice

1. [Panoramica e come si attiva](#1-panoramica-e-come-si-attiva)
2. [Il popup di attacco](#2-il-popup-di-attacco)
3. [Genesis: gli elementi](#3-genesis-gli-elementi)
4. [Gigantomachia](#4-gigantomachia)
5. [Stili del Pugno](#5-stili-del-pugno)
6. [Zero: i colpi di fuoco](#6-zero-i-colpi-di-fuoco)
7. [La card in chat](#7-la-card-in-chat)
8. [La finestra di configurazione](#8-la-finestra-di-configurazione)
9. [Lista armi della scheda](#9-lista-armi-della-scheda)
10. [Dati salvati](#10-dati-salvati)
11. [Come si estende](#11-come-si-estende)
12. [Console GM](#12-console-gm)
13. [Dove tocca il codice](#13-dove-tocca-il-codice)

---

## 1. Panoramica e come si attiva

**Per quale personaggio.** Tutto vale per **un solo attore**, l'«attore Genesis»: quello scelto nella finestra di configurazione (impostazione di mondo `genesisActorId`) oppure, se non ne è stato scelto uno, il primo attore del mondo il cui nome contiene «alsa» (maiuscole a parte). Su qualsiasi altro attore il modulo non cambia niente (`genesisActor()` in `alsa-data.js`).

**Che cosa si attiva e con che cosa.**

| Funzione | Si attiva con | Dove si vede |
| --- | --- | --- |
| Genesis | un effetto attivo il cui nome **inizia** con «Genesis» (testo cambiabile) | riga *Genesis* nel popup, nome/icona/descrizione/tipo di danno nella card |
| Gigantomachia | un effetto attivo il cui nome inizia con «Gigantomachia» (cambiabile) | riga *Gigantomachia* nel popup, card (a volte anche le righe del danno) |
| Stili del Pugno | nessun effetto: dipendono dall'arma e dalla forma (vedi [§5](#5-stili-del-pugno)) | riga *Attacco* nel popup, nome/icona/descrizione nella card |
| Zero | la mossa unione «Danza della Caccia» usata dal meter, con Alsa nella coppia | riga *Zero* nel popup, elemento Fuoco nella card |
| Lista armi filtrata | interruttore a occhio nell'intestazione delle armi (acceso di base) | scheda del personaggio |

«Effetto attivo» vuol dire: un effetto tra quelli applicati all'attore (`actor.appliedEffects`) che non è disabilitato né soppresso (`effect.disabled`, `effect.isSuppressed`). Il nome conta **all'inizio**, senza distinguere le maiuscole: «Genesis» vale anche per «Genesis - Alsa». Il nome dell'effetto si cambia nella finestra di configurazione.

**Chi controlla che cosa.**

| Azione | Chi |
| --- | --- |
| accendere o spegnere Genesis e Gigantomachia | chi può modificare gli effetti dell'attore (proprietario, GM): è un effetto come gli altri |
| aprire la finestra di configurazione | i **proprietari** del personaggio (GM e giocatore che lo controlla): pulsante a bacchetta nella barra del titolo della sua scheda |
| cambiare elementi, opzioni, stili, nomi degli effetti e delle armi, colpi di fuoco | gli stessi proprietari: è tutto nel flag `alsa` sull'attore |
| **scegliere quale personaggio** è l'attore Genesis | solo il **GM** (il menu è disabilitato per gli altri, con il suggerimento «Lo sceglie il GM») |
| «Ripristina predefiniti» | i proprietari; il GM azzera anche la vecchia impostazione di mondo `genesisConfig` |
| interruttore della lista armi | i proprietari (il pulsante compare solo a loro) |
| console GM | il GM e gli utenti abilitati, vedi [gm-console.md](gm-console.md) |

La configurazione sta in un flag dell'attore e non in impostazioni di mondo proprio perché le impostazioni di mondo le scrive solo il GM: così anche il giocatore che controlla il personaggio può editarla.

**Come funziona, in breve.** Il modulo avvolge i metodi `rollWeaponAttack` e `rollItemAttack` di `CONFIG.Actor.documentClass.prototype` all'evento `ready`:

1. `rollWeaponAttack` annota il contesto (quale attacco, quali modalità sono attive) e lascia che il sistema apra il suo popup.
2. L'hook `renderDialog` aggiunge al popup le righe di tessere.
3. Quando si tira, `rollItemAttack` costruisce una **vista** dell'oggetto (un oggetto che eredita dall'arma vera, con nome, icona, descrizione e tipo di danno cambiati) e fa creare la card da quella. L'arma e il suo danno restano com'erano.

Se i due metodi non esistono (per esempio dopo un aggiornamento del sistema) il modulo scrive un avviso in console (`rollWeaponAttack / rollItemAttack not found: Genesis mode and attack styles are off`) e tutta la parte di attacco resta spenta.

---

## 2. Il popup di attacco

Compare nel popup d'attacco del sistema (quello dei vantaggi e svantaggi) per i tiri d'arma dell'attore Genesis, **solo se c'è almeno una riga da mostrare**. Le righe sono inserite sopra il blocco della sfida (`.challengedialog`), in quest'ordine:

| Riga | Titolo | Compare quando | Scelta | Testo di anteprima (a destra del titolo) |
| --- | --- | --- | --- | --- |
| stili | *Attacco* | l'arma ha un profilo di stili ([§5](#5-stili-del-pugno)) | **una sempre scelta**: cliccare quella scelta non fa niente | «nome dello stile · danno invariato» |
| Zero | *Zero* | restano colpi di fuoco, l'arma ha gli stili e Genesis è spento ([§6](#6-zero-i-colpi-di-fuoco)) | una tessera, accesa all'apertura; un clic la spegne | «nome · Fuoco · colpi rimasti: N», oppure «senza fuoco: il colpo resta normale e non conta» |
| Genesis | *Genesis* | Genesis è attivo | un elemento o nessuno; **un secondo clic toglie la scelta** | «nome dell'attacco · tipo di danno», oppure «nessun elemento: attacco normale» |
| Gigantomachia | *Gigantomachia* | Gigantomachia è attiva | un'opzione o nessuna; un secondo clic toglie la scelta | il nome, con «· statistiche cambiate» per Grumi, Raggio e Spuntoni; «nessuna opzione: attacco normale» |

**Aspetto**

<div style="width:480px;max-width:100%;border:1px solid rgba(128,128,128,.45);border-radius:6px;overflow:hidden;background:#e4dcc6;color:#2b2418;font:13px/1.3 sans-serif"><div style="padding:6px 10px;background:#3a362e;color:#f4ead2;font-weight:700">Pugno</div><div style="padding:8px 8px 2px"><div style="padding:6px 8px;margin:2px 4px 8px;border:1px dashed #8a8478;border-radius:4px;opacity:.7">vantaggi, svantaggi e modificatore (il popup del sistema)</div><div style="margin:2px 0 8px;padding:8px;background:rgba(255,255,255,.45);border:2px solid #3a362e;border-radius:6px"><div style="display:flex;align-items:baseline;justify-content:space-between;gap:10px;margin-bottom:6px;font-size:13px"><b>Attacco</b><span style="font-weight:700;text-align:right">Pugno &middot; danno invariato</span></div><div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px"><span style="display:flex;flex-direction:column;align-items:center;gap:3px;min-width:0;padding:5px 1px 4px;line-height:1.1;font:800 11px/1.1 sans-serif;letter-spacing:-.2px;color:#2b2418;background:color-mix(in srgb,#8a8478 60%,#fff);border:2px solid color-mix(in srgb,#8a8478 55%,#1d1a14);border-radius:6px;box-shadow:0 0 0 2px #8a8478;"><span style="display:block;width:32px;height:32px;border-radius:5px;background:#8a8478;opacity:.8"></span>Pugno</span><span style="display:flex;flex-direction:column;align-items:center;gap:3px;min-width:0;padding:5px 1px 4px;line-height:1.1;font:800 11px/1.1 sans-serif;letter-spacing:-.2px;color:#2b2418;background:rgba(255,255,255,.7);border:2px solid color-mix(in srgb,#8a8478 55%,#1d1a14);border-radius:6px;"><span style="display:block;width:32px;height:32px;border-radius:5px;background:#8a8478;opacity:.8"></span>Calcio</span><span style="display:flex;flex-direction:column;align-items:center;gap:3px;min-width:0;padding:5px 1px 4px;line-height:1.1;font:800 11px/1.1 sans-serif;letter-spacing:-.2px;color:#2b2418;background:rgba(255,255,255,.7);border:2px solid color-mix(in srgb,#8a8478 55%,#1d1a14);border-radius:6px;"><span style="display:block;width:32px;height:32px;border-radius:5px;background:#8a8478;opacity:.8"></span>Testata</span><span style="display:flex;flex-direction:column;align-items:center;gap:3px;min-width:0;padding:5px 1px 4px;line-height:1.1;font:800 11px/1.1 sans-serif;letter-spacing:-.2px;color:#2b2418;background:rgba(255,255,255,.7);border:2px solid color-mix(in srgb,#8a8478 55%,#1d1a14);border-radius:6px;"><span style="display:block;width:32px;height:32px;border-radius:5px;background:#8a8478;opacity:.8"></span>Gomitata</span><span style="display:flex;flex-direction:column;align-items:center;gap:3px;min-width:0;padding:5px 1px 4px;line-height:1.1;font:800 11px/1.1 sans-serif;letter-spacing:-.2px;color:#2b2418;background:rgba(255,255,255,.7);border:2px solid color-mix(in srgb,#8a8478 55%,#1d1a14);border-radius:6px;"><span style="display:block;width:32px;height:32px;border-radius:5px;background:#8a8478;opacity:.8"></span>Ginocchiata</span><span style="display:flex;flex-direction:column;align-items:center;gap:3px;min-width:0;padding:5px 1px 4px;line-height:1.1;font:800 11px/1.1 sans-serif;letter-spacing:-.2px;color:#2b2418;background:rgba(255,255,255,.7);border:2px solid color-mix(in srgb,#8a8478 55%,#1d1a14);border-radius:6px;"><span style="display:block;width:32px;height:32px;border-radius:5px;background:#8a8478;opacity:.8"></span>Artigli</span><span style="display:flex;flex-direction:column;align-items:center;gap:3px;min-width:0;padding:5px 1px 4px;line-height:1.1;font:800 11px/1.1 sans-serif;letter-spacing:-.2px;color:#2b2418;background:rgba(255,255,255,.7);border:2px solid color-mix(in srgb,#8a8478 55%,#1d1a14);border-radius:6px;"><span style="display:block;width:32px;height:32px;border-radius:5px;background:#8a8478;opacity:.8"></span>Morso</span></div></div><div style="margin:2px 0 8px;padding:8px;background:rgba(255,255,255,.45);border:2px solid #3a362e;border-radius:6px"><div style="display:flex;align-items:baseline;justify-content:space-between;gap:10px;margin-bottom:6px;font-size:13px"><b>Zero</b><span style="font-weight:700;text-align:right">Pugno di Fuoco &middot; Fuoco &middot; colpi rimasti: 2</span></div><div style="display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:4px"><span style="display:flex;flex-direction:column;align-items:center;gap:3px;min-width:0;padding:5px 1px 4px;line-height:1.1;font:800 11px/1.1 sans-serif;letter-spacing:-.2px;color:#2b2418;background:color-mix(in srgb,#e8572a 60%,#fff);border:2px solid color-mix(in srgb,#e8572a 55%,#1d1a14);border-radius:6px;box-shadow:0 0 0 2px #e8572a;"><span style="position:relative;display:block;width:32px;height:32px;border-radius:5px;background:#e8572a;opacity:.9"><span style="position:absolute;right:-1px;bottom:-1px;width:14px;height:14px;border-radius:3px;background:#8a8478;border:1.5px solid #f4ead2;box-sizing:border-box"></span></span>Fuoco &middot; 2</span></div></div><div style="margin:2px 0 8px;padding:8px;background:rgba(255,255,255,.45);border:2px solid #3a362e;border-radius:6px"><div style="display:flex;align-items:baseline;justify-content:space-between;gap:10px;margin-bottom:6px;font-size:13px"><b>Genesis</b><span style="font-weight:700;text-align:right">Pugno di Ghiaccio &middot; Ghiaccio</span></div><div style="display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:4px"><span style="display:flex;flex-direction:column;align-items:center;gap:3px;min-width:0;padding:5px 1px 4px;line-height:1.1;font:800 11px/1.1 sans-serif;letter-spacing:-.2px;color:#2b2418;background:rgba(255,255,255,.7);border:2px solid color-mix(in srgb,#e8572a 55%,#1d1a14);border-radius:6px;"><span style="position:relative;display:block;width:32px;height:32px;border-radius:5px;background:#e8572a;opacity:.9"><span style="position:absolute;right:-1px;bottom:-1px;width:14px;height:14px;border-radius:3px;background:#8a8478;border:1.5px solid #f4ead2;box-sizing:border-box"></span></span>Fuoco</span><span style="display:flex;flex-direction:column;align-items:center;gap:3px;min-width:0;padding:5px 1px 4px;line-height:1.1;font:800 11px/1.1 sans-serif;letter-spacing:-.2px;color:#2b2418;background:color-mix(in srgb,#6fc3e6 60%,#fff);border:2px solid color-mix(in srgb,#6fc3e6 55%,#1d1a14);border-radius:6px;box-shadow:0 0 0 2px #6fc3e6;"><span style="position:relative;display:block;width:32px;height:32px;border-radius:5px;background:#6fc3e6;opacity:.9"><span style="position:absolute;right:-1px;bottom:-1px;width:14px;height:14px;border-radius:3px;background:#8a8478;border:1.5px solid #f4ead2;box-sizing:border-box"></span></span>Ghiaccio</span><span style="display:flex;flex-direction:column;align-items:center;gap:3px;min-width:0;padding:5px 1px 4px;line-height:1.1;font:800 11px/1.1 sans-serif;letter-spacing:-.2px;color:#2b2418;background:rgba(255,255,255,.7);border:2px solid color-mix(in srgb,#3a86e0 55%,#1d1a14);border-radius:6px;"><span style="position:relative;display:block;width:32px;height:32px;border-radius:5px;background:#3a86e0;opacity:.9"><span style="position:absolute;right:-1px;bottom:-1px;width:14px;height:14px;border-radius:3px;background:#8a8478;border:1.5px solid #f4ead2;box-sizing:border-box"></span></span>Acqua</span><span style="display:flex;flex-direction:column;align-items:center;gap:3px;min-width:0;padding:5px 1px 4px;line-height:1.1;font:800 11px/1.1 sans-serif;letter-spacing:-.2px;color:#2b2418;background:rgba(255,255,255,.7);border:2px solid color-mix(in srgb,#9b7a4a 55%,#1d1a14);border-radius:6px;"><span style="position:relative;display:block;width:32px;height:32px;border-radius:5px;background:#9b7a4a;opacity:.9"><span style="position:absolute;right:-1px;bottom:-1px;width:14px;height:14px;border-radius:3px;background:#8a8478;border:1.5px solid #f4ead2;box-sizing:border-box"></span></span>Terra</span><span style="display:flex;flex-direction:column;align-items:center;gap:3px;min-width:0;padding:5px 1px 4px;line-height:1.1;font:800 11px/1.1 sans-serif;letter-spacing:-.2px;color:#2b2418;background:rgba(255,255,255,.7);border:2px solid color-mix(in srgb,#8fd0b4 55%,#1d1a14);border-radius:6px;"><span style="position:relative;display:block;width:32px;height:32px;border-radius:5px;background:#8fd0b4;opacity:.9"><span style="position:absolute;right:-1px;bottom:-1px;width:14px;height:14px;border-radius:3px;background:#8a8478;border:1.5px solid #f4ead2;box-sizing:border-box"></span></span>Aria</span><span style="display:flex;flex-direction:column;align-items:center;gap:3px;min-width:0;padding:5px 1px 4px;line-height:1.1;font:800 11px/1.1 sans-serif;letter-spacing:-.2px;color:#2b2418;background:rgba(255,255,255,.7);border:2px solid color-mix(in srgb,#f0c82e 55%,#1d1a14);border-radius:6px;"><span style="position:relative;display:block;width:32px;height:32px;border-radius:5px;background:#f0c82e;opacity:.9"><span style="position:absolute;right:-1px;bottom:-1px;width:14px;height:14px;border-radius:3px;background:#8a8478;border:1.5px solid #f4ead2;box-sizing:border-box"></span></span>Tuono</span></div></div><div style="margin:2px 0 8px;padding:8px;background:rgba(255,255,255,.45);border:2px solid #3a362e;border-radius:6px"><div style="display:flex;align-items:baseline;justify-content:space-between;gap:10px;margin-bottom:6px;font-size:13px"><b>Gigantomachia</b><span style="font-weight:700;text-align:right">nessuna opzione: attacco normale</span></div><div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px"><span style="display:flex;flex-direction:column;align-items:center;gap:3px;min-width:0;padding:5px 1px 4px;line-height:1.1;font:800 11px/1.1 sans-serif;letter-spacing:-.2px;color:#2b2418;background:rgba(255,255,255,.7);border:2px solid color-mix(in srgb,#a3202a 55%,#1d1a14);border-radius:6px;"><span style="display:block;width:32px;height:32px;border-radius:5px;background:#a3202a;opacity:.8"></span>Grumi</span><span style="display:flex;flex-direction:column;align-items:center;gap:3px;min-width:0;padding:5px 1px 4px;line-height:1.1;font:800 11px/1.1 sans-serif;letter-spacing:-.2px;color:#2b2418;background:rgba(255,255,255,.7);border:2px solid color-mix(in srgb,#a3202a 55%,#1d1a14);border-radius:6px;"><span style="display:block;width:32px;height:32px;border-radius:5px;background:#a3202a;opacity:.8"></span>Raggio</span><span style="display:flex;flex-direction:column;align-items:center;gap:3px;min-width:0;padding:5px 1px 4px;line-height:1.1;font:800 11px/1.1 sans-serif;letter-spacing:-.2px;color:#2b2418;background:rgba(255,255,255,.7);border:2px solid color-mix(in srgb,#a3202a 55%,#1d1a14);border-radius:6px;"><span style="display:block;width:32px;height:32px;border-radius:5px;background:#a3202a;opacity:.8"></span>Spuntoni</span><span style="display:flex;flex-direction:column;align-items:center;gap:3px;min-width:0;padding:5px 1px 4px;line-height:1.1;font:800 11px/1.1 sans-serif;letter-spacing:-.2px;color:#2b2418;background:rgba(255,255,255,.7);border:2px solid color-mix(in srgb,#a3202a 55%,#1d1a14);border-radius:6px;"><span style="position:relative;display:block;width:32px;height:32px;border-radius:5px;background:#a3202a;opacity:.9"><span style="position:absolute;right:-1px;bottom:-1px;width:14px;height:14px;border-radius:3px;background:#8a8478;border:1.5px solid #f4ead2;box-sizing:border-box"></span></span>Sangue</span></div></div></div></div>

Le tessere di Genesis e della riga *Gigantomachia → Sangue* mostrano l'icona **composta** con quella dell'arma (o dello stile scelto), come sarà sulla card; cambiando stile le tessere si ridisegnano. Le tessere hanno il colore dell'elemento (`--el`), la scelta attiva è piena con un anello dello stesso colore.

**Cose precise**

- Il popup è riconosciuto perché contiene `input#boonsbanes` e il suo titolo contiene il nome dell'arma. Il contesto annotato da `rollWeaponAttack` vale **5 secondi**: oltre, le righe non vengono aggiunte.
- Le righe non si aggiungono due volte (se `.cs-genesis` è già nel popup l'hook esce).
- **Ricordo dell'ultima scelta.** Quando si tira, la scelta fatta resta nei flag dell'attore e si ritrova alla prossima apertura: `genesisLast` (elemento), `gigantoLast` (opzione), `attackStyleLast`, `attackStyleLastCat`, `attackStyleLastHybrid` (stile, uno per forma). Se si tira senza scegliere un elemento il flag diventa `null`. Uno stile non più in elenco ricade sul primo del profilo.
- La scelta è dello **stesso popup**: si perde quando il popup si chiude (`closeDialog`). Nella finestra di tiro di una coppia di armi ogni mano ha le sue righe, e la scelta è tenuta **per arma e per mano** (chiave `id#main` / `id#off`): vedi [../weapon-pairs](../weapon-pairs/README.md#8-alsa-e-le-coppie).
- Le dimensioni delle tessere sono 32×32 px di icona in una griglia di 6 colonne (Genesis) o 4 (stili e Gigantomachia); la riga Zero ha una sola tessera nella griglia a 6.

---

## 3. Genesis: gli elementi

Sei elementi, nell'ordine in cui compaiono. Con Genesis attivo, **qualsiasi attacco d'arma** dell'attore (non solo il Pugno) chiede quale elemento usare. L'elemento cambia, **solo nella card**:

- il **nome** dell'attacco (modello con `{nome}`, il nome dell'attacco o dello stile scelto),
- l'**icona** (composta, vedi [§7.2](#72-icone-dellattacco)),
- la **descrizione**, aggiunta dopo quella dell'arma (così un testo di regole dell'arma non si perde),
- il **tipo di danno** della riga principale.

I valori predefiniti (`GENESIS_DEFAULTS`):

| | `id` | Nome | Nome dell'attacco | Tipo di danno | Icona (Foundry) | Descrizione |
| --- | --- | --- | --- | --- | --- | --- |
| <span style="display:inline-block;width:14px;height:14px;border-radius:3px;background:#e8572a;border:1px solid rgba(128,128,128,.5);vertical-align:middle"></span> | `fire` | Fuoco | `{nome} di Fuoco` | Fuoco | `icons/magic/fire/explosion-fireball-large-orange.webp` | Il colpo avvampa di fuoco elementale. |
| <span style="display:inline-block;width:14px;height:14px;border-radius:3px;background:#6fc3e6;border:1px solid rgba(128,128,128,.5);vertical-align:middle"></span> | `ice` | Ghiaccio | `{nome} di Ghiaccio` | Ghiaccio | `icons/magic/water/barrier-ice-crystal-wall-faceted-blue.webp` | Il colpo porta con sé un gelo tagliente. |
| <span style="display:inline-block;width:14px;height:14px;border-radius:3px;background:#3a86e0;border:1px solid rgba(128,128,128,.5);vertical-align:middle"></span> | `water` | Acqua | `{nome} d'Acqua` | Acqua | `icons/magic/water/wave-water-blue.webp` | Il colpo si abbatte come un'onda. |
| <span style="display:inline-block;width:14px;height:14px;border-radius:3px;background:#9b7a4a;border:1px solid rgba(128,128,128,.5);vertical-align:middle"></span> | `earth` | Terra | `{nome} di Terra` | Terra | `icons/magic/earth/barrier-stone-explosion-debris.webp` | Il colpo ha il peso della roccia. |
| <span style="display:inline-block;width:14px;height:14px;border-radius:3px;background:#8fd0b4;border:1px solid rgba(128,128,128,.5);vertical-align:middle"></span> | `air` | Aria | `{nome} d'Aria` | Aria | `icons/magic/air/fog-gas-smoke-swirling-white.webp` | Il colpo taglia l'aria come una raffica. |
| <span style="display:inline-block;width:14px;height:14px;border-radius:3px;background:#f0c82e;border:1px solid rgba(128,128,128,.5);vertical-align:middle"></span> | `lightning` | Tuono | `{nome} di Tuono` | Tuono | `icons/magic/lightning/bolt-forked-blue-yellow.webp` | Il colpo crepita di fulmini. |

Il modello del nome è libero: se resta vuoto l'attacco tiene il proprio nome. Tutti i campi (nome, nome dell'attacco, tipo di danno, descrizione, icona) si cambiano nella finestra di configurazione; viene salvato solo ciò che differisce dai predefiniti, così un valore predefinito futuro raggiunge le schede non toccate. L'`id` non si cambia (è la chiave dei dati salvati).

---

## 4. Gigantomachia

La modalità «gemella» di Genesis: con il sangue di Zoe, Alsa attacca in un modo speciale. Attiva con l'effetto «Gigantomachia» (cambiabile). **Quattro opzioni** (`GIGANTO_DEFAULTS`), tutte del colore `#a3202a`:

| | `id` | Nome nel popup | Nome dell'attacco | Che cosa cambia | Icona (Foundry) |
| --- | --- | --- | --- | --- | --- |
| <span style="display:inline-block;width:14px;height:14px;border-radius:3px;background:#a3202a;border:1px solid rgba(128,128,128,.5);vertical-align:middle"></span> | `clots` | Grumi | `Grumi di Sangue` | cambia le statistiche | `icons/magic/unholy/projectiles-blood-salvo-red.webp` |
| <span style="display:inline-block;width:14px;height:14px;border-radius:3px;background:#a3202a;border:1px solid rgba(128,128,128,.5);vertical-align:middle"></span> | `ray` | Raggio | `Raggio di Sangue` | cambia le statistiche | `icons/magic/unholy/strike-beam-blood-large-red-purple.webp` |
| <span style="display:inline-block;width:14px;height:14px;border-radius:3px;background:#a3202a;border:1px solid rgba(128,128,128,.5);vertical-align:middle"></span> | `spikes` | Spuntoni | `Spuntoni di Sangue` | cambia le statistiche | `icons/magic/earth/strike-stone-stalactite-blood-red.webp` |
| <span style="display:inline-block;width:14px;height:14px;border-radius:3px;background:#a3202a;border:1px solid rgba(128,128,128,.5);vertical-align:middle"></span> | `blood` | Sangue | `{nome} di Sangue` | solo racconto | `icons/skills/wounds/blood-spurt-spray-red.webp` |

| Opzione | Descrizione predefinita |
| --- | --- |
| Grumi | Alsa crea due grumi di sangue, lanciabili individualmente in un'area adiacente. Ognuno colpisce un nemico casuale dell'area, infliggendo metà del danno dell'arma equipaggiata (per difetto) + 3. |
| Raggio | Un raggio di sangue fuoriesce dalla bocca di Zoe e colpisce un'area adiacente. Scegli un bersaglio principale, che subisce il danno dell'arma; gli altri subiscono `[[/r 1d6+3]]` danni. L'area diventa grumosa, rendendola terreno svantaggioso. |
| Spuntoni | Dal corpo di Zoe fuoriescono svariati spuntoni di sangue che infilzano gli avversari nell'area dove si trova Zoe (massimo 3 bersagli a scelta). Subiscono metà del danno dell'arma (per difetto) e fanno un tiro di Agilità: se falliscono, subiscono altri `[[/r 1d6]]` danni extra e lo status Impaired. |
| Sangue | Il colpo è intriso del sangue di Zoe. |

Le descrizioni possono contenere tiri in linea (`[[/r ...]]`), che la chat rende cliccabili.

**Le tre opzioni speciali** (Grumi, Raggio, Spuntoni) sono attacchi a sé:

- hanno nome, icona e descrizione propri **al posto** di quelli dell'arma;
- tolgono le altre righe di danno dell'arma (per esempio un veleno): sulla card restano solo le loro (vedi [§7.4](#74-le-righe-del-danno-di-gigantomachia));
- gli **Spuntoni** impostano la difesa dei bersagli su Agilità (un tiro di Agilità, `action.defense = "agility"`).

**«Sangue»** è l'attacco normale con il sapore del sangue. Si comporta come un elemento di Genesis: il nome è un modello con `{nome}`, e l'icona è quella del sangue con l'arma piccola nell'angolo.

**Insieme a Genesis.** Si può scegliere anche un elemento di Genesis:

- l'opzione resta l'**icona grande** e l'arma e l'elemento diventano due piccole icone negli angoli;
- i **nomi** si sommano (per «Sangue»: «Pugno di Sangue di Fuoco»: prima il modello dell'opzione, poi quello dell'elemento);
- le **descrizioni** si sommano;
- il **tipo di danno** è quello dell'elemento.

---

## 5. Stili del Pugno

Gli stili descrivono come Alsa colpisce a mani nude. Sono **solo racconto**: cambiano nome, icona e descrizione nella card, mai il danno o altro dell'arma. Compaiono nel popup anche senza Genesis, sull'arma giusta per la forma in cui Alsa si trova:

| Profilo | Arma (cambiabile) | Condizione | Ordine delle tessere |
| --- | --- | --- | --- |
| `human` (umana) | «Pugno» | **nessun** effetto attivo tra quelli elencati in «Forma umana: non compaiono con questi effetti attivi» (predefinito «Forma Gatto, Forma Ibrida») | Pugno, Calcio, Testata, Gomitata, Ginocchiata, Artigli, Morso |
| `cat` (Gatto) | «Artigli (Gatto)» | un effetto attivo il cui nome inizia con «Forma Gatto» | Artigli, Morso, Pugno, Calcio, Testata, Gomitata, Ginocchiata |
| `hybrid` (Ibrido) | «Artigli (Ibrido)» | un effetto attivo il cui nome inizia con «Forma Ibrida» | come Gatto |

Il nome dell'arma si confronta per **uguaglianza** (senza maiuscole né spazi ai bordi); i nomi degli effetti, per **inizio** e si possono elencare più effetti separandoli con una virgola (valgono per tutte e tre le condizioni). Il profilo dell'Ibrido è disponibile quando Alsa ha quell'arma (la ottiene al livello 4).

I valori predefiniti (`STYLE_DEFAULTS`):

| `id` | Nome | Icona | Descrizione (sostituisce quella dell'arma) |
| --- | --- | --- | --- |
| `punch` | Pugno | `systems/demonlord/assets/icons/weapons/fist.webp` | Alsa sferra un pugno. |
| `kick` | Calcio | `icons/equipment/feet/boots-armored-leather-brown.webp` | Alsa sferra un calcio. |
| `headbutt` | Testata | `icons/skills/wounds/injury-face-impact-orange.webp` | Alsa colpisce con una testata. |
| `elbow` | Gomitata | `icons/skills/wounds/anatomy-bone-joint.webp` | Alsa colpisce con una gomitata. |
| `knee` | Ginocchiata | `icons/skills/wounds/bone-broken-knee-beam.webp` | Alsa colpisce con una ginocchiata. |
| `claws` | Artigli | `icons/creatures/claws/claw-talons-glowing-orange.webp` | Alsa colpisce con gli artigli. |
| `bite` | Morso | `icons/creatures/abilities/fangs-teeth-bite.webp` | Alsa morde l'avversario. |

**Regole**

- La riga *Attacco* ha **sempre una tessera scelta**: all'apertura è la prima del profilo, o l'ultima usata con quell'arma (`attackStyleLast`, `attackStyleLastCat`, `attackStyleLastHybrid`).
- Nelle forme Gatto e Ibrido, **Artigli** tiene il nome e l'icona dell'arma vera (solo la descrizione è quella dello stile); gli altri stili cambiano nome e icona come in forma umana.
- La **descrizione dello stile sostituisce quella dell'arma** (è racconto). Un campo icona o descrizione lasciato vuoto tiene quello dell'arma.
- Uno stile «non cambia niente» solo se nome, icona e descrizione coincidono con quelli dell'arma: in quel caso, senza elemento, l'attacco passa liscio e non viene fatta nessuna vista. Con i predefiniti il Pugno ha una descrizione, quindi la sostituisce.
- Le tessere di Genesis seguono lo stile scelto: l'icona di partenza per comporre è quella dello stile (o dell'arma).

---

## 6. Zero: i colpi di fuoco

«Zero» è la mossa unione di Alsa e Vishara (di base «Danza della Caccia»): Alsa tira due colpi di fuoco.

- **Si arma** quando dal meter parte una mossa unione con Alsa nella coppia e il cui nome **inizia** con il testo configurato («Danza della Caccia» di base, maiuscole a parte: va bene «Danza della Caccia - 3 PU - Alsa/Vishara», il nome dell'oggetto assegnato alla coppia). Lo fa il client del GM, nell'operazione `use` del meter (`armZeroFire`), così funziona qualunque sia il proprietario dei personaggi. Imposta il flag `zeroFire` al numero di colpi (`zeroStrikes`, di base **2**, minimo 1).
- **Si usa** su ogni attacco che ha gli stili (Pugno in forma umana, Artigli in forma Gatto o Ibrida), **a Genesis spento**: è l'elemento **Fuoco** (come modificato nella finestra) sopra lo stile scelto, **senza cambiare il danno**. Il popup mostra la riga *Zero* con una tessera «Fuoco · N» accesa; spegnerla con un clic fa il colpo normale senza consumare il colpo di fuoco.
- Ogni colpo di fuoco usato toglie uno a `zeroFire` (non scende sotto 0); a 0 è spento.
- Con **Genesis acceso** la riga *Genesis* offre già il Fuoco e Zero non aggiunge nessuna riga.
- La finestra di configurazione ha tre campi per questo: la mossa unione che dà i colpi, quanti ne dà, e quanti ne **restano ora** (0 = spento; non può superare il numero che la mossa dà). Servono anche per accenderli o spegnerli a mano.

---

## 7. La card in chat

### 7.1 Come si compone

La card è fatta da una **vista** dell'attacco: nome, icona, descrizione e tipo di danno possono cambiare, il resto (danno, bonus, regole) si legge dall'arma vera.

| Cosa | Come si compone |
| --- | --- |
| **Nome** | si parte dal nome dello stile (o dell'arma), poi si applicano uno dopo l'altro i modelli dei «livelli»: l'opzione *Sangue* di Gigantomachia e/o l'elemento, sostituendo `{nome}` col nome fin lì |
| **Descrizione** | quella dello stile se ha testo, altrimenti quella dell'arma; poi si **aggiungono** le descrizioni dei livelli (così una regola dell'arma, come un veleno o un tiro salvezza, non si perde) |
| **Tipo di danno** | l'ultimo tipo impostato da un livello: in pratica quello dell'elemento |
| **Icona** | vedi sotto |

Le tre opzioni speciali di Gigantomachia sostituiscono nome, icona e descrizione con i propri; con un elemento, il modello del nome e la descrizione dell'elemento seguono, e il tipo di danno è quello dell'elemento.

### 7.2 Icone dell'attacco

L'icona dell'attacco si compone **una volta per coppia** di immagini e si tiene come immagine dati webp (96×96 px, qualità 0,9): la card la porta con sé e non serve un file. Se una delle due immagini non si legge, resta quella dell'elemento. Si sceglie nella finestra di configurazione («Icona dell'attacco»):

<table><tr valign="top"><td align="center" valign="top" style="padding:4px 10px"><div style="padding:10px;background:#1b1612;border-radius:6px;display:inline-block"><span style="display:block;position:relative;width:76px;height:76px;border-radius:8px;background:radial-gradient(circle at 40% 35%,color-mix(in srgb,#6fc3e6 70%,#fff),#6fc3e6 55%,#1d4d63)"><span style="position:absolute;right:3px;bottom:3px;width:35px;height:35px;border-radius:6px;background:#5a4b3a;border:2.5px solid #f4ead2;box-sizing:border-box;box-shadow:0 0 6px rgba(0,0,0,.8)"></span></span></div><br/><b>badge</b><br/><sub>elemento a tutta icona, arma piccola in basso a destra (predefinito)</sub></td><td align="center" valign="top" style="padding:4px 10px"><div style="padding:10px;background:#1b1612;border-radius:6px;display:inline-block"><span style="display:block;position:relative;width:76px;height:76px;border-radius:8px;background:radial-gradient(circle at 40% 35%,color-mix(in srgb,#6fc3e6 70%,#fff),#6fc3e6 55%,#1d4d63)"><span style="position:absolute;left:18px;top:14px;width:40px;height:48px;border-radius:20px 20px 8px 8px;background:rgba(90,75,58,.65)"></span></span></div><br/><b>blend</b><br/><sub>arma sopra l'elemento in «hard light», più un secondo passaggio chiaro</sub></td><td align="center" valign="top" style="padding:4px 10px"><div style="padding:10px;background:#1b1612;border-radius:6px;display:inline-block"><span style="display:block;position:relative;width:76px;height:76px;border-radius:8px;background:radial-gradient(circle at 40% 35%,color-mix(in srgb,#6fc3e6 70%,#fff),#6fc3e6 55%,#1d4d63)"></span></div><br/><b>replace</b><br/><sub>solo l'icona dell'elemento</sub></td></tr></table>

| Modo | `id` | Come si disegna |
| --- | --- | --- |
| icona dell'elemento, con l'arma piccola nell'angolo | `badge` (predefinito) | l'elemento riempie l'immagine; l'arma è un quadrato arrotondato di 46% del lato, in basso a destra, con cornice `#f4ead2` e ombra |
| icona dell'arma fusa con quella dell'elemento | `blend` | l'elemento sta sotto; l'arma sopra in «hard light» (opacità 0,9) e un secondo passaggio chiaro (0,35) che alza gli elementi scuri (ghiaccio, acqua) |
| solo l'icona dell'elemento | `replace` | solo l'elemento |

Il vecchio nome `fuse` è ancora letto come `blend`.

Quando due «sapori» si incontrano (un'opzione di Gigantomachia e un elemento) l'icona ha una **grande** e fino a due **piccole**: la prima piccola in basso a destra, la seconda in basso a sinistra, ciascuna al 40% del lato. Per *Sangue* la grande è il sangue, l'arma sta a destra e l'elemento a sinistra. Con il modo `replace` resta solo la grande.

### 7.3 Icone delle righe del danno, per tipo

Il sistema disegna la stessa icona (una spada con i segni del colpo, nera) su ogni riga del danno. Sulla card dell'attore Genesis la riga del danno prende un'icona **per tipo di danno** (`DAMAGE_TYPE_ICONS`); la prima riga, quella dell'attacco, prende invece l'icona dell'elemento se ce n'è uno.

| Tipo (corrisponde a) | Icona | Come si ottiene |
| --- | --- | --- |
| Perforante, Morso (`/perforant|morso/i`) | zanne (`.../olditems/fangs.webp`) | immagine bianca su nero: il nero diventa trasparente e la forma si disegna in nero |
| Taglio, Tagliente, Tagliante (`/tagli/i`) | i soli segni del colpo | ricavata dall'icona generica del sistema (`ui/items/damage.webp`): se ne tolgono la spada e le forme vicine alla sua diagonale, i due segni si avvicinano fino a unirsi e il risultato si ritaglia a tutta icona |
| Sangue (righe di Gigantomachia) | la stessa goccia del veleno | `bloodDropIcon()` |

Veleno e Veleno Forte non hanno più una voce qui: seguono l'elenco dei tipi di danno del modulo (goccia e teschio), come le altre armi. Lo stesso vale per le armi in `PLAIN_ICON_WEAPONS` (Zanne velenose), che non usano nessuna icona propria di Alsa.

**Icona scelta a mano.** Gli elementi di Genesis, le opzioni di Gigantomachia e gli stili del Pugno hanno il campo «Icona del tipo di danno» (flag `alsa`: `damageIcon` e `damageIconColor`), con lo stesso selettore dei tipi di danno (`buildIconPicker` in `damage-types.js`: glifi Font Awesome, simili, colori a due toni, immagine). Per la prima riga vale la prima che c'è tra elemento, opzione e stile; senza nessuna, l'immagine dell'elemento. L'icona dello stile (senza elemento) vale anche per le altre righe dello stesso tipo di danno dell'arma (`styleType`); il Pugno parte con il pugno (`punch.webp`), che si cambia o si svuota nella finestra. Una classe Font Awesome si disegna nello slot `.cs-dt-chat`, un'immagine anche; nel chat la decorazione di `damage-types.js` non la sostituisce. Il colore vale solo per i glifi e per le zanne. Un tipo senza voce lascia l'icona generica. Il riconoscimento della card avviene in `preCreateChatMessage`: entro **8 secondi** dal tiro, il messaggio che contiene il nome dell'attacco e l'icona generica viene riscritto (solo il contenuto, `message.updateSource`). Le icone sostitutive sono immagini intere: un CSS toglie il margine sinistro di -5 px che il sistema dà alla sua.

### 7.4 Le righe del danno di Gigantomachia

Per le tre opzioni speciali la card riscrive le righe del danno a partire dal danno dell'arma sulla card (il totale, bonus compresi, `T`):

| Opzione | Riga 1 | Riga 2 |
| --- | --- | --- |
| Grumi | «Grumo 1», danno `T`, **dimezzato + 3** | «Grumo 2», danno `T`, dimezzato + 3 (stessa icona della riga 1) |
| Raggio | «Bersaglio principale», danno `T` | «Altri bersagli», `1d6+3`, tipo **Sangue**, icona della goccia |
| Spuntoni | «Spuntoni», danno `T`, **dimezzato** (bonus 0) | «Agilità fallita», `1d6`, tipo **Sangue**, icona della goccia |

Ogni riga ha il testo «*etichetta* *Danno arma* (*formula*)» (la parola è la stringa localizzata `DL.WeaponDamage` del sistema).

**Danno dimezzato.** Le righe «dimezzate» tirano il danno normale, dadi compresi. Quando si clicca una di quelle righe, il listener (in cattura, prima di quello del sistema) annota il clic; la card del danno che nasce subito dopo, entro **6 secondi**, riceve sotto l'intestazione un riquadro «Danno dimezzato corrisponde a: **N**», con N = metà del totale tirato (per difetto) più il bonus; se il bonus non è 0 si aggiunge «(metà per difetto + B)».

**Aspetto** (card di esempio con danno dell'arma `1d6+1`; il totale tirato nei riquadri «dimezzato» è un esempio)

<table><tr valign="top"><td valign="top" style="padding:4px 8px"><div style="width:250px;padding:8px;background:#e4dcc6;color:#2b2418;border:1px solid #8a8478;border-radius:6px;font:12px/1.3 sans-serif"><div style="display:flex;align-items:center;gap:8px;margin-bottom:4px"><span style="width:28px;height:28px;border-radius:5px;background:#a3202a"></span><b style="font-size:14px">Grumi di Sangue</b></div><div style="display:flex;align-items:center;gap:8px;min-height:27px;padding:2px 8px;border:1px solid #666;border-radius:3px;background:#d4cdbb;margin-top:4px"><span style="flex:none;width:18px;height:18px;border-radius:3px;background:#222"></span><span style="flex:1">Grumo 1 Danno arma (1d6+1)</span><span style="opacity:.7;font-size:11px">Contundente</span></div><div style="display:flex;align-items:center;gap:8px;min-height:27px;padding:2px 8px;border:1px solid #666;border-radius:3px;background:#d4cdbb;margin-top:4px"><span style="flex:none;width:18px;height:18px;border-radius:3px;background:#222"></span><span style="flex:1">Grumo 2 Danno arma (1d6+1)</span><span style="opacity:.7;font-size:11px">Contundente</span></div><div style="margin:6px 0 2px;padding:5px 8px;background:#bbb;border:1px solid #666;border-radius:3px;font-size:12px">Danno dimezzato corrisponde a: <b>4</b> (metà per difetto + 3)</div></div></td><td valign="top" style="padding:4px 8px"><div style="width:250px;padding:8px;background:#e4dcc6;color:#2b2418;border:1px solid #8a8478;border-radius:6px;font:12px/1.3 sans-serif"><div style="display:flex;align-items:center;gap:8px;margin-bottom:4px"><span style="width:28px;height:28px;border-radius:5px;background:#a3202a"></span><b style="font-size:14px">Raggio di Sangue</b></div><div style="display:flex;align-items:center;gap:8px;min-height:27px;padding:2px 8px;border:1px solid #666;border-radius:3px;background:#d4cdbb;margin-top:4px"><span style="flex:none;width:18px;height:18px;border-radius:3px;background:#222"></span><span style="flex:1">Bersaglio principale Danno arma (1d6+1)</span><span style="opacity:.7;font-size:11px"></span></div><div style="display:flex;align-items:center;gap:8px;min-height:27px;padding:2px 8px;border:1px solid #666;border-radius:3px;background:#d4cdbb;margin-top:4px"><span style="flex:none;width:18px;height:18px;border-radius:3px;background:#a3202a"></span><span style="flex:1">Altri bersagli Danno arma (1d6+3)</span><span style="opacity:.7;font-size:11px">Sangue</span></div></div></td><td valign="top" style="padding:4px 8px"><div style="width:250px;padding:8px;background:#e4dcc6;color:#2b2418;border:1px solid #8a8478;border-radius:6px;font:12px/1.3 sans-serif"><div style="display:flex;align-items:center;gap:8px;margin-bottom:4px"><span style="width:28px;height:28px;border-radius:5px;background:#a3202a"></span><b style="font-size:14px">Spuntoni di Sangue</b></div><div style="display:flex;align-items:center;gap:8px;min-height:27px;padding:2px 8px;border:1px solid #666;border-radius:3px;background:#d4cdbb;margin-top:4px"><span style="flex:none;width:18px;height:18px;border-radius:3px;background:#222"></span><span style="flex:1">Spuntoni Danno arma (1d6+1)</span><span style="opacity:.7;font-size:11px"></span></div><div style="display:flex;align-items:center;gap:8px;min-height:27px;padding:2px 8px;border:1px solid #666;border-radius:3px;background:#d4cdbb;margin-top:4px"><span style="flex:none;width:18px;height:18px;border-radius:3px;background:#a3202a"></span><span style="flex:1">Agilità fallita Danno arma (1d6)</span><span style="opacity:.7;font-size:11px">Sangue</span></div><div style="margin:6px 0 2px;padding:5px 8px;background:#bbb;border:1px solid #666;border-radius:3px;font-size:12px">Danno dimezzato corrisponde a: <b>2</b></div></div></td></tr></table>

---

## 8. La finestra di configurazione

Si apre dal **pulsante a bacchetta** (`fa-wand-sparkles`, senza testo, con suggerimento «Modalità Genesis, Gigantomachia e stili del Pugno») nella barra del titolo della scheda dell'attore Genesis, solo a chi la possiede. Non è tra le impostazioni del modulo. È un'`ApplicationV2` (`AlsaConfigApp`, id `sotdl-genesis-config`), ridimensionabile, 660×720 px.

**Aspetto**

<div style="width:560px;max-width:100%;border:1px solid rgba(128,128,128,.45);border-radius:6px;overflow:hidden;background:#15121f;color:#ddd;font:13px/1.3 sans-serif"><div style="padding:7px 10px;border-bottom:1px solid rgba(128,128,128,.45);font-weight:600">Modalità Genesis, Gigantomachia e stili del Pugno</div><div style="padding:10px 12px 0"><div style="grid-column:1/-1;display:flex;flex-direction:column;gap:2px;font-size:12px"><span style="opacity:.85">Personaggio</span><span style="padding:3px 6px;border:1px solid rgba(128,128,128,.45);border-radius:3px;background:rgba(0,0,0,.25)">Alsa Dominic Windsong</span></div><div style="display:flex;gap:4px;border-bottom:1px solid rgba(255,255,255,.2);margin-top:8px"><span style="padding:6px 14px;border-radius:4px 4px 0 0;opacity:1;font-weight:700;background:rgba(255,255,255,.12);">Elementi Genesis</span><span style="padding:6px 14px;border-radius:4px 4px 0 0;opacity:0.7;">Gigantomachia</span><span style="padding:6px 14px;border-radius:4px 4px 0 0;opacity:0.7;">Stili del Pugno</span></div></div><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px 12px;padding:10px 12px;border-bottom:1px solid rgba(255,255,255,.15)"><div style="display:flex;flex-direction:column;gap:2px;font-size:12px"><span style="opacity:.85">Effetto che attiva Genesis</span><span style="padding:3px 6px;border:1px solid rgba(128,128,128,.45);border-radius:3px;background:rgba(0,0,0,.25)">Genesis</span></div><div style="display:flex;flex-direction:column;gap:2px;font-size:12px"><span style="opacity:.85">Icona dell'attacco</span><span style="padding:3px 6px;border:1px solid rgba(128,128,128,.45);border-radius:3px;background:rgba(0,0,0,.25)">Icona dell'elemento, con l'arma piccola nell'angolo</span></div><div style="display:flex;flex-direction:column;gap:2px;font-size:12px"><span style="opacity:.85">Mossa unione che dà i colpi di fuoco</span><span style="padding:3px 6px;border:1px solid rgba(128,128,128,.45);border-radius:3px;background:rgba(0,0,0,.25)">Danza della Caccia</span></div><div style="display:flex;flex-direction:column;gap:2px;font-size:12px"><span style="opacity:.85">Colpi di fuoco che dà</span><span style="padding:3px 6px;border:1px solid rgba(128,128,128,.45);border-radius:3px;background:rgba(0,0,0,.25)">2</span></div><div style="display:flex;flex-direction:column;gap:2px;font-size:12px"><span style="opacity:.85">Colpi di fuoco rimasti ora (0: spento)</span><span style="padding:3px 6px;border:1px solid rgba(128,128,128,.45);border-radius:3px;background:rgba(0,0,0,.25)">0</span></div></div><div style="padding:2px 12px 10px"><div style="display:flex;gap:10px;padding:8px 10px 8px 8px;border:1px solid rgba(255,255,255,.15);border-left:5px solid #e8572a;border-radius:4px;background:rgba(0,0,0,.2);margin-top:8px"><div style="display:flex;flex-direction:column;align-items:center;gap:4px"><span style="display:block;width:64px;height:64px;border:1px solid rgba(255,255,255,.3);border-radius:6px;background:rgba(0,0,0,.3);position:relative"><span style="position:absolute;inset:14px;border-radius:6px;background:#e8572a;opacity:.85"></span></span><span style="width:64px;height:22px;border:1px solid rgba(128,128,128,.45);border-radius:3px;font-size:11px;text-align:center;line-height:22px;box-sizing:border-box">&#8634;</span></div><div style="flex:1;min-width:0;display:grid;grid-template-columns:1fr 1fr;gap:6px 10px"><div style="display:flex;flex-direction:column;gap:2px;font-size:12px"><span style="opacity:.85">Nome dell'elemento</span><span style="padding:3px 6px;border:1px solid rgba(128,128,128,.45);border-radius:3px;background:rgba(0,0,0,.25)">Fuoco</span></div><div style="display:flex;flex-direction:column;gap:2px;font-size:12px"><span style="opacity:.85">Nome dell'attacco</span><span style="padding:3px 6px;border:1px solid rgba(128,128,128,.45);border-radius:3px;background:rgba(0,0,0,.25)">{nome} di Fuoco</span></div><div style="display:flex;flex-direction:column;gap:2px;font-size:12px"><span style="opacity:.85">Elemento (tipo di danno)</span><span style="padding:3px 6px;border:1px solid rgba(128,128,128,.45);border-radius:3px;background:rgba(0,0,0,.25)">Fuoco</span></div><div style="grid-column:1/-1;display:flex;flex-direction:column;gap:2px;font-size:12px"><span style="opacity:.85">Descrizione</span><span style="padding:3px 6px;border:1px solid rgba(128,128,128,.45);border-radius:3px;background:rgba(0,0,0,.25)">Il colpo avvampa di fuoco elementale.</span></div></div></div><div style="display:flex;gap:10px;padding:8px 10px 8px 8px;border:1px solid rgba(255,255,255,.15);border-left:5px solid #6fc3e6;border-radius:4px;background:rgba(0,0,0,.2);margin-top:8px"><div style="display:flex;flex-direction:column;align-items:center;gap:4px"><span style="display:block;width:64px;height:64px;border:1px solid rgba(255,255,255,.3);border-radius:6px;background:rgba(0,0,0,.3);position:relative"><span style="position:absolute;inset:14px;border-radius:6px;background:#6fc3e6;opacity:.85"></span></span><span style="width:64px;height:22px;border:1px solid rgba(128,128,128,.45);border-radius:3px;font-size:11px;text-align:center;line-height:22px;box-sizing:border-box">&#8634;</span></div><div style="flex:1;min-width:0;display:grid;grid-template-columns:1fr 1fr;gap:6px 10px"><div style="display:flex;flex-direction:column;gap:2px;font-size:12px"><span style="opacity:.85">Nome dell'elemento</span><span style="padding:3px 6px;border:1px solid rgba(128,128,128,.45);border-radius:3px;background:rgba(0,0,0,.25)">Ghiaccio</span></div><div style="display:flex;flex-direction:column;gap:2px;font-size:12px"><span style="opacity:.85">Nome dell'attacco</span><span style="padding:3px 6px;border:1px solid rgba(128,128,128,.45);border-radius:3px;background:rgba(0,0,0,.25)">{nome} di Ghiaccio</span></div><div style="display:flex;flex-direction:column;gap:2px;font-size:12px"><span style="opacity:.85">Elemento (tipo di danno)</span><span style="padding:3px 6px;border:1px solid rgba(128,128,128,.45);border-radius:3px;background:rgba(0,0,0,.25)">Ghiaccio</span></div><div style="grid-column:1/-1;display:flex;flex-direction:column;gap:2px;font-size:12px"><span style="opacity:.85">Descrizione</span><span style="padding:3px 6px;border:1px solid rgba(128,128,128,.45);border-radius:3px;background:rgba(0,0,0,.25)">Il colpo porta con sé un gelo tagliente.</span></div></div></div></div><div style="display:flex;align-items:center;gap:8px;padding:10px 12px;border-top:1px solid rgba(255,255,255,.15)"><span style="padding:4px 12px;border:1px solid rgba(128,128,128,.45);border-radius:4px;background:rgba(255,255,255,.08);">&#8634; Ripristina predefiniti</span><span style="flex:1"></span><span style="padding:4px 12px;border:1px solid rgba(128,128,128,.45);border-radius:4px;background:rgba(255,255,255,.08);">Annulla</span><span style="padding:4px 12px;border:1px solid rgba(128,128,128,.45);border-radius:4px;background:rgba(255,255,255,.08);font-weight:700;">&#10003; Salva</span></div></div>

In alto il menu *Personaggio* (solo il GM lo cambia) e tre schede. Ogni elemento, opzione o stile è una scheda con a sinistra l'icona (clic: selettore file di Foundry; il tondino con la freccia la riporta alla predefinita) e a destra i campi.

| Scheda | Campi in cima (`name`) | Ogni scheda ha |
| --- | --- | --- |
| Elementi Genesis | `effectName` (effetto che attiva Genesis), `iconMode` (icona dell'attacco), `zeroMove`, `zeroStrikes` (≥ 1), `zeroLeft` (≥ 0) | nome dell'elemento (`label`), nome dell'attacco (`name`, segnaposto `{nome}`), tipo di danno (`damageType`), descrizione (`description`, 3 righe), icona |
| Gigantomachia | `gigantoEffect` | nome nel popup (`label`), nome dell'attacco (`name`), descrizione (4 righe), icona |
| Stili del Pugno | `styleWeapon`, `styleBlock`, `styleCatWeapon`, `styleCatEffect`, `styleHybridWeapon`, `styleHybridEffect` | nome nel popup (`label`), nome dell'attacco (`name`, segnaposto «nome dell'arma»), descrizione (2 righe, segnaposto «vuota: quella dell'arma»), icona (vuota: quella dell'arma, che nella finestra si mostra con il pugno) |

**Salvataggio.**

1. Il GM scrive la scelta del personaggio in `genesisActorId` (gli altri no). Il personaggio usato è quello scelto, altrimenti l'attuale; se non c'è nessuno compare l'avviso «Nessun personaggio scelto per la modalità Genesis.».
2. La configurazione è raccolta in un oggetto e scritta nel flag **`alsa`** dell'attore (prima `unsetFlag`, poi `setFlag`, così una scheda tornata ai predefiniti non conserva le chiavi di prima). Per le schede si tengono **solo i campi diversi dai predefiniti**; un «nome nel popup» (o «nome dell'elemento») vuoto torna al predefinito, mentre un «nome dell'attacco» vuoto resta vuoto e vale il nome dell'arma.
3. Valori di ripiego se un campo è vuoto: `gigantoEffect` «Gigantomachia», `effectName` «Genesis», `zeroMove` «Danza della Caccia», `zeroStrikes` 2, `styleWeapon` «Pugno», `styleCatWeapon` «Artigli (Gatto)», `styleCatEffect` «Forma Gatto», `styleHybridWeapon` «Artigli (Ibrido)», `styleHybridEffect` «Forma Ibrida». `styleBlock` può restare **vuoto** (nessun effetto blocca gli stili umani).
4. I colpi di fuoco rimasti vanno nel flag `zeroFire` (tra 0 e `zeroStrikes`), a parte dalla configurazione.
5. Compare «Modalità Genesis, Gigantomachia e stili del Pugno salvati.» e la finestra si chiude.

**Ripristina predefiniti** chiede conferma («Elementi e stili tornano ai valori predefiniti (nomi, icone, descrizioni) e i campi in alto a quelli di partenza») ed elimina il flag `alsa`; il GM azzera anche `genesisConfig`.

---

## 9. Lista armi della scheda

Sulla scheda dell'attore Genesis la lista delle armi (scheda *Combattimento*) mostra **solo l'attacco a mani nude della forma attuale**: il Pugno in forma umana, gli Artigli (Gatto) in forma Gatto, gli Artigli (Ibrido) in forma Ibrida. Gli altri due sono **nascosti, non rimossi** (gli oggetti restano sull'attore). Le altre armi si vedono sempre.

**Aspetto**

<table><tr valign="top"><td valign="top" style="padding:4px 8px"><div style="width:230px;border:1px solid rgba(128,128,128,.45);border-radius:4px;overflow:hidden;font:13px/1.3 sans-serif"><div style="display:flex;justify-content:space-between;padding:5px 8px;background:rgba(128,128,128,.2)"><b>Armi</b><span><span style="margin-right:8px;color:#ffd25e;font-size:12px">occhio barrato</span>+</span></div><div style="padding:4px 8px;border-top:1px solid rgba(128,128,128,.45);">Pugno</div><div style="padding:4px 8px;border-top:1px solid rgba(128,128,128,.45);">Spada corta</div><div style="padding:4px 8px;border-top:1px solid rgba(128,128,128,.45);opacity:.35;text-decoration:line-through">Artigli (Gatto)</div><div style="padding:4px 8px;border-top:1px solid rgba(128,128,128,.45);opacity:.35;text-decoration:line-through">Artigli (Ibrido)</div></div><sub>filtro acceso, forma umana: l'altro è nascosto</sub></td><td valign="top" style="padding:4px 8px"><div style="width:230px;border:1px solid rgba(128,128,128,.45);border-radius:4px;overflow:hidden;font:13px/1.3 sans-serif"><div style="display:flex;justify-content:space-between;padding:5px 8px;background:rgba(128,128,128,.2)"><b>Armi</b><span><span style="margin-right:8px;color:#ffd25e;font-size:12px">occhio barrato</span>+</span></div><div style="padding:4px 8px;border-top:1px solid rgba(128,128,128,.45);opacity:.35;text-decoration:line-through">Pugno</div><div style="padding:4px 8px;border-top:1px solid rgba(128,128,128,.45);">Spada corta</div><div style="padding:4px 8px;border-top:1px solid rgba(128,128,128,.45);">Artigli (Gatto)</div><div style="padding:4px 8px;border-top:1px solid rgba(128,128,128,.45);opacity:.35;text-decoration:line-through">Artigli (Ibrido)</div></div><sub>filtro acceso, Forma Gatto</sub></td><td valign="top" style="padding:4px 8px"><div style="width:230px;border:1px solid rgba(128,128,128,.45);border-radius:4px;overflow:hidden;font:13px/1.3 sans-serif"><div style="display:flex;justify-content:space-between;padding:5px 8px;background:rgba(128,128,128,.2)"><b>Armi</b><span><span style="margin-right:8px;opacity:.55;font-size:12px">occhio</span>+</span></div><div style="padding:4px 8px;border-top:1px solid rgba(128,128,128,.45);">Pugno</div><div style="padding:4px 8px;border-top:1px solid rgba(128,128,128,.45);">Spada corta</div><div style="padding:4px 8px;border-top:1px solid rgba(128,128,128,.45);">Artigli (Gatto)</div><div style="padding:4px 8px;border-top:1px solid rgba(128,128,128,.45);">Artigli (Ibrido)</div></div><sub>filtro spento: si vedono tutte</sub></td></tr></table>

Un piccolo pulsante a occhio compare nell'intestazione della lista, prima del «+» (solo ai proprietari): acceso (occhio barrato, giallo `#ffd25e`) filtra; spento (occhio, opacità 0,55) mostra tutte. Il suggerimento dice cosa fa il clic: «Mostra solo l'attacco a mani nude della forma attuale (clic: mostra tutti)» e «Mostra tutti gli attacchi a mani nude (clic: solo quello della forma attuale)». La scelta è nel flag `alsaFormWeapons` (acceso se il flag non è `false`). Il filtro agisce per chiunque guardi la scheda; i nomi delle tre armi sono quelli configurati per gli stili (`styleWeapon`, `styleCatWeapon`, `styleHybridWeapon`) e la forma attuale è quella che `styleProfile()` riconosce.

---

## 10. Dati salvati

**Flag sull'attore Genesis** (ambito `clustersomnia`)

| Flag | Tipo | Che cosa tiene |
| --- | --- | --- |
| `alsa` | oggetto | la configurazione della finestra (vedi sotto) |
| `zeroFire` | numero | colpi di fuoco rimasti (0 = spento) |
| `genesisLast` | `id` o `null` | ultimo elemento scelto |
| `gigantoLast` | `id` o `null` | ultima opzione di Gigantomachia scelta |
| `attackStyleLast`, `attackStyleLastCat`, `attackStyleLastHybrid` | `id` o `null` | ultimo stile scelto, uno per forma |
| `alsaFormWeapons` | booleano | filtro della lista armi (`false` = spento; altrimenti acceso) |

**Il flag `alsa`**

| Chiave | Contenuto |
| --- | --- |
| `elements`, `styles`, `gigantomachia` | `{ <id>: { …solo i campi cambiati… } }`: `label`, `name`, `damageType` (solo elementi), `description`, `icon` |
| `effectName`, `gigantoEffect` | nomi (inizio) degli effetti che attivano le modalità |
| `iconMode` | `badge`, `blend` o `replace` |
| `zeroMove`, `zeroStrikes` | la mossa unione e il numero di colpi di fuoco che dà |
| `styleWeapon`, `styleBlock`, `styleCatWeapon`, `styleCatEffect`, `styleHybridWeapon`, `styleHybridEffect` | nomi delle armi e degli effetti per gli stili |

**Impostazioni di mondo** (tutte `config: false`, quindi non compaiono tra le impostazioni)

| Impostazione | Tipo | Predefinito | Stato |
| --- | --- | --- | --- |
| `genesisActorId` | stringa | «» | **in uso**: la scelta del personaggio (solo il GM la scrive) |
| `genesisConfig` | oggetto | `{}` | *legacy*: `elements` / `styles` salvati da una versione precedente |
| `genesisEffectName` | stringa | «Genesis» | *legacy* |
| `genesisIconMode` | stringa | «badge» | *legacy* |
| `attackStyleWeapon` | stringa | «Pugno» | *legacy* |
| `attackStyleCatWeapon` | stringa | «Artigli (Gatto)» | *legacy* |
| `attackStyleCatEffect` | stringa | «Forma Gatto» | *legacy* |
| `attackStyleBlockEffects` | stringa | «Forma Gatto, Forma Ibrida» | *legacy* |

I valori *legacy* sono ancora letti finché il flag non li sostituisce: per i campi semplici (`alsaSetting(chiave)`) vale il flag `alsa` se la chiave esiste, altrimenti la vecchia impostazione di mondo (se non vuota), altrimenti il valore di ripiego; per elementi, stili (e opzioni) vale il flag, altrimenti `genesisConfig`. Le chiavi nate dopo (`styleHybridWeapon`, `styleHybridEffect`, `gigantoEffect`, `zeroMove`, `zeroStrikes`) non hanno una vecchia impostazione. «Ripristina predefiniti» (GM) azzera anche `genesisConfig`.

Anche la console GM ha le sue impostazioni (`gmConsoleUsers`, `gmConsoleSeeded`): vedi [gm-console.md](gm-console.md).

I testi dell'interfaccia di questa parte (popup, finestra, card) sono scritti **direttamente in italiano nel codice**: solo la console GM usa le chiavi di traduzione (`CLUSTERSOMNIA.GmConsole.*` in `lang/it.json` e `lang/en.json`).

---

## 11. Come si estende

- **Nuovo stile del Pugno.** Una voce in `STYLE_DEFAULTS` (`id`, `label`, `name`, `icon`, `description`) e il suo `id` negli ordini di `PROFILE_ORDER` (`human`, `cat`, `hybrid`) dove deve comparire. Se in una forma deve tenere nome e icona dell'arma, una riga in `PROFILE_PLAIN`. La griglia del popup ha 4 colonne e va a capo.
- **Nuovo elemento di Genesis.** Una voce in `GENESIS_DEFAULTS` (`id`, `label`, `color`, `icon`, `name`, `damageType`, `description`). La griglia ha **6 colonne** in `styles/roll-dialog.css` (`.cs-genesis-grid`): con più di sei elementi va ritoccata.
- **Nuova opzione di Gigantomachia.** Una voce in `GIGANTO_DEFAULTS`. Se è «solo racconto» ha `plain: true` come *Sangue*. Se cambia le statistiche serve anche la sua riga in `gigantoLines()` (`alsa.js`, per `id`) e, se tocca la difesa, in `gigantoView()`.
- **Icona per un tipo di danno.** Una voce in `DAMAGE_TYPE_ICONS` (`match`, e `icon` con `cutout: true` per le immagini bianche su nero, oppure `drawn` / `derived` per una funzione).
- **Un nuovo modo per l'icona.** Una voce in `ICON_MODES` e il suo disegno in `composeIcon()`.
- Dopo aver cambiato il CSS, ricarica il mondo (F5).

---

## 12. Console GM

`gm(...)` nella console del browser di un giocatore abilitato esegue il codice nel client del GM attivo, con i suoi permessi, e restituisce il risultato. Nata per chi mantiene queste patch (il giocatore «Alsa» è abilitato al primo avvio del mondo). Guida completa: [gm-console.md](gm-console.md).

---

## 13. Dove tocca il codice

| Cosa | Dove |
| --- | --- |
| dati, predefiniti, elementi, opzioni, stili, profili, effetti che attivano, Zero, icone composte, icone dei tipi di danno | `scripts/alsa-data.js` |
| impostazioni registrate, avvolgimento di `rollWeaponAttack` / `rollItemAttack`, vista dell'attacco (`flavorView`, `gigantoView`), righe del popup, righe del danno e «danno dimezzato» | `scripts/alsa.js` |
| finestra di configurazione | `scripts/alsa-config-app.js`, `templates/alsa-config.hbs` |
| lista armi per forma | `scripts/alsa-weapons.js`, stile `.cs-form-toggle` in `styles/tracker.css` |
| le righe per ogni mano di una coppia di armi (`mountAlsaRows` con `slot`, `alsaKey`, `setAlsaSlot`, `alsaFlavor` con nome, tipo di danno, descrizione e icona) | `scripts/alsa.js`, usate da `scripts/pair-roll.js` e `scripts/pair-card.js` |
| righe e tessere del popup, finestra di configurazione | `styles/roll-dialog.css` (`.cs-genesis*`, `.cs-el`, `.sotdl-genesis-config*`) |
| riquadro «Danno dimezzato», icone del danno sulla card | `styles/tracker.css` (`.cs-half`, `.roll-damage .header > img`) |
| armare i colpi di fuoco | `armZeroFire` chiamata da `OPERATIONS.use` in `scripts/union-meter.js` |
| console GM | `scripts/gm-console.js`, chiavi `CLUSTERSOMNIA.GmConsole.*` in `lang/*.json` |
| caricamento | `scripts/module.js` (`alsa.js`, `alsa-weapons.js`, `gm-console.js`) |

Hook usati: `init` (impostazioni), `ready` (avvolgimento dei metodi), `getActorSheetHeaderButtons` e `renderActorSheet` (pulsante a bacchetta e suggerimento, lista armi), `renderDialog` / `closeDialog` (righe del popup), `preCreateChatMessage` (icone del danno, righe di Gigantomachia, «danno dimezzato»), più un listener di clic in cattura sul documento per le righe dimezzate.
