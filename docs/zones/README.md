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

Si aprono in quattro modi: il pulsante a scacchiera in ogni riga della **legenda Regioni** (accanto a quello nativo di configurazione), quello nella colonna **Regioni** della barra a sinistra (con una regione selezionata), quello nell'intestazione della finestra nativa della Regione, o da codice con `ZoneConfigApp.open(region)`. La finestra ha quattro schede (Generale: limite e collegamenti; Terreno e visibilità; Aure; Aspetto della zona). Tutti i pannelli restano nella pagina (nascosti), quindi un solo form salva tutto. L'azione delle schede si chiama `zoneTab`, perché `tab` è già un'azione di ApplicationV2. Codice: `scripts/zone-config-app.js`; dati in `scripts/zone-data.js`, flag `clustersomnia.zone` della regione: `{ limit, auras, links, look, terrain, difficult, obscure, paint }`.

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
| Muovi | un movimento (due zone se Veloce, Velocità 14 o più) |
| Correre | fino a due zone |
| Correre + Muovi | fino a tre zone; è l'unico modo per uscire da una zona se il token è **Rallentato** |
| Troppo lontano (rosso) | serve di più |

Altre righe: "Esce da terreno difficile"; "Veloce: non due turni di fila" (il modulo non lo conta); **"Attacchi gratuiti: 1d3−1"** in rosso (sotto), oppure "Ritirata: niente attacchi gratuiti" se il token ha lo stato Ritirarsi.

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

### Effetto ad area

Il pulsante a forma di scoppio nella colonna **Regioni** della barra a sinistra (solo GM) apre `scripts/zone-area-app.js`. Regolamento: il numero di creature colpite in una zona dipende dalla forma.

| Forma | Colpiti al massimo |
|---|---|
| Cono | lunghezza in metri − 1 (minimo 1) |
| Cilindro | raggio in metri |
| Linea | larghezza in metri − 1 (minimo 1) |
| Sfera | raggio in metri |
| Tutta la zona | tutti |

Si sceglie la zona (di default quella del token selezionato), la forma e la misura. Con un token selezionato si può limitare a **solo avversari** o **solo alleati** di quel token (il token stesso resta fuori). Se i bersagli sono più del massimo, **"Sorteggia i bersagli"** ne estrae a caso quanti servono, li imposta come **bersagli del GM** e, se la casella è accesa, scrive in chat chi è stato colpito e chi risparmiato. I morti sono esclusi.

Per sviluppatori: Foundry lega i callback di trascinamento quando disegna il token, quindi le funzioni `_onDragLeftMove` / `_onDragLeftDrop` / `_onDragLeftCancel` / `_onDragEnd` si avvolgono nell'hook `setup`, prima del disegno della scena (dopo non valgono per i token già sulla scena).

> Il flag si scrive sempre per intero con `setFlag`, non con `==zone`: se lo spazio dei flag del modulo non esiste ancora, Foundry salva quella chiave alla lettera.
