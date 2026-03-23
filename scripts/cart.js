let initCalc = false;

const cartDrawer = document.getElementById('cart-drawer');

function openCart() {
  if (!initCalc) {
    Cart.calculate().then(updateDrawerItems);
    initCalc = true;
  }

  cartDrawer.setAttribute('style', 'display: flex;');
  cartDrawer.setAttribute('data-state', 'open');
}

function closeCart() {
  cartDrawer.setAttribute('data-state', 'closed');
  setTimeout(() => {
    cartDrawer.setAttribute('style', 'display: none;');
  }, 400);
}

cartDrawer.addEventListener('click', (event) => {
  if (event.target === cartDrawer) closeCart();
});

function addToCart({ packageId, quantity = 1, fields = {}, openDrawer = false }) {
  const existingItem = Cart.get().find((item) => item.id === Number(packageId));

  Cart.add(packageId, quantity, fields);

  if (!existingItem) {
    Cart.calculate().then(() => {
      updateDrawerItems();

      const packageData = Cart.getPackages().find((pkg) => pkg.id === packageId);

      CentralCart.track('add_to_cart', {
        value: Cart.calculateTotal(),
        currency: store.currency,
        transaction_id: packageId,
        contents: [
          { id: packageId, name: packageData.name, quantity: 1, price: packageData.pricing.price },
        ],
      });
    });

    updateCartBadge();
  }

  if (openDrawer) openCart();
}

function cartAction(element, action) {
  const itemRoot = element.closest('[data-package-id]');
  const packageId = itemRoot ? itemRoot.getAttribute('data-package-id') : element.id;

  try {
    switch (action) {
      case 'increase':
        Cart.increase(packageId);
        break;
      case 'decrease':
        Cart.decrease(packageId);
        break;
      case 'input':
        const quantity = parseInt(element.value) || 1;
        Cart.update(packageId, quantity);
        break;
      case 'remove':
        Cart.remove(packageId);
        break;
    }

    Cart.revalidateQuantity();
    updateDrawerItems();
    updateCartBadge();

    // Notify listeners (e.g., checkout) that cart changed
    try {
      document.dispatchEvent(new CustomEvent('cart:updated'));
    } catch {}
  } catch (error) {
    console.error('Cart action error:', error);
  }
}

// Initialize cart listeners for a specific container
function initCartActionListeners(container) {
  if (!container) return;
  if (container.getAttribute && container.getAttribute('data-cart-listeners-attached') === 'true') {
    return;
  }

  const onClick = (e) => {
    const target = e.target.closest('[data-cart-action]');
    if (!target) return;
    if (!container.contains(target)) return;
    const action = target.getAttribute('data-cart-action');
    if (!action || action === 'input') return;
    cartAction(target, action);
  };

  const onBlur = (e) => {
    const target = e.target;
    if (!(target instanceof HTMLInputElement)) return;
    if (target.getAttribute('data-cart-action') !== 'input') return;
    if (!container.contains(target)) return;
    cartAction(target, 'input');
  };

  container.addEventListener('click', onClick);
  container.addEventListener('blur', onBlur, true);

  if (container.setAttribute) container.setAttribute('data-cart-listeners-attached', 'true');
}

// Update cart badge in navbar
function updateCartBadge() {
  const cartButton = document.querySelector('button.open-cart');
  if (cartButton) {
    // Remove existing badge
    const existingBadge = cartButton.querySelector('.cart-badge');
    if (existingBadge) {
      existingBadge.remove();
    }

    // Add new badge if cart has items
    const count = Cart.getCount();
    if (count > 0) {
      const badge = document.createElement('span');
      badge.className =
        'cart-badge absolute -top-2 -right-2 bg-primary text-white text-xs rounded-full h-5 w-5 flex items-center justify-center';
      badge.textContent = count > 99 ? '99+' : count;
      cartButton.style.position = 'relative';
      cartButton.appendChild(badge);
    }
  }
}

window.addEventListener('load', () => {
  updateCartBadge();
});