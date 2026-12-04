# Regole e schede: i ritocchi al sistema Demon Lord

Piccole correzioni e aggiunte alle regole e alle schede del sistema `demonlord` (Shadow of the Demon Lord): danno dell'arma per taglia, protezione contro gli effetti di salute duplicati, magie preparate, gruppi comprimibili, schede degli effetti per fonte, pulsanti nel dialogo di tiro, puntini della specializzazione, ritocchi a chat e scheda, traduzioni. Indice di tutta la documentazione: [../README.md](../README.md).

Tutti questi pezzi si agganciano al sistema da fuori: o con un hook sul rendering di una scheda (la scheda viene ridisegnata dopo ogni modifica, quindi ogni hook controlla di non aver già aggiunto il suo pezzo), o avvolgendo un metodo del sistema all'evento `ready`. Se il sistema cambia nome a un metodo avvolto, il modulo scrive un avviso in console e quel pezzo resta spento: il resto continua a funzionare.

I disegni di questa guida sono HTML inline ricostruito sui valori del CSS vero (`styles/tracker.css`, `styles/roll-dialog.css`): sono fermi, e i colori sono quelli delle schede scure del sistema e del dialogo su pergamena.

## Indice

1. [Danno dell'arma per taglia](#1-danno-dellarma-per-taglia)
2. [Protezione degli effetti di salute](#2-protezione-degli-effetti-di-salute)
3. [Magie preparate](#3-magie-preparate)
4. [Gruppi comprimibili](#4-gruppi-comprimibili)
5. [Schede degli effetti per fonte](#5-schede-degli-effetti-per-fonte)
6. [Pulsanti nel dialogo di tiro](#6-pulsanti-nel-dialogo-di-tiro)
7. [Puntini della specializzazione](#7-puntini-della-specializzazione)
8. [Ritocchi a chat e scheda](#8-ritocchi-a-chat-e-scheda)
9. [Traduzioni](#9-traduzioni)
10. [Dove tocca il codice](#10-dove-tocca-il-codice)

---

## 1. Danno dell'arma per taglia

Un'arma può avere un danno diverso secondo la **taglia** di chi la usa, e può seguire la regola del gioco per la taglia. Quando l'arma viene usata, conta la taglia dell'attaccante **in quel momento** (`actor.system.characteristics.size`, già calcolata con gli effetti: una forma che cambia la taglia conta).

### Come si usa

Sulla scheda dell'arma (la scheda V2 del sistema, solo per le armi) c'è una sezione **Danno per taglia**, subito sotto il **Danno**:

- l'interruttore **Segui la regola della taglia** accende la regola per quest'arma (gira anche da tastiera, Invio o Spazio). Il suo suggerimento mostra che danno darebbe la regola alle taglie 2, 3 e 4 con il danno di base dell'arma;
- **Aggiungi una taglia** aggiunge una riga: la prima taglia non ancora usata, col danno di base dell'arma;
- ogni riga ha un menu della taglia, un campo per il danno (`xdY+z`) e il cestino. Ogni modifica salva l'intera tabella, poi la scheda si ridisegna da quello che è salvato.

Una riga vale solo con una taglia leggibile e un danno non vuoto; le altre vengono ignorate. Chi non può modificare l'oggetto vede i campi spenti, e un trattino se la tabella è vuota.

**Aspetto**

<div style="width:460px;max-width:100%;border:1px solid rgba(128,128,128,.45);border-radius:6px;overflow:hidden;background:#2b2029;color:#e8ded0;font:13px/1.3 sans-serif;"><div style="padding:10px 12px"><div style="display:flex;gap:10px;align-items:center"><b style="width:96px">Azione</b><div style="flex:1"><div style="display:flex;align-items:center;gap:8px;height:26px;padding:0 8px;border:1px solid rgba(128,128,128,.45);border-radius:4px;background:rgba(0,0,0,.25)"><span>Danno</span><span style="width:1px;height:14px;background:rgba(128,128,128,.45)"></span><span style="flex:1;padding:1px 6px;border:1px solid rgba(128,128,128,.45);border-radius:3px;background:rgba(0,0,0,.35)">1d6+1</span></div></div></div><div style="display:flex;gap:10px;align-items:flex-start;margin-top:8px"><b style="width:96px;line-height:22px">Danno per taglia</b><div style="flex:1;display:flex;flex-direction:column;gap:4px"><div style="display:flex;align-items:center;gap:8px;height:26px;padding:0 8px;border:1px solid rgba(128,128,128,.45);border-radius:4px;background:rgba(0,0,0,.25)"><span style="flex:1;text-align:center">Segui la regola della taglia</span><span style="width:1px;height:14px;background:rgba(128,128,128,.45)"></span><span style="position:relative;display:inline-block;width:22px;height:12px;border-radius:9999px;background:#ffd25e"><span style="position:absolute;top:2px;right:2px;width:8px;height:8px;border-radius:50%;background:#2b2029"></span></span></div><div style="display:flex;align-items:center;gap:8px;height:26px;padding:0 8px;border:1px solid rgba(128,128,128,.45);border-radius:4px;background:rgba(0,0,0,.25)"><span>Taglia</span><span style="width:1px;height:14px;background:rgba(128,128,128,.45)"></span><span style="min-width:4.5em;padding:1px 6px;border:1px solid rgba(128,128,128,.45);border-radius:3px;background:rgba(0,0,0,.35)">1/2 &#9662;</span><span style="width:1px;height:14px;background:rgba(128,128,128,.45)"></span><span style="flex:1;padding:1px 6px;border:1px solid rgba(128,128,128,.45);border-radius:3px;background:rgba(0,0,0,.35)">1d3</span><span style="width:1px;height:14px;background:rgba(128,128,128,.45)"></span><span style="opacity:.7">&#128465;</span></div><div style="display:flex;align-items:center;gap:8px;height:26px;padding:0 8px;border:1px solid rgba(128,128,128,.45);border-radius:4px;background:rgba(0,0,0,.25)"><span>Taglia</span><span style="width:1px;height:14px;background:rgba(128,128,128,.45)"></span><span style="min-width:4.5em;padding:1px 6px;border:1px solid rgba(128,128,128,.45);border-radius:3px;background:rgba(0,0,0,.35)">3 &#9662;</span><span style="width:1px;height:14px;background:rgba(128,128,128,.45)"></span><span style="flex:1;padding:1px 6px;border:1px solid rgba(128,128,128,.45);border-radius:3px;background:rgba(0,0,0,.35)">2d6+1</span><span style="width:1px;height:14px;background:rgba(128,128,128,.45)"></span><span style="opacity:.7">&#128465;</span></div><div style="display:flex;align-items:center;gap:8px;height:26px;padding:0 8px;border:1px solid rgba(128,128,128,.45);border-radius:4px;background:rgba(0,0,0,.25);opacity:.85"><span style="flex:1;text-align:center">Aggiungi una taglia</span><span style="width:1px;height:14px;background:rgba(128,128,128,.45)"></span><span style="font-size:15px">+</span></div></div></div></div></div>

### Quale danno vale

L'ordine è questo, e il primo che risponde vince:

| Passo | Condizione | Danno usato |
| --- | --- | --- |
| 1 | la tabella ha una riga con **esattamente** la taglia dell'attaccante | quella riga |
| 2 | la tabella ha righe con taglia **più piccola** | la riga con la taglia più grande tra quelle sotto |
| 3 | nessuna riga (a quella taglia o sotto) e l'interruttore è acceso | il danno della regola (sotto) |
| 4 | altrimenti | niente: resta il danno base dell'arma |

Le taglie sono `1/4`, `1/2`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `8`, `9`, `10`; nel confronto contano anche le frazioni.

### La regola della taglia

**+1d6 per ogni punto di Taglia oltre 1**, con la parte intera della taglia (`2.5` conta come 2); a Taglia 1 o meno la regola non cambia niente. I bonus fissi restano. Un'arma sotto 1d6 sale a 1d6 a Taglia 2 e poi guadagna 1d6 per punto, quindi fa in tutto (Taglia − 1)d6.

"Sotto 1d6" è deciso in modo semplice: un solo dado da d2 a d5 (anche scritto `d3`), oppure un danno senza dadi (un `1` secco). Il dado viene tolto, il bonus fisso resta. Un danno fatto di soli d6 si fonde; qualunque altro danno riceve i d6 in coda.

| Danno di base | Taglia 2 | Taglia 3 | Taglia 4 | Note |
| --- | --- | --- | --- | --- |
| `1d6` | `2d6` | `3d6` | `4d6` | d6 puri: si fondono |
| `1d3` | `1d6` | `2d6` | `3d6` | sotto 1d6: il dado diventa 1d6 a Taglia 2 |
| `1` | `1d6` | `2d6` | `3d6` | nessun dado: come sopra |
| `1d3+1` | `1d6+1` | `2d6+1` | `3d6+1` | il bonus fisso resta |
| `2d6+1` | `3d6+1` | `4d6+1` | `5d6+1` | i d6 si fondono, il bonus resta |
| `1d8` | `1d8+1d6` | `1d8+2d6` | `1d8+3d6` | non è d6 puro: i d6 vanno in coda |

### Come viene applicato

Il modulo avvolge `rollItemAttack` dell'attore (all'evento `ready`) e lo fa solo per le **armi**: scambia `item.system.action.damage` con il danno scelto per la durata dell'attacco, e lo rimette a posto alla fine (anche in caso di errore). Non salva niente sull'oggetto: la card di chat nasce da quel valore mentre il tiro parte. Se l'attaccante non ha un danno per la sua taglia, l'attacco passa intatto.

La lista delle armi sulla scheda dell'attore mostra sempre il danno **base**: il danno per taglia compare nel tiro e nella card, non nella lista.

### Dati

| Dato | Dove | Forma |
| --- | --- | --- |
| tabella | flag dell'oggetto `clustersomnia.damageBySize` | `[{ size: "1/4", damage: "1" }, …]` |
| regola | flag dell'oggetto `clustersomnia.sizeRule` | booleano |

Le stringhe della sezione sono in `lang/*.json`, sotto `CLUSTERSOMNIA.WeaponSize.*` (vedi [Traduzioni](#9-traduzioni)).

---

### Tipo di danno scelto da una lista

Nelle armi e nelle magie il campo **tipo di danno** (quello del danno principale e quelli dei danni extra) è un selettore con l'icona di ogni tipo, non più testo libero. Sull'arma resta scritto solo il **nome** del tipo (`system.action.damagetype`): il campo di testo del sistema è ancora lì, nascosto, e il selettore ci scrive dentro e lancia `change`, quindi chat, card e armi vecchie non cambiano. Un nome che non è in lista si vede com'è, con un'icona generica.

La lista è l'impostazione del mondo `damageTypes` `[{ name, icon }]`, modificata dal GM nelle impostazioni del modulo (**Tipi di danno**, `DamageTypesApp`): aggiungere, rinominare, eliminare, ripristinare i predefiniti. L'icona è una classe Font Awesome (`fa-solid fa-hammer`, scelta da una griglia o scritta a mano) oppure il percorso di un'immagine (selettore file). **In chat** l'icona del tipo prende il posto dell'immagine fissa del danno nelle righe di danno (anche nelle card della coppia) e compare davanti al titolo della card del risultato ("Fuoco Tiro di danno: 10") e alle righe della card di danno della coppia. Si disegna al momento di mostrare il messaggio, senza scriverla nel messaggio: cambiare l'icona di un tipo cambia anche i messaggi vecchi. Rinominare un tipo non aggiorna le armi che lo usano. Codice: `scripts/damage-types.js`, `templates/damage-types.hbs`, stili in fondo a `styles/tracker.css`.

## 2. Protezione degli effetti di salute

Il sistema risponde a ogni cambio di salute con `handleHealthChange`, che aggiunge o toglie gli effetti **Ferito** e **Incapacitato** controllando prima ("c'è già?") e agendo dopo un'attesa. Lo stesso metodo aggiorna di nuovo l'attore (il flag `injured`) e così riparte prima di aver finito. Due esecuzioni sovrapposte creavano lo stesso effetto due volte (due Ferito sullo stesso PG) o lo toglievano due volte (errori "ActiveEffect … does not exist").

Il modulo avvolge `handleHealthChange` (all'evento `ready`) e lo fa girare **una volta alla volta per attore**. Le chiamate che arrivano mentre gira vengono fuse in un solo passaggio in più alla fine: basta, perché quel passaggio allinea gli effetti alla salute di quel momento. Queste chiamate tornano subito, senza attendere: aspettare andrebbe in stallo con l'aggiornamento annidato che il metodo fa da solo.

| Cosa | Valore |
| --- | --- |
| impostazioni | nessuna |
| permessi | nessuno: gira dove gira il sistema |
| stato | per attore, in memoria (`WeakMap`): `busy` e `again` |
| se manca il metodo | avviso in console, la protezione è spenta |

---

### Cura dimezzata per difetto

La cura dimezzata (il bottone in chat e il clic destro sul riquadro del tasso di guarigione) cura la **metà del tasso, arrotondata per difetto**: con tasso 9 cura 4, non 5. Il sistema lasciava la frazione (4,5) e poi arrotondava il danno rimasto per difetto, cosa che faceva guarire di più. `scripts/half-healing.js` avvolge `applyHealing` all'evento `ready`; la cura intera non cambia. Il danno dimezzato era già per difetto.

### Più richieste di tiro di sfida

Sotto "Richiesta Tiro di Sfida" (armi, magie, talenti) un **+** aggiunge altre richieste, ognuna con il suo attributo e i suoi vantaggi/svantaggi; il cestino le toglie. Stanno nel flag `clustersomnia.extraChallenges` `[{ attribute, boba }]`. In chat ogni richiesta in più è un bottone in più nel blocco del GM, fatto come quello del sistema (`.request-challengeroll` con `data-attribute` e `data-boba`), quindi lo stesso gestore del sistema lo usa senza modifiche. Non compaiono nelle card delle coppie. Codice: `scripts/challenge-requests.js`.

### Quali cure mostrare in chat

Sotto "Mostra opzioni di Guarigione" (magie, talenti, incantesimi) una riga di chip sceglie quali bottoni di cura compaiono in chat: ½ HR, HR, 2 HR, 3 HR, 4 HR (HR = fattore di guarigione). Flag `clustersomnia.healingOptions` (lista di moltiplicatori; senza flag valgono ½ e 1, come nel sistema). In chat i bottoni del sistema sono sostituiti da uno per moltiplicatore: curano ogni bersaglio per il **suo** HR per il moltiplicatore, per difetto, e chiamano l'hook `DL.ApplyHealing` del sistema. Codice: `scripts/healing-options.js`.

## 3. Magie preparate

Il tavolo cambia le magie a ogni riposo lungo, quindi ogni magia di un personaggio porta un segno: **preparata** per questo periodo oppure no. Solo i **personaggi**: le magie di un mostro non hanno niente da preparare.

### Come si usa

Nella scheda **Magia** compare una colonna stretta tra il nome e il tipo, con un piccolo rombo:

- **rombo pieno** (rosso): la magia è preparata; **vuoto**: non lo è. Un clic lo cambia (serve poter modificare l'attore);
- le magie **non preparate sfumano** (metà opacità); passandoci sopra o mettendole a fuoco tornano piene, per poterle leggere e tirare lo stesso;
- nell'intestazione il rombo pieno col **numero** delle preparate; un clic le toglie tutte, dopo una conferma (**Nuovo periodo**: "Togliere la preparazione a N magie di …?");
- una magia che non è un oggetto dell'attore (una concessa da un sentiero) ha una cella vuota, perché le colonne restino allineate.

**Aspetto**

<div style="width:420px;max-width:100%;border:1px solid rgba(128,128,128,.45);border-radius:6px;overflow:hidden;background:#2b2029;color:#e8ded0;font:13px/1.3 sans-serif;"><div style="display:grid;grid-template-columns:1fr 26px 90px;align-items:center;padding:5px 8px;font-size:11px;opacity:.9"><span>Magia</span><span style="display:flex;align-items:center;justify-content:center;gap:4px"><span style="display:inline-block;box-sizing:border-box;width:7px;height:7px;background:#c0281a;border:1.5px solid #6e120a;transform:rotate(45deg)"></span><b>2</b></span><span>Tipo</span></div><div style="display:grid;grid-template-columns:1fr 26px 90px;align-items:center;padding:5px 8px;border-top:1px solid rgba(128,128,128,.45);opacity:1"><span>Dardo di fuoco</span><span style="display:flex;justify-content:center"><span style="display:inline-block;box-sizing:border-box;width:10px;height:10px;background:#c0281a;border:1.5px solid #6e120a;transform:rotate(45deg)"></span></span><span style="opacity:.75">Attacco</span></div><div style="display:grid;grid-template-columns:1fr 26px 90px;align-items:center;padding:5px 8px;border-top:1px solid rgba(128,128,128,.45);opacity:1"><span>Armatura di vento</span><span style="display:flex;justify-content:center"><span style="display:inline-block;box-sizing:border-box;width:10px;height:10px;background:#c0281a;border:1.5px solid #6e120a;transform:rotate(45deg)"></span></span><span style="opacity:.75">Utilità</span></div><div style="display:grid;grid-template-columns:1fr 26px 90px;align-items:center;padding:5px 8px;border-top:1px solid rgba(128,128,128,.45);opacity:.5"><span>Sfera di gelo</span><span style="display:flex;justify-content:center"><span style="display:inline-block;box-sizing:border-box;width:10px;height:10px;background:transparent;border:1.5px solid #8a7a6a;transform:rotate(45deg)"></span></span><span style="opacity:.75">Attacco</span></div></div>

### Dati e uso

| Cosa | Valore |
| --- | --- |
| flag dell'oggetto | `clustersomnia.prepared` (`true` = preparata) |
| lettura | `isPrepared(item)`: vero solo con `=== true`, quindi una magia senza flag non è preparata |
| chi la usa | le card del gruppo mostrano i lanci rimasti delle sole magie preparate (somma di `castings.max − castings.value`, `updateCastings` in `union-meter.js`; con nessuna preparata il conto è zero, vedi [../union-meter](../union-meter/README.md)) |
| griglia | la riga del sistema è a 12 colonne: intestazione e righe diventano 6 + 26px + 6 |
| hook | `renderActorSheet`, scheda `.tab.spells[data-tab='magic']` |

---

## 4. Gruppi comprimibili

Nelle schede **Talenti** e **Magia** il sistema elenca gli oggetti sotto un'intestazione (un sentiero o un gruppo di talenti, "Unione", "Dia"…, o una tradizione di magie) come fratelli piatti, senza contenitore. Ogni intestazione diventa un pulsante che nasconde le righe fino alla successiva, con il numero di quante ce ne sono, tra parentesi.

- clic, oppure Invio o Spazio, per comprimere o espandere; la freccia ruota;
- quali gruppi sono chiusi si ricorda **per client**, per attore e per gruppo, perché la scheda viene ridisegnata a ogni modifica;
- vale per ogni scheda attore (personaggi e mostri), solo nei due tab.

**Aspetto**

<div style="width:300px;max-width:100%;border:1px solid rgba(128,128,128,.45);border-radius:6px;overflow:hidden;background:#2b2029;color:#e8ded0;font:13px/1.3 sans-serif;"><div style="display:flex;align-items:baseline;gap:6px;font-weight:700;padding:4px 8px;background:rgba(255,255,255,.06)"><span style="display:inline-block;font-size:10px;opacity:.6;transform:rotate(0deg)">&#9660;</span><span>Unione</span><span style="font-weight:400;opacity:.65">(3)</span></div><div style="padding:4px 8px 4px 24px;border-top:1px solid rgba(128,128,128,.45)">Presa salda</div><div style="padding:4px 8px 4px 24px;border-top:1px solid rgba(128,128,128,.45)">Colpo di coppia</div><div style="padding:4px 8px 4px 24px;border-top:1px solid rgba(128,128,128,.45)">Passo a due</div><div style="display:flex;align-items:baseline;gap:6px;font-weight:700;padding:4px 8px;background:rgba(255,255,255,.06)"><span style="display:inline-block;font-size:10px;opacity:.6;transform:rotate(-90deg)">&#9660;</span><span>Dia</span><span style="font-weight:400;opacity:.65">(4)</span></div></div>

| Cosa | Valore |
| --- | --- |
| impostazione | `groupsCollapsed`, scope **client**, non mostrata nel menu (`config: false`), default `{}` |
| forma | `{ [idAttore]: ["<tab>:<titolo>"] }`, ad esempio `{ "x1y2…": ["talents:Unione", "magic:Dia"] }` |
| righe del gruppo | tutti i `.dl-item-row` tra l'intestazione e la successiva (`.dl-text-header-lower`) o l'intestazione superiore (`.dl-text-header-upper`); un gruppo senza righe non riceve il pulsante |
| nascondere | classe `cs-group-hidden` (`display: none`) |

Il gruppo si riconosce dal **testo** dell'intestazione: se la rinomini il segno si perde, e due gruppi con lo stesso titolo nello stesso tab si comprimono insieme.

---

## 5. Schede degli effetti per fonte

Il tab **Effetti** della scheda del personaggio ha una pagina "Generale" con tutti gli effetti e una pagina per fonte (Stirpe, Sentieri, Talenti, Magie, Oggetti). Il sistema riempie ogni pagina filtrando su `effect.flags.sourceType`, e questo lasciava due buchi:

- un effetto il cui tipo non è nessuno di questi (un'afflizione, l'ingombro, un effetto fatto a mano, nessun tipo) compariva **solo in Generale**, e le pagine non si sommavano mai al totale;
- la pagina **Oggetti** perdeva quasi tutti i suoi effetti: il sistema assegna `itemEffects` tre volte di fila (oggetti, ruolo, reliquia) e sopravvive solo l'ultima, quindi gli effetti di armi, armature e oggetti non comparivano.

Il modulo avvolge `getData` della scheda `DLCharacterSheet` (all'evento `ready`) e rifà le due pagine a partire da "Generale", che ha già tutto con la sua categoria (temporaneo, passivo, inattivo).

<table style="border-collapse:collapse;font-size:13px"><tr><th style="padding:6px 10px;vertical-align:top;border:1px solid rgba(128,128,128,.35)" align="left">Pagina</th><th style="padding:6px 10px;vertical-align:top;border:1px solid rgba(128,128,128,.35)" align="left">Cosa contiene</th><th style="padding:6px 10px;vertical-align:top;border:1px solid rgba(128,128,128,.35)" align="left">Il modulo</th></tr><tr><td style="padding:6px 10px;vertical-align:top;border:1px solid rgba(128,128,128,.35)"><b>Generale</b></td><td style="padding:6px 10px;vertical-align:top;border:1px solid rgba(128,128,128,.35)">tutti gli effetti, in tre gruppi: temporanei, passivi, inattivi</td><td style="padding:6px 10px;vertical-align:top;border:1px solid rgba(128,128,128,.35)">invariata</td></tr><tr><td style="padding:6px 10px;vertical-align:top;border:1px solid rgba(128,128,128,.35)"><b>Stirpe</b></td><td style="padding:6px 10px;vertical-align:top;border:1px solid rgba(128,128,128,.35)">gli effetti del tipo <code>ancestry</code> <b>e</b> quelli senza pagina propria (afflizioni, ingombro, effetti fatti a mano, nessun tipo)</td><td style="padding:6px 10px;vertical-align:top;border:1px solid rgba(128,128,128,.35)">rifatta</td></tr><tr><td style="padding:6px 10px;vertical-align:top;border:1px solid rgba(128,128,128,.35)"><b>Sentieri / Talenti / Magie</b></td><td style="padding:6px 10px;vertical-align:top;border:1px solid rgba(128,128,128,.35)"><code>path</code> / <code>talent</code> / <code>spell</code></td><td style="padding:6px 10px;vertical-align:top;border:1px solid rgba(128,128,128,.35)">invariate</td></tr><tr><td style="padding:6px 10px;vertical-align:top;border:1px solid rgba(128,128,128,.35)"><b>Oggetti</b></td><td style="padding:6px 10px;vertical-align:top;border:1px solid rgba(128,128,128,.35)"><code>armor</code>, <code>weapon</code>, <code>item</code>, <code>relic</code>, <code>creaturerole</code></td><td style="padding:6px 10px;vertical-align:top;border:1px solid rgba(128,128,128,.35)">rifatta</td></tr></table>

- la pagina **Stirpe** prende ogni effetto che non ha una pagina sua: tutto ciò che non è `ancestry`, `path`, `talent`, `spell`, `armor`, `weapon`, `item`, `relic`, `creaturerole`, più quelli `ancestry`;
- la pagina **Oggetti** prende tutti i tipi da oggetto;
- le categorie sono quelle di Generale; **Temporanei** compare solo se ha effetti; i pulsanti di creazione sono spenti;
- solo `data.ancestryEffects` e `data.itemEffects` vengono toccati. Se la classe della scheda o i dati non sono quelli attesi, la scheda resta com'è (avviso in console);
- il wrapper porta il marcatore `csEffectTabs`, così non viene installato due volte. Impostazioni: nessuna.

---

## 6. Pulsanti nel dialogo di tiro

Nel dialogo del sistema per i tiri (attacco, magia, tiro di sfida, talento o oggetto in contrapposizione) ci sono due campi numerici, **Vantaggi e svantaggi** (`#boonsbanes`) e **Modificatore** (`#modifier`). Il modulo aggiunge sotto ciascuno una riga di pulsanti rapidi, senza toccare la logica del sistema: riempie soltanto quei campi, che il tiro poi legge.

| Riga | Passi | Colori |
| --- | --- | --- |
| Vantaggi e svantaggi | −3, −2, −1, +1, +2, +3 | svantaggi viola, vantaggi oro |
| Modificatore | −5, −2, −1, +1, +2, +5 | meno rosso, più verde |

- ogni pulsante **somma** al valore del campo (o lo sottrae); la freccia circolare a destra lo azzera. Non c'è un limite;
- un campo con un valore diverso da 0 prende un bordo ocra, così si vede che cosa verrà tirato;
- il dialogo si ridimensiona in altezza da solo; l'etichetta di ogni riga viene dal sistema (`DL.DialogAddBonesAndBanes`, `DL.ModsAdd`).

**Aspetto**

<div style="width:380px;max-width:100%;padding:10px 14px;border:1px solid #6b6252;border-radius:4px;background:#e6dcc6;color:#2b2418;font:13px/1.3 sans-serif"><div style="display:flex;align-items:center;gap:8px;margin:2px 0"><span style="flex:1">Vantaggi e svantaggi</span><span style="width:70px;padding:3px 6px;background:#fff;border:1px solid #8a5a00;box-shadow:0 0 0 1px #8a5a00;text-align:right">+2</span></div><div style="display:flex;gap:5px;margin:4px 4px 12px"><span style="flex:1 1 0;min-width:40px;display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;height:32px;border:2px solid #5a2c9c;border-radius:16px;background:rgba(255,255,255,.7);color:#5a2c9c;font-weight:800;font-size:14px">-3</span><span style="flex:1 1 0;min-width:40px;display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;height:32px;border:2px solid #5a2c9c;border-radius:16px;background:rgba(255,255,255,.7);color:#5a2c9c;font-weight:800;font-size:14px">-2</span><span style="flex:1 1 0;min-width:40px;display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;height:32px;border:2px solid #5a2c9c;border-radius:16px;background:rgba(255,255,255,.7);color:#5a2c9c;font-weight:800;font-size:14px">-1</span><span style="flex:1 1 0;min-width:40px;display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;height:32px;border:2px solid #7a4f00;border-radius:16px;background:rgba(255,255,255,.7);color:#7a4f00;font-weight:800;font-size:14px">+1</span><span style="flex:1 1 0;min-width:40px;display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;height:32px;border:2px solid #7a4f00;border-radius:16px;background:rgba(255,255,255,.7);color:#7a4f00;font-weight:800;font-size:14px">+2</span><span style="flex:1 1 0;min-width:40px;display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;height:32px;border:2px solid #7a4f00;border-radius:16px;background:rgba(255,255,255,.7);color:#7a4f00;font-weight:800;font-size:14px">+3</span><span style="flex:0 0 40px;display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;height:32px;border:2px solid #3a362e;border-radius:16px;background:rgba(255,255,255,.7);color:#3a362e;font-weight:800;font-size:14px">&#8634;</span></div><div style="display:flex;align-items:center;gap:8px;margin:2px 0"><span style="flex:1">Modificatore</span><span style="width:70px;padding:3px 6px;background:#fff;border:1px solid #888;text-align:right">0</span></div><div style="display:flex;gap:5px;margin:4px 4px 12px"><span style="flex:1 1 0;min-width:40px;display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;height:32px;border:2px solid #9b1c1c;border-radius:16px;background:rgba(255,255,255,.7);color:#9b1c1c;font-weight:800;font-size:14px">-5</span><span style="flex:1 1 0;min-width:40px;display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;height:32px;border:2px solid #9b1c1c;border-radius:16px;background:rgba(255,255,255,.7);color:#9b1c1c;font-weight:800;font-size:14px">-2</span><span style="flex:1 1 0;min-width:40px;display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;height:32px;border:2px solid #9b1c1c;border-radius:16px;background:rgba(255,255,255,.7);color:#9b1c1c;font-weight:800;font-size:14px">-1</span><span style="flex:1 1 0;min-width:40px;display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;height:32px;border:2px solid #1c6b38;border-radius:16px;background:rgba(255,255,255,.7);color:#1c6b38;font-weight:800;font-size:14px">+1</span><span style="flex:1 1 0;min-width:40px;display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;height:32px;border:2px solid #1c6b38;border-radius:16px;background:rgba(255,255,255,.7);color:#1c6b38;font-weight:800;font-size:14px">+2</span><span style="flex:1 1 0;min-width:40px;display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;height:32px;border:2px solid #1c6b38;border-radius:16px;background:rgba(255,255,255,.7);color:#1c6b38;font-weight:800;font-size:14px">+5</span><span style="flex:0 0 40px;display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;height:32px;border:2px solid #3a362e;border-radius:16px;background:rgba(255,255,255,.7);color:#3a362e;font-weight:800;font-size:14px">&#8634;</span></div></div>

Il dialogo è chiaro (pergamena), quindi gli inchiostri dei pulsanti sono scuri e al passaggio il pulsante si riempie del suo colore. Il focus da tastiera ha un anello blu. Con "riduci movimento" le transizioni sono spente.

| Cosa | Valore |
| --- | --- |
| hook | `renderDialog`, su qualunque dialogo che abbia sia `#boonsbanes` sia `#modifier` |
| ripetizione | i pulsanti vengono aggiunti una volta sola (controllo su `.cs-quick`) |
| passi | `BOON_STEPS` e `MOD_STEPS` in `scripts/roll-dialog.js` |
| stile | `styles/roll-dialog.css` (le classi `cs-chip`, `cs-quick`); lo stesso file contiene anche lo stile della riga elementi e della finestra di Genesis, documentati in [../genesis](../genesis/README.md) |

---

## 7. Puntini della specializzazione

Un PG ha **una sola specializzazione di base**: l'attributo con il valore corrente più alto (Forza → Vigoroso, Agilità → Rapido, Intelligenza → Arcano, Volontà → Spirituale). Quando **due o tre** attributi pareggiano il massimo, sulla scheda del personaggio compare un piccolo puntino accanto a ciascuno di quegli attributi:

- il puntino **pieno** (rosso) è la specializzazione del PG, quella che mostrano le card del gruppo;
- un clic su un altro puntino sposta lì la scelta; senza pareggio non ci sono puntini;
- se tutti e quattro gli attributi sono uguali non c'è un massimo, quindi non c'è specializzazione e non ci sono puntini.

**Aspetto** (Forza e Agilità a 12 pari: la scelta è su Forza)

<div style="width:420px;max-width:100%;border:1px solid rgba(128,128,128,.45);border-radius:6px;overflow:hidden;background:#2b2029;color:#e8ded0;font:13px/1.3 sans-serif;"><div style="display:flex;padding:8px 10px 4px"><div style="position:relative;width:96px;height:96px;text-align:center"><span style="display:flex;align-items:center;justify-content:center;width:44px;height:44px;margin:14px auto 0;border-radius:50%;border:2px solid #8a7a6a;font-size:20px;font-weight:700">12</span><span style="position:absolute;top:34px;left:calc(50% - 33px);width:12px;height:12px;box-sizing:border-box;border-radius:50%;border:2px solid #e8ded0;background:#c0281a"></span><div style="margin-top:6px;font-size:12px;opacity:.85">Forza</div></div><div style="position:relative;width:96px;height:96px;text-align:center"><span style="display:flex;align-items:center;justify-content:center;width:44px;height:44px;margin:14px auto 0;border-radius:50%;border:2px solid #8a7a6a;font-size:20px;font-weight:700">12</span><span style="position:absolute;top:34px;left:calc(50% - 33px);width:12px;height:12px;box-sizing:border-box;border-radius:50%;border:2px solid rgba(232,222,208,.5);background:rgba(20,6,6,.4)"></span><div style="margin-top:6px;font-size:12px;opacity:.85">Agilità</div></div><div style="position:relative;width:96px;height:96px;text-align:center"><span style="display:flex;align-items:center;justify-content:center;width:44px;height:44px;margin:14px auto 0;border-radius:50%;border:2px solid #8a7a6a;font-size:20px;font-weight:700">9</span><div style="margin-top:6px;font-size:12px;opacity:.85">Intelligenza</div></div><div style="position:relative;width:96px;height:96px;text-align:center"><span style="display:flex;align-items:center;justify-content:center;width:44px;height:44px;margin:14px auto 0;border-radius:50%;border:2px solid #8a7a6a;font-size:20px;font-weight:700">10</span><div style="margin-top:6px;font-size:12px;opacity:.85">Volontà</div></div></div></div>

| Cosa | Valore |
| --- | --- |
| dove compaiono | solo sulla scheda di un `character` di cui l'utente è proprietario (`actor.isOwner`) |
| dato | flag dell'attore `clustersomnia.primaryAttribute` (l'id dell'attributo), scritto sull'attore del mondo (`persistenceActor`) |
| lettura | `specializationOf` in `scripts/tags.js`: la scelta conta solo se quell'attributo è ancora tra i pareggiati; altrimenti vince il primo nell'ordine Forza, Agilità, Intelligenza, Volontà |
| suggerimenti | `CLUSTERSOMNIA.PrimaryAttributeActive` ("Specializzazione attiva: {name}") e `CLUSTERSOMNIA.PrimaryAttributePick` ("Scegli specializzazione: {name}") |
| geometria | cerchio di 12px, area di clic più larga della figura; lo stato scelto è `.chosen` perché il sistema stila ogni `.on` |

Le specializzazioni aggiuntive (la libreria, il pannello Custom, i distintivi sul token) sono un altro pezzo: vedi [../tracker](../tracker/README.md).

---

## 8. Ritocchi a chat e scheda

Piccole correzioni di stile in `styles/tracker.css`, senza codice:

| Cosa | Perché | Regola |
| --- | --- | --- |
| **Intestazione delle card di chat** (talento, magia, attacco…) | il sistema la fissa a 50px, fa galleggiare il titolo e comprime l'immagine: un nome lungo usciva e l'immagine si deformava | l'intestazione cresce (`min-height: 50px`), l'immagine resta quadrata (40px) con spazio accanto al testo; la card del talento impila l'etichetta piccola sopra il titolo in grassetto, le card di tiro tengono etichetta e titolo sulla stessa riga |
| **Mosse unione in chat** | il nome "Titolo - 3 PU - Alsa/Diane" su una riga si spezzava | il titolo sta da solo, costo e coppia vanno su una terza riga attenuata (`.cs-move-title`, `.cs-move-meta`, creati da `union-moves.js`: vedi [../union-moves](../union-moves/README.md)) |
| **Icone della riga di danno** | le icone sostituite dal modulo sono immagini intere, e il margine di −5px pensato per l'icona generica del sistema le spingeva fuori a sinistra | `.roll-damage .header > img` (tranne l'icona originale `items/damage.webp`) ha margine sinistro 0 e destro 3px |
| **Nomi delle monete** (Oro, Argento, Rame) | più lunghi dei 25px del titolo del sistema, finivano sotto il numero | `.cointitle` largo 55px, senza andare a capo, su personaggi, creature e veicoli |
| **Menu a tendina dell'editor delle descrizioni** | il sistema li dipinge di grigio chiaro con testo e freccia color crema: illeggibili | sfondo `#5a4a5c`, testo `#efe6d8`, freccia `#e7d1b1`, voce sotto il mouse `#7a6379` |

**Aspetto: intestazione delle card**

<table><tr><td style="padding:4px 12px 8px 0;vertical-align:top"><div style="display:flex;align-items:center;gap:8px;min-height:50px;padding:6px 8px;width:300px;box-sizing:border-box;border:1px solid #6b6252;background:#e6dcc6;color:#2b2418;font:13px/1.3 sans-serif"><span style="flex:0 0 40px;width:40px;height:40px;border-radius:3px;background:linear-gradient(135deg,#2de0c4,#6a2cff)"></span><div style="flex:1 1 auto;min-width:0"><div style="font-size:12px;line-height:1.2;opacity:.7">Talento</div><div style="font-size:14px;font-weight:700;line-height:1.25;overflow-wrap:anywhere">Presa salda</div></div></div><br/><sub>talento: etichetta piccola sopra, titolo in grassetto</sub></td><td style="padding:4px 12px 8px 0;vertical-align:top"><div style="display:flex;align-items:center;gap:8px;min-height:50px;padding:6px 8px;width:300px;box-sizing:border-box;border:1px solid #6b6252;background:#e6dcc6;color:#2b2418;font:13px/1.3 sans-serif"><span style="flex:0 0 40px;width:40px;height:40px;border-radius:3px;background:linear-gradient(135deg,#2de0c4,#6a2cff)"></span><div style="flex:1 1 auto;min-width:0"><div style="font-size:12px;line-height:1.2;opacity:.7">Magia</div><div style="font-size:14px;font-weight:700;line-height:1.25;overflow-wrap:anywhere">Notte in due</div><div style="margin-top:2px;font-size:11px;font-weight:400;line-height:1.3;opacity:.7">3 PU · Diane/Quark</div></div></div><br/><sub>mossa unione: costo e coppia sulla terza riga</sub></td></tr></table>

**Aspetto: menu a tendina dell'editor**

<div style="display:flex;gap:16px;align-items:flex-start;flex-wrap:wrap"><div style="width:300px;border:1px solid rgba(128,128,128,.45)"><div style="display:flex;gap:6px;align-items:center;padding:6px 8px;background:#3d3040;color:#efe6d8;font:13px/1.3 sans-serif"><span style="background:#5a4a5c;padding:3px 8px;border-radius:3px">Paragrafo <span style="color:#e7d1b1">&#9662;</span></span><span style="background:#5a4a5c;padding:3px 8px;border-radius:3px">Tabella <span style="color:#e7d1b1">&#9662;</span></span></div></div><div style="border:1px solid rgba(128,128,128,.45)"><div style="width:150px;background:#5a4a5c;color:#efe6d8;font:13px/1.3 sans-serif"><div style="padding:4px 8px">Titolo 1</div><div style="padding:4px 8px;background:#7a6379;color:#fff">Titolo 2</div><div style="padding:4px 8px">Paragrafo</div></div></div></div>

Le aggiunte alle card di attacco e di danno (il chip dei vantaggi, l'origine del danno, «Aggiungi danno») e le card dell'attacco con due armi sono in [../weapon-pairs](../weapon-pairs/README.md). Altri ritocchi alle schede hanno il loro posto: l'hover sugli stati del token, i distintivi di specializzazione, il numero dei PV temporanei sulla scheda e la barra dei token in [../tracker](../tracker/README.md); le icone delle monete e l'inventario in [../windows](../windows/README.md).

---

## 9. Traduzioni

Il modulo dichiara due lingue in `module.json` (`languages`): **inglese** (`lang/en.json`) e **italiano** (`lang/it.json`). Il file è un unico oggetto **piatto**: le chiavi sono stringhe con i punti (`"CLUSTERSOMNIA.TempHp": "…"`), non oggetti annidati.

### Due famiglie di chiavi

| Famiglia | A cosa serve | Esempi |
| --- | --- | --- |
| `CLUSTERSOMNIA.*` | i testi del modulo, letti con `game.i18n.localize` o `game.i18n.format` (con segnaposto, come `{name}`) | `TempHp`, `TabTracker`, `TagName.atk`, `WeaponSize.Section`, `GmConsole.Label` |
| `DL.*` | **sostituiscono** i testi del sistema: Foundry sovrappone i file del modulo a quelli del sistema, quindi la stessa chiave `DL.…` mostra il nostro testo | `DL.CharCorruption`, `DL.CharFortune`, `DL.RestAction` |

### Le sostituzioni del sistema

Il vocabolario del nostro tavolo cambia i nomi di alcune regole. Sono in **entrambi** i file, perché anche l'inglese del sistema va rinominato:

| Chiave | Italiano | Inglese |
| --- | --- | --- |
| `DL.CharCorruption`, `DL.CreatureCorruption` | Corallo Bianco | White Coral |
| `DL.CharRolCorruption` | Corallo Bianco | White Coral Roll |
| `DL.CharInsanity`, `DL.CreatureInsanity` | Incubo | Nightmare |
| `DL.CharFortune` | Fabula | Fabula |
| `DL.DialogFortuneAwarded`, `DL.DialogFortuneExpended` | "Assegnato / Speso un punto Fabula." | "Awarded / Expended a Fabula point." |
| `DL.CreatureFrighteningDescription`, `DL.CreatureHorrifyingDescription`, `DL.SettingLockAncestrHint` | i testi lunghi di regola, ritoccati col nuovo vocabolario | la versione inglese corrispondente |

Altre 19 chiavi `DL.*` ci sono **solo in italiano**, perché in inglese il sistema dice già quello che serve: monete (`DL.WealthCoinsCP/GC/SS`: Rame, Oro, Argento), `DL.RestAction` (Dormi), le schede (`DL.TabsConsumables`, `DL.TabsContainers`, `DL.TabsRelics`), le categorie degli effetti (`DL.EffectTemporary/Passive/Inactive/Duration`), `DL.surrounded`, `DL.FeaturesTitle`, le etichette del rateo di cura (`DL.AncestryHealingRateModifier`, `DL.CharHealthHealingRating`, `DL.MacroHealHalfHealingRate`, `DL.MacroHealHealingRate`) e "Effetto Extra" (`DL.ExtraEffect`, `DL.ExtraEffect20`).

### Come aggiungere una chiave

1. Aggiungi la chiave **in entrambi** i file, con lo stesso nome. Per un testo del modulo usa `CLUSTERSOMNIA.<Area>.<Nome>` (le stringhe di una finestra stanno sotto un prefisso, come `WeaponSize.` o `GmConsole.`).
2. Nel codice: `game.i18n.localize("CLUSTERSOMNIA.…")`, oppure `game.i18n.format("CLUSTERSOMNIA.…", { name })` se c'è un segnaposto `{name}`.
3. Per cambiare un testo **del sistema**, cerca la chiave nella sua lingua (`systems/demonlord/lang/`) e ridefiniscila con lo stesso nome `DL.…` nel nostro file. Se la traduzione serve solo in italiano, basta il file italiano.
4. Ricarica il mondo (F5): le lingue si leggono all'avvio.

### Testi che non passano da qui

Non tutto è nei file di lingua: alcune finestre usano testi scritti **direttamente in italiano** nel codice, per esempio i suggerimenti delle magie preparate e dei gruppi comprimibili (`scripts/prepared-spells.js`, `scripts/collapsible-groups.js`) e molte etichette delle finestre dell'unione. Chi gioca in inglese le vede in italiano.

---

## 10. Dove tocca il codice

| Cosa | Dove |
| --- | --- |
| tabella, regola e tiro del danno per taglia | `scripts/weapon-size-damage.js` (`tableOf`, `ruleDamage`, `damageForSize`, il wrapper di `rollItemAttack` all'evento `ready`) |
| sezione "Danno per taglia" sulla scheda dell'arma | `scripts/weapon-size-damage.js` (hook `renderDLBaseItemSheet`) e `styles/tracker.css` (`.cs-damage-by-size`) |
| protezione degli effetti di salute | `scripts/health-guard.js` (wrapper di `handleHealthChange`) |
| cura dimezzata per difetto | `scripts/half-healing.js` (wrapper di `applyHealing`) |
| magie preparate | `scripts/prepared-spells.js` (`isPrepared`, hook `renderActorSheet`) e `styles/tracker.css` (`.cs-prep*`, `.cs-unprepared`) |
| gruppi comprimibili | `scripts/collapsible-groups.js` (impostazione `groupsCollapsed`) e `styles/tracker.css` (`.cs-group-*`) |
| schede degli effetti | `scripts/effect-tabs.js` (`regroup`, wrapper di `getData` di `DLCharacterSheet`) |
| pulsanti nel dialogo di tiro | `scripts/roll-dialog.js` e `styles/roll-dialog.css` |
| puntini della specializzazione | `scripts/attribute-pick.js`; la regola di scelta è `specializationOf` e `tiedTopAttributes` in `scripts/tags.js` |
| intestazioni di chat, icone di danno, monete, menu dell'editor | `styles/tracker.css` |
| traduzioni | `lang/it.json`, `lang/en.json`; lingue dichiarate in `module.json` |

### Come si estende

- **Un'altra regola avvolta**: copia lo schema di `health-guard.js`: prendi il metodo da `CONFIG.Actor.documentClass.prototype` all'evento `ready`, avvolgilo, e se il metodo non esiste scrivi un avviso e non fare altro.
- **Un'altra aggiunta a una scheda**: hook `renderActorSheet` (schede attore) o `renderDLBaseItemSheet` (schede oggetto V2); controlla sempre che il tuo pezzo non ci sia già (la scheda viene ridisegnata dopo ogni modifica) e non usare la classe `.on` per un tuo stato: il sistema la stila come una parte di interruttore.
- **Un'altra riga di pulsanti nel dialogo di tiro**: aggiungi i passi in `roll-dialog.js` e la classe del colore in `roll-dialog.css`.
