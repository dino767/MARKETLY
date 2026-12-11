# MARKETLY — PWA marketplace

MARKETLY è una Progressive Web App installabile su Android e desktop. Il frontend statico viene pubblicato su **Vercel**; il backend Express e il database SQLite vengono eseguiti su **Render con disco persistente**. Questa separazione mantiene i dati anche quando il servizio viene riavviato.

## Pubblicazione senza installare programmi sul PC

Non servono Git, Node.js o altri programmi sul computer per pubblicare: si usa il browser.

### 1. Caricare il progetto su GitHub

1. Scarica ed estrai lo ZIP completo.
2. Apri il repository GitHub `dino767/MARKETLY`.
3. Usa **Add file → Upload files** e trascina il contenuto della cartella `MARKETLY` (non lo ZIP).
4. Conferma con **Commit changes**.

Non caricare database locali, file `.env` o `backend/mail-config.json`. Sono esclusi dal progetto per proteggere account e credenziali.

### 2. Creare il backend persistente su Render

1. Accedi a Render e scegli **New → Blueprint**.
2. Collega il repository `dino767/MARKETLY`.
3. Render legge `render.yaml`: il servizio si chiama `marketly-dino767-api-2026` e usa un disco persistente da 1 GB.
4. Conferma la creazione e attendi che `/api/health` risponda correttamente.

**Costi:** il piano `starter` e il disco persistente Render sono a pagamento. Non passare a un piano senza disco: SQLite perderebbe la persistenza.

### 3. Pubblicare la PWA anche su GitHub Pages (automatico)

Il repository include `.github/workflows/deploy-pages.yml`. Dopo aver caricato i file su GitHub:

1. Apri **Settings → Pages** nel repository.
2. In **Build and deployment → Source**, seleziona **GitHub Actions**.
3. Vai in **Actions** e attendi il workflow **Deploy MARKETLY PWA to GitHub Pages**. A ogni successivo aggiornamento del frontend su `main`, il deploy parte automaticamente.
4. L'indirizzo del sito sarà `https://dino767.github.io/MARKETLY/`.

GitHub Pages ospita soltanto il frontend statico. Registrazione, login, annunci, acquisti e recupero password continuano a richiedere il backend HTTPS su Render; GitHub Pages non esegue Express né ospita il database. Il frontend è stato impostato con percorsi relativi affinché funzioni nella sottocartella `/MARKETLY/`.

### 4. Pubblicare la PWA su Vercel

1. In Vercel scegli **Add New → Project** e importa `dino767/MARKETLY`.
2. In **Root Directory** seleziona `frontend`.
3. Framework: **Other**. Non impostare un comando di build; Output Directory: `.`.
4. Avvia il deploy.

Il frontend usa il backend `https://marketly-dino767-api-2026.onrender.com`. Se Render assegna un URL diverso o il nome del servizio non è disponibile, va aggiornato una sola volta in `frontend/js/config.js` prima del deploy Vercel.

### 5. Recupero password via email

Il recupero password richiede un servizio SMTP. In Render aggiungi le variabili `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` e `APP_URL` (l'URL pubblico Vercel). Non inserire mai queste credenziali in GitHub.

## Funzioni incluse

- Registrazione e accesso con password protette da hash.
- Recupero password via email (dopo configurazione SMTP).
- Catalogo, categorie, ricerca e filtri.
- Annunci, preferiti, carrello e checkout dimostrativo.
- Storico acquisti/vendite, offerte e recensioni.
- Articoli dimostrativi non acquistabili.
- PWA: manifest, icone, service worker e cache della shell offline. Le API e i dati personali non vengono memorizzati nella cache offline.

## Importante: database e account già esistenti

Il database locale non è incluso nel repository pubblico, per non esporre email, account e dati personali. Il database online viene creato da zero sul disco persistente Render. Gli account, gli annunci e gli ordini presenti solo nel database del vecchio PC **non vengono trasferiti automaticamente**: prima della messa online serve un trasferimento dati privato e controllato.

## Controlli locali

Il progetto contiene lo script `npm run check` per verificare la sintassi JavaScript. Per lo sviluppo locale serve Node.js 22 e l'installazione delle dipendenze backend; per la pubblicazione descritta sopra non serve installare software sul PC.
