let products = []; let orders = []; let uploadedImagesBase64 = [];
let sellerInfo = null; let buyerInfo = null;
let shopScore = 100; let fin = { available: 0, locked: 0, invoicePending: 0 };

document.getElementById('pImgFiles').addEventListener('change', function(e) {
    uploadedImagesBase64 = []; const files = e.target.files;
    if(files.length > 5) { alert("En fazla 5 görsel yüklenebilir!"); e.target.value = ""; return; }
    for(let i=0; i<files.length; i++) {
        const reader = new FileReader();
        reader.onload = function(ev) { uploadedImagesBase64.push(ev.target.result); };
        reader.readAsDataURL(files[i]);
    }
});

function toggleSellerDocs() {
    const type = document.getElementById('sCompanyType').value;
    document.getElementById('doc-sahis').className = type === 'sahis' ? 'form-group' : 'hidden';
    document.getElementById('doc-sirket').className = type === 'ltd' ? '' : 'hidden';
}

function handleSellerRegistration() {
    const name = document.getElementById('sShopName').value;
    const email = document.getElementById('sEmail').value;
    const phone = document.getElementById('sPhone').value;
    if(!name || !email || !phone) { alert('Lütfen zorunlu kayıt alanlarını doldurun!'); return; }
    sellerInfo = { name, email, phone };
    document.getElementById('topSellerBadge').innerText = `Mağaza: ${name} (Puan: ${shopScore})`;
    document.getElementById('btn-satici').disabled = false;
    document.getElementById('btn-satici').style.opacity = '1';
    alert('Satıcı KYC ve vergi levhası doğrulaması başarıyla akıllı sözleşmeye mühürlendi!');
    switchTab(null, 'satici');
}
function handleBuyerRegistration() {
    const email = document.getElementById('bEmail').value;
    const phone = document.getElementById('bPhone').value;
    const tckn = document.getElementById('bTckn').value;
    const address = document.getElementById('bAddress').value;
    if(!email || !phone || !tckn || !address) { alert('Fatura için TCKN ve Adres zorunludur!'); return; }
    buyerInfo = { email, phone, tckn, address };
    alert('Müşteri yasal fatura ve teslimat profili kaydedildi. Alıcı vitrini aktif.');
    switchTab(null, 'alici');
}

function renderAll() { updateReklamSelect(); renderMarketGrid(); renderMerchantOrders(); renderOrdersTable(); }

function updateReklamSelect() {
    const sel = document.getElementById('reklamProductSelect'); sel.innerHTML = '';
    products.forEach(p => { sel.innerHTML += `<option value="${p.id}">${p.name}</option>`; });
}

function handleCreateProduct() {
    const n = document.getElementById('pName').value; const p = document.getElementById('pPrice').value; const s = document.getElementById('pStock').value;
    if(!n || !p || !s) return;
    products.push({ id: products.length + 1, name: n, price: parseInt(p), stock: parseInt(s), images: [...uploadedImagesBase64], isSponsored: false });
    uploadedImagesBase64 = []; document.getElementById('pImgFiles').value = "";
    renderAll(); alert('Ürün envantere kaydedildi.');
}

function buyReklamKredisi() {
    const id = parseInt(document.getElementById('reklamProductSelect').value);
    const p = products.find(x => x.id === id);
    if(p) { p.isSponsored = true; renderAll(); alert('100 TL Reklam kredisi uygulandı!'); }
}

function renderMarketGrid() {
    const grid = document.getElementById('marketGrid'); grid.innerHTML = '';
    let sorted = [...products].sort((a,b) => b.isSponsored - a.isSponsored);
    sorted.forEach(p => {
        if(p.stock > 0) {
            const badge = p.isSponsored ? '<div class="sponsor-badge">SPONSORLU</div>' : '';
            const img = p.images.length > 0 ? `<img src="${p.images[0]}" style="width:100%;height:120px;object-fit:contain;background:#2a3439;">` : '<div style="height:120px;background:#2a3439;display:flex;align-items:center;justify-content:center;">📦</div>';
            grid.innerHTML += `<div class="product-card">${badge}${img}<div style="font-weight:bold;margin-top:5px;">${p.name}</div><div style="color:#ff6b35;font-weight:bold;margin:5px 0;">${p.price} blTRY</div><button onclick="handleBuy(${p.id})">Metamask ile Satın Al</button></div>`;
        }
    });
}
function handleBuy(id) {
    if(!buyerInfo) { alert('Lütfen önce 2. sekmeden Alıcı Profil Kaydını tamamlayın!'); return; }
    const p = products.find(x => x.id === id);
    if(p && p.stock > 0) {
        p.stock--;
        orders.push({
            orderId: orders.length + 1, productId: p.id, productName: p.name, amount: p.price,
            status: 'Paid', daysLeft: 3, invoiceUploaded: false, payoutMethod: 'kripto'
        });
        fin.invoicePending += p.price; renderAll(); alert('Ödeme cüzdandan çekildi ve havuz kilitlendi.');
    }
}

function renderMerchantOrders() {
    const tbody = document.getElementById('merchantOrderBody'); tbody.innerHTML = '';
    orders.forEach(o => {
        let timerText = o.daysLeft > 0 ? `⏳ ${o.daysLeft} Gün Kaldı` : `<span style="color:#e74c3c;font-weight:bold;">🚨 SÜRE DOLDU (-10 Puan)</span>`;
        if (o.status !== 'Paid') timerText = '✅ Kargolandı';
        let statusTxt = o.status === 'Paid' ? 'Müşteri Ödedi / Havuzda' : (o.status === 'Approved' ? 'Kargo Onaylı / 14G Kilit' : (o.status === 'Withdrawn' ? 'Para Cüzdanda' : 'İade Edildi'));
        let invCell = o.invoiceUploaded ? '✅ GİB Onaylı Fatura' : (o.status === 'Approved' ? `<input type="text" id="inv-${o.orderId}" placeholder="Fatura No" style="padding:2px;width:70px;"><button style="padding:2px;font-size:11px;" onclick="uploadInvoice(${o.orderId})">Yükle</button>` : 'Kargo Bekleniyor');
        let payoutCell = o.status === 'Withdrawn' ? '✅ Çekildi' : (o.invoiceUploaded ? `<select id="payM-${o.orderId}" style="padding:2px;width:70px;"><option value="kripto">Kripto</option><option value="banka">Banka</option></select><button style="padding:2px;font-size:11px;background:#3498db;" onclick="withdrawFunds(${o.orderId})">Çek</button>` : '-');
        if (o.status === 'Refunded') { invCell = '❌ İptal'; payoutCell = '❌ İptal'; }
        tbody.innerHTML += `<tr><td>#S-${o.orderId}<br>${o.productName}</td><td>${o.amount} TL</td><td>${timerText}</td><td>${invCell}</td><td>${payoutCell}</td></tr>`;
    });
    document.getElementById('finAvailable').innerText = `${fin.available} blTRY`;
    document.getElementById('finLocked').innerText = `${fin.locked} blTRY`;
    document.getElementById('finInvoicePending').innerText = `${fin.invoicePending} blTRY`;
}

function uploadInvoice(id) {
    const val = document.getElementById(`inv-${id}`).value; if(!val) return;
    const o = orders.find(x => x.orderId === id);
    if(o) { o.invoiceUploaded = true; fin.invoicePending -= o.amount; fin.locked += o.amount; renderAll(); alert('Fatura GİB üzerinden onaylandı.'); }
}

function withdrawFunds(id) {
    const m = document.getElementById(`payM-${id}`).value; const o = orders.find(x => x.orderId === id);
    if(o) { o.status = 'Withdrawn'; fin.locked -= o.amount; fin.available += o.amount; renderAll(); alert(`Bakiye satıcının ${m.toUpperCase()} hesabına aktarıldı!`); }
}

function renderOrdersTable() {
    const tbody = document.getElementById('orderTableBody'); tbody.innerHTML = '';
    if(orders.length === 0) { tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;color:#afb3b8;">Sipariş yok.</td></tr>'; return; }
    orders.forEach(o => {
        let fState = o.invoiceUploaded ? '📄 E-Fatura Hazır (İndir)' : '⏳ Fatura Bekleniyor';
        let kState = '📦 Hazırlanıyor'; let oBtn = '-';
        if (o.status === 'Paid') {
            kState = '📦 Kargo Hazırlanıyor';
            oBtn = `<button style="padding:4px 8px;background:#2ecc71;color:#0b132b;border:none;font-weight:bold;cursor:pointer;" onclick="approveOrder(${o.orderId})">👍 Kargoyu Aldım</button>
                    <button style="padding:4px 8px;background:#e74c3c;color:white;border:none;font-weight:bold;cursor:pointer;margin-left:5px;" onclick="refundOrder(${o.orderId})">🚨 İade Et</button>`;
        } else if (o.status === 'Approved') { kState = '🚚 14 Günlük İade Sürecinde'; oBtn = `<span>Kargo Onaylandı</span>`;
        } else if (o.status === 'Withdrawn') { kState = '✅ İşlem Tamamlandı'; oBtn = `<span>Süreç Bitti</span>`;
        } else if (o.status === 'Refunded') { kState = '❌ İade Edildi'; fState = '❌ İptal'; oBtn = `<span>Para İade Edildi</span>`; }
        tbody.innerHTML += `<tr><td>#S-${o.orderId}</td><td><b>${o.productName}</b><br><small>Fatura TC: ${buyerInfo.tckn}</small></td><td>${o.amount} blTRY</td><td>${fState}</td><td>${kState}<br>${oBtn}</td></tr>`;
    });
}

function approveOrder(id) { const o = orders.find(x => x.orderId === id); if(o) { o.status = 'Approved'; renderAll(); alert('Kargo onaylandı!'); } }

function refundOrder(id) { 
    const o = orders.find(x => x.orderId === id); 
    if(o) { 
        o.status = 'Refunded'; fin.invoicePending -= o.amount;
        const p = products.find(x => x.id === o.productId); if(p) p.stock++; 
        renderAll(); alert('İade kabul edildi! blTRY cüzdanınıza geri yüklendi.'); 
    } 
}

function switchTab(e, name) {
    if(e) { document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active')); e.currentTarget.classList.add('active'); }
    document.getElementById('kayit-view').classList.add('hidden'); document.getElementById('alici-kayit-view').classList.add('hidden');
    document.getElementById('satici-view').classList.add('hidden'); document.getElementById('alici-view').classList.add('hidden');
    document.getElementById(`${name}-view`).classList.remove('hidden'); if(name === 'alici' || name === 'satici') renderAll();
}
