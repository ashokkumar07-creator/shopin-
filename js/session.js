// Customer authentication is optional while browsing. Keep the cart for guests.
window.sessionReady=(async()=>{
  try{
    const r=await fetch('/api/customer-auth',{cache:'no-store'});
    if(r.ok){
      const user=await r.json();
      localStorage.setItem('pkk_customer_v1',JSON.stringify(user));
    }else{
      localStorage.removeItem('pkk_customer_v1');
    }
  }catch{
    // Network/API failure should not prevent public menu browsing.
    localStorage.removeItem('pkk_customer_v1');
  }
  document.documentElement.style.visibility='';
  return true;
})();
