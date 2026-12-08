
(() => {

  const host = document.getElementById('acceptedOrderList');
  const message = document.getElementById('acceptedPageMessage');

  let acceptedOrders = [];

  const currency = amount =>
    '₹' + Number(amount || 0).toLocaleString('en-IN');

  const escapeText = value => {
    const node = document.createElement('span');
    node.textContent = String(value ?? '');
    return node.innerHTML;
  };

  // Check admin access
  function hasAdminAccess() {
    return Number(
      localStorage.getItem('pkk_admin_access_until') || 0
    ) > Date.now();
  }

  // Send customer bill through WhatsApp
  function sendWhatsAppBill(order) {

    if (!hasAdminAccess()) {
      alert('Please sign in as admin again.');
      return;
    }

    let phone = String(order.customer.phone || '')
      .replace(/\D/g, '');

    // Remove existing Indian country code
    if (phone.length === 12 && phone.startsWith('91')) {
      phone = phone.slice(2);
    }

    // Validate mobile number
    if (!/^[6-9][0-9]{9}$/.test(phone)) {
      alert('Invalid customer mobile number.');
      return;
    }

    // Website link
    const websiteLink = window.location.origin + '/';

    const orderType =
      order.fulfillment === 'takeaway'
        ? 'Takeaway'
        : 'Dine in / on table';

    const items = order.items.map(item =>
      `${item.name} × ${item.qty} — ${
        Number(item.price) === 0
          ? 'FREE'
          : currency(item.price * item.qty)
      }`
    ).join('\n');

    const subtotal = order.items.reduce(
      (sum, item) => sum + Number(item.price) * Number(item.qty),
      0
    );

    const total = Number(order.finalTotal ?? order.total);

    const extraCharge = total - subtotal;

    const chargeLine = extraCharge > 0
      ? `\nAdditional charges: ${currency(extraCharge)}`
      : '';

    // WhatsApp bill message with website link
    const billMessage =
      `*🥤 PRIYA KAMBU KOOL*\n` +
      `🧾 *CUSTOMER BILL*\n\n` +
      `Customer: ${order.customer.name}\n` +
      `Order ID: ${order.id}\n` +
      `Order Type: ${orderType}\n` +
      `Date: ${new Date(
        order.acceptedAt || order.createdAt
      ).toLocaleString('en-IN')}\n\n` +
      `-------------------------\n` +
      `${items}\n` +
      `-------------------------\n` +
      `Items subtotal: ${currency(subtotal)}` +
      `${chargeLine}\n\n` +
      `*Total Amount: ${currency(total)}*\n\n` +
      `Thank you for your order! 🙏\n` +
      `Visit Again!\n\n` +
      `🌐 *Visit Our Website & Order Again:*\n` +
      `${websiteLink}`;

    const whatsappURL =
      `https://wa.me/91${phone}?text=${
        encodeURIComponent(billMessage)
      }`;

    window.open(
      whatsappURL,
      '_blank',
      'noopener,noreferrer'
    );
  }

  // Render accepted orders
  function render(list) {

    if (!hasAdminAccess()) {
      host.innerHTML = '';
      acceptedOrders = [];
      return;
    }

    acceptedOrders = list
      .filter(order => order.status === 'Success')
      .sort((a, b) =>
        String(b.acceptedAt || b.createdAt)
          .localeCompare(
            String(a.acceptedAt || a.createdAt)
          )
      );

    host.innerHTML = acceptedOrders.length

      ? acceptedOrders.map((order, index) => `

        <article class="accepted-order-card">

          <div class="accepted-order-head">

            <h2>
              ${escapeText(order.customer.name)}
              · ${escapeText(order.id)}
            </h2>

            <span class="success-badge">
              SUCCESS
            </span>

          </div>

          <div class="accepted-order-meta">

            <span>
              Customer: ${escapeText(order.customer.phone)}
            </span>

            <span>
              Order type:
              ${order.fulfillment === 'takeaway'
                ? 'Takeaway'
                : 'Dine in / on table'}
            </span>

            <time>
              ${new Date(
                order.acceptedAt || order.createdAt
              ).toLocaleString('en-IN')}
            </time>

          </div>

          <div class="accepted-order-items">

            ${order.items.map(item => `

              <div>
                ${escapeText(item.name)}
                × ${escapeText(item.qty)}
                — ${currency(item.price * item.qty)}

                ${Number(item.price) === 0
                  ? ' · free side'
                  : ''}
              </div>

            `).join('')}

          </div>

          <div class="accepted-order-footer">

            <div class="accepted-order-total">
              Total: ${currency(
                order.finalTotal ?? order.total
              )}
            </div>

            <button
              type="button"
              class="send-bill-btn"
              data-send-bill="${index}"
            >
              Send Bill via WhatsApp
            </button>

          </div>

        </article>

      `).join('')

      : '<div class="accepted-empty">No accepted orders yet.</div>';
  }

  // Refresh orders
  async function refresh() {

    if (!hasAdminAccess()) {
      host.innerHTML = '';
      acceptedOrders = [];
      return;
    }

    try {

      const response = await fetch('/api/orders');

      if (response.ok) {

        const orders = await response.json();

        localStorage.setItem(
          'pkk_orders_v1',
          JSON.stringify(orders)
        );

        render(orders);
        return;
      }

    } catch {}

    render(
      JSON.parse(
        localStorage.getItem('pkk_orders_v1') || '[]'
      )
    );
  }

  // Initialize accepted orders page
  document.addEventListener('DOMContentLoaded', () => {

    if (!hasAdminAccess()) {

      message.classList.remove('hidden');

      message.innerHTML =
        'Please sign in as admin to view accepted orders. ' +
        '<a href="index.html#admin">Go to admin login</a>';

      return;
    }

    // WhatsApp button click
    host.addEventListener('click', event => {

      const button = event.target.closest('[data-send-bill]');

      if (!button) return;

      const index = Number(button.dataset.sendBill);

      const order = acceptedOrders[index];

      if (order) {
        sendWhatsAppBill(order);
      }
    });

    refresh();

    setInterval(refresh, 5000);

    window.addEventListener('storage', event => {

      if (event.key === 'pkk_orders_v1') {

        render(
          JSON.parse(event.newValue || '[]')
        );
      }

      if (
        event.key === 'pkk_admin_access_until' &&
        !hasAdminAccess()
      ) {

        host.innerHTML = '';
        acceptedOrders = [];

        message.classList.remove('hidden');

        message.textContent =
          'Admin signed out. Reopen the admin dashboard to continue.';
      }
    });
  });

})();
