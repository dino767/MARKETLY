const Database = require("better-sqlite3");
const path = require("path");
const fs = require("fs");

// Il percorso può essere configurato in hosting per usare un disco persistente.
const databasePath = process.env.DATABASE_PATH || path.join(__dirname, "../database/marketplace.db");
const databaseFolder = path.dirname(databasePath);

if (!fs.existsSync(databaseFolder)) {
    fs.mkdirSync(databaseFolder, { recursive: true });
}

// Un solo database centrale viene condiviso da tutti i dispositivi che usano il server.
const db = new Database(databasePath);
db.pragma("foreign_keys = ON");
db.pragma("journal_mode = WAL");
db.pragma("busy_timeout = 5000");

// Creazione tabelle
db.exec(`

CREATE TABLE IF NOT EXISTS UTENTE (
    id_utente INTEGER PRIMARY KEY AUTOINCREMENT,
    nome TEXT NOT NULL,
    cognome TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    data_nascita TEXT,
    telefono TEXT,
    data_registrazione TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS CATEGORIA (
    id_categoria INTEGER PRIMARY KEY AUTOINCREMENT,
    nome TEXT NOT NULL UNIQUE,
    descrizione TEXT
);

CREATE TABLE IF NOT EXISTS TIPOLOGIA (
    id_tipologia INTEGER PRIMARY KEY AUTOINCREMENT,
    nome TEXT NOT NULL,
    descrizione TEXT,
    id_categoria INTEGER NOT NULL,
    UNIQUE(id_categoria, nome),
    FOREIGN KEY (id_categoria) REFERENCES CATEGORIA(id_categoria)
);

CREATE TABLE IF NOT EXISTS INDIRIZZO (
    id_indirizzo INTEGER PRIMARY KEY AUTOINCREMENT,
    via TEXT NOT NULL,
    numero_civico TEXT NOT NULL,
    citta TEXT NOT NULL,
    provincia TEXT,
    CAP TEXT,
    nazione TEXT NOT NULL,
    note TEXT,
    predefinito INTEGER DEFAULT 0,
    id_utente INTEGER NOT NULL,
    FOREIGN KEY (id_utente) REFERENCES UTENTE(id_utente)
);

CREATE TABLE IF NOT EXISTS CARRELLO (
    id_carrello INTEGER PRIMARY KEY AUTOINCREMENT,
    id_utente INTEGER NOT NULL UNIQUE,
    data_creazione TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (id_utente) REFERENCES UTENTE(id_utente)
);

CREATE TABLE IF NOT EXISTS PRODOTTO (
    id_prodotto INTEGER PRIMARY KEY AUTOINCREMENT,
    titolo TEXT NOT NULL,
    descrizione TEXT,
    prezzo REAL NOT NULL CHECK(prezzo >= 0),
    taglia TEXT,
    marca TEXT,
    condizione TEXT,
    disponibilita INTEGER DEFAULT 1,
    data_pubblicazione TEXT DEFAULT CURRENT_TIMESTAMP,
    id_utente INTEGER NOT NULL,
    id_tipologia INTEGER NOT NULL,
    id_carrello INTEGER,
    id_indirizzo_provenienza INTEGER,
    FOREIGN KEY (id_utente) REFERENCES UTENTE(id_utente),
    FOREIGN KEY (id_tipologia) REFERENCES TIPOLOGIA(id_tipologia),
    FOREIGN KEY (id_carrello) REFERENCES CARRELLO(id_carrello),
    FOREIGN KEY (id_indirizzo_provenienza) REFERENCES INDIRIZZO(id_indirizzo)
);

CREATE TABLE IF NOT EXISTS PREFERITO (
    id_utente INTEGER NOT NULL,
    id_prodotto INTEGER NOT NULL,
    data_aggiunta TEXT DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id_utente, id_prodotto),
    FOREIGN KEY (id_utente) REFERENCES UTENTE(id_utente),
    FOREIGN KEY (id_prodotto) REFERENCES PRODOTTO(id_prodotto)
);

CREATE TABLE IF NOT EXISTS ORDINE (
    id_ordine INTEGER PRIMARY KEY AUTOINCREMENT,
    data_ordine TEXT DEFAULT CURRENT_TIMESTAMP,
    data_annullamento TEXT,
    id_utente INTEGER NOT NULL,
    FOREIGN KEY (id_utente) REFERENCES UTENTE(id_utente)
);

CREATE TABLE IF NOT EXISTS DETTAGLIO_ORDINE (
    id_ordine INTEGER NOT NULL,
    id_prodotto INTEGER NOT NULL,
    prezzo_pagato REAL NOT NULL,
    id_spedizione INTEGER,
    data_reso TEXT,
    stato_reso TEXT,
    PRIMARY KEY (id_ordine, id_prodotto),
    FOREIGN KEY (id_ordine) REFERENCES ORDINE(id_ordine),
    FOREIGN KEY (id_prodotto) REFERENCES PRODOTTO(id_prodotto)
);

CREATE TABLE IF NOT EXISTS IMMAGINE (
    id_prodotto INTEGER NOT NULL,
    numero_immagine INTEGER NOT NULL,
    url_immagine TEXT NOT NULL,
    PRIMARY KEY (id_prodotto, numero_immagine),
    FOREIGN KEY (id_prodotto) REFERENCES PRODOTTO(id_prodotto)
);

CREATE TABLE IF NOT EXISTS PAGAMENTO (
    id_pagamento INTEGER PRIMARY KEY AUTOINCREMENT,
    importo REAL NOT NULL,
    data TEXT DEFAULT CURRENT_TIMESTAMP,
    stato TEXT NOT NULL,
    id_ordine INTEGER NOT NULL,
    FOREIGN KEY (id_ordine) REFERENCES ORDINE(id_ordine)
);

CREATE TABLE IF NOT EXISTS PAGAMENTO_CARTA (
    id_pagamento INTEGER PRIMARY KEY,
    circuito TEXT NOT NULL,
    ultime_4_cifre TEXT NOT NULL,
    FOREIGN KEY (id_pagamento) REFERENCES PAGAMENTO(id_pagamento)
);

CREATE TABLE IF NOT EXISTS PAGAMENTO_BONIFICO (
    id_pagamento INTEGER PRIMARY KEY,
    cro_trn TEXT NOT NULL,
    FOREIGN KEY (id_pagamento) REFERENCES PAGAMENTO(id_pagamento)
);

CREATE TABLE IF NOT EXISTS SPEDIZIONE (
    id_spedizione INTEGER PRIMARY KEY AUTOINCREMENT,
    corriere TEXT,
    codice_tracking TEXT,
    data_spedizione TEXT,
    stato TEXT,
    costo_spedizione REAL,
    id_ordine INTEGER NOT NULL,
    id_indirizzo_partenza INTEGER,
    id_indirizzo_destinazione INTEGER,
    FOREIGN KEY (id_ordine) REFERENCES ORDINE(id_ordine),
    FOREIGN KEY (id_indirizzo_partenza) REFERENCES INDIRIZZO(id_indirizzo),
    FOREIGN KEY (id_indirizzo_destinazione) REFERENCES INDIRIZZO(id_indirizzo)
);

CREATE TABLE IF NOT EXISTS OFFERTA (
    id_offerta INTEGER PRIMARY KEY AUTOINCREMENT,
    importo REAL NOT NULL,
    data_offerta TEXT DEFAULT CURRENT_TIMESTAMP,
    stato TEXT NOT NULL,
    id_utente INTEGER NOT NULL,
    id_prodotto INTEGER NOT NULL,
    FOREIGN KEY (id_utente) REFERENCES UTENTE(id_utente),
    FOREIGN KEY (id_prodotto) REFERENCES PRODOTTO(id_prodotto)
);

CREATE TABLE IF NOT EXISTS RECENSIONE (
    id_recensione INTEGER PRIMARY KEY AUTOINCREMENT,
    voto INTEGER NOT NULL CHECK(voto BETWEEN 1 AND 5),
    commento TEXT,
    data_recensione TEXT DEFAULT CURRENT_TIMESTAMP,
    id_ordine INTEGER NOT NULL,
    id_utente_autore INTEGER NOT NULL,
    id_utente_recensito INTEGER NOT NULL,
    UNIQUE(id_ordine, id_utente_recensito),
    FOREIGN KEY (id_ordine) REFERENCES ORDINE(id_ordine),
    FOREIGN KEY (id_utente_autore) REFERENCES UTENTE(id_utente),
    FOREIGN KEY (id_utente_recensito) REFERENCES UTENTE(id_utente)
);

`);

// Token temporanei per il recupero sicuro della password.
db.exec(`
CREATE TABLE IF NOT EXISTS PASSWORD_RESET (
    id_reset INTEGER PRIMARY KEY AUTOINCREMENT,
    id_utente INTEGER NOT NULL,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (id_utente) REFERENCES UTENTE(id_utente) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_password_reset_user ON PASSWORD_RESET(id_utente);
`);

// Collegamento DETTAGLIO_ORDINE - SPEDIZIONE
db.exec(`
    CREATE INDEX IF NOT EXISTS idx_dettaglio_spedizione
    ON DETTAGLIO_ORDINE(id_spedizione);
`);

// Migrazione compatibile con i database creati dalle versioni precedenti.
const productColumns = db.prepare("PRAGMA table_info(PRODOTTO)").all().map(c => c.name);
if (!productColumns.includes('data_vendita')) {
    db.exec("ALTER TABLE PRODOTTO ADD COLUMN data_vendita TEXT");
}

console.log("Database MARKETPLACE creato correttamente!");

module.exports = db;
