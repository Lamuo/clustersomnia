# PV temporanei, barra dei token e badge

Le parti del tracker che si vedono fuori dal pannello: i punti ferita temporanei sulla scheda, la barra dei PV sotto i token, i badge delle specializzazioni e i suggerimenti sul token. Fanno parte dell'area [Tracker](README.md); indice generale in [../README.md](../README.md).

I disegni sono HTML inline, ricostruiti sui valori del CSS e del codice: sono fermi (niente animazioni) e al posto delle icone FontAwesome usano forme semplici.

## Indice

1. [PV temporanei e scudo](#pv-temporanei-e-scudo)
2. [Barra PV sotto i token](#barra-pv-sotto-i-token)
3. [Badge delle specializzazioni sul token](#badge-delle-specializzazioni-sul-token)
4. [Suggerimenti sul token](#suggerimenti-sul-token)
5. [Dove tocca il codice](#dove-tocca-il-codice)

---

## PV temporanei e scudo

Il modello dati del sistema non ha un campo per i PV temporanei (e scarta le chiavi che non conosce), quindi il valore sta nel flag `clustersomnia.tempHp`. Si usa per ogni attore, mostri compresi.

| Regola | Dettaglio |
| --- | --- |
| Valore | intero maggiore di zero; a zero il flag viene tolto |
| Su quale attore | l'attore «reale»: per un PG quello del mondo (scheda, card, Tracker e tutti i suoi token vedono lo stesso scudo), per un mostro quello del token ([persistenza.md](persistenza.md#attore-reale-e-attore-del-mondo)) |
| Danno | un aggiornamento che **alza** i danni subiti (`health.value`) toglie prima dallo scudo, da chiunque sia scritto: card, Tracker, scheda, pulsanti della chat. L'hook è `preUpdateActor` |
| Guarigione | abbassa `health.value` e lascia lo scudo com'è |
| Se il danno cade sulla copia del token di un PG | lo scudo si scrive sull'attore del mondo con un secondo aggiornamento, non nel token |
| Esclusione | un aggiornamento con l'opzione `csTempHandled` ha già trattato lo scudo (o deve lasciarlo stare) e viene ignorato dall'hook |
| Le card | disegnano lo scudo subito; la scrittura è quella del clic e il resto lo fa l'hook ([../union-meter/README.md](../union-meter/README.md)) |

**Sulla scheda dell'attore.** Una casella «PV Temp.» (suggerimento «Punti Vita Temporanei / Scudo») con il numero in azzurro `#5ec8f5`:

<div style="display:inline-flex;gap:12px;padding:10px 14px;border:1px solid rgba(128,128,128,.45);border-radius:6px;background:#241612"><span style="display:inline-block;width:92px;padding:4px 0;border:1px solid rgba(232,222,208,.55);border-radius:24px;text-align:center;background:rgba(20,6,6,.5);font-family:sans-serif"><span style="display:block;font-size:11px;opacity:.85;color:#e8ded0">Fabula</span><b style="font-size:18px;color:#dddddd">2</b></span><span style="display:inline-block;width:92px;padding:4px 0;border:1px solid rgba(232,222,208,.55);border-radius:24px;text-align:center;background:rgba(20,6,6,.5);font-family:sans-serif"><span style="display:block;font-size:11px;opacity:.85;color:#e8ded0">PV Temp.</span><b style="font-size:18px;color:#5ec8f5">3</b></span></div>

- Scheda del **personaggio**: prende il posto della cella vuota accanto a Fabula. Scheda di una **creatura**: una nuova riga sotto quella di taglia e velocità. Se non trova nessuno dei due punti, non appare.
- Il campo numerico (minimo 0) scrive al cambio; per chi non possiede l'attore è disattivato.
- **Clic sul titolo «PV Temp.»**: sinistro +1, destro −1, con **Maiusc** ±5. Il numero cambia subito e una serie di clic è una scrittura sola (stessa serie dei pulsanti del Tracker, perché la chiave è la stessa).
- Nel Tracker la riga PV Temp. ha i pulsanti −1 / +1 ([stato.md](stato.md#pv-temporanei)).

## Barra PV sotto i token

La barra sotto il token è disegnata come quella delle card del party. La barra del sistema si riempie al crescere del danno; questa è **piena a PG illeso e si svuota man mano che si fa male**.

<table style="background:#14101c;padding:6px"><tr><td><span style="position:relative;display:inline-block;width:220px;height:14px;border:1px solid #000;border-radius:2px;overflow:hidden"><span style="position:absolute;left:0;top:0;bottom:0;width:220px;background:rgba(0,0,0,.55)"></span><span style="position:absolute;left:0;top:0;bottom:0;width:220.0px;background:rgb(76,196,106);border-right:1px solid #000;border-radius:2px"></span></span></td><td style="padding-left:12px"><sub>illeso: 17 / 17</sub></td></tr><tr><td><span style="position:relative;display:inline-block;width:220px;height:14px;border:1px solid #000;border-radius:2px;overflow:hidden"><span style="position:absolute;left:0;top:0;bottom:0;width:220px;background:rgba(0,0,0,.55)"></span><span style="position:absolute;left:0;top:0;bottom:0;width:155.3px;background:rgb(172,175,72);border-right:1px solid #000;border-radius:2px"></span></span></td><td style="padding-left:12px"><sub>12 PV rimasti su 17</sub></td></tr><tr><td><span style="position:relative;display:inline-block;width:220px;height:14px;border:1px solid #000;border-radius:2px;overflow:hidden"><span style="position:absolute;left:0;top:0;bottom:0;width:220px;background:rgba(0,0,0,.55)"></span><span style="position:absolute;left:0;top:0;bottom:0;width:103.5px;background:rgb(238,154,49);border-right:1px solid #000;border-radius:2px"></span></span></td><td style="padding-left:12px"><sub>8 su 17, appena sotto la met&agrave; (ferito)</sub></td></tr><tr><td><span style="position:relative;display:inline-block;width:220px;height:14px;border:1px solid #000;border-radius:2px;overflow:hidden"><span style="position:absolute;left:0;top:0;bottom:0;width:220px;background:rgba(0,0,0,.55)"></span><span style="position:absolute;left:0;top:0;bottom:0;width:25.9px;background:rgb(216,82,56);border-right:1px solid #000;border-radius:2px"></span></span></td><td style="padding-left:12px"><sub>2 su 17</sub></td></tr><tr><td><span style="position:relative;display:inline-block;width:220px;height:14px;border:1px solid #000;border-radius:2px;overflow:hidden"><span style="position:absolute;left:0;top:0;bottom:0;width:220px;background:rgba(0,0,0,.55)"></span><span style="position:absolute;left:0;top:0;bottom:0;width:155.3px;background:rgb(172,175,72);border-right:1px solid #000;border-radius:2px"></span><span style="position:absolute;left:155.3px;top:0;bottom:0;width:64.7px;background:#5ec8f5;opacity:.95;border-radius:2px"></span><svg width="64.7" height="14" style="position:absolute;left:155.3px;top:0"><defs><pattern id="hb5" width="6.24" height="10.80" patternUnits="userSpaceOnUse"><polygon points="6.24,5.40 3.12,7.20 0.00,5.40 -0.00,1.80 3.12,0.00 6.24,1.80" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="1"/><polygon points="3.12,10.80 0.00,12.60 -3.12,10.80 -3.12,7.20 -0.00,5.40 3.12,7.20" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="1"/><polygon points="9.35,10.80 6.24,12.60 3.12,10.80 3.12,7.20 6.24,5.40 9.35,7.20" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="1"/></pattern></defs><rect width="64.7" height="14" fill="url(#hb5)"/></svg></span></td><td style="padding-left:12px"><sub>12 su 17 + 5 di scudo</sub></td></tr><tr><td><span style="position:relative;display:inline-block;width:220px;height:14px;border:1px solid #000;border-radius:2px;overflow:hidden"><span style="position:absolute;left:0;top:0;bottom:0;width:220px;background:rgba(0,0,0,.55)"></span><span style="position:absolute;left:0;top:0;bottom:0;width:140.0px;background:rgb(134,183,86);border-right:1px solid #000;border-radius:2px"></span><span style="position:absolute;left:140.0px;top:0;bottom:0;width:80.0px;background:#5ec8f5;opacity:.95;border-radius:2px"></span><svg width="80.0" height="14" style="position:absolute;left:140.0px;top:0"><defs><pattern id="hb6" width="6.24" height="10.80" patternUnits="userSpaceOnUse"><polygon points="6.24,5.40 3.12,7.20 0.00,5.40 -0.00,1.80 3.12,0.00 6.24,1.80" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="1"/><polygon points="3.12,10.80 0.00,12.60 -3.12,10.80 -3.12,7.20 -0.00,5.40 3.12,7.20" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="1"/><polygon points="9.35,10.80 6.24,12.60 3.12,10.80 3.12,7.20 6.24,5.40 9.35,7.20" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="1"/></pattern></defs><rect width="80.0" height="14" fill="url(#hb6)"/></svg></span></td><td style="padding-left:12px"><sub>14 su 17 + 8 di scudo: la scala si allarga a 22</sub></td></tr></table>

| Aspetto | Regola |
| --- | --- |
| Colore | si mescola in modo continuo con la percentuale di PV rimasti: **rosso** a 0, **arancione** a metà (ferito), **verde** al massimo. I tre colori sono quelli della skin delle card (letti dal primo `.cu-host` presente); se non c'è nessuna card, quelli di base: verde `#4cc46a`, arancione `#f0a030`, rosso `#d03a3a` |
| Scudo | disegnato **dopo** i PV rimasti, in azzurro `#5ec8f5` con un nido d'ape di esagoni bianchi trasparenti; gli esagoni sono tagliati ai bordi della barra, non schiacciati |
| Scala | se PV rimasti e scudo insieme superano il massimo, la scala si allarga (come sulle card) |
| Misure | altezza `max(passo della griglia / 12, 8)`, moltiplicata per 1,6 se il token è alto due caselle o più; stessi contenitore, posizione e bordo del sistema |
| Senza massimo | la barra la disegna il sistema |
| Aggiornamento | un cambio dello scudo non tocca l'attributo della barra, quindi i token dell'attore vengono rifatti a parte (`updateActor` sul flag `tempHp`) |

**Se il sistema cambia.** La barra sostituisce `Token#_drawDamageBar` solo se trova `_resetVitalsBar` e `_setVitalsBarPosition`; se un aggiornamento del sistema li rinomina, il modulo scrive un avviso in console e le barre restano quelle del sistema.

## Badge delle specializzazioni sul token

Le specializzazioni **assegnate a mano** (flag `specializations`) compaiono come piccoli dischi in alto a destra del token, da destra verso sinistra. Non conta l'attributo più alto: per un mostro non dice niente, quindi senza assegnazione non c'è nessun badge.

<table><tr valign="middle"><td><span style="position:relative;display:inline-block;width:110px;height:110px;border-radius:8px;background:#14101c url(../../art/pg/alsa/alsa-token.png) center/cover;border:1px solid rgba(128,128,128,.45)"><span style="position:absolute;top:2px;left:2px;width:18px;height:18px;border-radius:50%;background:#c0392b;border:1px solid #000"></span><span style="position:absolute;top:2px;left:22px;width:18px;height:18px;border-radius:50%;background:#8e44ad;border:1px solid #000"></span><span style="position:absolute;top:2px;right:2px;width:20px;height:20px;box-sizing:border-box;border-radius:50%;border:2px solid #7fc8f8;background:rgba(0,0,0,.75);color:#fff;font:700 9px/16px sans-serif;text-align:center">Vol</span><span style="position:absolute;top:2px;right:24px;width:20px;height:20px;box-sizing:border-box;border-radius:50%;border:2px solid #f09040;background:rgba(0,0,0,.75);color:#fff;font:700 9px/16px sans-serif;text-align:center">Por</span></span></td><td style="padding-left:14px"><sub>in alto a destra, da destra verso sinistra: i badge delle specializzazioni assegnate (disco scuro, anello del colore della specializzazione, sigla al posto dell&rsquo;icona);<br/>in alto a sinistra: le icone di stato di Foundry</sub></td></tr></table>

| Aspetto | Regola |
| --- | --- |
| Disco | nero al 75%, anello del colore della specializzazione, icona FontAwesome bianca (Font Awesome 6 Pro; Free se manca), nitida anche con il canvas ingrandito |
| Misura | come le icone di stato (letta da una già disegnata, altrimenti un quinto del passo della griglia), ridotta se i badge sono tanti, minimo 12 px |
| Posizione | angolo in alto a destra; le icone di stato di Foundry partono invece dall'alto a sinistra |
| Vita | sono figli del token: si muovono, si scalano, si nascondono e spariscono con lui |
| Ridisegno | quando cambiano misura del token, attore, icone di stato, flag `clustersomnia` dell'attore o la libreria; l'aspetto di ogni voce (icona, colore) è nella chiave, quindi modificare la libreria li rifà |

`refreshToken` scatta molte volte al secondo; il ridisegno si ferma subito se non è cambiato niente di rilevante. Chi aggiunge qualcosa che cambia i badge deve chiamare `sync` con `force`.

## Suggerimenti sul token

Foundry non dà un suggerimento alle icone di stato e i badge sono disegnati nel canvas. Il modulo li cerca dal puntatore sopra tutto il canvas (non con ascoltatori sugli sprite), perché un token ritaglia i figli sul proprio rettangolo e le icone oltre il bordo non avrebbero mai un passaggio del mouse.

<table><tr valign="top"><td style="padding-right:16px"><span style="display:block;max-width:240px;box-sizing:border-box;padding:6px 9px;border-radius:5px;background:rgba(10,10,14,.94);border:1px solid #666;color:#eee;font:12px/1.35 sans-serif;box-shadow:0 2px 8px #000a"><strong style="display:block">Volante</strong>Impone svantaggio ai colpi contro di lui, tranne a chi &egrave; Volante o ha Portata.</span><br/><sub>badge di specializzazione: nome e testo dell&rsquo;effetto</sub></td><td><span style="display:block;max-width:240px;box-sizing:border-box;padding:6px 9px;border-radius:5px;background:rgba(10,10,14,.94);border:1px solid #666;color:#eee;font:12px/1.35 sans-serif;box-shadow:0 2px 8px #000a"><strong style="display:block">Ferito</strong>Testo della descrizione dello stato, tagliato a 300 caratteri.</span><br/><sub>icona di stato</sub></td></tr></table>

| Elemento | Titolo | Testo |
| --- | --- | --- |
| Badge | nome della specializzazione | il testo dell'effetto; per le quattro base «Attributo più alto: <attributo>.» |
| Icona di stato | nome dell'effetto | la sua descrizione, tagliata a 300 caratteri |

- Il suggerimento segue il puntatore e resta dentro la finestra; compare solo per token visibili.
- La descrizione di uno stato è `statusDescription` ([persistenza.md](persistenza.md#descrizioni-degli-stati)).

## Dove tocca il codice

| Cosa | Dove |
| --- | --- |
| PV temporanei: valore, hook del danno, casella sulla scheda | `scripts/temp-hp.js` (`tempHp`, `setTempHp`, hook `preUpdateActor`, hook `renderActorSheet`) |
| barra PV dei token | `scripts/token-bar.js` (`drawHpBar`, `hpColor`, `drawHoneycomb`) |
| badge delle specializzazioni | `scripts/token-specializations.js` (`sync`, `refreshTokenSpecializations`) |
| suggerimenti | `scripts/token-specializations.js` (`hoverStatus`, `showTip`, `syncStatusTips`) |
| descrizioni degli stati | `statusDescription` in `scripts/persistence.js` |
| stile della casella sulla scheda | `styles/tracker.css` (`.cs-temphp`) |
