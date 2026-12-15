# Zone di combattimento

Le **Regions** della scena fanno da zone: si disegnano con gli strumenti nativi di Foundry (barra a sinistra, livello Regioni) e il modulo le legge. Codice: `scripts/zones.js`.

## Alleati e nemici

Ogni combattente è **alleato** o **nemico**. Nel Combat Tracker, accanto ai controlli di ogni riga, c'è un pulsante (scudo verde = alleato, pugno rosso = nemico): il GM lo clicca per cambiare. Senza scelta, un `character` è alleato e tutto il resto nemico. Il dato è il flag `clustersomnia.side` del combattente.

Le regole valgono solo per i token che sono combattenti dell'incontro attivo nella scena; fuori dal combattimento gli effetti automatici vengono tolti.

## Affiancamento (talento "Affiancamento")

Chi ha il talento riceve **+1 precisione per ogni altro alleato che condivide una zona con lui, massimo +2** (effetto sulla chiave `system.bonuses.attack.modifier.all`, che il sistema somma sia alle armi sia alle magie d'attacco). Gli alleati contano anche senza il talento, e contano tutti i combattenti (anche sconfitti).

L'effetto "Affiancamento +N" è del modulo (flag `clustersomnia.auto = "flank"`) e compare da solo anche come freccia nelle card del party.

> I due effetti manuali del talento ("Affiancamento +1" / "+2") vanno **spenti o tolti**, altrimenti il bonus vale doppio. All'avvio il GM riceve un avviso se ne trova di accesi.

## Accerchiamento (talento "Accerchiamento")

1. Si seleziona il proprio token, si punta un nemico che è nella stessa zona e si clicca il pulsante a forma di bersaglio nel **Token HUD**. Il costo (un'azione di movimento) lo gestisce il tavolo.
2. Il legame è il flag del token `clustersomnia.surround` (id del bersaglio) e compare come effetto informativo "Accerchiamento: <nome>".
3. Gli attacchi di chi accerchia **contro quel bersaglio** hanno **+1 boon**; contro altri no. Il boon viene sommato ai boon passati a `rollItemAttack` (la card lo mostra come "Dialog Input").
4. Il legame cade quando: uno dei due esce dalla zona condivisa, nella zona non resta **nessun altro alleato** (non per forza quello che l'aveva reso possibile), il bersaglio sparisce dall'incontro. Cliccare di nuovo il pulsante senza bersaglio (o sullo stesso) lo toglie; puntare un altro nemico e cliccare lo sostituisce.

## Come funziona

Il GM attivo **ricalcola tutto da zero** dopo ogni cambio (token, regioni, combattenti, talenti): confronta gli effetti che dovrebbero esserci con quelli presenti e corregge la differenza (`reconcile`). Non reagisce ai singoli eventi di ingresso/uscita, perché Foundry può emetterli doppi. Il lavoro è seriale (`run`): i cambi che arrivano durante un ricalcolo si fondono in un solo passaggio in più. Un token senza attore valido viene saltato.

I giocatori non scrivono effetti: cambiano solo il flag sul proprio token e il GM fa il resto.

## Impostazioni di una zona

Non c'è una finestra a parte: le impostazioni stanno nella finestra nativa della Regione, che ha due schede in alto, **Regione** (le sue Identità, Forme e Comportamenti, invariate) e **Zona** (le quattro sotto-schede: Generale con limite e collegamenti; Terreno e visibilità; Aure; Aspetto della zona, con Salva e Annulla propri, senza chiudere la Regione). La finestra si apre larga 560 px. Si aprono già sulla scheda Zona dal pulsante a scacchiera in ogni riga della **legenda Regioni** (accanto a quello nativo di configurazione), da quello nella colonna **Regioni** della barra a sinistra (con una regione selezionata), o da codice con `openZoneSettings(region)`; se la finestra della Regione è già aperta, viene portata davanti e messa su quella scheda. Tutti i pannelli restano nella pagina (nascosti), quindi un solo form salva tutto. Il modulo è la classe `ZoneForm`; i suoi pulsanti usano `data-zact`, non `data-action`, perché nella finestra della Regione i `data-action` appartengono a Foundry, e i suoi campi puntano a un form inesistente (`form="cs-zone-detached"`) così il form della Regione non li invia come campi sconosciuti. Codice: `scripts/zone-config-app.js`; dati in `scripts/zone-data.js`, flag `clustersomnia.zone` della regione: `{ limit, auras, links, look, terrain, difficult, obscure, paint }`.

### Aure e libreria delle aure

Le aure si creano **una volta sola** nella **libreria** e poi si scelgono zona per zona. La libreria si apre con l'**ingranaggio** accanto al titolo "Aure" nella finestra della zona (`scripts/aura-library-app.js`, impostazione del mondo `zoneAuras`, solo GM).

Un'aura è: un nome, un'icona (clic sull'icona per cambiarla), **per chi vale** (tutti, solo alleati, solo nemici, secondo il lato del Combat Tracker) e **uno o più effetti**. Un effetto è una voce dell'elenco con un valore:

| Gruppo | Voci | Valore |
|---|---|---|
| Attacco | vantaggi (tutti, armi, magie), bonus al tiro per colpire (tutti, armi, magie), danno extra (tutti, armi, magie) | intero con segno / dadi, per esempio `1d6` |
| Prove | vantaggi (tutte, Forza, Agilità, Intelletto, Volontà, Percezione) | intero con segno |
| Difesa e movimento | vantaggi di difesa (tutto, armi, magie), difesa (valore), velocità | intero con segno |
| Altro | una chiave di effetto del sistema scritta a mano | come sopra |

Per i vantaggi il segno meno dà svantaggi. Nell'elenco il numero è giallo se positivo e viola se negativo. Si lavora su una bozza e si scrive solo con **Salva**.

Nella finestra della zona un menu elenca le aure della libreria non ancora usate lì; **Aggiungi** la mette nella zona, la X la toglie. Modificare un'aura nella libreria cambia tutte le zone che la usano; eliminarne una usata chiede conferma.

Chi sta nella zona (e rientra nel "per chi vale") riceve un effetto del modulo "Zona: Nome dell'aura" con tutti i cambi dell'aura; esce e sparisce. Come per il resto, solo per i combattenti dell'incontro attivo.

### Terreno e visibilità

Dalla sezione **Terreno e visibilità** della finestra della zona. Segue la sezione 7 del regolamento ("Colori dei terreni").

| Terreno | Colore | Effetto automatico (in combattimento) |
|---|---|---|
| Normale | nessuno | niente |
| Accovacciarsi | verde | solo un'indicazione |
| Dislivello | viola | solo un'indicazione (si salta o ci si arrampica) |
| Acqua | blu | conta come **terreno difficile** |
| Sfavorevole | giallo | **1 svantaggio a tutti i tiri** (attacchi e prove) di chi è nella zona |
| Favorevole | rosa | **1 vantaggio a tutti i tiri** di chi è nella zona |
| Non attraversabile | nero | l'anteprima del trascinamento lo segnala; non blocca |

- **Terreno difficile**: l'interruttore a parte. Uscirne costa il doppio del movimento (vedi l'anteprima). L'acqua lo è già.
- **Oscuramento**: Nessuno, Parziale (1 svantaggio ai tiri legati alla vista: attacchi e Percezione), Pesante (2), Totale (chi è nella zona riceve lo stato **Accecato** del sistema).

Terreno e oscuramento toccano **tutti** i combattenti nella zona, qualunque lato. Come le aure, sono effetti del modulo ("Zona: Sfavorevole", "Zona: Pesante"…), ricalcolati dal GM attivo, che spariscono quando si esce dalla zona.

### Colore e bordo

Ogni zona si vede sulla mappa **a tutti**, anche con la regione non visibile ai giocatori: un **bordo** e un leggero **colore dentro** (sotto i token), per qualunque forma: rettangoli, cerchi, poligoni. In "Aspetto della zona":

- **Colore**: di default quello del terreno, altrimenti quello della Regione; si può scegliere un colore proprio ("automatico" lo toglie);
- **Riempimento**: 0-80%, di default 12% (60% per il terreno nero);
- **Bordo visibile**: acceso di default, con lo **spessore** da 1 a 16 px.

Una zona che il GM rende visibile **solo a lui** (visibilità della Regione) resta nascosta ai giocatori. Attenzione: **ogni Regione della scena riceve il bordo**, anche se non la usi come zona; per toglierlo spegni "Bordo visibile" e porta il riempimento a 0.

### Aspetto: sfondo e animazione

Sia la **zona** (sezione "Aspetto della zona") sia ogni **aura della libreria** ("Aspetto dell'aura") hanno due campi, con i file caricati da te (il modulo non ne crea):

- **Sfondo**: un'immagine **sotto i token**, ritagliata sulla forma della zona (anche cerchi, poligoni, buchi), con la sua opacità.
- **Animazione**: una GIF, un WebP animato, un APNG o un video **WebM** (anche con trasparenza) **sopra i token**, con opacità e **Fusione**: "Normale" oppure "Luce", che fa sparire il nero (utile per fulmini o fuoco registrati su nero, senza trasparenza).

Il file riempie il riquadro della zona senza deformarsi (il resto è ritagliato). Se la zona ha delle aure, i loro sfondi e le loro animazioni si disegnano dopo quelli della zona, nell'ordine in cui le aure sono elencate. Luci e nebbia della scena coprono anche questi livelli. Una zona visibile solo al GM resta tale. Sono solo grafica: non cambiano le regole.

Si scelgono con il selettore file di Foundry (clic sull'anteprima) o scrivendo il percorso. Solo file del mondo: un indirizzo con `http:` o `//` viene scartato.

### Limite di persone

Se impostato, a un **giocatore** il movimento di un token verso una zona piena viene annullato, con un avviso. Il **GM** passa comunque, con avviso. Nell'angolo della zona compare "n/limite". Conta ogni token nella zona, non solo i combattenti.

Limiti noti: si controlla solo dove finisce il movimento; due token trascinati insieme nell'ultimo posto passano entrambi.

### Collegamenti

Si spuntano le altre zone della scena. Una linea tratteggiata sulla mappa (visibile a tutti) unisce i centri delle zone collegate. Il collegamento è simmetrico: spuntarlo su una zona lo scrive anche sull'altra. Non limita il movimento: serve a contare i movimenti (sotto).

### Anteprima del movimento

Trascinando un token (`scripts/zone-drag.js`), prima di rilasciare compare:

- sulla mappa, una **linea** dal token attraverso le zone da attraversare, con una **tappa numerata** nel centro di ogni zona entrata;
- sopra il token, un **cartellino** (sopra a tutto il resto) con il **costo in movimenti**, il nome della zona di arrivo e qualche riga. Si ingrandisce con lo zoom della mappa per restare leggibile.

**Quanto costa.** Un movimento per ogni zona che il token lascia, **due** per una zona di terreno difficile. La riga sotto il nome dice cosa basta (regolamento, sezione 7):

| Riga | Quando |
|---|---|
| Muovi | un movimento (due zone se Veloce: Velocità 14 o più, oppure la specializzazione Veloce assegnata) |
| Correre | fino a due zone |
| Correre + Muovi | fino a tre zone (quattro se Veloce); è l'unico modo per uscire da una zona se il token è **Rallentato** |
| Troppo lontano (rosso) | serve di più |

Altre righe: "Esce da terreno difficile"; "Veloce: movimento doppio (il prossimo è normale)". Il modulo alterna da solo (flag del token `fastDoubled`, scritto da `scripts/zone-fast.js`): per un Veloce anche **correre è un movimento**, e il doppio non si fa due volte di fila. Con il doppio disponibile: Muovi 2 zone, Correre 3, Correre + Muovi 4. Dopo un doppio: Muovi 1, Correre 2 (un movimento normale ricarica il doppio), Correre + Muovi resta 4 (la corsa normale ricarica, il movimento è il doppio) e lascia il doppio usato. Il flag si azzera a fine combattimento. In combattimento, nel **turno rapido** del token (`actor.system.fastturn`: un movimento o un'azione) "Correre + Muovi" non viene offerto; **"Attacchi gratuiti: 1d3−1"** in rosso (sotto), oppure "Ritirata: niente attacchi gratuiti" se il token ha lo stato Ritirarsi.

| Cartellino | Significato |
|---|---|
| numero giallo e linea gialla | raggiungibile con quel costo |
| 0, "Resta in Zona" | stessa zona |
| × rosso, "Nessun collegamento" | nessuna catena di collegamenti le unisce (linea rossa tratteggiata) |
| × rosso, "Non attraversabile" | la zona di arrivo è nera; una zona nera non fa nemmeno da passaggio |
| × rosso, "Non può muoversi: Stordito" | il token ha uno stato che glielo impedisce (Stordito, Sorpreso, Svenuto, Addormentato, Compulso, Immobilizzato, Morto, Morente, Incapacitato) |
| rosso, "Piena 3/3" | la zona di arrivo è al limite |
| solo "Entra in Zona" | il token parte fuori da ogni zona: niente da contare |

L'anteprima **non blocca nulla**: dice soltanto. Il blocco resta quello del limite di persone al rilascio. Fuori da una zona (nessuna zona sotto il token) non compare niente.

### Attacchi gratuiti

Regolamento: uscire da una zona senza ritirarsi innesca attacchi gratuiti da **1d3 − 1** creature della zona lasciata. Quando un combattente **finisce** un movimento fuori da una zona, il client che l'ha mosso tira 1d3−1 per ogni zona lasciata (quelle della catena di collegamenti attraversata) e scrive **una carta in chat**: il tiro, quanti attacchi gratuiti, e quali tra gli avversari presenti sono **proposti** (a caso). **Il GM decide chi attacca davvero.**

Niente tiro se: il token non è nel combattimento, ha lo stato **Ritirarsi** (si può mettere dall'HUD del token per Ritirata o Disingaggio), nella zona lasciata non ci sono avversari in grado di agire, o l'impostazione del mondo "Attacchi gratuiti all'uscita dalle zone" è spenta. Non distingue un'uscita volontaria da uno spostamento forzato: in quel caso si cancella la carta. Codice: `scripts/zone-free-attacks.js`.

### Distanza, aree e "Scegli bersagli" (armi, incantesimi, talenti)

`scripts/item-area.js` aggiunge alla scheda di armi, incantesimi e talenti due blocchi di chip, come le opzioni di cura: **Distanza**, da sola (serve anche a una pistola o a un colpo singolo), e **Area** (forma, misura, impatto, aree, chi colpisce). Negli incantesimi la distanza sta sotto "Bersaglio" e l'area sotto il testo "Area"; nelle armi stanno prima di "Mani", nei talenti sotto "Usi". La sezione "Measured Template" del sistema è nascosta: forma e misura si scelgono nel blocco Area e finiscono negli stessi campi del sistema (`activatedEffect.target`), così i dati del compendio restano validi.

| Riga | Flag | Valori | Significato |
|---|---|---|---|
| Forma | `activatedEffect.target.type` | Cubo, Sfera, Cilindro, Cono, Linea | la forma dell'area; il chip acceso si spegne con un clic; cerchio vale cilindro, emisfero sfera, quadrato cubo |
| Misura (m) | `activatedEffect.target.value` | numero | raggio, lato o lunghezza secondo la forma |
| Distanza | `rangeZones` | Corta (0), Media (fino a 1), Lunga (fino a 3), Estrema (senza limite, salvata come 99) | quanto lontano da chi usa può **originare** il colpo o l'area, in zone; **una sola scelta** (il chip acceso si spegne con un clic); vuoto = la sua zona |
| Impatto | `areaReach` | come la distanza | quanto lontano dall'**origine** può arrivare l'area (Corta = la sola zona di origine); una sola scelta; vuoto = Corta |
| Aree (zone) | `areaZones` | numero da 1 | fino a quante zone copre in una volta (l'origine conta come la prima, se è stata scelta); il sorteggio può partire con un numero qualsiasi di zone da una al massimo; campo numerico come la misura; vuoto = una |
| Colpisce | `areaWho` | Tutti, Alleati, Nemici, Tutti + lanciatore | chi può essere colpito; predefinito Tutti, che lascia fuori chi usa l'oggetto (nessun flag); "Tutti + lanciatore" include anche lui |

Una meteora Lunga, con impatto Medio e 3 aree, cade al massimo a 3 zone da chi la lancia e colpisce al massimo 3 zone, nessuna a più di 1 zona da dove è caduta. Un attacco a distanza ha solo la Distanza: parte da lontano e, senza area, nessuno viene sorteggiato.

**Controllo di portata.** Quando si usa un'arma, un incantesimo o un talento che ha la Distanza impostata (e nessuna area) contro un bersaglio, il modulo conta le zone tra chi lo usa e il primo bersaglio. Se sono più della distanza (Corta 0, Media 1, Lunga 3), compare un avviso, per esempio "Nemico B1 è fuori portata: a 1 zona, Pistola ha distanza Corta (la zona stessa)"; se nessuna catena di collegamenti unisce le due zone, lo dice. Non blocca il tiro. Estrema non ha limite. Gli oggetti senza Distanza non sono controllati: per le armi da mischia basta impostare Corta (stessa zona).

In chat la card mostra i blocchi "Area d'effetto", "Distanza", "Impatto" e "Aree colpite" (quelli impostati). **Scegli bersagli** (`scripts/pick-targets.js`) compare solo con un'area impostata (aree, impatto o chi colpisce) e prende il posto del pulsante "Piazza template"; con la sola distanza la card è solo informativa e il pulsante del sistema resta. La finestra:

1. chi usa l'oggetto è il token della card (o il primo token del suo attore nella scena); le distanze in zone si contano sui collegamenti tra zone (`linkGraph`) a partire dalle zone in cui sta;
2. la finestra mostra ciò che conta (cosa colpisce l'oggetto, quante creature, chi) e fa scegliere distanza, impatto e numero di aree tra le opzioni dell'oggetto; le zone si **cliccano sulla mappa** (con una distanza oltre la zona di chi lancia il primo clic è l'**origine**, segnata da una stella, che conta come prima zona dell'area; le altre devono stare entro l'impatto da essa; con Corta l'origine è la sua zona e non si sceglie) (`scripts/zone-picker.js`): quelle scegliibili si illuminano in ambra con un leggero pulsare, le scelte si riempiono e portano il numero d'ordine (clic per toglierle, o la X nella finestra), le altre si scuriscono e, passandoci sopra, un'etichetta dice in breve perché non vanno bene (fuori portata, nessun collegamento, già scelte tutte); mentre si sceglie il clic sinistro sulla mappa non seleziona né sposta token, e chiudere la finestra termina la scelta;
3. **un solo sorteggio** sceglie chi è colpito tra tutte le creature delle zone scelte (i morti sono esclusi, e anche chi usa l'oggetto salvo "Tutti + lanciatore"; "Alleati" e "Nemici" restringono la rosa). Come si sceglie dipende dall'impostazione del mondo "Effetti ad area: come si scelgono i colpiti" (alleati e nemici sono quelli di chi usa l'oggetto; dentro un gruppo ogni creatura ha la stessa probabilità; se un gruppo finisce, il resto viene dall'altro): **Casuale** (predefinita) per ogni bersaglio tira prima se è alleato o nemico e poi chi; **Nemici in priorità** 2 nemici, poi alleato, nemico, alleato… (con 5 bersagli: N N A N A); **Metà nemici** metà dei bersagli per difetto sono nemici, gli altri tirano prima il gruppo e poi chi. Con 5 bersagli su 4 alleati e 4 nemici: Nemici in priorità dà sempre 3 nemici e 2 alleati, Metà nemici almeno 2 nemici;
4. quanti ne colpisce lo dà la forma del template misurato dell'oggetto (`areaMax`, modalità attiva); senza template, tutti;
5. i colpiti diventano i bersagli di chi ha cliccato e una card dice chi è stato colpito e chi risparmiato.

Forma e misura vengono dal blocco Area (le 242 magie del compendio le hanno già compilate); la mappa non le usa. Cerchio conta come cilindro, emisfero come sfera, quadrato come cubo; la linea non ha larghezza nel template, quindi in classica vale 1 creatura (larghezza 1). Gli helper `rangeZonesOf`, `areaZonesOf`, `areaWhoOf` sono esportati per il futuro selettore delle zone candidate.

### Effetto ad area

Il pulsante a forma di scoppio nella colonna **Regioni** della barra a sinistra (solo GM) apre `scripts/zone-area-app.js`. Regolamento: il numero di creature colpite in una zona dipende dalla forma.

L'impostazione del mondo **Effetti ad area: creature colpite** (`zoneAreaMode`) sceglie come si contano.

| Forma | Classica (predefinita) | Calcolata |
|---|---|---|
| Sfera | raggio | raggio |
| Cilindro | raggio (l'altezza non conta nelle zone) | raggio |
| Cubo | il lato | il lato |
| Cono | lunghezza − 1 | due terzi della lunghezza |
| Linea | larghezza − 1 | un terzo della lunghezza |
| Tutta la zona | tutti | tutti |

La classica è il regolamento (con il cubo, che il regolamento ufficiale non prevede), minimo 1 e nessun tetto. La calcolata arrotonda sempre per difetto, ha minimo 1 e nessun tetto: è tarata sul rango delle magie ad area del compendio contro creature (potenza = creature × danno ed effetti, per gittata, durata, affidabilità e limiti) perché nessuna forma sia molto più forte delle altre. La misura della linea nella finestra è la larghezza in classica e la lunghezza in calcolata. Codice: `areaMax` in `scripts/zone-area-app.js`.

## Scheda di zona al passaggio del mouse

`scripts/zone-summary.js` racconta in frasi cosa fa una zona (terreno e cosa comporta, terreno difficile, oscuramento, aure con i loro effetti, collegamenti, chi c'è dentro con la salute per il master). Fermando il mouse su una zona della mappa, senza token sotto e con qualsiasi strumento tranne quello delle Regioni, dopo mezzo secondo compare la scheda accanto al puntatore (`#clustersomnia-zonetip`, non prende mai il mouse). Se più zone si sovrappongono vince la più piccola; per i giocatori restano escluse le zone con visibilità «solo master». Si spegne con l'impostazione client «Zone: scheda al passaggio del mouse» (`zoneHover`).

Il colore della zona è l'unico accento: un bordo laterale spesso. Non salva nulla: legge `zoneOf`, la libreria delle aure e i token. Le stringhe sono sotto `CLUSTERSOMNIA.ZoneCard`.

## Spostare le zone

Con il livello Regioni aperto e lo strumento Seleziona (quello di default) si trascina una zona come un token: il clic la seleziona (Maiusc ne aggiunge), il trascinamento sposta tutte le zone selezionate insieme. Cambiano solo le forme della Regione; id, nome, impostazioni della zona e collegamenti restano, i token no (non si spostano con la zona). Maiusc durante il trascinamento aggancia a mezza casella, Esc annulla. Solo GM. Codice: `scripts/zone-move.js`.
