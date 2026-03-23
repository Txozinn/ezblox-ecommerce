const checkoutElement = document.querySelector('#checkout');

function collectCheckoutFields() {
  const container = document.getElementById('checkout_fields');
  const result = {};

  if (!container) return result;

  container.querySelectorAll('[data-field-id]').forEach((element) => {
    const fieldId = element.getAttribute('data-field-id');
    const fieldType = element.getAttribute('data-field-type');
    if (!fieldId) return;

    if (fieldType === 'SELECT') {
      const select = element.querySelector('select');
      if (select && select.value) result[fieldId] = select.value;
    } else if (fieldType === 'ROBLOX') {
      const value = element.getAttribute('data-value') || '';
      if (value) result[fieldId] = value;
    } else {
      const input = element.querySelector('input');
      const value = (input?.value || '').trim();
      if (value) result[fieldId] = value;
    }
  });

  return result;
}

(function handleSelectPaymentMethod() {
  const buttons = checkoutElement.querySelectorAll('[data-payment-method]');

  buttons.forEach((element, index) => {
    const paymentMethod = element.getAttribute('data-payment-method');

    element.addEventListener('click', () => {
      if (element.getAttribute('data-selected') === 'true') return;

      checkoutElement
        .querySelectorAll('[data-payment-method][data-selected="true"]')
        .forEach((el) => el.setAttribute('data-selected', 'false'));

      element.setAttribute('data-selected', 'true');
      window.selectedGateway = paymentMethod;

      const docField = checkoutElement.querySelector('input[name="client_document"]');
      if (docField) {
        IMask(docField, { mask: '000.000.000-00' });

        const requireDoc =
          element.getAttribute('data-require-document') === 'true' ||
          docField.getAttribute('data-required') === 'true';
        if (requireDoc) docField.classList.remove('hidden');
        else {
          docField.classList.add('hidden');
        }
      }
    });

    if (index === 0) element.click();
  });
})();

window.Checkout = Object.assign(window.Checkout || {}, {
  getSelectedGateway() {
    console.log('[Checkout] Getting selected gateway:', window.selectedGateway);
    return window.selectedGateway || null;
  },
});

console.log('[Checkout] Checkout API exposed:', window.Checkout);

(function initCheckoutRendering() {
  if (!checkoutElement) return;

  const packagesList = checkoutElement.querySelector('#packages-list');
  const emptyPackagesHTML = checkoutElement.querySelector('#empty-packages')?.outerHTML || '';
  const pricing = checkoutElement.querySelector('#pricing');
  const coupon = checkoutElement.querySelector('#coupon');
  const couponInput = coupon?.querySelector('input');
  const couponButton = coupon?.querySelector('button');
  const couponError = coupon?.querySelector('#coupon-error');

  /** @type {null | { id:number, coupon:string, type:'PERCENTAGE'|'PRICE', value:number, applies_to?: number[] }} */
  let appliedDiscount = null;

  function setCouponButtonState(state) {
    if (!couponButton) return;
    couponButton.setAttribute('data-state', state);
  }

  function computeTotals() {
    const subtotal = window.Cart?.calculateTotal?.() || 0;

    let discountValue = 0;
    if (appliedDiscount && subtotal > 0) {
      const applicableSubtotal = subtotal;

      console.log({ applicableSubtotal });

      if (appliedDiscount.type === 'PERCENTAGE') {
        discountValue = applicableSubtotal * (Number(appliedDiscount.value || 0) / 100);
      } else if (appliedDiscount.type === 'PRICE') {
        discountValue = Math.min(Number(appliedDiscount.value || 0), applicableSubtotal);
      }
    }

    const total = Math.max(0, subtotal - discountValue);
    return { subtotal, discountValue, total };
  }

  function updatePricingUI() {
    if (!pricing) return;
    const { subtotal, discountValue, total } = computeTotals();
    const subtotalEl = pricing.querySelector('.subtotal-value');
    const discountEl = pricing.querySelector('.discount-value');
    const totalEl = pricing.querySelector('.total-value');
    const payButtonPrice = document.querySelector('#pay-button-price');

    if (subtotalEl) subtotalEl.textContent = CentralCart.formatPrice(subtotal, store.currency);
    if (discountEl) discountEl.textContent = CentralCart.formatPrice(discountValue, store.currency);
    if (totalEl) totalEl.textContent = CentralCart.formatPrice(total, store.currency);
    if (payButtonPrice) payButtonPrice.textContent = CentralCart.formatPrice(total, store.currency);
  }

  function renderPackages() {
    if (!packagesList) return;
    const pkgs = window.Cart?.getPackages?.() || [];
    if (!pkgs.length) {
      packagesList.innerHTML = emptyPackagesHTML;
      updatePricingUI();
      return;
    }

    packagesList.innerHTML = getCheckoutItemsRender(pkgs);
    try {
      window.lucide?.createIcons?.();
    } catch {}
    updatePricingUI();
    initCartActionListeners(packagesList);
  }

  function renderCheckoutFields() {
    const container = document.getElementById('checkout_fields');
    const fields = getScriptData('__centralcart_checkout_fields', []);
    if (!container) return;

    if (!Array.isArray(fields) || fields.length === 0) {
      container.classList.add('hidden');
      return;
    }

    let cartIds = new Set();
    const cartItems = Cart.get();
    cartIds = new Set((cartItems || []).map((i) => parseInt(i.id)));

    const applicable = fields.filter((field) => {
      const arr = Array.isArray(field.applies_to) ? field.applies_to : [];
      if (arr.includes(-1)) return true;
      if (cartIds.size === 0) return false;
      return arr.some((pid) => cartIds.has(pid));
    });

    if (applicable.length === 0) {
      container.classList.add('hidden');
      return;
    }

    container.classList.remove('hidden');
    const html = getCheckoutFieldsRender(applicable);
    container.innerHTML = html;

    CustomFields.afterRender(container);
  }

  async function applyCoupon(code) {
    if (!code) {
      if (couponError) couponError.textContent = 'Informe um cupom válido';
      return;
    }
    try {
      if (couponError) couponError.textContent = '';
      const { data } = await CentralCart.getDiscount(code);
      if (!data) {
        throw new Error(data?.message || 'Cupom inválido');
      }
      const discount = data;
      const cartIds = Cart.get().map((i) => parseInt(i.id));
      const appliesToAll = discount.applies_to.includes(-1);
      if (!appliesToAll && cartIds.length > 0) {
        const hasIneligible = cartIds.some((id) => !discount.applies_to.includes(id));
        if (hasIneligible) {
          throw new Error(
            'O cupom de desconto não é aplicável para um ou mais itens no seu carrinho.'
          );
        }
      }
      appliedDiscount = discount;
      localStorage.setItem('cart-discount', JSON.stringify({ coupon: discount.coupon, discount }));
      setCouponButtonState('remove');
      renderPackages();
    } catch (err) {
      console.warn('[Checkout] apply coupon error', err);
      if (couponError)
        couponError.textContent = err?.message || 'Não foi possível aplicar este cupom';
      appliedDiscount = null;
      localStorage.removeItem('cart-discount');
      setCouponButtonState('apply');
      updatePricingUI();
    }
  }

  function removeCoupon() {
    appliedDiscount = null;
    localStorage.removeItem('cart-discount');
    setCouponButtonState('apply');
    if (couponError) couponError.textContent = '';
    if (couponInput) couponInput.value = '';
    updatePricingUI();
  }

  async function restoreCoupon() {
    try {
      const raw = localStorage.getItem('cart-discount');
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (couponInput && saved?.coupon) couponInput.value = saved.coupon;
      await applyCoupon(saved?.coupon);
    } catch {}
  }

  async function init() {
    try {
      await window.Cart?.calculate?.();
      renderPackages();
      renderCheckoutFields();
      await restoreCoupon();
    } catch (err) {
      console.error('[Checkout] init error', err);
    }
  }

  // Listeners managed by initCartActionListeners(productsList)
  couponButton?.addEventListener('click', async () => {
    if (appliedDiscount) {
      removeCoupon();
      return;
    }
    await applyCoupon(couponInput?.value?.trim());
  });

  init();

  document.addEventListener('cart:updated', () => {
    renderPackages();
    renderCheckoutFields();
  });
})();

// Checkout: submit handler
(function initCheckoutSubmit() {
  if (!checkoutElement) return;

  const payButton = checkoutElement.querySelector('#pay-button');
  if (!payButton) return;

  function setLoading(state) {
    try {
      if (state) {
        payButton.setAttribute('disabled', 'true');
        payButton.setAttribute('aria-busy', 'true');
        payButton.classList.add('opacity-80');

        if (!payButton.dataset.originalHtml) {
          payButton.dataset.originalHtml = payButton.innerHTML;
        }

        payButton.innerHTML = `<div class="flex items-center justify-center gap-2">${Spinner({
          size: 6,
        })}</div>`;
      } else {
        payButton.removeAttribute('disabled');
        payButton.removeAttribute('aria-busy');
        payButton.classList.remove('opacity-80');

        if (payButton.dataset.originalHtml) {
          payButton.innerHTML = payButton.dataset.originalHtml;
        }
      }
    } catch {}
  }

  payButton.addEventListener('click', async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      // Verificar se os termos foram aceitos
      const termsCheckbox = checkoutElement.querySelector('#terms-checkbox');
      if (!termsCheckbox?.checked) {
        toast.error('Você deve aceitar os termos e condições para continuar.');
        return;
      }

      const gateway = Checkout?.getSelectedGateway?.();
      const name = checkoutElement.querySelector('input[name="client_name"]')?.value?.trim();
      const email = checkoutElement.querySelector('input[name="client_email"]')?.value?.trim();
      const discord = checkoutElement.querySelector('input[name="client_discord"]')?.value?.trim();
      const document = checkoutElement
        .querySelector('input[name="client_document"]')
        ?.value?.trim();
      let phone = checkoutElement.querySelector('input[name="client_phone"]')?.value?.trim();

      if (phone) {
        if (phone.charAt(0) !== '+') phone = '+55' + phone;
      }

      // Build cart payload from local cart
      const rawCart = Cart.get() || [];
      const parsedCart = rawCart.map((item) => ({
        package_id: parseInt(item.id),
        quantity: parseInt(item.quantity || 1, 10),
        fields: item.fields || {},
      }));

      // Restore saved coupon if any
      let coupon;
      try {
        const saved = JSON.parse(localStorage.getItem('cart-discount') || 'null');
        coupon = saved?.coupon;
      } catch {}

      const payload = {
        gateway,
        client_email: email,
        client_name: name,
        client_phone: phone,
        fields: collectCheckoutFields(),
        client_discord: discord,
        terms: termsCheckbox.checked,
      };

      if (document) payload.client_document = document;
      if (coupon) payload.coupon = coupon;
      if (parsedCart && parsedCart.length) payload.cart = parsedCart;

      const { data } = await CentralCart.checkout(payload);

      const { checkout_url, order_id, status } = data;

      const cartContents = Cart.getPackages().map((pkg) => ({
        id: pkg.id,
        name: pkg.name,
        quantity: pkg.quantity,
        price: pkg.pricing.price,
      }));

      CentralCart.track('initiate_checkout', {
        value: Cart.calculateTotal(),
        currency: store.currency,
        transaction_id: order_id,
        contents: cartContents,
      });

      Cart.clear();

      if (status === 'APPROVED') {
        location.href = `/order/${order_id}`;
      } else {
        if (gateway === 'PIX') {
          location.href = `/payment/${order_id}`;
        } else {
          location.href = checkout_url;
        }
      }
    } catch (err) {
      console.warn('[Checkout] submit error', err);
      const msg = err?.data?.errors[0]?.message || 'Não foi possível processar o seu pedido.';
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  });
})();