# Mosse unione

Ogni coppia di PG può avere una **mossa unione**: un oggetto (talento, magia, arma…) trascinato da un compendio. Quando la coppia la usa dal meter spende i punti unione, parte un'animazione a tutto schermo su ogni schermo e la mossa finisce in chat come un tiro normale. Indice generale: [../README.md](../README.md). Il meter e i costi stanno in [../union-meter/README.md](../union-meter/README.md); l'animazione e il suo aspetto, per intero, in [../../art/union/README.md](../../art/union/README.md).

I disegni di questa guida sono HTML inline, ricostruiti sui valori del CSS vero: sono fermi.

## Indice

1. [Cosa succede quando si usa una mossa](#1-cosa-succede-quando-si-usa-una-mossa)
2. [Assegnare le mosse](#2-assegnare-le-mosse)
3. [Il nome della mossa](#3-il-nome-della-mossa)
4. [Animazione e aspetto](#4-animazione-e-aspetto)
5. [Dove tocca il codice](#5-dove-tocca-il-codice)

---

## 1. Cosa succede quando si usa una mossa

**Aspetto**

<table style="background:#15121f;color:#ddd;border:1px solid rgba(128,128,128,.45);border-radius:6px;font:13px/1.35 sans-serif"><tr valign="top"><td style="padding:6px 10px;white-space:nowrap"><span style="display:inline-block;width:22px;height:22px;border-radius:50%;background:#2de0c4;color:#08201c;font:700 12px/22px sans-serif;text-align:center">1</span></td><td style="padding:6px 0"><b>clic su un compagno pronto</b><br/><span style="opacity:.8">nella card di un PG, la bolla di un compagno con cui ha almeno il costo in PU e la coppia non ha ancora usato la mossa.</span></td></tr><tr valign="top"><td style="padding:6px 10px;white-space:nowrap"><span style="display:inline-block;width:22px;height:22px;border-radius:50%;background:#2de0c4;color:#08201c;font:700 12px/22px sans-serif;text-align:center">2</span></td><td style="padding:6px 0"><b>il GM scala i PU</b><br/><span style="opacity:.8"><code>requestOperation("use")</code>: costo a entrambi i PG, coppia segnata come usata, e per la mossa «Zero» il fuoco di Alsa.</span></td></tr><tr valign="top"><td style="padding:6px 10px;white-space:nowrap"><span style="display:inline-block;width:22px;height:22px;border-radius:50%;background:#2de0c4;color:#08201c;font:700 12px/22px sans-serif;text-align:center">3</span></td><td style="padding:6px 0"><b>sul client di chi ha cliccato</b><br/><span style="opacity:.8"><code>useUnionMove(a, b)</code>: cerca la mossa assegnata e la sua copia su una delle due schede.</span></td></tr><tr valign="top"><td style="padding:6px 10px;white-space:nowrap"><span style="display:inline-block;width:22px;height:22px;border-radius:50%;background:#2de0c4;color:#08201c;font:700 12px/22px sans-serif;text-align:center">4</span></td><td style="padding:6px 0"><b>l'animazione parte su tutti</b><br/><span style="opacity:.8"><code>playUnionCutin(key, { broadcast: true })</code>, senza aspettare il tiro.</span></td></tr><tr valign="top"><td style="padding:6px 10px;white-space:nowrap"><span style="display:inline-block;width:22px;height:22px;border-radius:50%;background:#2de0c4;color:#08201c;font:700 12px/22px sans-serif;text-align:center">5</span></td><td style="padding:6px 0"><b>l'oggetto va in chat</b><br/><span style="opacity:.8">come un clic sulla scheda: talento, magia o arma tirano col sistema; altro, una card con la descrizione.</span></td></tr></table>

Dettagli che contano:

- **La coppia, non la mossa**: la mossa, l'art e le scelte sull'aspetto stanno sulla coppia (`unionMoves[chiave]`). La chiave sono gli id dei due PG in ordine alfabetico uniti da `|`: A+B e B+A sono la stessa coppia.
- **La copia sulla scheda non si crea mai**. `useUnionMove` cerca l'oggetto già presente su una delle due schede, per origine (`flags.core.sourceId` o `_stats.compendiumSource` uguali all'uuid assegnato; le copie di versioni vecchie si riconoscono dal flag `clustersomnia.unionMove`). Vale ciò che l'utente ha modificato sulla scheda. Se nessuna delle due PG ha la copia (e l'utente non la possiede) compare un avviso: *«Mossa unione: "…" non è nella scheda di … né di …. Trascinala dal compendio su una delle due schede.»*, e il meter ha comunque speso i punti.
- **Chi tira**: la PG su cui si è cliccato se l'utente la possiede, altrimenti l'altra. Il tiro avviene sul client di chi ha cliccato, quindi i dialoghi del sistema e i bersagli sono i suoi.
- **Il limite sono i PU, non l'oggetto**: il sistema conta gli usi di un talento e i lanci di una magia e rifiuta oltre il massimo. Prima del tiro lo script azzera `system.uses.value` e `system.castings.value` dell'oggetto, così ogni volta si ricomincia da zero.
- **Cosa viene tirato**:

| Tipo di oggetto | Chiamata |
| --- | --- |
| `talent` | `actor.rollTalent(item.id)` |
| `spell` | `actor.rollSpell(item.id)` |
| `weapon` | `actor.rollWeaponAttack(item.id)` |
| altro, con `system.action.attack` | `actor.useItem(item, 0, 0)` |
| altro | card in chat con il nome e la descrizione dell'oggetto |

- **Coppia senza mossa**: `useUnionMove` restituisce `false`; il meter spende solo i punti e segna la coppia come usata, senza animazione né chat.

---

## 2. Assegnare le mosse

*Impostazioni del modulo → Mossa unione: assegna mosse → Assegna* (`UnionMovesApp`, menu riservato al GM). Una matrice a scala con i PG del meter (i personaggi con il talento «Punti Unione»): ogni coppia compare una volta, sopra la diagonale.

**Aspetto** (la cella in alto a sinistra con il mouse sopra; sotto, una cella vuota e una cella in cui si sta trascinando un oggetto)

<table style="background:#15121f;color:#ddd;border-collapse:collapse;border:1px solid rgba(128,128,128,.45)"><tr><td style="padding:6px 10px;"></td><th style="padding:6px 10px;"><div style="display:flex;flex-direction:column;align-items:center;gap:2px;font:11px sans-serif"><span style="width:26px;height:26px;border-radius:50%;background:#7a5a2a;border:1px solid rgba(128,128,128,.45);display:inline-block"></span><span>Diane</span></div></th><th style="padding:6px 10px;"><div style="display:flex;flex-direction:column;align-items:center;gap:2px;font:11px sans-serif"><img src="../../art/pg/quark/quark-token.png" alt="" style="width:26px;height:26px;border-radius:50%;object-fit:cover;border:1px solid rgba(128,128,128,.45)"><span>Quark</span></div></th></tr><tr><th style="padding:6px 10px;"><div style="display:flex;flex-direction:column;align-items:center;gap:2px;font:11px sans-serif"><img src="../../art/pg/alsa/alsa-token.png" alt="" style="width:26px;height:26px;border-radius:50%;object-fit:cover;border:1px solid rgba(128,128,128,.45)"><span>Alsa</span></div></th><td style="padding:8px 10px;"><div style="position:relative;width:44px;height:44px;margin:0 auto;border-radius:5px;box-sizing:border-box;display:flex;align-items:center;justify-content:center;background:#1c1512;border:1px solid #ff8a30"><img src="../../art/pg/alsa/alsa-token.png" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:4px"><span style="position:absolute;top:-6px;right:-6px;width:16px;height:16px;box-sizing:border-box;border-radius:50%;background:#7a2a1a;border:1px solid #ff8a30;color:#fff;font:9px/14px sans-serif;text-align:center">&#10005;</span><span style="position:absolute;top:-6px;left:-6px;width:16px;height:16px;box-sizing:border-box;border-radius:50%;background:#123a35;border:1px solid #2de0c4;color:#fff;font:9px/14px sans-serif;text-align:center">&#9998;</span><span style="position:absolute;bottom:-6px;right:-6px;width:16px;height:16px;box-sizing:border-box;border-radius:50%;background:#123a35;border:1px solid #2de0c4;color:#fff;font:9px/14px sans-serif;text-align:center">&#128444;</span><span style="position:absolute;bottom:-6px;left:-6px;width:16px;height:16px;box-sizing:border-box;border-radius:50%;background:#123a35;border:1px solid #2de0c4;color:#fff;font:9px/14px sans-serif;text-align:center">&#9654;</span></div></td><td style="padding:8px 10px;"><div style="position:relative;width:44px;height:44px;margin:0 auto;border-radius:5px;box-sizing:border-box;display:flex;align-items:center;justify-content:center;color:#8f7f70;background:#1c1512;border:1px dashed #5a4a3a;font:20px/1 sans-serif">+</div></td></tr><tr><th style="padding:6px 10px;"><div style="display:flex;flex-direction:column;align-items:center;gap:2px;font:11px sans-serif"><span style="width:26px;height:26px;border-radius:50%;background:#7a5a2a;border:1px solid rgba(128,128,128,.45);display:inline-block"></span><span>Diane</span></div></th><td style="padding:8px 10px;"></td><td style="padding:8px 10px;"><div style="position:relative;width:44px;height:44px;margin:0 auto;border-radius:5px;box-sizing:border-box;display:flex;align-items:center;justify-content:center;color:#ffb066;background:#3a211a;border:1px dashed #ff8a30;font:20px/1 sans-serif">+</div></td></tr></table>

| Gesto | Effetto |
| --- | --- |
| trascinare un oggetto sulla cella | assegna la mossa (solo `Item`: dal compendio o da una scheda). L'art e le scelte sull'aspetto della coppia restano |
| clic sull'icona dell'oggetto | apre la scheda dell'oggetto |
| X in alto a destra | toglie la mossa della coppia |
| immagine in basso a destra | sceglie l'art dell'animazione (sul tasto destro la toglie) |
| tavolozza in alto a sinistra | apre la finestra dell'aspetto (compare solo con un'art) |
| triangolo in basso a sinistra | anteprima dell'animazione, solo sul tuo schermo (compare solo con un'art) |
| mouse sulla cella | evidenzia i due PG nelle intestazioni |

I pulsanti tondi (16 px) compaiono al passaggio del mouse; l'immagine resta visibile quando l'art c'è. I dati sono nell'impostazione di mondo `unionMoves` `{ chiave: { uuid, name, img, art?, … } }` (i campi dell'aspetto sono nella guida dell'animazione). Per i giocatori Trusted il salvataggio passa dal client del GM: [../compendia/README.md](../compendia/README.md) (relay delle impostazioni).

---

## 3. Il nome della mossa

Le mosse unione si chiamano **«Titolo - N PU - Alsa/Diane»**. Il nome viene letto in due punti:

- **Card in chat**: l'intestazione (`.card-header .headertext`) mostra il titolo da solo e, sotto, in piccolo e attenuato, `N PU · Alsa/Diane`. Il nome degli altri oggetti non cambia.
- **Animazione**: il titolo va in grande, il costo in una pillola, la coppia sopra.

**Aspetto**

<table><tr valign="top"><td style="padding:4px 12px 4px 0"><sub>come arriva dal nome della mossa</sub><br/><div style="width:340px;max-width:100%;border:1px solid #5a4a3a;border-radius:4px;background:#2b211b;color:#e8dcc8;font:13px/1.35 sans-serif;padding:8px 10px;"><b>Notte in due - 3 PU - Diane/Quark</b></div></td><td style="padding:4px 0"><sub>come si legge nella card</sub><br/><div style="width:340px;max-width:100%;border:1px solid #5a4a3a;border-radius:4px;background:#2b211b;color:#e8dcc8;font:13px/1.35 sans-serif;padding:8px 10px;"><b style="display:block">Notte in due</b><span style="display:block;margin-top:2px;font-size:11px;font-weight:400;line-height:1.3;opacity:.7">3 PU · Diane/Quark</span></div></td></tr></table>

Il nome viene dall'oggetto com'è adesso (non da quello che aveva all'assegnazione): una mossa nascosta come «???» che poi riceve il suo nome vero si legge subito col nome nuovo (`currentMoveName`).

---

## 4. Animazione e aspetto

La mossa ha un'animazione a schermo intero, scelta dalla coppia: art, stile, texture, colori, trasparenza, posizione, entrata e uscita con una linea del tempo, tremolio, lampo, testo e suono, tutto con anteprima dal vivo nella finestra dell'aspetto, che può anche copiare l'aspetto di una coppia in un'altra o applicarlo a tutte. È descritta, con i disegni di ogni opzione, in [../../art/union/README.md](../../art/union/README.md). Ogni giocatore può spegnerla (*Mossa unione: animazione a schermo*) o spegnerne solo il suono (*Mossa unione: suono*), nelle impostazioni del modulo (per client).

---

## 5. Dove tocca il codice

| Cosa | Dove |
| --- | --- |
| uso della mossa (cerca la copia, azzera usi, tira, chat) | `useUnionMove` in `scripts/union-moves.js` |
| clic sulla bolla del compagno, spesa dei PU | `scripts/union-meter.js` (`requestOperation("use")`, operazione `use`) |
| finestra di assegnazione | `UnionMovesApp` in `scripts/union-moves.js`, `templates/union-moves.hbs` |
| nome «Titolo - N PU - …» in chat | hook `renderChatMessage` in `scripts/union-moves.js`, stile in `styles/tracker.css` (`.cs-move-title`, `.cs-move-meta`) |
| dati | impostazione di mondo `unionMoves` |
| animazione e finestra dell'aspetto | `scripts/union-cutin.js`, `scripts/union-look.js` |
