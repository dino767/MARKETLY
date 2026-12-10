const express = require('express');
const cors = require('cors');
const bcrypt = require('bcrypt');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');
const db = require('./database');

const app = express();
const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || '0.0.0.0';
if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) {
  throw new Error('In produzione devi configurare JWT_SECRET con una chiave casuale lunga.');
}
const SECRET = process.env.JWT_SECRET || 'solo-sviluppo-cambia-questa-chiave';
app.use(cors());
app.use(express.json({ limit: '2mb' }));
app.use(express.static(path.join(__dirname, '../frontend')));


// La configurazione email viene creata una sola volta da CONFIGURA_EMAIL.bat.
let savedMailConfig = {};
try {
  savedMailConfig = JSON.parse(fs.readFileSync(path.join(__dirname, 'mail-config.json'), 'utf8'));
} catch {}
const mailSetting = key => process.env[key] || savedMailConfig[key];
const mailConfigured = () => Boolean(mailSetting('SMTP_HOST') && mailSetting('SMTP_USER') && mailSetting('SMTP_PASS') && mailSetting('MAIL_FROM'));
const resetRequestTimes = new Map();
const htmlEscape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

async function sendAccountEmail(to, subject, html) {
  if (!mailConfigured()) return false;
  try {
    const nodemailer = require('nodemailer');
    const transporter = nodemailer.createTransport({
      host: mailSetting('SMTP_HOST'),
      port: Number(mailSetting('SMTP_PORT') || 587),
      secure: String(mailSetting('SMTP_SECURE') || 'false') === 'true',
      auth: { user: mailSetting('SMTP_USER'), pass: mailSetting('SMTP_PASS') }
    });
    await transporter.sendMail({ from: mailSetting('MAIL_FROM'), to, subject, html });
    return true;
  } catch (error) {
    console.error('Invio email non riuscito:', error.message);
    return false;
  }
}

function tokenFor(user) {
  const payload = Buffer.from(JSON.stringify({ id: user.id_utente, exp: Date.now() + 7 * 864e5 })).toString('base64url');
  const sig = crypto.createHmac('sha256', SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}
function auth(req, res, next) {
  const raw = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  try {
    const [payload, sig] = raw.split('.');
    const expected = crypto.createHmac('sha256', SECRET).update(payload).digest('base64url');
    if (!payload || !sig || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) throw new Error('Token non valido');
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString());
    if (data.exp < Date.now()) throw new Error('Sessione scaduta');
    req.user = db.prepare('SELECT id_utente,nome,cognome,email FROM UTENTE WHERE id_utente=?').get(data.id);
    if (!req.user) throw new Error('Utente non trovato');
    next();
  } catch { res.status(401).json({ error: 'Accedi per continuare.' }); }
}
const safeProductSelect = `SELECT p.*, c.nome AS categoria, t.nome AS tipologia,
  u.nome AS venditore_nome, u.cognome AS venditore_cognome,
  (SELECT url_immagine FROM IMMAGINE i WHERE i.id_prodotto=p.id_prodotto ORDER BY numero_immagine LIMIT 1) AS immagine,
  (SELECT ROUND(AVG(r.voto),1) FROM RECENSIONE r WHERE r.id_utente_recensito=u.id_utente) AS valutazione
  FROM PRODOTTO p JOIN TIPOLOGIA t ON t.id_tipologia=p.id_tipologia
  JOIN CATEGORIA c ON c.id_categoria=t.id_categoria JOIN UTENTE u ON u.id_utente=p.id_utente`;

// Catalogo iniziale: categorie e tipologie dimostrative, modificabili dal pannello DB.
const categories = [
  ['Abbigliamento','Moda, capi e accessori'],['Elettronica','Tecnologia e dispositivi'],['Casa','Arredo e vita quotidiana'],['Sport','Sport, outdoor e tempo libero'],['Collezionismo','Vintage, libri e oggetti speciali'],['Bambini','Articoli per i più piccoli']
];
const insertCategory = db.prepare('INSERT OR IGNORE INTO CATEGORIA(nome,descrizione) VALUES (?,?)');
const insertType = db.prepare('INSERT OR IGNORE INTO TIPOLOGIA(nome,descrizione,id_categoria) VALUES (?,?,?)');
for (const [name, desc] of categories) insertCategory.run(name, desc);
const typeMap = {
  Abbigliamento:['Uomo','Donna','Scarpe','Borse e accessori'], Elettronica:['Smartphone','Computer','Audio','Gaming'],
  Casa:['Arredamento','Cucina','Decorazioni'], Sport:['Fitness','Outdoor','Biciclette'],
  Collezionismo:['Libri','Vinili','Vintage'], Bambini:['Giochi','Abbigliamento bimbi','Passeggini']
};
for (const [cat, types] of Object.entries(typeMap)) {
  const c = db.prepare('SELECT id_categoria FROM CATEGORIA WHERE nome=?').get(cat);
  for (const t of types) insertType.run(t, '', c.id_categoria);
}

// Annunci dimostrativi: vengono creati una sola volta e restano separati
// dagli account reali. Titoli e descrizioni li identificano chiaramente come demo.
const demoSellerEmail = 'demo-seller@marketly.invalid';
let demoSeller = db.prepare('SELECT id_utente FROM UTENTE WHERE email=?').get(demoSellerEmail);
if (!demoSeller) {
  const disabledPasswordHash = bcrypt.hashSync(crypto.randomBytes(48).toString('hex'), 12);
  const result = db.prepare(`INSERT INTO UTENTE(nome,cognome,email,password_hash)
    VALUES ('Marketly','Demo',?,?)`).run(demoSellerEmail, disabledPasswordHash);
  demoSeller = { id_utente: result.lastInsertRowid };
}
const demoListings = [
  { title:'[DEMO] Sneakers sportive', desc:'Esempio di annuncio Marketly. Articolo dimostrativo, non in vendita.', price:45, brand:'Sport Style', condition:'Usato', type:'Scarpe', image:'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=900&q=80' },
  { title:'[DEMO] Borsa a tracolla', desc:'Esempio di annuncio Marketly. Articolo dimostrativo, non in vendita.', price:24, brand:'Urban Bag', condition:'Come nuovo', type:'Borse e accessori', image:'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?auto=format&fit=crop&w=900&q=80' },
  { title:'[DEMO] Felpa basic', desc:'Esempio di annuncio Marketly. Articolo dimostrativo, non in vendita.', price:19, brand:'Everyday', condition:'Usato', type:'Uomo', image:'https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=900&q=80' },
  { title:'[DEMO] Cuffie wireless', desc:'Esempio di annuncio Marketly. Articolo dimostrativo, non in vendita.', price:32, brand:'Sound', condition:'Come nuovo', type:'Audio', image:'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=900&q=80' },
  { title:'[DEMO] Smartphone', desc:'Esempio di annuncio Marketly. Articolo dimostrativo, non in vendita.', price:119, brand:'Tech Mobile', condition:'Usato', type:'Smartphone', image:'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=900&q=80' },
  { title:'[DEMO] Tastiera meccanica', desc:'Esempio di annuncio Marketly. Articolo dimostrativo, non in vendita.', price:39, brand:'KeyLab', condition:'Come nuovo', type:'Computer', image:'https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=900&q=80' },
  { title:'[DEMO] Lampada da tavolo', desc:'Esempio di annuncio Marketly. Articolo dimostrativo, non in vendita.', price:22, brand:'Home Light', condition:'Usato', type:'Arredamento', image:'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=900&q=80' },
  { title:'[DEMO] Set tazze da cucina', desc:'Esempio di annuncio Marketly. Articolo dimostrativo, non in vendita.', price:15, brand:'Casa Mia', condition:'Nuovo', type:'Cucina', image:'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=900&q=80' },
  { title:'[DEMO] Tappetino yoga', desc:'Esempio di annuncio Marketly. Articolo dimostrativo, non in vendita.', price:14, brand:'Active', condition:'Come nuovo', type:'Fitness', image:'https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?auto=format&fit=crop&w=900&q=80' },
  { title:'[DEMO] Zaino da trekking', desc:'Esempio di annuncio Marketly. Articolo dimostrativo, non in vendita.', price:28, brand:'Outdoor', condition:'Usato', type:'Outdoor', image:'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=900&q=80' },
  { title:'[DEMO] Libro illustrato', desc:'Esempio di annuncio Marketly. Articolo dimostrativo, non in vendita.', price:9, brand:'Edizioni Demo', condition:'Usato', type:'Libri', image:'https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&w=900&q=80' },
  { title:'[DEMO] Vinile da collezione', desc:'Esempio di annuncio Marketly. Articolo dimostrativo, non in vendita.', price:18, brand:'Vinyl Club', condition:'Usato', type:'Vinili', image:'https://images.unsplash.com/photo-1603048588665-791ca8aea617?auto=format&fit=crop&w=900&q=80' }
];
const insertDemoProduct = db.prepare(`INSERT INTO PRODOTTO
  (titolo,descrizione,prezzo,marca,condizione,id_utente,id_tipologia)
  VALUES (?,?,?,?,?,?,?)`);
const insertDemoImage = db.prepare(`INSERT OR IGNORE INTO IMMAGINE
  (id_prodotto,numero_immagine,url_immagine) VALUES (?,1,?)`);
const findType = db.prepare('SELECT id_tipologia FROM TIPOLOGIA WHERE nome=? LIMIT 1');
const seedDemoListings = db.transaction(() => {
  for (const item of demoListings) {
    if (db.prepare('SELECT 1 FROM PRODOTTO WHERE titolo=?').get(item.title)) continue;
    const type = findType.get(item.type);
    if (!type) continue;
    const result = insertDemoProduct.run(item.title,item.desc,item.price,item.brand,item.condition,demoSeller.id_utente,type.id_tipologia);
    insertDemoImage.run(result.lastInsertRowid,item.image);
  }
});
seedDemoListings();

app.get('/api/test', (req,res) => res.json({ message:'Database collegato correttamente', tables:db.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all() }));
app.get('/api/categories', (req,res) => res.json(db.prepare(`SELECT c.id_categoria,c.nome,c.descrizione, t.id_tipologia,t.nome AS tipologia FROM CATEGORIA c LEFT JOIN TIPOLOGIA t ON t.id_categoria=c.id_categoria ORDER BY c.nome,t.nome`).all()));
app.post('/api/auth/register', async (req,res) => {
  try {
    const {nome,cognome,email,password} = req.body;
    if (!nome?.trim() || !cognome?.trim() || !/^\S+@\S+\.\S+$/.test(email||'') || (password||'').length < 8) return res.status(400).json({error:'Inserisci nome, cognome, email valida e password di almeno 8 caratteri.'});
    const hash = await bcrypt.hash(password, 12);
    const info = db.prepare('INSERT INTO UTENTE(nome,cognome,email,password_hash) VALUES (?,?,?,?)').run(nome.trim(),cognome.trim(),email.toLowerCase().trim(),hash);
    db.prepare('INSERT INTO CARRELLO(id_utente) VALUES (?)').run(info.lastInsertRowid);
    const user = db.prepare('SELECT id_utente,nome,cognome,email FROM UTENTE WHERE id_utente=?').get(info.lastInsertRowid);
    sendAccountEmail(user.email,'Benvenuto su Marketly',`<h2>Ciao ${user.nome}!</h2><p>Il tuo account Marketly è stato creato correttamente.</p>`);
    res.status(201).json({user,token:tokenFor(user)});
  } catch(e) { res.status(e.code==='SQLITE_CONSTRAINT_UNIQUE'?409:400).json({error:e.code==='SQLITE_CONSTRAINT_UNIQUE'?'Questa email è già registrata.':'Impossibile creare l’account.'}); }
});
app.post('/api/auth/login', async (req,res) => {
  const user = db.prepare('SELECT * FROM UTENTE WHERE email=?').get((req.body.email||'').toLowerCase().trim());
  if (!user || !(await bcrypt.compare(req.body.password||'',user.password_hash))) return res.status(401).json({error:'Email o password non corrette.'});
  const publicUser = {id_utente:user.id_utente,nome:user.nome,cognome:user.cognome,email:user.email};
  sendAccountEmail(user.email,'Nuovo accesso a Marketly',`<h2>Ciao ${user.nome}!</h2><p>È stato effettuato un accesso al tuo account Marketly.</p><p>Se non sei stato tu, cambia la password.</p>`);
  res.json({user:publicUser,token:tokenFor(publicUser)});
});
app.post('/api/auth/forgot-password', async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ error: 'Inserisci un indirizzo email valido.' });
  if (!mailConfigured()) return res.status(503).json({ error: 'Prima di usare il recupero password, esegui CONFIGURA_EMAIL.bat una sola volta.' });
  const now = Date.now();
  const ip = req.ip || req.socket.remoteAddress || 'local';
  const recent = (resetRequestTimes.get(ip) || []).filter(time => now - time < 15 * 60 * 1000);
  if (recent.length >= 5) return res.status(429).json({ error: 'Hai effettuato troppe richieste. Riprova tra 15 minuti.' });
  recent.push(now); resetRequestTimes.set(ip, recent);
  const user = db.prepare('SELECT id_utente,nome,email FROM UTENTE WHERE email=?').get(email);
  if (user) {
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
    db.prepare('DELETE FROM PASSWORD_RESET WHERE id_utente=?').run(user.id_utente);
    db.prepare('INSERT INTO PASSWORD_RESET(id_utente,token_hash,expires_at) VALUES (?,?,?)').run(user.id_utente, tokenHash, expiresAt);
    const baseUrl = String(mailSetting('APP_URL') || `http://localhost:${PORT}`).replace(/\/$/, '');
    const resetUrl = `${baseUrl}/?reset=${rawToken}`;
    const sent = await sendAccountEmail(user.email, 'Recupera la password di Marketly',
      `<h2>Ciao ${htmlEscape(user.nome)}!</h2><p>Hai richiesto di reimpostare la password del tuo account Marketly.</p><p><a href="${resetUrl}">Clicca qui per scegliere una nuova password</a>.</p><p>Il link scade tra 30 minuti. Se non hai richiesto tu il recupero, ignora questa email.</p>`);
    if (!sent) db.prepare('DELETE FROM PASSWORD_RESET WHERE id_utente=?').run(user.id_utente);
  }
  res.json({ message: 'Se l’indirizzo è registrato, riceverai un link per reimpostare la password.' });
});

app.post('/api/auth/reset-password', async (req, res) => {
  const token = String(req.body.token || '');
  const password = String(req.body.password || '');
  if (password.length < 8) return res.status(400).json({ error: 'La nuova password deve contenere almeno 8 caratteri.' });
  if (!/^[a-f0-9]{64}$/i.test(token)) return res.status(400).json({ error: 'Il link non è valido o è scaduto. Richiedine uno nuovo.' });
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const reset = db.prepare('SELECT id_utente FROM PASSWORD_RESET WHERE token_hash=? AND expires_at>?').get(tokenHash, new Date().toISOString());
  if (!reset) return res.status(400).json({ error: 'Il link non è valido o è scaduto. Richiedine uno nuovo.' });
  const passwordHash = await bcrypt.hash(password, 12);
  const completeReset = db.transaction(() => {
    db.prepare('UPDATE UTENTE SET password_hash=? WHERE id_utente=?').run(passwordHash, reset.id_utente);
    db.prepare('DELETE FROM PASSWORD_RESET WHERE id_utente=?').run(reset.id_utente);
  });
  completeReset();
  res.json({ message: 'Password aggiornata correttamente. Ora puoi accedere con la nuova password.' });
});

app.get('/api/auth/me',auth,(req,res)=>res.json({user:req.user}));

app.get('/api/products',(req,res)=>{
  const {q='',category='',condition='',sort='recent',min,max}=req.query;
  let sql = safeProductSelect + " WHERE (p.disponibilita=1 OR (p.data_vendita IS NOT NULL AND p.data_vendita >= datetime('now','-8 seconds')))"; const args=[];
  if(q){sql+=' AND (p.titolo LIKE ? OR p.descrizione LIKE ? OR p.marca LIKE ?)';args.push(`%${q}%`,`%${q}%`,`%${q}%`);}
  if(category){sql+=' AND c.nome=?';args.push(category);}
  if(condition){sql+=' AND p.condizione=?';args.push(condition);}
  if(min!==undefined && min!==''){sql+=' AND p.prezzo>=?';args.push(Number(min));}
  if(max!==undefined && max!==''){sql+=' AND p.prezzo<=?';args.push(Number(max));}
  sql += sort==='price-asc'?' ORDER BY p.prezzo ASC':sort==='price-desc'?' ORDER BY p.prezzo DESC':' ORDER BY p.data_pubblicazione DESC';
  res.json(db.prepare(sql).all(...args));
});
app.get('/api/products/:id',(req,res)=>{const p=db.prepare(safeProductSelect+' WHERE p.id_prodotto=?').get(req.params.id); if(!p)return res.status(404).json({error:'Prodotto non trovato'});p.immagini=db.prepare('SELECT url_immagine FROM IMMAGINE WHERE id_prodotto=? ORDER BY numero_immagine').all(req.params.id).map(x=>x.url_immagine);res.json(p);});
// Il proprietario può ritirare il proprio annuncio. La cancellazione è logica: gli ordini storici restano integri.
app.delete('/api/products/:id',auth,(req,res)=>{
  const p=db.prepare('SELECT id_prodotto,id_utente,disponibilita FROM PRODOTTO WHERE id_prodotto=?').get(req.params.id);
  if(!p)return res.status(404).json({error:'Annuncio non trovato.'});
  if(Number(p.id_utente)!==Number(req.user.id_utente))return res.status(403).json({error:'Puoi eliminare soltanto i tuoi annunci.'});
  db.prepare('UPDATE PRODOTTO SET disponibilita=0,data_vendita=NULL,id_carrello=NULL WHERE id_prodotto=?').run(p.id_prodotto);
  res.json({message:'Annuncio eliminato. Non sarà più visibile nel marketplace.'});
});
app.post('/api/products',auth,(req,res)=>{
  const {titolo,descrizione,prezzo,taglia,marca,condizione,id_tipologia,immagini=[]}=req.body;
  if(!titolo?.trim() || !Number.isFinite(Number(prezzo)) || Number(prezzo)<0 || !id_tipologia) return res.status(400).json({error:'Titolo, prezzo valido e categoria sono obbligatori.'});
  try {const run=db.transaction(()=>{const p=db.prepare('INSERT INTO PRODOTTO(titolo,descrizione,prezzo,taglia,marca,condizione,id_utente,id_tipologia) VALUES (?,?,?,?,?,?,?,?)').run(titolo.trim(),descrizione||'',Number(prezzo),taglia||null,marca||null,condizione||'Usato',req.user.id_utente,Number(id_tipologia));(Array.isArray(immagini)?immagini:[]).slice(0,6).filter(x=>typeof x==='string'&&/^https?:\/\//i.test(x)).forEach((url,i)=>db.prepare('INSERT INTO IMMAGINE(id_prodotto,numero_immagine,url_immagine) VALUES (?,?,?)').run(p.lastInsertRowid,i+1,url));return p.lastInsertRowid;});const id=run();res.status(201).json(db.prepare(safeProductSelect+' WHERE p.id_prodotto=?').get(id));}catch(e){res.status(400).json({error:'Non è stato possibile pubblicare l’annuncio.'});}
});
app.get('/api/favorites',auth,(req,res)=>res.json(db.prepare(safeProductSelect+' JOIN PREFERITO f ON f.id_prodotto=p.id_prodotto WHERE f.id_utente=? ORDER BY f.data_aggiunta DESC').all(req.user.id_utente)));
app.post('/api/favorites/:id',auth,(req,res)=>{const id=Number(req.params.id);const exists=db.prepare('SELECT 1 FROM PREFERITO WHERE id_utente=? AND id_prodotto=?').get(req.user.id_utente,id);if(exists)db.prepare('DELETE FROM PREFERITO WHERE id_utente=? AND id_prodotto=?').run(req.user.id_utente,id);else db.prepare('INSERT INTO PREFERITO(id_utente,id_prodotto) VALUES (?,?)').run(req.user.id_utente,id);res.json({favorite:!exists});});
app.get('/api/cart',auth,(req,res)=>{const cart=db.prepare('SELECT id_carrello FROM CARRELLO WHERE id_utente=?').get(req.user.id_utente);res.json(db.prepare(safeProductSelect+' WHERE p.id_carrello=? AND p.disponibilita=1').all(cart?.id_carrello||-1));});
app.post('/api/cart/:id',auth,(req,res)=>{const id=Number(req.params.id);const p=db.prepare('SELECT * FROM PRODOTTO WHERE id_prodotto=? AND disponibilita=1').get(id);if(!p)return res.status(404).json({error:'Prodotto non disponibile'});if(p.titolo.startsWith('[DEMO]'))return res.status(400).json({error:'Questo è un articolo dimostrativo e non può essere acquistato.'});if(p.id_utente===req.user.id_utente)return res.status(400).json({error:'Non puoi acquistare un tuo annuncio.'});const cart=db.prepare('SELECT id_carrello FROM CARRELLO WHERE id_utente=?').get(req.user.id_utente);db.prepare('UPDATE PRODOTTO SET id_carrello=? WHERE id_prodotto=?').run(cart.id_carrello,id);res.json({message:'Aggiunto al carrello'});});
app.delete('/api/cart/:id',auth,(req,res)=>{const cart=db.prepare('SELECT id_carrello FROM CARRELLO WHERE id_utente=?').get(req.user.id_utente);db.prepare('UPDATE PRODOTTO SET id_carrello=NULL WHERE id_prodotto=? AND id_carrello=?').run(req.params.id,cart.id_carrello);res.json({message:'Rimosso'});});
app.post('/api/checkout',auth,(req,res)=>{try{const metodo=['Carta simulata','Bonifico simulato'].includes(req.body.metodo_pagamento)?req.body.metodo_pagamento:'Carta simulata';const orderId=db.transaction(()=>{const cart=db.prepare('SELECT id_carrello FROM CARRELLO WHERE id_utente=?').get(req.user.id_utente);const items=db.prepare('SELECT * FROM PRODOTTO WHERE id_carrello=? AND disponibilita=1').all(cart.id_carrello);if(!items.length)throw new Error('Il carrello è vuoto.');if(items.some(p=>String(p.titolo).startsWith('[DEMO]')))throw new Error('Il carrello contiene articoli dimostrativi non acquistabili.');const o=db.prepare('INSERT INTO ORDINE(id_utente) VALUES (?)').run(req.user.id_utente);for(const p of items){db.prepare('INSERT INTO DETTAGLIO_ORDINE(id_ordine,id_prodotto,prezzo_pagato) VALUES (?,?,?)').run(o.lastInsertRowid,p.id_prodotto,p.prezzo);db.prepare("UPDATE PRODOTTO SET disponibilita=0,data_vendita=CURRENT_TIMESTAMP,id_carrello=NULL WHERE id_prodotto=? AND disponibilita=1").run(p.id_prodotto);}db.prepare('INSERT INTO PAGAMENTO(importo,stato,id_ordine) VALUES (?,?,?)').run(items.reduce((s,p)=>s+p.prezzo,0),'Completato (simulato)',o.lastInsertRowid);return o.lastInsertRowid;})();res.status(201).json({id_ordine:orderId,metodo_pagamento:metodo,message:'Ordine completato con pagamento simulato. Nessun denaro è stato addebitato.'});}catch(e){res.status(400).json({error:e.message||'Checkout non riuscito'});}});

// Storico degli articoli venduti dal venditore
// Storico degli acquisti effettuati dal cliente
app.get('/api/orders', auth, (req, res) => {
  try {
    const orders = db.prepare(`
      SELECT
        o.id_ordine,
        o.data_ordine,
        d.prezzo_pagato,
        p.id_prodotto,
        p.titolo,
        p.id_utente AS id_venditore,
        pa.stato AS pagamento,
        CASE
          WHEN LOWER(COALESCE(pa.stato,'')) IN
            ('pagato','completato','verificato','completato (simulato)')
          THEN 1 ELSE 0
        END AS acquisto_verificato,
        CASE
          WHEN r.id_recensione IS NULL THEN 0
          ELSE 1
        END AS recensione_inviata
      FROM ORDINE o
      JOIN DETTAGLIO_ORDINE d ON d.id_ordine = o.id_ordine
      JOIN PRODOTTO p ON p.id_prodotto = d.id_prodotto
      LEFT JOIN PAGAMENTO pa ON pa.id_ordine = o.id_ordine
      LEFT JOIN RECENSIONE r
        ON r.id_ordine = o.id_ordine
        AND r.id_utente_recensito = p.id_utente
      WHERE o.id_utente = ?
      ORDER BY o.data_ordine DESC
    `).all(req.user.id_utente);

    res.json(orders);
  } catch (e) {
    res.status(500).json({
      error: 'Errore nel recupero degli acquisti.'
    });
  }
});
app.get('/api/sales', auth, (req, res) => {
  try {
    const sales = db.prepare(`
      SELECT
        o.id_ordine,
        o.data_ordine,
        d.prezzo_pagato,
        p.id_prodotto,
        p.titolo,
        u.nome AS acquirente_nome,
        u.cognome AS acquirente_cognome,
        pa.stato AS pagamento,
        CASE
          WHEN LOWER(COALESCE(pa.stato,'')) IN
            ('pagato','completato','verificato','completato (simulato)')
          THEN 1 ELSE 0
        END AS acquisto_verificato
      FROM DETTAGLIO_ORDINE d
      JOIN ORDINE o ON o.id_ordine = d.id_ordine
      JOIN PRODOTTO p ON p.id_prodotto = d.id_prodotto
      JOIN UTENTE u ON u.id_utente = o.id_utente
      LEFT JOIN PAGAMENTO pa ON pa.id_ordine = o.id_ordine
      WHERE p.id_utente = ?
      ORDER BY o.data_ordine DESC
    `).all(req.user.id_utente);

    res.json(sales);
  } catch (e) {
    res.status(500).json({error:'Errore nel recupero delle vendite.'});
  }
});

// Invio di una recensione
app.post('/api/orders/:orderId/reviews', auth, (req, res) => {
  const voto = Number(req.body.voto);
  const commento = String(req.body.commento || '').trim();
  const idProdotto = Number(req.body.id_prodotto);

  if (!Number.isInteger(voto) || voto < 1 || voto > 5) {
    return res.status(400).json({
      error:'Il voto deve essere da 1 a 5.'
    });
  }

  if (!Number.isInteger(idProdotto) || idProdotto <= 0) {
    return res.status(400).json({
      error:'Prodotto non valido.'
    });
  }

  const acquisto = db.prepare(`
    SELECT p.id_utente AS venditore
    FROM ORDINE o
    JOIN DETTAGLIO_ORDINE d ON d.id_ordine = o.id_ordine
    JOIN PRODOTTO p ON p.id_prodotto = d.id_prodotto
    WHERE o.id_ordine = ?
      AND o.id_utente = ?
      AND p.id_prodotto = ?
  `).get(
    req.params.orderId,
    req.user.id_utente,
    idProdotto
  );

  if (!acquisto) {
    return res.status(403).json({
      error:'Acquisto non trovato.'
    });
  }

  if (Number(acquisto.venditore) === Number(req.user.id_utente)) {
    return res.status(403).json({
      error:'Non puoi recensire te stesso.'
    });
  }

  try {
    db.prepare(`
      INSERT INTO RECENSIONE
        (voto, commento, id_ordine, id_utente_autore, id_utente_recensito)
      VALUES (?, ?, ?, ?, ?)
    `).run(
      voto,
      commento,
      req.params.orderId,
      req.user.id_utente,
      acquisto.venditore
    );

    res.status(201).json({
      message:'Recensione pubblicata.'
    });
  } catch (e) {
    res.status(409).json({
      error:'Hai già recensito questo venditore per questo ordine.'
    });
  }
});

app.get('/api/users/:id/reviews',(req,res)=>{
  const reviews=db.prepare(`SELECT r.voto,r.commento,r.data_recensione,u.nome,u.cognome FROM RECENSIONE r JOIN UTENTE u ON u.id_utente=r.id_utente_autore WHERE r.id_utente_recensito=? ORDER BY r.data_recensione DESC`).all(req.params.id);
  const media=db.prepare('SELECT ROUND(AVG(voto),1) AS media,COUNT(*) AS totale FROM RECENSIONE WHERE id_utente_recensito=?').get(req.params.id);
  res.json({reviews,media:media.media||0,totale:media.totale||0});
});

app.post('/api/offers/:id',auth,(req,res)=>{
  const amount=Number(req.body.importo);
  const p=db.prepare('SELECT * FROM PRODOTTO WHERE id_prodotto=? AND disponibilita=1').get(req.params.id);
  if(!p) return res.status(404).json({error:'Annuncio non disponibile.'});
  if(String(p.titolo).startsWith('[DEMO]')) return res.status(400).json({error:'Gli articoli dimostrativi non accettano offerte.'});
  if(p.id_utente===req.user.id_utente) return res.status(403).json({error:'Non puoi fare offerte su un annuncio che hai pubblicato tu.'});
  if(!Number.isFinite(amount)||amount<=0) return res.status(400).json({error:'Inserisci un importo valido.'});
  db.prepare("INSERT INTO OFFERTA(importo,stato,id_utente,id_prodotto) VALUES (?,'In attesa',?,?)").run(amount,req.user.id_utente,p.id_prodotto);
  res.status(201).json({message:'Offerta inviata al venditore.'});
});
app.get('/api/health',(req,res)=>res.json({ok:true,service:'marketplace-api'}));
app.get(/.*/,(req,res)=>res.sendFile(path.join(__dirname,'../frontend/index.html')));
app.listen(PORT,HOST,()=>console.log(`\n✦ MARKETPLACE pronto su http://localhost:${PORT}\nApri localhost su questo PC oppure usa l’indirizzo IP locale del PC server dagli altri dispositivi collegati alla stessa rete Wi-Fi.\n`));
