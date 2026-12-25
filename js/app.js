const STORAGE={cart:'pkk_cart_v3',customer:'pkk_customer_v1',orders:'pkk_orders_v1',reviews:'pkk_reviews',config:'pkk_shop_config',admin:'pkk_admin_session'};
const read=(key,fallback)=>{try{const value=JSON.parse(localStorage.getItem(key));return value===null?fallback:value}catch{return fallback}};const write=(key,value)=>localStorage.setItem(key,JSON.stringify(value));const esc=value=>{const e=document.createElement('span');e.textContent=String(value??'');return e.innerHTML.replace(/"/g, "&quot;").replace(/'/g, "&#39;")};const money=value=>'₹'+Number(value||0).toLocaleString('en-IN');function customer(){return read(STORAGE.customer,null)}function cart(){return read(STORAGE.cart,[])}function orders(){return window.adminMode?window.adminOrders:read(STORAGE.orders,[])}async function syncOrders(){try{const response=await fetch(window.adminMode?'/api/orders?scope=admin':'/api/orders',{cache:'no-store'});if(!response.ok){if(response.status===401){if(window.adminMode){window.adminOrders=[];location.replace('admin-login.html')}else{localStorage.removeItem(STORAGE.orders)}}return;}const rows=await response.json();if(Array.isArray(rows)){if(window.adminMode)window.adminOrders=rows;else write(STORAGE.orders,rows);renderAdminOrders();window.renderCustomerOrders?.()}}catch{}} function countItems(items=cart()){return items.reduce((n,x)=>n+Number(x.qty||0),0)}function subtotal(items=cart()){return items.reduce((n,x)=>n+Number(x.price||0)*Number(x.qty||0),0)}function orderType(){return document.querySelector('[name="fulfillment"]:checked')?.value||'dine-in'}function packing(items = cart(), type = orderType()) {
    if (type !== "takeaway") return 0;

    return items.reduce((total, item) => {
        return total + (Number(item.price) > 0 ? Number(item.qty) * 5 : 0);
    }, 0);
}
function openCart(){document.getElementById('cartDrawer').classList.add('open');document.getElementById('cartScrim').classList.add('show')}function closeCart(){document.getElementById('cartDrawer').classList.remove('open');document.getElementById('cartScrim').classList.remove('show')}
function changeCart(id,name,price,delta=1){let items=cart(),row=items.find(x=>x.id===id);if(row){row.qty+=delta;if(delta>0&&/ \(Regular\)$/.test(name))row.name=name;}else if(delta>0)items.push({id,name,price:Number(price),qty:1});let kept=items.filter(x=>x.qty>0);if(!kept.some(x=>Number(x.price)>0))kept=kept.filter(x=>Number(x.price)>0);write(STORAGE.cart,kept);renderCart()}
// Regular keeps its original ID for existing carts and orders; Large has a separate ID.
function selectedCardProduct(card){
  const hasSizes=card.hasAttribute('data-large-price');
  const large=hasSizes&&card.querySelector('.glass-size-picker input:checked')?.value==='large';
  return {id:card.dataset.id+(large?'-large':''),name:card.dataset.name+(hasSizes?(large?' (Large)':' (Regular)'):''),price:Number(large?card.dataset.largePrice:card.dataset.price)};
}
function updateGlassSizeCard(card){
  if(!card.querySelector('.glass-size-picker'))return;
  const set=(selector,value)=>{const node=card.querySelector(selector);if(node&&node.textContent!==value)node.textContent=value;};
  set('[data-regular-amount]',money(card.dataset.price));
  set('[data-large-amount]',money(card.dataset.largePrice));
  set('[data-selected-amount]',money(selectedCardProduct(card).price));
}
window.refreshGlassSizeCards=()=>{
  document.querySelectorAll('.main-dish-card').forEach(updateGlassSizeCard);
  if(!window.adminMode&&document.getElementById('cartItems'))renderCardQuantities();
};
function renderCardQuantities(items=cart()){
  document.querySelectorAll('.main-dish-card, .free-side').forEach(card=>{
    const add=card.querySelector('.add-btn, .side-add');
    if(!add)return;

    const qty=items.find(item=>item.id===selectedCardProduct(card).id)?.qty||0;
    let controls=card.querySelector('.card-qty-control');

    if(!controls){
      controls=document.createElement('div');
      controls.className='card-qty-control';
      controls.innerHTML='<button type="button" class="qty-minus" aria-label="Decrease quantity">−</button><span class="card-qty-number">0</span><button type="button" class="qty-plus" aria-label="Increase quantity">+</button>';
      add.insertAdjacentElement('afterend',controls);

      controls.addEventListener('click',event=>{
        const btn=event.target.closest('button');
        if(!btn)return;

        const delta=btn.classList.contains('qty-plus')?1:-1;
        if(delta>0&&card.classList.contains('free-side')&&!cart().some(x=>Number(x.price)>0)){
          alert('Add a main dish first. Side dishes are free with a main dish.');
          return;
        }

        const product=selectedCardProduct(card);
        changeCart(product.id,product.name,product.price,delta);
      });
    }

    // Explicit display control prevents CSS from showing both elements.
    if(qty>0){
      add.hidden=true;
      add.style.setProperty('display','none','important');
      controls.hidden=false;
      controls.style.setProperty('display','inline-flex','important');
    }else{
      add.hidden=false;
      add.style.removeProperty('display');
      controls.hidden=true;
      controls.style.setProperty('display','none','important');
    }

    controls.querySelector('.card-qty-number').textContent=qty;
  });
}
function renderCart() {

    const items = cart();
    const n = countItems(items);
    const sum = subtotal(items);

    // Update cart count
    document.getElementById('cartCount').textContent = n;

    // Display cart items
    document.getElementById('cartItems').innerHTML =
        items.length
        ? items.map(x => `
            <div class="cart-line">

                <div>
                    <strong>${esc(x.name)}</strong>

                    <small>
                        ${money(x.price)} each
                        ${x.price === 0 ? ' · free with main dish' : ''}
                    </small>
                </div>

                <div class="qty-control">

                    <button
                        data-change="-1"
                        data-id="${esc(x.id)}"
                        aria-label="Remove one">
                        −
                    </button>

                    <span>${x.qty}</span>

                    <button
                        data-change="1"
                        data-id="${esc(x.id)}"
                        aria-label="Add one">
                        +
                    </button>

                </div>

            </div>
        `).join('')
        : '<p>Your cart is empty. Add a main dish to begin.</p>';

    // Update subtotal
    document.getElementById('cartTotal').textContent =
        money(sum);

    // Update grand total
    document.getElementById('grandTotal').textContent =
        money(sum + packing());

    // Enable or disable Send Order Request
    const placeOrderButton =
        document.getElementById('placeOrder');

    placeOrderButton.disabled = items.length === 0;

    // Update Go to Cart count
    const goCount = document.getElementById('goCartCount');

    if (goCount) {
        goCount.textContent = n;
    }

    // Update product quantity controls
    renderCardQuantities(items);
}
function wa(phone,message){let digits=String(phone||'').replace(/\D/g,'');if(digits.length===10)digits='91'+digits;if(digits.length<10){alert('Please enter a valid WhatsApp number.');return}window.open('https://wa.me/'+digits+'?text='+encodeURIComponent(message),'_blank','noopener')}
function initCart(){document.getElementById('goToCartBtn')?.addEventListener('click',openCart);document.getElementById('openCart').addEventListener('click',openCart);document.getElementById('closeCart').addEventListener('click',closeCart);document.getElementById('cartScrim').addEventListener('click',closeCart);document.querySelectorAll('.main-dish-card').forEach(card=>{card.querySelector('.add-btn').addEventListener('click',()=>{const product=selectedCardProduct(card);changeCart(product.id,product.name,product.price)});card.querySelector('.glass-size-picker')?.addEventListener('change',()=>{updateGlassSizeCard(card);renderCardQuantities()});updateGlassSizeCard(card)});document.querySelectorAll('.free-side').forEach(card=>card.querySelector('.side-add').addEventListener('click',()=>{if(!cart().some(x=>Number(x.price)>0)){alert('Add a main dish first. Side dishes are free with a main dish.');return}changeCart(card.dataset.id,card.dataset.name,0)}));document.getElementById('cartItems').addEventListener('click',e=>{const b=e.target.closest('[data-change]');if(!b)return;const row=cart().find(x=>x.id===b.dataset.id);if(row)changeCart(row.id,row.name,row.price,Number(b.dataset.change))});document.querySelectorAll('[name="fulfillment"]').forEach(r=>r.addEventListener('change',renderCart));document.getElementById('placeOrder').addEventListener('click',async()=>{const user=customer(),items=cart();if(!user){location.href='login.html?next=checkout';return}if(!items.length)return;const type=orderType(),fee=packing(items,type),order={id:'PK'+Date.now().toString().slice(-8),createdAt:new Date().toISOString(),customer:user,items,subtotal:subtotal(items),fulfillment:type,payment:document.querySelector('[name="payment"]:checked').value,packing:fee,total:subtotal(items)+fee,status:'New'};const btn=document.getElementById('placeOrder'),msg=document.getElementById('cartMessage');btn.disabled=true;msg.textContent='Sending order…';try{const r=await fetch('/api/orders',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(order)});if(!r.ok)throw Error();write(STORAGE.cart,[]);renderCart();msg.textContent='Order request sent to the admin dashboard.';await syncOrders();setTimeout(closeCart,1000);}catch{msg.textContent='Unable to confirm your order. Check your order history before trying again.';btn.disabled=false;}})}
function initCustomer(){
  const accountSection=document.getElementById('customer');
  const dashboard=document.getElementById('customerSignedIn');
  const profileButton=document.getElementById('profileIcon');
  const profileMenu=document.getElementById('profileMenu');
  const profileName=document.getElementById('profileMenuName');
  const profileAction=document.getElementById('profileMenuAction');
  const profileSignOut=document.getElementById('profileMenuSignOut');

  function closeProfileMenu(){
    if(!profileMenu||!profileButton)return;
    profileMenu.hidden=true;
    profileButton.setAttribute('aria-expanded','false');
  }

  function show(){
    const user=customer(),signed=!!(user&&user.name&&user.phone);
    if(accountSection)accountSection.classList.toggle('hidden',!signed);
    if(dashboard)dashboard.classList.toggle('hidden',!signed);

    if(profileName){
      profileName.textContent=signed?user.name:'';
      profileName.hidden=!signed;
    }
    if(profileAction){
      profileAction.textContent=signed?'Order History':'Sign In';
      profileAction.href=signed?'order-history.html':'login.html';
      profileAction.setAttribute('aria-label',signed?'Open order history':'Sign in');
    }
    if(profileSignOut)profileSignOut.hidden=!signed;

    if(signed){
      const welcome=document.getElementById('customerWelcome');
      const phone=document.getElementById('customerPhoneDisplay');
      if(welcome)welcome.textContent='Welcome, '+user.name;
      if(phone)phone.textContent=user.phone;
      window.renderCustomerOrders?.();
    }
  }

  show();

  profileButton?.addEventListener('click',event=>{
    event.preventDefault();
    event.stopPropagation();
    const willOpen=!!profileMenu?.hidden;
    if(profileMenu)profileMenu.hidden=!willOpen;
    profileButton.setAttribute('aria-expanded',String(willOpen));
  });

  profileSignOut?.addEventListener('click',()=>{
    closeProfileMenu();
    document.getElementById('customerSignOut')?.click();
  });

  document.addEventListener('click',event=>{
    if(!event.target.closest('.profile-area'))closeProfileMenu();
  });
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape')closeProfileMenu();
  });

  document.getElementById('customerSignOut')?.addEventListener('click',async()=>{
    try{
      const r=await fetch('/api/customer-auth',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'logout'})});
      if(!r.ok)return alert('Logout failed');
      localStorage.removeItem(STORAGE.customer);
      localStorage.removeItem(STORAGE.orders);
      location.replace('index.html');
    }catch{return alert('Logout failed. Please try again.');}
  });
  window.addEventListener('storage',show);
}
function defaultConfig(){return{openTime:'07:00',closeTime:'10:00',autoMode:false,manualOpen:true}}function loadConfig(){return{...defaultConfig(),...read(STORAGE.config,{})}}function saveConfig(value){write(STORAGE.config,value)}function time12(v){const[h,m]=v.split(':').map(Number);return`${h%12||12}:${String(m).padStart(2,'0')} ${h>=12?'PM':'AM'}`}function isOpen(c){if(!c.autoMode)return c.manualOpen;const now=new Date(),[h,m]=c.openTime.split(':').map(Number),[x,y]=c.closeTime.split(':').map(Number),a=h*60+m,b=x*60+y,n=now.getHours()*60+now.getMinutes();return b<a?n>=a||n<=b:n>=a&&n<=b}
function renderShopStatus(){const c=loadConfig(),open=isOpen(c),dot=document.getElementById('statusDot'),title=document.getElementById('statusTitle'),sub=document.getElementById('statusSub'),hours=document.getElementById('statusHours'),address=document.getElementById('addressHours');dot.className='status-dot '+(open?'open':'closed');title.className='status-title '+(open?'open':'closed');title.textContent=open?'Shop Open':'Shop Closed';sub.textContent=open?'Fresh food is being served right now.':'Shop is currently closed.';const text=`${time12(c.openTime)} – ${time12(c.closeTime)}`;hours.innerHTML=`<strong>Hours:</strong> ${text}`;if(address)address.textContent=text}
async function syncReviews(){try{const response=await fetch('/api/reviews');if(!response.ok)return;const rows=await response.json();if(Array.isArray(rows)){write(STORAGE.reviews,rows);renderReviews()}}catch{}}function reviews(){let list=read(STORAGE.reviews,null);if(!Array.isArray(list)){list=[{name:'Kaviya S.',rating:5,text:'Best kambu kool — cool, tangy, and just like home.',date:'2026-08-02'},{name:'Suresh M.',rating:4,text:'The buttermilk is fresh and perfectly spiced.',date:'2026-08-14'},{name:'Anushiya S.',rating:5,text:'The sides pair perfectly with the traditional kool.',date:'2026-08-29'}];write(STORAGE.reviews,list)}return list}function stars(n){return'★'.repeat(n)+'☆'.repeat(5-n)}
let reviewsExpanded=false;function renderReviews(){const list=reviews().slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))),host=document.getElementById('reviewList'),shown=reviewsExpanded?list:list.slice(0,4);host.innerHTML=shown.length?shown.map(r=>`<article class="review-item"><div class="rh"><span class="name">${esc(r.name)}</span><span class="date">${new Date(r.date+'T00:00:00').toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})}</span></div><div class="stars">${stars(Number(r.rating))}</div><p class="text">${esc(r.text)}</p></article>`).join(''):'<p>No customer reviews yet.</p>';const n=list.length,avg=n?list.reduce((s,r)=>s+Number(r.rating),0)/n:0;document.getElementById('avgRating').textContent=avg.toFixed(1);document.getElementById('avgStars').textContent=stars(Math.round(avg));document.getElementById('reviewCount').textContent=`${n} reviews`;const more=document.getElementById('showMoreReviews');more.classList.toggle('hidden',n<=4);more.textContent=reviewsExpanded?'Show fewer reviews':'Show more reviews';more.setAttribute('aria-expanded',String(reviewsExpanded))}function initReviews(){renderReviews();document.getElementById('showMoreReviews').addEventListener('click',()=>{reviewsExpanded=!reviewsExpanded;renderReviews()});const picker=document.getElementById('starPicker'),items=[...picker.querySelectorAll('button')];items.forEach(b=>b.addEventListener('click',()=>{picker.dataset.rating=b.dataset.val;items.forEach(x=>x.classList.toggle('active',Number(x.dataset.val)<=Number(b.dataset.val)))}));document.getElementById('reviewForm').addEventListener('submit',e=>{e.preventDefault();if(!customer()){alert('Please sign in with your name and mobile number before sharing a review.');document.getElementById('customer').scrollIntoView({behavior:'smooth'});return}const name=document.getElementById('reviewerName').value.trim(),text=document.getElementById('reviewText').value.trim(),rating=Number(picker.dataset.rating);if(!rating){alert('Please select a star rating.');return}const list=reviews();list.push({name,rating,text,date:new Date().toISOString().slice(0,10)});write(STORAGE.reviews,list);fetch('/api/reviews',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(list[list.length-1])}).then(r=>{if(!r.ok)throw new Error('review api unavailable');return r.json()}).then(()=>syncReviews()).catch(()=>{});renderReviews();e.target.reset();picker.dataset.rating='0';items.forEach(x=>x.classList.remove('active'))})}
function initAdmin(){const $=id=>document.getElementById(id);const c=loadConfig();function setConfig(c){$('openTimeInput').value=c.openTime;$('closeTimeInput').value=c.closeTime;$('autoModeToggle').checked=c.autoMode;$('manualOpenToggle').checked=c.manualOpen;toggleManual(c.autoMode)}setConfig(c);fetch('/api/config').then(async r=>{if(r.ok)setConfig(await r.json())}).catch(()=>{});$('logoutLink').addEventListener('click',async()=>{try{const r=await fetch('/api/admin-login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'logout'})});if(!r.ok)throw Error();window.adminOrders=[];location.replace('admin-login.html')}catch{alert('Logout failed. Please try again.')}});$('autoModeToggle').addEventListener('change',e=>toggleManual(e.target.checked));$('saveConfigBtn').addEventListener('click',async()=>{const cfg={openTime:$('openTimeInput').value||'07:00',closeTime:$('closeTimeInput').value||'15:30',autoMode:$('autoModeToggle').checked,manualOpen:$('manualOpenToggle').checked};try{const r=await fetch('/api/config',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(cfg)});if(!r.ok)throw Error();saveConfig(cfg);$('saveMsg').classList.add('show');setTimeout(()=>$('saveMsg').classList.remove('show'),2600)}catch{alert('Could not save shop settings.')}});$('adminOrders').addEventListener('change',e=>{if(e.target.name==='selectedOrder')selectOrder(e.target.value)});$('sendOrderBill').addEventListener('click',sendBill);syncOrders();setInterval(syncOrders,5000);setInterval(async()=>{const r=await fetch('/api/admin-login',{cache:'no-store'}).catch(()=>null);if(r&&r.status===401){window.adminOrders=[];location.replace('admin-login.html')}},30000);}
function toggleManual(auto){const row=document.getElementById('manualRow'),input=document.getElementById('manualOpenToggle');row.style.opacity=auto?'.45':'1';input.disabled=auto}
function renderAdminOrders(){const host=document.getElementById('adminOrders');if(!host)return;const list=orders().slice().reverse();host.innerHTML=list.length?list.map(o=>`<label class="order-option"><input type="radio" name="selectedOrder" value="${esc(o.id)}"><span><strong>${esc(o.customer.name)} · ${esc(o.id)}</strong><small>${new Date(o.createdAt).toLocaleString('en-IN')} · ${esc(o.customer.phone)} · ${esc(o.status||'New')}</small><small>${o.items.map(i=>`${esc(i.name)} × ${i.qty}`).join(', ')} · ${money(o.total)}</small></span></label>`).join(''):'<p class="empty-orders">No customer order requests yet.</p>'}
function selectOrder(id){const o=orders().find(x=>x.id===id);if(!o)return;document.getElementById('selectedBill').classList.remove('hidden');document.getElementById('selectedBillCopy').innerHTML=`<h4>Bill for ${esc(o.customer.name)}</h4><p>WhatsApp: ${esc(o.customer.phone)} · Order ${esc(o.id)}</p><ul>${o.items.map(i=>`<li>${esc(i.name)} × ${i.qty} — ${money(i.price*i.qty)}${i.price===0?' (free side)':''}</li>`).join('')}</ul><p>${o.fulfillment==='takeaway'?'Takeaway':'Dine in / on table'} · Payment: ${esc(o.payment)}</p><p>Subtotal: ${money(o.subtotal)}${o.packing?`<br>Takeaway packing: ${money(o.packing)}`:''}<br><strong>Total: ${money(o.total)}</strong></p>`;document.getElementById('sendOrderBill').dataset.orderId=id}
function sendBill(e){const id=e.currentTarget.dataset.orderId,o=orders().find(x=>x.id===id);if(!o){alert('Select a customer order first.');return}const lines=o.items.map(i=>`${i.name} × ${i.qty} — ${money(i.price*i.qty)}${i.price===0?' (free side)':''}`).join('\n'),message=`Priya Kambu Kool — Order Bill ${o.id}\n\nCustomer: ${o.customer.name}\n${lines}\n\nOrder type: ${o.fulfillment==='takeaway'?'Takeaway':'Dine in / on table'}${o.packing?`\nTakeaway packing: ${money(o.packing)}`:''}\nSubtotal: ${money(o.subtotal)}\nTotal: ${money(o.total)}\nPayment option: ${o.payment}\n\nThank you!`;const all=orders(),index=all.findIndex(x=>x.id===id);if(index>=0){all[index].status='Bill prepared';write(STORAGE.orders,all);fetch('/api/orders/'+encodeURIComponent(id),{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({status:'Bill prepared'})}).catch(()=>{});renderAdminOrders()}wa(o.customer.phone,message)}
function initNav(){const btn=document.getElementById('hamburgerBtn'),links=document.getElementById('navLinks');if(btn)btn.addEventListener('click',()=>{const open=links.classList.toggle('open');btn.classList.toggle('open',open)});links.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>{links.classList.remove('open');btn?.classList.remove('open')}))}
document.addEventListener('DOMContentLoaded',async()=>{if(!await window.sessionReady)return;if(window.adminMode){initAdmin();return;}renderShopStatus();fetch('/api/config').then(async r=>{if(r.ok){saveConfig(await r.json());renderShopStatus()}}).catch(()=>{});initCart();initCustomer();initReviews();initNav();renderCart();const pageParams=new URLSearchParams(location.search);if(pageParams.get('checkout')==='1'&&cart().length)openCart();if(pageParams.get('account')==='1'&&customer())document.getElementById('customer').scrollIntoView({behavior:'smooth'});setInterval(renderShopStatus,60000);syncOrders();syncReviews();setInterval(syncOrders,5000);setInterval(syncReviews,15000);window.addEventListener('storage',e=>{if(e.key===STORAGE.orders)renderAdminOrders();if(e.key===STORAGE.reviews)renderReviews()})});
document.addEventListener("click", function (event) {
    const signInButton = event.target.closest("#profileSignIn");

    if (signInButton) {
        event.preventDefault();
        window.location.href = "/login.html";
    }
});