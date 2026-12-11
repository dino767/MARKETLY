const API=window.MARKETLY_API_URL || '/api';
const state={token:localStorage.getItem('marketly_token'),user:JSON.parse(localStorage.getItem('marketly_user')||'null'),products:[],categories:[],favorites:new Set(),cart:[],condition:'',category:'',query:'',sort:'recent'};
const $=s=>document.querySelector(s);const money=n=>new Intl.NumberFormat('it-IT',{style:'currency',currency:'EUR'}).format(Number(n)||0);const escapeHtml=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function api(url,options={}){const headers={'Content-Type':'application/json',...(state.token?{Authorization:`Bearer ${state.token}`}:{}) ,...(options.headers||{})};const r=await fetch(API+url,{...options,headers});const data=await r.json().catch(()=>({}));if(!r.ok)throw new Error(data.error||'Si è verificato un errore.');return data;}
let toastTimer;function toast(message){const el=$('#toast');el.textContent=message;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),2800)}
function openModal(html){$('#modalContent').innerHTML=html;$('#modalBackdrop').classList.remove('hidden');document.body.style.overflow='hidden'}function closeModal(){$('#modalBackdrop').classList.add('hidden');document.body.style.overflow=''}
function updateAccount(){const b=$('#accountBtn');b.textContent=state.user?`Ciao, ${state.user.nome}`:'Accedi';$('#cartCount').textContent=state.cart.length;}
function productImage(p){return p.immagine||'https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=700&auto=format&fit=crop&q=80'}
function renderProducts(){const list=state.products;$('#resultsCount').textContent=`${list.length} ${list.length===1?'annuncio':'annunci'}`;$('#productGrid').innerHTML=list.map(p=>`<article class="product-card" data-open="${p.id_prodotto}"><div class="product-image"><img loading="lazy" src="${escapeHtml(productImage(p))}" alt="${escapeHtml(p.titolo)}" onerror="this.src='https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=700'"><span class="product-badge ${Number(p.disponibilita)===0?'sold-badge':''}">${Number(p.disponibilita)===0?'ESAURITO':escapeHtml(p.condizione||'Usato')}</span><button class="favorite-btn ${state.favorites.has(p.id_prodotto)?'is-favorite':''}" data-fav="${p.id_prodotto}" aria-label="Aggiungi ai preferiti">${state.favorites.has(p.id_prodotto)?'♥':'♡'}</button></div><div class="product-info"><div class="product-meta"><span>${escapeHtml(p.categoria||'Marketplace')}</span><span>${escapeHtml(p.marca||'')}</span></div><h3>${escapeHtml(p.titolo)}</h3><div class="product-bottom"><span class="product-price">${money(p.prezzo)}</span><span class="product-condition">${Number(p.disponibilita)===0?'Non disponibile':'↗ Scopri'}</span></div></div></article>`).join('');$('#emptyState').classList.toggle('hidden',list.length>0);$('#productGrid').classList.toggle('hidden',list.length===0);}
let soldRefreshTimer;async function loadProducts(){const q=new URLSearchParams();if(state.query)q.set('q',state.query);if(state.category)q.set('category',state.category);if(state.condition)q.set('condition',state.condition);q.set('sort',state.sort);try{state.products=await api('/products?'+q);renderProducts();clearTimeout(soldRefreshTimer);if(state.products.some(p=>Number(p.disponibilita)===0&&p.data_vendita))soldRefreshTimer=setTimeout(loadProducts,9000)}catch(e){$('#productGrid').innerHTML='<div class="loading-state">Impossibile caricare gli annunci. Avvia il server e riprova.</div>';}}
async function loadCategories(){try{state.categories=await api('/categories')}catch{}}
async function loadPrivate(){if(!state.token)return;try{const [f,c]=await Promise.all([api('/favorites'),api('/cart')]);state.favorites=new Set(f.map(x=>x.id_prodotto));state.cart=c;updateAccount();renderProducts()}catch{logout(false)}}
function logout(show=true){state.token=null;state.user=null;state.favorites.clear();state.cart=[];localStorage.removeItem('marketly_token');localStorage.removeItem('marketly_user');updateAccount();if(show)toast('Hai effettuato la disconnessione.');loadProducts()}
function authModal(mode='login'){
  const signup=mode==='register';
  openModal(`<div class="eyebrow">BENVENUTO SU MARKETLY</div><h2>${signup?'Crea il tuo account':'Bentornato.'}</h2><p>${signup?'Entra nella community delle seconde possibilità.':'Accedi per salvare preferiti, acquistare e vendere.'}</p><form class="modal-form" id="authForm">${signup?'<label>Nome<input name="nome" required autocomplete="given-name"></label><label>Cognome<input name="cognome" required autocomplete="family-name"></label>':''}<label>Email<input name="email" type="email" required autocomplete="email"></label><label>Password<input name="password" type="password" minlength="8" required autocomplete="${signup?'new-password':'current-password'}"></label><button class="btn btn-dark" type="submit">${signup?'Crea account':'Accedi'} <span>→</span></button></form>${!signup?'<button type="button" class="forgot-password" id="forgotPassword">Password dimenticata?</button>':''}<div class="modal-switch">${signup?'Hai già un account?':'Non hai un account?'} <button id="switchAuth">${signup?'Accedi':'Registrati'}</button></div>`);
  $('#authForm').onsubmit=async e=>{
    e.preventDefault();
    const body=Object.fromEntries(new FormData(e.target));
    try{
      const d=await api('/auth/'+(signup?'register':'login'),{method:'POST',body:JSON.stringify(body)});
      state.token=d.token;state.user=d.user;localStorage.setItem('marketly_token',d.token);localStorage.setItem('marketly_user',JSON.stringify(d.user));closeModal();updateAccount();await loadPrivate();toast(`Benvenuto${state.user.nome?' '+state.user.nome:''}!`)
    }catch(err){toast(err.message)}
  };
  $('#switchAuth').onclick=()=>authModal(signup?'login':'register');
  const forgot=$('#forgotPassword');if(forgot)forgot.onclick=forgotPasswordModal;
}

function forgotPasswordModal(){
  openModal(`<div class="eyebrow">RECUPERO ACCOUNT</div><h2>Hai dimenticato la password?</h2><p>Inserisci l’email associata al tuo account. Ti invieremo un link per crearne una nuova.</p><form class="modal-form" id="forgotForm"><label>Email<input name="email" type="email" required autocomplete="email"></label><button class="btn btn-dark" type="submit">Invia il link di recupero <span>→</span></button></form><div class="modal-switch"><button id="backToLogin">Torna all’accesso</button></div>`);
  $('#forgotForm').onsubmit=async e=>{
    e.preventDefault();const email=new FormData(e.target).get('email');
    try{const d=await api('/auth/forgot-password',{method:'POST',body:JSON.stringify({email})});openModal(`<div class="eyebrow">RICHIESTA INVIATA</div><h2>Controlla la tua email.</h2><p>${escapeHtml(d.message)}</p><button class="btn btn-dark" id="backToLogin">Torna all’accesso</button>`);$('#backToLogin').onclick=()=>authModal('login')}
    catch(err){toast(err.message)}
  };
  $('#backToLogin').onclick=()=>authModal('login');
}

function resetPasswordModal(token){
  openModal(`<div class="eyebrow">NUOVA PASSWORD</div><h2>Scegli una nuova password.</h2><p>Inserisci una password di almeno 8 caratteri e confermala.</p><form class="modal-form" id="resetPasswordForm"><label>Nuova password<input name="password" type="password" minlength="8" required autocomplete="new-password"></label><label>Conferma password<input name="confirm" type="password" minlength="8" required autocomplete="new-password"></label><button class="btn btn-dark" type="submit">Salva la nuova password <span>→</span></button></form>`);
  $('#resetPasswordForm').onsubmit=async e=>{
    e.preventDefault();const data=Object.fromEntries(new FormData(e.target));
    if(data.password!==data.confirm){toast('Le due password non coincidono.');return}
    try{const result=await api('/auth/reset-password',{method:'POST',body:JSON.stringify({token,password:data.password})});history.replaceState({},document.title,location.pathname);openModal(`<div class="eyebrow">OPERAZIONE COMPLETATA</div><h2>Password aggiornata.</h2><p>${escapeHtml(result.message)}</p><button class="btn btn-dark" id="goLogin">Accedi a Marketly <span>→</span></button>`);$('#goLogin').onclick=()=>authModal('login')}
    catch(err){toast(err.message)}
  };
}

async function productDetail(id){
  try {
    const p=await api('/products/'+id);
    const feedback=await api('/users/'+p.id_utente+'/reviews').catch(()=>({reviews:[],media:0,totale:0}));
    const reviewsMarkup=`<section class="seller-reviews"><h3>Recensioni del venditore</h3><div class="reviews-summary"><strong>★ ${feedback.media||'—'}</strong><span>${feedback.totale||0} recensioni</span></div>${feedback.reviews?.length?feedback.reviews.map(r=>`<article class="review-card"><div><b>${escapeHtml(r.nome)} ${escapeHtml(r.cognome)}</b><span class="review-stars">${'★'.repeat(Number(r.voto))}${'☆'.repeat(5-Number(r.voto))}</span></div><p>${escapeHtml(r.commento||'Nessun commento.')}</p><small>${escapeHtml(r.data_recensione||'')}</small></article>`).join(''):'<p>Questo venditore non ha ancora ricevuto recensioni.</p>'}</section>`;
    const isOwner=Boolean(state.user&&Number(state.user.id_utente)===Number(p.id_utente));
    const isAvailable=Number(p.disponibilita)===1;
    const actionMarkup = isOwner
      ? `<div class="owner-notice">${isAvailable?'Questo è un tuo annuncio: non puoi acquistarlo né fare offerte.':'Annuncio non più disponibile: puoi comunque rimuoverlo definitivamente dalla vetrina.'}</div><div class="detail-actions"><button class="btn btn-danger" id="deleteListing">Elimina il mio annuncio</button></div>`
      : !isAvailable
        ? `<p class="owner-notice sold-notice">Questo articolo è <b>${p.data_vendita?'ESAURITO':'NON DISPONIBILE'}</b>: ${p.data_vendita?'è stato acquistato e non è più disponibile.':'il venditore ha ritirato l’annuncio.'}</p>`
        : '<div class="detail-actions"><button class="btn btn-dark" id="detailAdd">Aggiungi al carrello ↗</button><button class="btn" style="background:#e9eddf" id="detailOffer">Fai un’offerta</button></div>';
    openModal(`<div class="detail-layout"><img src="${escapeHtml(p.immagine||productImage(p))}" alt="${escapeHtml(p.titolo)}"><div><div class="eyebrow">${escapeHtml(p.categoria)} · ${escapeHtml(p.condizione||'Usato')}</div><h2>${escapeHtml(p.titolo)}</h2><div class="detail-price">${money(p.prezzo)}</div><p>${escapeHtml(p.descrizione||'Un oggetto pronto per una nuova casa.')}</p><p>Venduto da <b>${escapeHtml(p.venditore_nome)} ${escapeHtml(p.venditore_cognome)}</b></p>${actionMarkup}</div></div>${reviewsMarkup}`);
    if(isOwner){$('#deleteListing').onclick=async()=>{if(!confirm('Vuoi davvero eliminare questo annuncio? Non sarà più visibile agli altri utenti.'))return;try{const d=await api('/products/'+id,{method:'DELETE'});closeModal();await loadProducts();toast(d.message)}catch(err){toast(err.message)}}}
    if(!isOwner && isAvailable){$('#detailAdd').onclick=()=>addCart(id);$('#detailOffer').onclick=()=>offerModal(p)}
  } catch(e) { toast(e.message) }
}
async function toggleFavorite(id){if(!state.token){authModal();return}try{const d=await api('/favorites/'+id,{method:'POST'});d.favorite?state.favorites.add(id):state.favorites.delete(id);renderProducts();toast(d.favorite?'Aggiunto ai preferiti':'Rimosso dai preferiti')}catch(e){toast(e.message)}}
async function addCart(id){if(!state.token){closeModal();authModal();return}try{await api('/cart/'+id,{method:'POST'});state.cart=await api('/cart');updateAccount();closeModal();toast('Aggiunto al carrello!')}catch(e){toast(e.message)}}
function cartModal(){if(!state.token){authModal();return}const total=state.cart.reduce((s,p)=>s+Number(p.prezzo),0);openModal(`<div class="eyebrow">CHECKOUT MARKETLY</div><h2>Riepilogo del carrello.</h2><div id="cartLines">${state.cart.length?state.cart.map(p=>`<div class="cart-line"><img src="${escapeHtml(productImage(p))}"><div><b>${escapeHtml(p.titolo)}</b><small>${money(p.prezzo)}</small></div><button data-remove="${p.id_prodotto}">Rimuovi ×</button></div>`).join(''):'<p>Il carrello è vuoto.</p>'}</div><div class="cart-total"><span>Totale</span><strong>${money(total)}</strong></div>${state.cart.length?`<div class="payment-panel"><h3>Metodo di pagamento</h3><label class="payment-choice"><input type="radio" name="paymentMethod" value="Carta simulata" checked> Carta (simulazione)</label><label class="payment-choice"><input type="radio" name="paymentMethod" value="Bonifico simulato"> Bonifico (simulazione)</label><p class="payment-note">Ambiente dimostrativo: nessun pagamento reale e nessun dato bancario richiesto.</p><button class="btn btn-dark" style="width:100%;padding:14px" id="checkoutBtn">Conferma acquisto ↗</button></div>`:''}`);$('#cartLines').onclick=async e=>{const b=e.target.closest('[data-remove]');if(!b)return;try{await api('/cart/'+b.dataset.remove,{method:'DELETE'});state.cart=await api('/cart');cartModal();updateAccount()}catch(err){toast(err.message)}};const checkout=$('#checkoutBtn');if(checkout)checkout.onclick=async()=>{try{const metodo_pagamento=document.querySelector('input[name="paymentMethod"]:checked')?.value||'Carta simulata';const d=await api('/checkout',{method:'POST',body:JSON.stringify({metodo_pagamento})});state.cart=[];updateAccount();openModal(`<div class="eyebrow">ACQUISTO CONFERMATO</div><h2>Grazie per il tuo acquisto!</h2><p>Ordine <b>#${d.id_ordine}</b></p><p>${escapeHtml(d.message)}</p><p>Metodo: ${escapeHtml(d.metodo_pagamento)}</p><button class="btn btn-dark" id="closeReceipt">Continua a esplorare</button>`);$('#closeReceipt').onclick=()=>{closeModal();loadProducts()};loadProducts()}catch(e){toast(e.message)}}}

function offerModal(p){openModal(`<div class="eyebrow">PROPOSTA AL VENDITORE</div><h2>Facciamo un'offerta.</h2><p>Prezzo richiesto: ${money(p.prezzo)}</p><form class="modal-form" id="offerForm"><label>La tua offerta (€)<input type="number" name="importo" min="0.01" step="0.01" placeholder="Es. ${(Number(p.prezzo)*.9).toFixed(2)}" required></label><button class="btn btn-dark">Invia offerta ↗</button></form>`);$('#offerForm').onsubmit=async e=>{e.preventDefault();try{const body=Object.fromEntries(new FormData(e.target));const d=await api('/offers/'+p.id_prodotto,{method:'POST',body:JSON.stringify(body)});closeModal();toast(d.message)}catch(err){toast(err.message)}}}
async function sellModal(){if(!state.token){authModal();return}if(!state.categories.length)await loadCategories();const cats=[...new Map(state.categories.map(c=>[c.id_tipologia,{id:c.id_tipologia,name:c.tipologia,category:c.nome}])).values()];openModal(`<div class="eyebrow">IL TUO ANNUNCIO, LA TUA STORIA</div><h2>Metti in circolo qualcosa di bello.</h2><p>Compila i dettagli: il tuo annuncio sarà subito visibile nel marketplace.</p><form class="modal-form" id="sellForm"><label>Titolo<input name="titolo" maxlength="100" placeholder="Es. Sneakers vintage" required></label><label>Descrizione<textarea name="descrizione" maxlength="1200" placeholder="Racconta qualcosa sul tuo oggetto…"></textarea></label><label>Prezzo (€)<input name="prezzo" type="number" min="0" step="0.01" required placeholder="0,00"></label><label>Categoria<select name="id_tipologia" required><option value="">Seleziona categoria</option>${cats.map(c=>`<option value="${c.id}">${escapeHtml(c.category)} — ${escapeHtml(c.name)}</option>`).join('')}</select></label><label>Condizione<select name="condizione"><option>Come nuovo</option><option selected>Usato</option><option>Nuovo</option></select></label><label>Marca<input name="marca" placeholder="Facoltativa"></label><label>URL immagine<input name="immagine" type="url" placeholder="https://… (facoltativo)"></label><button class="btn btn-dark">Pubblica annuncio ↗</button></form>`);$('#sellForm').onsubmit=async e=>{e.preventDefault();const body=Object.fromEntries(new FormData(e.target));body.immagini=body.immagine?[body.immagine]:[];delete body.immagine;try{await api('/products',{method:'POST',body:JSON.stringify(body)});closeModal();state.category='';await loadProducts();toast('Annuncio pubblicato!')}catch(err){toast(err.message)}}}
function setCategory(c){state.category=c;document.querySelectorAll('.category-card').forEach(x=>x.classList.toggle('chosen',x.dataset.category===c));$('#products').scrollIntoView({behavior:'smooth'});loadProducts()}
$('#categoryGrid').addEventListener('click',e=>{const b=e.target.closest('[data-category]');if(b)setCategory(b.dataset.category)});$('#productGrid').addEventListener('click',e=>{const fav=e.target.closest('[data-fav]');if(fav){e.stopPropagation();toggleFavorite(Number(fav.dataset.fav));return}const card=e.target.closest('[data-open]');if(card)productDetail(Number(card.dataset.open))});
$('#searchInput').addEventListener('input',e=>{state.query=e.target.value;loadProducts()});$('#quickSearch').addEventListener('keydown',e=>{if(e.key==='Enter'){$('#searchInput').value=e.target.value;state.query=e.target.value;$('#products').scrollIntoView({behavior:'smooth'});loadProducts()}});$('#sortSelect').onchange=e=>{state.sort=e.target.value;loadProducts()};document.querySelectorAll('.filter-chip').forEach(b=>b.onclick=()=>{document.querySelectorAll('.filter-chip').forEach(x=>x.classList.remove('selected'));b.classList.add('selected');state.condition=b.dataset.filter;loadProducts()});$('#resetFilters').onclick=()=>{state.query='';state.category='';state.condition='';$('#searchInput').value='';document.querySelectorAll('.filter-chip').forEach(x=>x.classList.toggle('selected',!x.dataset.filter));loadProducts()};

$('#accountBtn').onclick=()=>state.user?openModal(`
  <div class="eyebrow">IL TUO SPAZIO</div>
  <h2>Ciao, ${escapeHtml(state.user.nome)}.</h2>
  <p>${escapeHtml(state.user.email)}</p>
  <div class="detail-actions">
    <button class="btn btn-dark" id="myOrders">I miei acquisti</button>
    <button class="btn" id="mySales" style="background:#e9eddf">I miei articoli venduti</button>
    <button class="btn" id="logoutBtn" style="background:#f2e5e2">Esci dall'account</button>
  </div>
`):authModal();

const showOrders=async()=>{
  const orders=await api('/orders');
  openModal(`
    <div class="eyebrow">IL TUO PERCORSO</div>
    <h2>I tuoi acquisti.</h2>
    ${orders.length?orders.map(o=>`
      <div class="cart-line">
        <div>
          <b>${escapeHtml(o.titolo)}</b>
          <small>Ordine #${o.id_ordine} · ${escapeHtml(o.data_ordine||'')} · ${escapeHtml(o.pagamento||'In lavorazione')}</small>
          <small>${Number(o.acquisto_verificato)===1?'✓ Acquisto verificato':'Acquisto non verificato'}</small>
          ${Number(o.recensione_inviata)===1
            ?'<small>✓ Recensione già inviata</small>'
            :`<button class="btn" data-review-order="${o.id_ordine}" data-review-product="${o.id_prodotto}">Lascia una recensione</button>`}
        </div>
        <strong>${money(o.prezzo_pagato)}</strong>
      </div>
    `).join(''):'<p>Non hai ancora effettuato ordini.</p>'}
  `);
};

const showSales=async()=>{
  const sales=await api('/sales');
  openModal(`
    <div class="eyebrow">IL TUO NEGOZIO</div>
    <h2>I tuoi articoli venduti.</h2>
    ${sales.length?sales.map(s=>`
      <div class="cart-line">
        <div>
          <b>${escapeHtml(s.titolo)}</b>
          <small>Ordine #${s.id_ordine} · ${escapeHtml(s.data_ordine||'')}</small>
          <small>Acquirente: ${escapeHtml((s.acquirente_nome||'')+' '+(s.acquirente_cognome||''))}</small>
          <small>${Number(s.acquisto_verificato)===1?'✓ Acquisto verificato':'Acquisto non verificato'}</small>
        </div>
        <strong>${money(s.prezzo_pagato)}</strong>
      </div>
    `).join(''):'<p>Non hai ancora venduto articoli.</p>'}
  `);
};

$('#modalContent').addEventListener('click',async e=>{
  const btn=e.target.closest('button');
  if(!btn)return;

  if(btn.id==='logoutBtn'){
    closeModal();
    logout();
    return;
  }

  if(btn.id==='myOrders'){
    try{await showOrders()}catch(err){toast(err.message)}
    return;
  }

  if(btn.id==='mySales'){
    try{await showSales()}catch(err){toast(err.message)}
    return;
  }

  if(btn.dataset.reviewOrder){
    openModal(`
      <div class="eyebrow">LA TUA OPINIONE</div>
      <h2>Recensisci il venditore.</h2>
      <p>Come valuti la tua esperienza?</p>
      <label for="reviewVote">Voto da 1 a 5 stelle</label>
      <select id="reviewVote" class="input">
        <option value="5">★★★★★ - Ottimo</option>
        <option value="4">★★★★ - Molto buono</option>
        <option value="3">★★★ - Buono</option>
        <option value="2">★★ - Sufficiente</option>
        <option value="1">★ - Insufficiente</option>
      </select>
      <label for="reviewComment">Commento</label>
      <textarea id="reviewComment" class="input" placeholder="Racconta la tua esperienza..."></textarea>
      <button class="btn btn-dark" id="sendReview"
        data-order="${btn.dataset.reviewOrder}"
        data-product="${btn.dataset.reviewProduct}">
        Pubblica recensione
      </button>
    `);
    return;
  }

  if(btn.id==='sendReview'){
    const voto=Number($('#reviewVote').value);
    const commento=$('#reviewComment').value.trim();

    try{
      const response=await fetch(`${API}/orders/${btn.dataset.order}/reviews`,{
        method:'POST',
        headers:{
          'Content-Type':'application/json',
          'Authorization':`Bearer ${state.token}`
        },
        body:JSON.stringify({
          voto,
          commento,
          id_prodotto:Number(btn.dataset.product)
        })
      });

      const result=await response.json();
      if(!response.ok)throw new Error(result.error||'Errore durante la recensione.');

      toast(result.message||'Recensione pubblicata!');
      await showOrders();
    }catch(err){
      toast(err.message);
    }
  }
});
$('#favoritesNav').onclick=async()=>{if(!state.token){authModal();return}try{const f=await api('/favorites');openModal(`<div class="eyebrow">LA TUA WISHLIST</div><h2>Le cose che ami.</h2>${f.length?f.map(p=>`<div class="cart-line"><img src="${escapeHtml(productImage(p))}"><div><b>${escapeHtml(p.titolo)}</b><small>${money(p.prezzo)}</small></div><button data-fav-remove="${p.id_prodotto}">Rimuovi ×</button></div>`).join(''):'<p>Ancora nessun preferito. Segui il cuore mentre esplori.</p>'}`);$('#modalContent').onclick=async e=>{const b=e.target.closest('[data-fav-remove]');if(b){await toggleFavorite(Number(b.dataset.favRemove));$('#favoritesNav').click()}}}catch(e){toast(e.message)}};$('#cartNav').onclick=cartModal;['#sellBtn','#heroSell','#sellBannerBtn'].forEach(s=>$(s).onclick=sellModal);$('#footerAccount').onclick=e=>{e.preventDefault();$('#accountBtn').click()};$('#modalClose').onclick=closeModal;$('#modalBackdrop').onclick=e=>{if(e.target.id==='modalBackdrop')closeModal()};document.addEventListener('keydown',e=>{if(e.key==='Escape')closeModal()});$('#newsletterForm').onsubmit=e=>{e.preventDefault();toast('Grazie! Ti terremo aggiornato sulle novità.');e.target.reset()};$('#mobileMenu').onclick=()=>toast('Usa la ricerca o scorri per esplorare il marketplace.');
(async()=>{updateAccount();await loadCategories();await loadProducts();await loadPrivate();const resetToken=new URLSearchParams(location.search).get('reset');if(resetToken)resetPasswordModal(resetToken)})();
