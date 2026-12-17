# Bible Arena – app (PWA, gratuita)

Funziona su Android e iPhone dal browser e si installa come una vera app. Nessun costo, nessun negozio di app.

## Cosa c'è nella cartella
- `index.html`, `style.css`, `app.js`, `engine.js`: l'app
- `questions.js`: le 216 domande (categorie e livelli)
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

Ogni volta che aggiorni i file, cambia `ba-v2` in `sw.js` (per esempio in `ba-v2`) così i telefoni scaricano la nuova versione.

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
- Giochi inclusi: Quiz lampo, Vero o falso, Elimina e indovina. Gli altri (Chi sono?, Metti in ordine, Dove si trova?) sono segnati "In arrivo".
- Le domande già uscite sul telefono dell'amministratore vengono evitate nelle partite successive.
