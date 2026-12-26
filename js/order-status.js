(() => {
  let selectedOrderId = '';
  const esc = value => { const el=document.createElement('span'); el.textContent=String(value??''); return el.innerHTML.replace(/"/g, "&quot;").replace(/'/g, "&#39;"); };
  const readOrders = () => window.adminMode?window.adminOrders:JSON.parse(localStorage.getItem('pkk_orders_v1') || '[]');
  const writeOrders = items => {if(window.adminMode)window.adminOrders=items;else localStorage.setItem('pkk_orders_v1', JSON.stringify(items));};
  const labelStatus = order => order.status === 'Success' ? 'Success' : (order.billPrepared ? 'Bill prepared' : (order.status || 'New'));
  function renderCustomerOrders(){const host=document.getElementById('customerOrders');if(!host)return;const user=JSON.parse(localStorage.getItem('pkk_customer_v1')||'null');if(!user){host.innerHTML='';return}const list = readOrders()
  .filter(o => o.customer?.id === user.id)
  .sort((a, b) =>
    new Date(b.createdAt) - new Date(a.createdAt)
  )
  .slice(0, 2);host.innerHTML=list.length?list.map(o=>`<article class="customer-order"><strong>Order ${esc(o.id)} · ${esc(labelStatus(o))}</strong><small>${new Date(o.createdAt).toLocaleString('en-IN')}</small><span>${o.items.map(x=>`${esc(x.name)} × ${x.qty}`).join(', ')} · ₹${Number(o.finalTotal??o.total).toLocaleString('en-IN')}</span></article>`).join(''):'<p>Your orders will appear here after you place one.</p>'}
  function renderAdminOrders(keepId=selectedOrderId){const host=document.getElementById('adminOrders');if(!host)return;const list=readOrders().filter(order=>order.status!=='Success').slice().reverse();host.innerHTML=list.length?list.map(o=>`<label class="order-option"><input type="radio" name="selectedOrder" value="${esc(o.id)}" ${o.id===keepId?'checked':''}><span><strong>${esc(o.customer.name)} · ${esc(o.id)}</strong><small>${new Date(o.createdAt).toLocaleString('en-IN')} · ${esc(o.customer.phone)} · ${esc(labelStatus(o))}</small><small>Order type: ${o.fulfillment==='takeaway'?'Takeaway':'Dine in / on table'}</small><small>${o.items.map(x=>`${esc(x.name)} × ${x.qty}`).join(', ')} · ₹${Number(o.finalTotal??o.total).toLocaleString('en-IN')}</small></span></label>`).join(''):'<p class="empty-orders">No pending orders. Use View accepted orders to see completed requests.</p>';renderCustomerOrders();if(keepId&&list.some(o=>o.id===keepId))selectOrder(keepId);else if(keepId){selectedOrderId='' ;document.getElementById('selectedBill').classList.add('hidden')}}  function selectOrder(id){const order=readOrders().find(x=>x.id===id);if(!order)return;const isNew=selectedOrderId!==id;selectedOrderId=id;const panel=document.getElementById('selectedBill');panel.classList.remove('hidden');const count=order.items.filter(x=>Number(x.price)>0).reduce((n,x)=>n+Number(x.qty),0),toggle=document.getElementById('orderPackToggle');if(isNew)toggle.checked=Number(order.adminPackage||0)>0;const extra=toggle.checked?count*5:0,total=Number(order.total)+extra;document.getElementById('selectedBillCopy').innerHTML=`<h4>Bill for ${esc(order.customer.name)}</h4><p>WhatsApp: ${esc(order.customer.phone)} · Order ${esc(order.id)}</p><ul>${order.items.map(x=>`<li>${esc(x.name)} × ${x.qty} — ₹${Number(x.price*x.qty).toLocaleString('en-IN')}${x.price===0?' (free side)':''}</li>`).join('')}</ul><p>${order.fulfillment==='takeaway'?'Takeaway':'Dine in / on table'} · Payment: ${esc(order.payment)}</p><p>Order total: ₹${Number(order.total).toLocaleString('en-IN')}${extra?`<br>Package charge (${count} paid items): ₹${extra}`:''}<br><strong>Bill total: ₹${total.toLocaleString('en-IN')}</strong></p>${order.status==='Success'?'<p class="accepted-note">Order accepted successfully.</p>':''}`;document.getElementById('sendOrderBill').dataset.orderId=id;const accept=document.getElementById('acceptOrder');accept.dataset.orderId=id;accept.textContent=order.status==='Success'?'Order accepted successfully':'Accept order';accept.disabled=order.status==='Success'}
  async function acceptSelectedOrder(){
    const button=document.getElementById('acceptOrder');
    const id=button.dataset.orderId;
    if(!id||button.disabled)return;
    const list=readOrders(),order=list.find(x=>x.id===id);
    if(!order)return;
    const acceptedAt=new Date().toISOString();
    button.disabled=true;
    button.textContent='Confirming…';
    try{
      const response=await fetch('/api/orders/'+encodeURIComponent(id),{
        method:'PATCH',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({status:'Success',acceptedAt})
      });
      const result=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(result.error||'Could not confirm this order.');
      order.status='Success';
      order.acceptedAt=acceptedAt;
      if(result.confirmationEmailSentAt)order.confirmationEmailSentAt=result.confirmationEmailSentAt;
      writeOrders(list);
      renderAdminOrders(id);
      if(result.emailNotification==='sent'){
        window.alert('Order confirmed successfully. Customer confirmation email sent!');
      }else if(result.emailNotification==='already_sent'){
        window.alert('Order confirmed. Confirmation email was already sent earlier.');
      }else if(result.emailNotification==='failed'){
        window.alert('Order confirmed, but the customer email could not be sent. Check Brevo settings and server logs.');
      }else{
        window.alert('Order confirmed. Email notification was not requested.');
      }
    }catch(error){
      button.disabled=false;
      button.textContent='Accept order';
      window.alert(error.message||'Unable to confirm order. Please try again.');
    }
  }
  function sendBill(event){const id=event.currentTarget.dataset.orderId,order=readOrders().find(x=>x.id===id);if(!order)return;const count=order.items.filter(x=>Number(x.price)>0).reduce((n,x)=>n+Number(x.qty),0),fee=document.getElementById('orderPackToggle').checked?count*5:0,total=Number(order.total)+fee,items=order.items.map(x=>`${x.name} × ${x.qty} — ₹${Number(x.price*x.qty).toLocaleString('en-IN')}${x.price===0?' (free side)':''}`).join('\n'),packageLine=fee?`\nPackage charge (${count} paid items): ₹${fee}`:'';order.billPrepared=true;order.adminPackage=fee;order.finalTotal=total;writeOrders(readOrders().map(x=>x.id===id?order:x));fetch('/api/orders/'+encodeURIComponent(id),{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({billPrepared:true,adminPackage:fee,finalTotal:total})}).catch(()=>{});renderAdminOrders(id);wa(order.customer.phone,`Priya Kambu Kool — Order Bill ${order.id}\n\nCustomer: ${order.customer.name}\n${items}\n\nOrder type: ${order.fulfillment==='takeaway'?'Takeaway':'Dine in / on table'}${order.packing?`\nTakeaway packing: ₹${order.packing}`:''}${packageLine}\nBill total: ₹${total}\nPayment option: ${order.payment}\n\nThank you!`)}
  window.renderCustomerOrders=renderCustomerOrders;window.renderAdminOrders=renderAdminOrders;window.selectOrder=selectOrder;window.sendBill=sendBill;
  document.addEventListener('DOMContentLoaded',()=>{document.getElementById('acceptOrder')?.addEventListener('click',acceptSelectedOrder);document.getElementById('orderPackToggle')?.addEventListener('change',()=>{if(selectedOrderId)selectOrder(selectedOrderId)});renderCustomerOrders();setInterval(renderCustomerOrders,4000);window.addEventListener('storage',e=>{if(e.key==='pkk_orders_v1'||e.key==='pkk_customer_v1')renderCustomerOrders()})});
})();