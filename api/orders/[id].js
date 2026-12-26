const {session}=require('../_auth');
const { json } = require('../_shared');
const { sendOrderConfirmation } = require('../_brevo');

module.exports = async (req, res) => {
  if(!session(req,'admin'))return res.status(401).end();
  if (req.method !== 'PATCH') { res.setHeader('Allow', 'PATCH'); return res.status(405).json({ error: 'Method not allowed' }); }
  try {
    const id = String(req.query.id || '');
    const rows = await json(`orders?id=eq.${encodeURIComponent(id)}&select=data`, { method: 'GET' });
    if (!rows.length) return res.status(404).json({ error: 'Order not found' });
    const order = rows[0].data;
    const patch = req.body || {};
    if (typeof patch.status === 'string') order.status = patch.status.slice(0, 40);
    if (typeof patch.billPrepared === 'boolean') order.billPrepared = patch.billPrepared;
    if (typeof patch.acceptedAt === 'string') order.acceptedAt = patch.acceptedAt;
    if (Object.prototype.hasOwnProperty.call(patch, 'adminPackage')) order.adminPackage = Number(patch.adminPackage) || 0;
    if (Object.prototype.hasOwnProperty.call(patch, 'finalTotal')) order.finalTotal = Number(patch.finalTotal) || 0;

    // Persist the admin's order update first. Email failure must not undo confirmation.
    await json(`orders?id=eq.${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ data: order })
    });

    let emailNotification = 'not_requested';
    if (patch.status === 'Success' && !order.confirmationEmailSentAt) {
      try {
        const result = await sendOrderConfirmation(order);
        order.confirmationEmailSentAt = new Date().toISOString();
        order.confirmationEmailMessageId = result.messageId || null;
        emailNotification = 'sent';
      } catch (emailError) {
        console.error('Order confirmation email failed:', emailError.message);
        emailNotification = 'failed';
        order.confirmationEmailError = emailError.message.slice(0, 300);
      }
      // Save the notification result so the UI/admin can see whether it was sent.
      await json(`orders?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { Prefer: 'return=minimal' },
        body: JSON.stringify({ data: order })
      });
    } else if (order.confirmationEmailSentAt) {
      emailNotification = 'already_sent';
    }

    return res.status(200).json({ ...order, emailNotification });
  } catch (error) {
    console.error('PATCH order error:', error.message);
    return res.status(500).json({ error: 'Unable to update order.' });
  }
};
