
(() => {

  // CHANGE THIS TO YOUR ACTUAL VERCEL WEBSITE LINK
  const WEBSITE_URL = 'https://shopin-gilt.vercel.app/';

  const currency = amount =>
    '₹' + Number(amount || 0).toLocaleString('en-IN');

  const escapeText = value => {
    const el = document.createElement('span');
    el.textContent = String(value ?? '');
    return el.innerHTML;
  };

  // Get all menu products
  const products = () =>
    [...document.querySelectorAll('.main-dish-card,.free-side')]
      .map(card => ({
        id: card.dataset.id,
        name: card.dataset.name,
        price: Number(card.dataset.price)
      }))
      .filter(item =>
        item.id &&
        item.name &&
        Number.isFinite(item.price)
      );

  // Validate customer mobile number
  function normalizePhone(phone) {

    let mobile = String(phone || '').replace(/\D/g, '');

    if (mobile.length === 12 && mobile.startsWith('91')) {
      mobile = mobile.slice(2);
    }

    return /^[6-9][0-9]{9}$/.test(mobile)
      ? mobile
      : null;
  }

  // Open WhatsApp with customer bill
  function sendBillWhatsApp(phone, billMessage) {

    const mobile = normalizePhone(phone);

    if (!mobile) {
      return false;
    }

    const finalMessage =
      billMessage.trim() +
      '\n\n🌐 *Visit Our Website:*' +
      '\n' + WEBSITE_URL +
      '\n\n🛒 Order Again Online!';

    const whatsappURL =
      `https://wa.me/91${mobile}?text=${encodeURIComponent(finalMessage)}`;

    window.open(
      whatsappURL,
      '_blank',
      'noopener,noreferrer'
    );

    return true;
  }

  // Apply updated menu prices
  const applyPrices = items => {

    items.forEach(item => {

      const card = document.querySelector(
        `.main-dish-card[data-id="${CSS.escape(item.id)}"]`
      );

      if (card) {

        card.dataset.price = Number(item.price);

        const tag = card.querySelector('.price-tag');

        if (tag && tag.firstChild) {
          tag.firstChild.textContent =
            currency(item.price) + ' ';
        }
      }
    });

    fillBillItems();
    renderPriceFields();
  };

  // Load menu prices
  async function loadPrices() {

    try {

      const response = await fetch('/api/menu');

      if (response.ok) {

        const data = await response.json();

        const items = Array.isArray(data)
          ? data
          : data.items;

        if (Array.isArray(items)) {
          applyPrices(items);
        }
      }

    } catch (error) {
      console.warn('Could not load menu prices.', error);
    }
  }

  // Render price editor
  function renderPriceFields() {

    const host = document.getElementById('menuPriceEditor');

    if (!host) return;

    host.innerHTML = products()
      .filter(x =>
        document.querySelector(
          `.main-dish-card[data-id="${CSS.escape(x.id)}"]`
        )
      )
      .map(x => `

        <label class="menu-price-row">

          ${escapeText(x.name)}

          <span>
            ₹
            <input
              type="number"
              min="0"
              step="1"
              data-price-id="${escapeText(x.id)}"
              value="${x.price}"
            >
          </span>

        </label>

      `).join('');
  }

  // Load menu items into dropdown
  function fillBillItems() {

    const select = document.getElementById('billItemSelect');

    if (!select) return;

    const keep = select.value;
    const menuItems = products();

    select.innerHTML = '';

    if (!menuItems.length) {

      const option = document.createElement('option');

      option.textContent = 'No menu items available';
      option.value = '';
      option.disabled = true;
      option.selected = true;

      select.appendChild(option);

      return;
    }

    menuItems.forEach(item => {

      const option = document.createElement('option');

      option.value = item.id;

      option.textContent =
        `${item.name} — ${
          item.price ? currency(item.price) : 'FREE'
        }`;

      select.appendChild(option);
    });

    if (menuItems.some(item => item.id === keep)) {
      select.value = keep;
    }
  }

  // Save menu prices
  async function savePrices() {

    const items = products()
      .filter(x =>
        document.querySelector(
          `.main-dish-card[data-id="${CSS.escape(x.id)}"]`
        )
      )
      .map(x => ({
        id: x.id,
        name: x.name,
        price: Number(
          document.querySelector(
            `[data-price-id="${CSS.escape(x.id)}"]`
          )?.value
        )
      }));

    const msg = document.getElementById('menuPriceMsg');

    if (items.some(x =>
      !Number.isFinite(x.price) || x.price < 0
    )) {

      msg.textContent =
        'Enter a valid price for each main dish.';

      return;
    }

    try {

      const response = await fetch('/api/menu', {

        method: 'PUT',

        headers: {
          'Content-Type': 'application/json'
        },

        body: JSON.stringify({ items })

      });

      if (!response.ok) {
        throw new Error('Unable to save prices.');
      }

      applyPrices(items);

      msg.textContent =
        'Menu prices saved for all customers.';

    } catch {

      msg.textContent =
        'Could not save prices. Start the website server and try again.';
    }
  }

  // Store manual bill items
  let bill = [];

  // Calculate bill totals
  function calculateBill() {

    const itemCount = bill
      .filter(x => Number(x.price) > 0)
      .reduce((n, x) => n + x.qty, 0);

    const packagingEnabled =
      document.getElementById('manualPackToggle')?.checked;

    const charge = packagingEnabled
      ? itemCount * 5
      : 0;

    const itemsTotal = bill.reduce(
      (n, x) => n + x.price * x.qty,
      0
    );

    return {
      itemCount,
      charge,
      itemsTotal,
      total: itemsTotal + charge
    };
  }

  // Render customer bill
  function renderBill() {

    const host = document.getElementById('billBuilderItems');

    if (!host) return;

    host.innerHTML = bill.length

      ? bill.map((x, i) => `

        <div class="manual-bill-line">

          <span>
            ${escapeText(x.name)} × ${x.qty}
            ${x.price === 0 ? ' · Free' : ''}
          </span>

          <span>

            ${currency(x.price * x.qty)}

            <button
              type="button"
              data-remove-bill="${i}"
              aria-label="Remove item"
            >
              ×
            </button>

          </span>

        </div>

      `).join('')

      : '<p class="bill-empty">No bill items added.</p>';

    const totals = calculateBill();

    document.getElementById('billItemsSubtotal')
      .textContent = currency(totals.itemsTotal);

    document.getElementById('billPackagingTotal')
      .textContent = currency(totals.charge);

    document.getElementById('billBuilderTotal')
      .textContent = currency(totals.total);
  }

  // Initialize manual customer bill
  function initBill() {

    fillBillItems();
    renderBill();

    const packToggle =
      document.getElementById('manualPackToggle');

    const addButton =
      document.getElementById('addBillItem');

    const billHost =
      document.getElementById('billBuilderItems');

    const sendButton =
      document.getElementById('sendManualBill');

    // Packaging charge
    packToggle?.addEventListener('change', renderBill);

    // Add selected item
    addButton?.addEventListener('click', event => {

      event.preventDefault();

      const selectedId =
        document.getElementById('billItemSelect').value;

      const product = products().find(
        x => x.id === selectedId
      );

      if (!product) return;

      const qty = Math.max(
        1,
        Math.floor(
          Number(
            document.getElementById('billItemQty').value
          ) || 1
        )
      );

      const row = bill.find(x => x.id === product.id);

      if (row) {
        row.qty += qty;
      } else {
        bill.push({
          ...product,
          qty
        });
      }

      renderBill();
    });

    // Remove bill item
    billHost?.addEventListener('click', event => {

      const button = event.target.closest(
        '[data-remove-bill]'
      );

      if (button) {

        bill.splice(
          Number(button.dataset.removeBill),
          1
        );

        renderBill();
      }
    });

    // Generate bill and open WhatsApp
    sendButton?.addEventListener('click', event => {

      event.preventDefault();

      const phone = document.getElementById(
        'billCustomerPhone'
      ).value.trim();

      const msg = document.getElementById(
        'manualBillMsg'
      );

      if (!normalizePhone(phone)) {

        msg.textContent =
          'Enter a valid 10-digit customer WhatsApp number.';

        return;
      }

      if (!bill.length) {

        msg.textContent =
          'Add at least one menu item to the bill.';

        return;
      }

      const totals = calculateBill();

      const lines = bill.map(x =>
        `${x.name} × ${x.qty} — ${
          currency(x.price * x.qty)
        }${x.price === 0 ? ' (free side)' : ''}`
      ).join('\n');

      const packingLine = totals.charge > 0

        ? `\nPackaging charge: ${currency(totals.charge)}`

        : '';

      // Customer WhatsApp bill format
      const billMessage =

        `*🥤 PRIYA KAMBU KOOL*\n` +
        `🧾 *CUSTOMER BILL*\n\n` +

        `-------------------------\n` +

        `${lines}\n` +

        `-------------------------\n` +

        `Items subtotal: ${currency(totals.itemsTotal)}` +

        `${packingLine}\n\n` +

        `*Total due: ${currency(totals.total)}*\n\n` +

        `Thank you for your order! 🙏\n` +

        `Visit Again!`;

      if (sendBillWhatsApp(phone, billMessage)) {

        msg.textContent =
          'Bill ready. Confirm Send in WhatsApp.';
      }
    });
  }

  // Render customer ratings
  function renderRating() {

    const host = document.getElementById(
      'dashboardReviewSummary'
    );

    if (!host) return;

    const list = JSON.parse(
      localStorage.getItem('pkk_reviews') || '[]'
    );

    const count = list.length;

    const avg = count
      ? list.reduce(
          (s, r) => s + Number(r.rating),
          0
        ) / count
      : 0;

    const roundedRating = Math.max(
      0,
      Math.min(5, Math.round(avg))
    );

    const distribution = [5, 4, 3, 2, 1]
      .map(rating => {

        const n = list.filter(
          r => Number(r.rating) === rating
        ).length;

        const width = count
          ? n / count * 100
          : 0;

        return `

          <div class="rating-row">

            <span>${rating} ★</span>

            <span class="rating-track">
              <i style="width:${width}%"></i>
            </span>

            <small>${n}</small>

          </div>

        `;

      }).join('');

    host.innerHTML = `

      <h3>Overall Customer Reviews</h3>

      <div class="rating-summary dashboard-rating-summary">

        <div class="rating-score">

          <p class="big-num">
            ${avg.toFixed(1)}
          </p>

          <p class="rating-label">
            Average rating
          </p>

          <p class="stars">
            ${'★'.repeat(roundedRating)}
            ${'☆'.repeat(5 - roundedRating)}
          </p>

          <p class="count">
            ${count} customer review${count === 1 ? '' : 's'}
          </p>

        </div>

        <div class="rating-breakdown">

          ${distribution}

        </div>

      </div>

    `;
  }

  // Customer review access
  function reviewAccess() {

    const user = JSON.parse(
      localStorage.getItem('pkk_customer_v1') || 'null'
    );

    const prompt = document.getElementById(
      'reviewLoginPrompt'
    );

    const button = document.getElementById(
      'submitReview'
    );

    const name = document.getElementById(
      'reviewerName'
    );

    if (prompt) {
      prompt.classList.toggle('hidden', !!user);
    }

    if (button) {
      button.disabled = !user;
    }

    if (user && name && !name.value) {
      name.value = user.name;
    }

    renderRating();
  }

  // Initialize admin dashboard
  function initialize() {

    loadPrices();

    initBill();

    renderPriceFields();

    reviewAccess();

    document.getElementById('saveMenuPrices')
      ?.addEventListener('click', savePrices);

    document.getElementById('customerLoginForm')
      ?.addEventListener('submit', () =>
        setTimeout(reviewAccess, 0)
      );

    document.getElementById('customerSignOut')
      ?.addEventListener('click', () =>
        setTimeout(reviewAccess, 0)
      );

    document.getElementById('reviewForm')
      ?.addEventListener('submit', () =>
        setTimeout(reviewAccess, 0)
      );

    setInterval(loadPrices, 20000);

    setInterval(renderRating, 15000);

    window.addEventListener('storage', event => {

      if (
        event.key === 'pkk_reviews' ||
        event.key === 'pkk_customer_v1'
      ) {
        reviewAccess();
      }
    });
  }

  // Prevent duplicate initialization
  function start() {

    if (window.pkkAdminToolsInitialized) return;

    window.pkkAdminToolsInitialized = true;

    initialize();
  }

  if (document.readyState === 'loading') {

    document.addEventListener(
      'DOMContentLoaded',
      start,
      { once: true }
    );

  } else {

    start();
  }

})();
