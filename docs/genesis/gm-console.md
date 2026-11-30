# Console GM: `gm(...)`

Una funzione per la console del browser: `gm(...)` esegue il codice **nel client del GM attivo**, con i permessi del GM, e restituisce il risultato. Serve a chi mantiene queste patch (nel mondo, il giocatore «Alsa») per fare da giocatore ciò che altrimenti richiederebbe il GM: leggere o scrivere impostazioni di mondo, toccare attori e oggetti, provare una modifica senza chiamare il GM. Torna alla guida dell'area: [README.md](README.md); indice generale: [../README.md](../README.md).

**Non è per tutti.** Un utente abilitato può fare **tutto ciò che fa il GM**, senza conferma. Gli utenti abilitati li sceglie il GM nelle impostazioni del modulo e di base nessuno lo è, salvo il giocatore «Alsa» al primo avvio del mondo (vedi [§3](#3-chi-è-abilitato)).

## Indice

1. [Come si usa](#1-come-si-usa)
2. [Come funziona](#2-come-funziona)
3. [Chi è abilitato](#3-chi-è-abilitato)
4. [Errori](#4-errori)
5. [Limiti e sicurezza](#5-limiti-e-sicurezza)
6. [Dati salvati](#6-dati-salvati)
7. [Dove tocca il codice](#7-dove-tocca-il-codice)

---

## 1. Come si usa

`gm` è disponibile in console come `window.gm` e come `game.modules.get("clustersomnia").api.gm`, dopo l'evento `ready`. Accetta una **funzione** oppure il **corpo** di una funzione asincrona (testo), più un elenco opzionale di argomenti:

```js
await gm(() => game.items.size)                                   // una funzione: se ne manda il sorgente come testo
await gm("return game.actors.getName('Alsa').id")                 // oppure il corpo di una funzione async
await gm((name) => game.users.getName(name).role, ["Alsa"])       // con argomenti JSON
```

| Chiamata | Che cosa succede |
| --- | --- |
| `gm(funzione, args?)` | il sorgente della funzione (`funzione.toString()`) viene eseguito come `return await (funzione)(...args);` |
| `gm("testo", args?)` | il testo è il **corpo** di una funzione async con un solo parametro, `args` (l'array degli argomenti, non «spalmato») |

Se chi chiama **è un GM**, il codice gira subito lì, senza passare dalla rete. Altrimenti viaggia fino al GM attivo e il risultato torna indietro.

**Il codice viaggia come testo.** Non può usare le variabili di chi chiama (una funzione che legge una variabile esterna fallisce nel client del GM): tutto ciò che serve va passato in `args` o scritto dentro. Il risultato deve poter diventare JSON: i documenti diventano i loro dati (`toJSON`), un risultato `undefined` resta `undefined`, e qualunque cosa non serializzabile fa fallire la chiamata con un errore.

Funziona **solo mentre un GM è connesso**.

---

## 2. Come funziona

<div style="width:420px;max-width:100%;border:1px solid rgba(128,128,128,.45);border-radius:6px;overflow:hidden;background:#15121f;color:#ddd;font:13px/1.3 sans-serif"><div style="padding:7px 10px;border-bottom:1px solid rgba(128,128,128,.45);font-weight:600">Console GM</div><div style="padding:10px"><p style="margin:0 0 6px">Gli utenti abilitati possono eseguire qualsiasi codice come GM con gm(), senza conferma. Scegli solo persone di cui ti fidi su tutto il mondo.</p><div style="display:flex;gap:8px;align-items:center;margin:4px 0"><span style="width:13px;height:13px;border:1px solid #aaa;border-radius:2px;text-align:center;line-height:13px;font-size:10px">&#10003;</span><span>Alsa</span></div><div style="display:flex;gap:8px;align-items:center;margin:4px 0"><span style="width:13px;height:13px;border:1px solid #aaa;border-radius:2px;text-align:center;line-height:13px;font-size:10px"></span><span>Daniele</span></div><div style="display:flex;gap:8px;align-items:center;margin:4px 0"><span style="width:13px;height:13px;border:1px solid #aaa;border-radius:2px;text-align:center;line-height:13px;font-size:10px"></span><span>Giulia</span></div><div style="text-align:right;margin-top:8px"><span style="padding:4px 14px;border:1px solid rgba(128,128,128,.45);border-radius:4px;background:rgba(255,255,255,.08)">Salva</span></div></div></div>

*(sopra, la finestra delle impostazioni, ricostruita ferma)*

Il canale è il socket del modulo, `module.clustersomnia` (`"socket": true` in `module.json`).

1. **Richiesta.** Un utente abilitato non GM chiama `gm(...)`. Il client manda `{ type: "gm-eval", requestId, code, args, requesterId }` e aspetta. `requestId` è `"<id utente>-<contatore>"`.
2. **Esecuzione.** Risponde **solo il client del GM attivo** (`game.users.activeGM`). Controlla che `requesterId` sia un utente esistente, **non GM** e **abilitato** (`gmConsoleUsers`), scrive in console del GM il codice e gli argomenti (`console.info`: «clustersomnia | gm() from <nome>: …») ed esegue il codice come `new AsyncFunction("args", code)`.
3. **Risposta.** Il GM manda `{ type: "gm-eval-result", requestId, targetUserId, result, error }`. Il client che ha chiamato riconosce il proprio `targetUserId` e risolve (o rifiuta) la promessa.

Ogni esecuzione viene **solo registrata** nella console del browser del GM; non c'è altro registro.

---

## 3. Chi è abilitato

L'elenco è l'impostazione di mondo `gmConsoleUsers` (id degli utenti, vuota di base). Si cambia da **Impostazioni del modulo → Console GM → «Scegli chi può usare gm()»** (voce `gmConsoleConfig`, `restricted: true`: solo il GM). Si apre una finestra con l'avviso «Gli utenti abilitati possono eseguire qualsiasi codice come GM con gm(), senza conferma. Scegli solo persone di cui ti fidi su tutto il mondo.» e **una casella per ogni utente non GM**; *Salva* scrive la nuova lista.

**Primo avvio.** Il giocatore chiamato «Alsa» (confronto senza maiuscole né spazi ai bordi, tra gli utenti non GM) viene abilitato in automatico, **una volta sola**:

- lo fa il client del GM attivo, all'evento `ready` e ogni volta che si crea un utente (`createUser`), se quell'utente non esisteva ancora;
- scrive il suo id in `gmConsoleUsers` e mette `gmConsoleSeeded` a `true` («clustersomnia | GM console enabled for Alsa» in console);
- da quel momento non lo rifà: un GM che toglie l'accesso non viene contraddetto al riavvio successivo.

---

## 4. Errori

| Messaggio | Quando |
| --- | --- |
| `gm(): you are not allowed to use the GM console.` | chi chiama non è GM e non è nell'elenco |
| `gm(): no GM is connected.` | non c'è un GM attivo |
| `gm(): the GM did not answer in time.` | nessuna risposta in **20 secondi** (`TIMEOUT`) |
| `gm(): user not allowed` | il GM ha rifiutato la richiesta (utente sconosciuto, GM o non abilitato) |
| il messaggio dell'errore del codice | il codice ha lanciato un errore nel client del GM: arriva a chi chiama come errore della promessa |

---

## 5. Limiti e sicurezza

- Chi è abilitato ha **gli stessi poteri del GM**: nessuna conferma, nessun limite sul codice.
- Il GM decide se eseguire in base all'**id utente scritto nel messaggio** (`requesterId`): il socket di Foundry non dice chi ha mandato un messaggio. Chi è connesso e conosce l'id di un utente abilitato potrebbe quindi scrivere lo stesso messaggio. Per questo conviene abilitare solo persone di fiducia e tenere in mente che la protezione vale tra amici di un tavolo, non contro un utente ostile.
- Il codice si esegue una volta per richiesta e si ferma quando il GM chiude il browser.
- Le chiamate sono visibili solo nella console del GM (`console.info`).
- Solo la console usa chiavi di traduzione: `CLUSTERSOMNIA.GmConsole.Name`, `.Label`, `.Hint`, `.Warning`, `.Save` in `lang/it.json` e `lang/en.json`.

---

## 6. Dati salvati

| Impostazione di mondo | Tipo | Predefinito | Che cosa tiene |
| --- | --- | --- | --- |
| `gmConsoleUsers` | array di id utente | `[]` | gli utenti abilitati (`config: false`: si cambia dalla voce di menu) |
| `gmConsoleSeeded` | booleano | `false` | vero quando il giocatore «Alsa» è già stato abilitato una volta |

Voce di menu: `gmConsoleConfig` (`CLUSTERSOMNIA.GmConsole.Name`, icona `fa-solid fa-terminal`, solo GM).

---

## 7. Dove tocca il codice

| Cosa | Dove |
| --- | --- |
| `gm()`, esecuzione, coda delle richieste, attesa | `scripts/gm-console.js` (`gm`, `runHere`, `bodyOf`, tabella `pending`) |
| impostazioni e voce di menu | `Hooks.once("init")` in `gm-console.js`; la finestra è `GmConsoleMenu` (un `ApplicationV2` il cui `render()` apre un `DialogV2.prompt`) |
| abilitazione al primo avvio | `seedMaintainer()` (costante `MAINTAINER_NAME = "alsa"`), chiamata a `ready` e su `createUser` |
| ricezione e risposta | il listener di `game.socket` in `Hooks.once("ready")` |
| esposizione in console | `window.gm` e `game.modules.get("clustersomnia").api.gm`, impostati a `ready` |
| caricamento | `scripts/module.js` (`import "./gm-console.js"`) |
| testi | `lang/it.json`, `lang/en.json` (`CLUSTERSOMNIA.GmConsole.*`) |
