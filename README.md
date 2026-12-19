# Bible Arena – app (PWA, gratuita)

Funziona su Android e iPhone dal browser e si installa come una vera app. Nessun costo, nessun negozio di app.

## Cosa c'è nella cartella
- `index.html`, `style.css`, `app.js`, `engine.js`: l'app
- `questions.js`: le 216 domande (categorie e livelli)
- `content.js`: i contenuti di Chi sono? (30 personaggi) e Metti in ordine (24 serie)
- `peerjs.min.js`: libreria per collegare i telefoni tra loro
- `sw.js`, `manifest.webmanifest`, cartella `icons`: installazione e icona

## 1) Metterla online gratis (serve un indirizzo https)
**Netlify (il più semplice)**
1. Decomprimi questo file zip.
2. Vai su https://app.netlify.com/drop e accedi con un account gratuito.
3. Trascina dentro la cartella decompressa: ottieni subito un indirizzo tipo `nome.netlify.app`.

**GitHub Pages**
1. Crea un account gratuito su github.com e un nuovo repository pubblico.
2. Carica tutti i file (Add file → Upload files).
3. Settings → Pages → Branch: main, cartella /(root) → Save. L'indirizzo compare dopo un minuto.

Ogni volta che aggiorni i file, cambia `ba-v6` in `sw.js` (per esempio in `ba-v6`) così i telefoni scaricano la nuova versione.

## 2) Installarla sul telefono
- **Android (Chrome)**: menu ⋮ → Installa app.
- **iPhone (Safari)**: tasto Condividi → Aggiungi alla schermata Home.

## 3) Giocare
1. Ognuno apre l'app, scrive il nome e sceglie l'avatar (o una foto).
2. L'amministratore tocca **Crea partita** e dà agli amici il codice di 4 caratteri (c'è il tasto "Invita gli amici").
3. Gli amici scrivono il codice e toccano **Entra con codice**.
4. L'amministratore sceglie singoli o squadre, la difficoltà e i giochi, poi **Inizia la partita**.

## Da sapere
- Il telefono dell'amministratore tiene la partita: deve restare con l'app aperta e lo schermo acceso. Se la chiude, la partita finisce.
- Per collegarsi serve internet (Wi-Fi o dati). L'incontro tra i telefoni usa il servizio gratuito pubblico di PeerJS: se dovesse essere lento o non raggiungibile, riprova dopo qualche minuto.
- Giochi inclusi: Quiz lampo, Vero o falso, Elimina e indovina, Chi sono? (indizi progressivi) e Metti in ordine. "Dove si trova?" (con la mappa) è segnato "In arrivo".
- In ogni sessione ognuno va avanti da solo, al proprio ritmo, senza aspettare gli altri. Quando tutti hanno finito compare la classifica parziale (se manca un solo giocatore, si aspetta al massimo 20 secondi). Il via alla sessione successiva lo dà l'amministratore.
- Punti extra: Il più veloce (+30), Unico a saperlo (+40), Serie di 3 (+20), Sessione perfetta (+50), Voce della maggioranza (+10), Squadra in sintonia (+20, a squadre). Compaiono dopo ogni domanda e nelle classifiche.
- A fine partita l'amministratore sceglie se la nuova partita cumula i punti della serata o ricomincia da zero (e può cambiare le squadre).
- Tra una sessione e l'altra è l'amministratore a dare il via.
- Le domande già uscite sul telefono dell'amministratore vengono evitate nelle partite successive.
