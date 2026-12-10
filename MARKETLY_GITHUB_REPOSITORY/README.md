# MARKETLY — Marketplace

Marketplace full-stack con frontend HTML/CSS/JavaScript, backend Node.js/Express e database SQLite.

## Struttura del repository

```text
MARKETLY/
├── .github/workflows/       # controlli automatici
├── backend/                 # API Express, autenticazione, email e database
├── database/                # directory dei database locali (ignorati da Git)
├── frontend/                # interfaccia web
├── .gitignore
├── AVVIA.bat                # avvio locale Windows
├── CONFIGURA_EMAIL.bat      # configurazione email Windows
├── package.json             # comandi dalla root del repository
└── README.md
```

## Avvio locale (Windows)

1. Installa Node.js 22 LTS o superiore.
2. Scarica il repository da GitHub oppure clonalo.
3. Fai doppio clic su `AVVIA.bat`.
4. Apri `http://localhost:3000` se il browser non si apre automaticamente.

In alternativa, dalla cartella principale:

```bash
npm run install:backend
npm start
```

## Comandi utili

- `npm run install:backend` — installa le dipendenze del backend.
- `npm start` — avvia Marketly.
- `npm run dev` — avvia il backend in modalità sviluppo.
- `npm run check` — controlla la sintassi dei file JavaScript principali.

## Funzionalità incluse

- Registrazione e accesso con password hashate.
- Recupero password tramite email (richiede configurazione SMTP).
- Catalogo, ricerca, filtri e categorie.
- Pubblicazione e gestione annunci, preferiti, carrello e ordini.
- Storico acquisti e vendite, recensioni e offerte.
- 12 articoli dimostrativi `[DEMO]`, creati automaticamente e non acquistabili.
- Database SQLite locale configurabile con `DATABASE_PATH`.

## Configurazione email

Su Windows esegui una sola volta `CONFIGURA_EMAIL.bat` e segui le istruzioni. Il file generato `backend/mail-config.json` contiene credenziali e non deve essere caricato su GitHub.

Per configurazione tramite variabili d'ambiente, consulta `backend/.env.example`.

## Database e sicurezza

Il database `database/marketplace.db` viene creato automaticamente al primo avvio. I database locali sono esclusi da Git tramite `.gitignore`: **non caricare su GitHub account, password hash, ordini o dati personali**. Conserva una copia di backup privata.

Imposta sempre un `JWT_SECRET` casuale e lungo nell'ambiente di produzione. Non committare file `.env`, `mail-config.json`, database o credenziali.

## Pubblicazione online: nota importante su Vercel

Questa versione usa SQLite e il backend apre un file locale tramite `better-sqlite3`. Il filesystem delle funzioni serverless Vercel non è adatto a conservare quel database in modo persistente. Perciò questo repository è organizzato e pronto per essere caricato su GitHub, ma **non va ancora distribuito su Vercel così com'è**.

Per pubblicarlo correttamente su Vercel occorre prima migrare il livello dati da SQLite a un database PostgreSQL gestito, aggiornare le query e configurare le variabili d'ambiente e l'endpoint serverless. La migrazione deve preservare utenti, annunci, ordini e recensioni. Non è stata simulata né dichiarata completata in questo repository.

Per l'attuale backend SQLite, il file `render.yaml` rimane una configurazione di riferimento per un hosting con disco persistente.
