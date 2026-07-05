const CART_KEY = 'vizo_cart';
let productCache = [];

/* ---------- helpers ---------- */

function formatMAD(amount) {
    return `${Number(amount).toLocaleString('en-US')} MAD`;
}

function getCart() {
    try {
        return JSON.parse(localStorage.getItem(CART_KEY)) || [];
    } catch {
        return [];
    }
}

function saveCart(cart) {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
    updateCartCount();
}

function cartCount() {
    return getCart().reduce((sum, item) => sum + item.qty, 0);
}

function updateCartCount() {
    document.querySelectorAll('.cart-count').forEach(el => {
        el.textContent = cartCount();
    });
}

function showToast(message) {
    const toast = document.getElementById('toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => toast.classList.remove('show'), 2200);
}

async function fetchProducts() {
    if (productCache.length) return productCache;
    const res = await fetch('/api/products');
    productCache = await res.json();
    return productCache;
}

async function fetchPromotions() {
    const res = await fetch('/api/promotions');
    return res.json();
}

/* ---------- cart actions ---------- */

function addToCart(id) {
    const cart = getCart();
    const existing = cart.find(i => i.id === id);
    if (existing) {
        existing.qty += 1;
    } else {
        cart.push({ id, qty: 1 });
    }
    saveCart(cart);
    showToast('Added to cart');
}

function changeQty(id, delta) {
    const cart = getCart();
    const item = cart.find(i => i.id === id);
    if (!item) return;
    item.qty += delta;
    const next = item.qty <= 0 ? cart.filter(i => i.id !== id) : cart;
    saveCart(next);
    renderCartDrawer();
}

function removeFromCart(id) {
    saveCart(getCart().filter(i => i.id !== id));
    renderCartDrawer();
}

/* ---------- nav / drawer wiring ---------- */

function initNav() {
    const toggle = document.querySelector('.nav-toggle');
    const menu = document.querySelector('.nav-menu');
    if (toggle && menu) {
        toggle.addEventListener('click', () => menu.classList.toggle('open'));
    }

    const cartLink = document.querySelector('.cart-link');
    const overlay = document.getElementById('cartOverlay');
    const drawer = document.getElementById('cartDrawer');
    const closeBtn = document.querySelector('.cart-close');

    function openCart() {
        renderCartDrawer();
        overlay?.classList.add('open');
        drawer?.classList.add('open');
    }
    function closeCart() {
        overlay?.classList.remove('open');
        drawer?.classList.remove('open');
    }

    cartLink?.addEventListener('click', (e) => {
        e.preventDefault();
        openCart();
    });
    closeBtn?.addEventListener('click', closeCart);
    overlay?.addEventListener('click', closeCart);

    updateCartCount();
}

async function renderCartDrawer() {
    const itemsEl = document.getElementById('cartItems');
    const totalEl = document.getElementById('cartTotal');
    if (!itemsEl) return;

    const cart = getCart();
    if (cart.length === 0) {
        itemsEl.innerHTML = '<p class="cart-empty">Your cart is empty.</p>';
        if (totalEl) totalEl.textContent = formatMAD(0);
        return;
    }

    const products = await fetchProducts();
    let total = 0;

    itemsEl.innerHTML = cart.map(item => {
        const product = products.find(p => p.id === item.id);
        if (!product) return '';
        total += product.price_mad * item.qty;
        return `
            <div class="cart-item">
                <div class="cart-item-icon">🕶️</div>
                <div class="cart-item-info">
                    <h4>${product.name}</h4>
                    <span>${formatMAD(product.price_mad)} × ${item.qty}</span>
                    <div class="qty-controls">
                        <button onclick="changeQty(${item.id}, -1)">−</button>
                        <span>${item.qty}</span>
                        <button onclick="changeQty(${item.id}, 1)">+</button>
                        <button class="remove-item" onclick="removeFromCart(${item.id})">Remove</button>
                    </div>
                </div>
            </div>
        `;
    }).join('');

    if (totalEl) totalEl.textContent = formatMAD(total);
}

async function checkout() {
    const cart = getCart();
    if (cart.length === 0) {
        showToast('Your cart is empty');
        return;
    }

    const name = prompt('Full name for the order:');
    if (!name) return;
    const email = prompt('Email address:') || '';

    const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            items: cart,
            customer: { name, email }
        })
    });

    if (!res.ok) {
        showToast('Checkout failed, please try again');
        return;
    }

    const data = await res.json();
    saveCart([]);
    renderCartDrawer();
    showToast(`Order #${data.orderId} placed — ${formatMAD(data.total_mad)}`);
}

/* ---------- product card rendering ---------- */

function productCardHTML(p) {
    const badge = p.badge ? `<span class="product-badge">${p.badge}</span>` : '';
    const original = p.original_price_mad
        ? `<span class="price-original">${formatMAD(p.original_price_mad)}</span>`
        : '';
    return `
        <article class="product-card" data-category="${p.category}">
            <div class="product-media accent-${p.accent}">
                ${badge}
                <span>🕶️</span>
            </div>
            <div class="product-body">
                <span class="product-category">${p.category}</span>
                <h3>${p.name}</h3>
                <p class="product-desc">${p.description}</p>
                <div class="product-price-row">
                    <div><span class="price">${formatMAD(p.price_mad)}</span>${original}</div>
                    <button class="add-to-cart" onclick="addToCart(${p.id})">Add to Cart</button>
                </div>
            </div>
        </article>
    `;
}

document.addEventListener('DOMContentLoaded', initNav);
