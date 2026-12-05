# Campo Minato

Clone del classico videogioco *Campo Minato* presente in varie versioni di **Windows**, sviluppato in **HTML, CSS e JavaScript** senza l'ausilio di framework esterni.

![Livello Principiante](screenshots/easy-level.png)

![Livello Intermedio](screenshots/medium-level.png)

![Livello Esperto](screenshots/expert-level.png)

![Livello Personalizzato](screenshots/custom-level.png)

## Caratteristiche principali

- **Estetica retrò Windows 95:** bordi 3D in rilievo/incassati, palette gestita tramite variabili CSS in `:root`, barra dei menu personalizzata (con apertura automatica al passaggio del mouse quando un menu è già aperto) e finestra modale **Informazioni su Campo Minato**.
- **Tre modalità di generazione della griglia:**
  - **Pura logica:** garantisce l'apertura iniziale su uno `0` e verifica tramite un *solver* che l'intero tabellone sia risolvibile per deduzione senza dover tirare a indovinare.
  - **Casuale:** generazione puramente casuale, con possibilità che anche il primo clic colpisca una mina.
  - **Partenza sicura:** protegge la prima apertura garantendo uno `0` iniziale, lasciando casuale il resto della mappa.
- **Livelli e griglia personalizzata:** *Principiante*, *Intermedio*, *Esperto* e **Personalizzato** con pannello dedicato (griglia da un minimo di `8x8` a un massimo di `30x24` celle e numero mine da `10` a `667`, con validazione automatica dei limiti).
- **Punti interrogativi (`?`):** attivabile o disattivabile dal menu *Partita* (attivo di default); quando attivo, il clic destro segue il ciclo **vuota → bandierina → `?` → vuota** (e viene pulito automaticamente se la cella viene rivelata).
- **Persistenza delle impostazioni:** salva in `localStorage` difficoltà, modalità, opzione del punto interrogativo e configurazione personalizzata, annullando l'eventuale partita in corso al ricaricamento della pagina.

## Struttura del progetto

- `index.html` — Struttura dell'interfaccia, barra dei menu, pannello personalizzato, griglia e finestra modale.
- `style.css` — Variabili `:root`, stile retrò 3D, menu a tendina, pannello personalizzato e modale.
- `script.js` — Logica di gioco, generazione mine e *solver*, gestione menu/modale e salvataggio in `localStorage`.
- `images/` — Risorse grafiche SVG locali (es. faccine, bandierina, mine, punto interrogativo, favicon).

## Icone e dipendenze

- **SVG personalizzati:** immagini di gioco presenti nella cartella `images/`.
- **Font Awesome:** utilizzato per il segno di spunta nelle opzioni dei menu e per la croce di chiusura della finestra modale.
- **Digital Counter 7:** font importato da [CDNFonts](https://www.cdnfonts.com/), utilizzato per i numeri del conteggio mine e del cronometro.

## Come avviarlo

1. Clona o scarica il repository sul tuo computer.
2. Apri `index.html` nel browser (oppure avvialo tramite un server locale come *Live Server* in Visual Studio Code).
