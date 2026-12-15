(() => {
  const CATEGORIES = ['Starters', 'Main Course', 'Desserts & Drinks'];

  const menuTitleEl = document.getElementById('menuCategoryTitle');
  const menuGridEl = document.getElementById('menuCardsGrid');
  const menuStatusEl = document.getElementById('menuStatusMessage');
  const btnPrev = document.getElementById('btnPrevMenu');
  const btnNext = document.getElementById('btnNextMenu');
  const pageIndicatorEl = document.getElementById('menuPageIndicator');
  const stepPills = document.querySelectorAll('.menu-step-pill');
  const cartBadgeEl = document.querySelector('.cart-badge');

  let currentStep = 0;
  let groupedMenu = {
    'Starters': [],
    'Main Course': [],
    'Desserts & Drinks': [],
  };

  function getOrderCart() {
    try {
      const raw = localStorage.getItem('zaika_order');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveOrderCart(cart) {
    try {
      localStorage.setItem('zaika_order', JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
    updateCartBadge(cart);
  }

  function updateCartBadge(cart = getOrderCart()) {
    if (!cartBadgeEl) return;
    const totalQty = cart.reduce((sum, item) => sum + (Number(item.qty) || 1), 0);
    cartBadgeEl.textContent = String(totalQty);
  }

  function addToOrder(item) {
    const cart = getOrderCart();
    const existing = cart.find((c) => Number(c.id) === Number(item.id));
    if (existing) {
      existing.qty += 1;
    } else {
      cart.push({
        id: Number(item.id),
        item_name: item.item_name,
        price: Number(item.price),
        qty: 1,
      });
    }
    saveOrderCart(cart);

    if (menuStatusEl) {
      menuStatusEl.className = 'reservation-alert success';
      menuStatusEl.textContent = `Added "${item.item_name}" (Rs. ${item.price}) to your order.`;
      menuStatusEl.hidden = false;
    }
  }

  function renderCurrentCategory() {
    const category = CATEGORIES[currentStep];
    const items = groupedMenu[category] || [];

    menuTitleEl.textContent = category;
    pageIndicatorEl.textContent = `Step ${currentStep + 1} of ${CATEGORIES.length}`;

    stepPills.forEach((pill, idx) => {
      pill.classList.toggle('active', idx === currentStep);
      pill.classList.toggle('completed', idx < currentStep);
    });

    btnPrev.disabled = currentStep === 0;
    btnNext.disabled = currentStep === CATEGORIES.length - 1;
    btnNext.innerHTML =
      currentStep === CATEGORIES.length - 1
        ? 'END OF MENU'
        : 'NEXT <i class="fa-solid fa-arrow-right"></i>';

    menuGridEl.innerHTML = '';

    if (items.length === 0) {
      const emptyEl = document.createElement('p');
      emptyEl.style.textAlign = 'center';
      emptyEl.style.gridColumn = '1 / -1';
      emptyEl.style.color = '#666';
      emptyEl.textContent = 'No menu items found in this category.';
      menuGridEl.appendChild(emptyEl);
      return;
    }

    items.forEach((item) => {
      const card = document.createElement('div');
      card.className = 'menu-card';

      const img = document.createElement('img');
      img.src = item.image;
      img.alt = item.item_name;
      img.className = 'menu-card-img';
      img.onerror = () => {
        img.src = 'images/special.jfif';
      };

      const body = document.createElement('div');
      body.className = 'menu-card-body';

      const top = document.createElement('div');
      top.className = 'menu-card-top';

      const nameEl = document.createElement('h3');
      nameEl.className = 'menu-dish-name';
      nameEl.textContent = item.item_name;

      const priceEl = document.createElement('span');
      priceEl.className = 'menu-dish-price';
      priceEl.textContent = `Rs. ${item.price}`;

      top.appendChild(nameEl);
      top.appendChild(priceEl);

      const descEl = document.createElement('p');
      descEl.className = 'menu-dish-desc';
      descEl.textContent = item.description;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn-order-menu';
      btn.innerHTML = '<i class="fa-solid fa-cart-plus"></i> Add to Order';
      btn.addEventListener('click', () => addToOrder(item));

      body.appendChild(top);
      body.appendChild(descEl);
      body.appendChild(btn);

      card.appendChild(img);
      card.appendChild(body);
      menuGridEl.appendChild(card);
    });
  }

  async function loadMenuFromDatabase() {
    if (menuStatusEl) {
      menuStatusEl.className = 'reservation-alert info';
      menuStatusEl.textContent = 'Loading menu from database...';
      menuStatusEl.hidden = false;
    }

    try {
      const response = await fetch('get_menu.php', {
        method: 'GET',
        headers: { Accept: 'application/json' },
      });
      const data = await response.json();

      if (!response.ok || !data.success || !data.grouped) {
        throw new Error(data.message || 'Unable to load menu items.');
      }

      groupedMenu = data.grouped;
      if (menuStatusEl) {
        menuStatusEl.hidden = true;
      }
      renderCurrentCategory();
    } catch (err) {
      if (menuStatusEl) {
        menuStatusEl.className = 'reservation-alert error';
        menuStatusEl.textContent = err.message || 'Could not load menu from XAMPP MySQL.';
        menuStatusEl.hidden = false;
      }
    }
  }

  btnPrev.addEventListener('click', () => {
    if (currentStep > 0) {
      currentStep -= 1;
      if (menuStatusEl) menuStatusEl.hidden = true;
      renderCurrentCategory();
    }
  });

  btnNext.addEventListener('click', () => {
    if (currentStep < CATEGORIES.length - 1) {
      currentStep += 1;
      if (menuStatusEl) menuStatusEl.hidden = true;
      renderCurrentCategory();
    }
  });

  stepPills.forEach((pill) => {
    pill.addEventListener('click', () => {
      const idx = Number(pill.dataset.step);
      if (Number.isInteger(idx) && idx >= 0 && idx < CATEGORIES.length) {
        currentStep = idx;
        if (menuStatusEl) menuStatusEl.hidden = true;
        renderCurrentCategory();
      }
    });
  });

  updateCartBadge();
  loadMenuFromDatabase();
})();
