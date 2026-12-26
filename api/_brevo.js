// Send an order-confirmation email through Brevo.
// Required Vercel environment variables: BREVO_API_KEY, BREVO_SENDER_EMAIL.
// Optional: BREVO_SENDER_NAME (defaults to the shop name).
async function sendOrderConfirmation(order) {
  const email = String(order.customer?.email || '').trim().toLowerCase();
  if (!email) throw new Error('Customer email is missing from this order.');
  if (!process.env.BREVO_API_KEY || !process.env.BREVO_SENDER_EMAIL) {
    throw new Error('Brevo is not configured. Set BREVO_API_KEY and BREVO_SENDER_EMAIL.');
  }

  const currency = value => '₹' + Number(value || 0).toLocaleString('en-IN');
  const items = (order.items || []).map(item =>
    `<tr><td style="padding:8px;border-bottom:1px solid #eee;">${String(item.name || 'Item').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))} × ${Number(item.qty || 0)}</td><td style="padding:8px;border-bottom:1px solid #eee;text-align:right;">${currency(Number(item.price || 0) * Number(item.qty || 0))}</td></tr>`
  ).join('');
  const total = currency(order.finalTotal ?? order.total);
  const orderId = String(order.id || '').replace(/[&<>"]/g, '');
  const htmlContent = `
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#222;">
      <div style="background:#176b45;padding:24px;text-align:center;color:#fff;border-radius:12px 12px 0 0;">
        <h1 style="margin:0;">Priya Kambu Kool</h1>
      </div>
      <div style="padding:24px;border:1px solid #eee;border-radius:0 0 12px 12px;">
        <h2 style="color:#176b45;">Your order has been confirmed!</h2>
        <p>Hi ${String(order.customer?.name || 'Customer').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))},</p>
        <p>Good news! Our team has confirmed your order.</p>
        <p><strong>Order ID:</strong> ${orderId}<br><strong>Status:</strong> Confirmed</p>
        <table style="width:100%;border-collapse:collapse;">${items}</table>
        <p style="text-align:right;font-size:18px;"><strong>Total: ${total}</strong></p>
        <p>Thank you for shopping with Priya Kambu Kool!</p>
      </div>
    </div>`;
  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'accept': 'application/json',
      'api-key': process.env.BREVO_API_KEY,
      'content-type': 'application/json'
    },
    body: JSON.stringify({
      sender: {
        name: process.env.BREVO_SENDER_NAME || 'Priya Kambu Kool',
        email: process.env.BREVO_SENDER_EMAIL
      },
      to: [{ email, name: String(order.customer?.name || 'Customer') }],
      subject: `Your order ${orderId} has been confirmed`,
      htmlContent
    })
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Brevo email failed (${response.status}): ${detail.slice(0, 500)}`);
  }
  return response.json();
}

module.exports = { sendOrderConfirmation };
