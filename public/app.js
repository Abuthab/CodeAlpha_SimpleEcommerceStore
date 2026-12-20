let products = [];
let activeCategory = 'All';
let cart = JSON.parse(localStorage.getItem('cart') || '[]');
let user = JSON.parse(localStorage.getItem('user') || 'null');
let token = localStorage.getItem('token');
let authMode = 'login';

const categories = ['All', 'Electronics', 'Fashion', 'Home', 'Fitness'];
const formatPrice = (price) => `₹${price.toLocaleString('en-IN')}`;

function showToast(message) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.classList.remove('hidden');
  setTimeout(() => toast.classList.add('hidden'), 2600);
}

function updateAuthButton() {
  document.getElementById('authBtn').textContent = user ? `Hi, ${user.name.split(' ')[0]} (Logout)` : 'Login';
}

function renderCategories() {
  document.getElementById('categoryFilters').innerHTML = categories
    .map(
      (category) =>
        `<button class="filter-btn ${category === activeCategory ? 'active' : ''}" onclick="setCategory('${category}')">${category}</button>`
    )
    .join('');
}

async function loadProducts() {
  const search = document.getElementById('searchInput').value.trim();
  const params = new URLSearchParams({ search, category: activeCategory });
  const response = await fetch(`/api/products?${params}`);
  const data = await response.json();
  products = data.products;
  renderProducts();
}

function renderProducts() {
  const grid = document.getElementById('productGrid');
  document.getElementById('emptyMessage').classList.toggle('hidden', products.length > 0);
  grid.innerHTML = products
    .map(
      (product) => `
      <article class="product-card">
        <div class="product-emoji">${product.emoji}</div>
        <p class="category">${product.category}</p>
        <h3>${product.name}</h3>
        <p>${product.description}</p>
        <div class="meta"><span>⭐ ${product.rating}</span><span>${product.stock} in stock</span></div>
        <div class="meta"><span class="price">${formatPrice(product.price)}</span></div>
        <div class="card-actions">
          <button class="secondary-btn" onclick="showProduct(${product.id})">Details</button>
          <button class="primary-btn" onclick="addToCart(${product.id})">Add to Cart</button>
        </div>
      </article>`
    )
    .join('');
}

function setCategory(category) {
  activeCategory = category;
  renderCategories();
  loadProducts();
}

function showHome() {
  document.getElementById('homeView').classList.remove('hidden');
  document.getElementById('productView').classList.add('hidden');
  document.getElementById('ordersView').classList.add('hidden');
  loadProducts();
}

async function showProduct(id) {
  const response = await fetch(`/api/products/${id}`);
  const { product } = await response.json();

  document.getElementById('homeView').classList.add('hidden');
  document.getElementById('ordersView').classList.add('hidden');
  const view = document.getElementById('productView');
  view.classList.remove('hidden');
  view.innerHTML = `
    <button class="back-btn" onclick="showHome()">← Back to products</button>
    <div class="product-detail" style="margin-top:20px">
      <div class="product-emoji">${product.emoji}</div>
      <div>
        <p class="category">${product.category}</p>
        <h2>${product.name}</h2>
        <p>${product.description}</p>
        <p style="margin-top:16px">⭐ ${product.rating} rating · ${product.stock} items in stock</p>
        <div class="detail-price">${formatPrice(product.price)}</div>
        <button class="primary-btn" onclick="addToCart(${product.id})">Add to Cart</button>
      </div>
    </div>`;
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function saveCart() {
  localStorage.setItem('cart', JSON.stringify(cart));
  renderCart();
}

function addToCart(productId) {
  const existing = cart.find((item) => item.productId === productId);
  if (existing) existing.quantity += 1;
  else cart.push({ productId, quantity: 1 });
  saveCart();
  showToast('Added to cart');
}

function changeQuantity(productId, change) {
  const item = cart.find((entry) => entry.productId === productId);
  if (!item) return;
  item.quantity += change;
  if (item.quantity < 1) cart = cart.filter((entry) => entry.productId !== productId);
  saveCart();
}

function removeFromCart(productId) {
  cart = cart.filter((item) => item.productId !== productId);
  saveCart();
}

async function renderCart() {
  const count = cart.reduce((sum, item) => sum + item.quantity, 0);
  document.getElementById('cartCount').textContent = count;

  if (cart.length === 0) {
    document.getElementById('cartItems').innerHTML = '<p class="empty">Your cart is empty.</p>';
    document.getElementById('cartTotal').textContent = '₹0';
    return;
  }

  if (products.length === 0) await loadProducts();
  let total = 0;
  document.getElementById('cartItems').innerHTML = cart
    .map((item) => {
      const product = products.find((entry) => entry.id === item.productId);
      if (!product) return '';
      total += product.price * item.quantity;
      return `
        <div class="cart-item">
          <div class="cart-item-emoji">${product.emoji}</div>
          <div>
            <strong>${product.name}</strong>
            <p>${formatPrice(product.price)}</p>
            <div class="qty-controls">
              <button onclick="changeQuantity(${product.id}, -1)">−</button>
              <span>${item.quantity}</span>
              <button onclick="changeQuantity(${product.id}, 1)">+</button>
            </div>
          </div>
          <button class="remove-btn" onclick="removeFromCart(${product.id})">Remove</button>
        </div>`;
    })
    .join('');
  document.getElementById('cartTotal').textContent = formatPrice(total);
}

function toggleCart(open) {
  document.getElementById('cartDrawer').classList.toggle('open', open);
  document.getElementById('overlay').classList.toggle('hidden', !open);
  if (open) renderCart();
}

function closeAll() {
  toggleCart(false);
}

function openAuth() {
  if (user) {
    user = null;
    token = null;
    localStorage.removeItem('user');
    localStorage.removeItem('token');
    updateAuthButton();
    showToast('Logged out');
    return;
  }
  document.getElementById('authModal').classList.remove('hidden');
}

function closeAuth() {
  document.getElementById('authModal').classList.add('hidden');
}

function toggleAuthMode() {
  authMode = authMode === 'login' ? 'register' : 'login';
  const isRegister = authMode === 'register';
  document.getElementById('authTitle').textContent = isRegister ? 'Create Account' : 'Login';
  document.getElementById('authSubmit').textContent = isRegister ? 'Register' : 'Login';
  document.getElementById('nameInput').classList.toggle('hidden', !isRegister);
  document.getElementById('authSwitchText').textContent = isRegister ? 'Already have an account?' : 'New user?';
  document.getElementById('authSwitchBtn').textContent = isRegister ? 'Login' : 'Create account';
}

document.getElementById('authForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const payload = {
    name: document.getElementById('nameInput').value,
    email: document.getElementById('emailInput').value,
    password: document.getElementById('passwordInput').value,
  };

  const response = await fetch(`/api/auth/${authMode}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await response.json();

  if (!response.ok) return showToast(data.error || 'Something went wrong.');

  user = data.user;
  token = data.token;
  localStorage.setItem('user', JSON.stringify(user));
  localStorage.setItem('token', token);
  updateAuthButton();
  closeAuth();
  showToast(`Welcome, ${user.name}`);
});

async function checkout() {
  if (!token) {
    toggleCart(false);
    openAuth();
    showToast('Please login to place your order.');
    return;
  }

  const address = document.getElementById('addressInput').value.trim();
  const response = await fetch('/api/orders', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ items: cart, address }),
  });
  const data = await response.json();

  if (!response.ok) return showToast(data.error || 'Order failed.');

  cart = [];
  saveCart();
  toggleCart(false);
  showToast(`Order #${data.order.id} placed successfully!`);
  showOrders();
}

async function showOrders() {
  if (!token) {
    openAuth();
    showToast('Please login to see your orders.');
    return;
  }

  const response = await fetch('/api/orders', {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await response.json();
  if (!response.ok) return showToast(data.error || 'Could not load orders.');

  document.getElementById('homeView').classList.add('hidden');
  document.getElementById('productView').classList.add('hidden');
  document.getElementById('ordersView').classList.remove('hidden');

  document.getElementById('ordersList').innerHTML =
    data.orders.length === 0
      ? '<p class="empty">No orders yet.</p>'
      : data.orders
          .map(
            (order) => `
            <article class="order-card">
              <div class="order-head">
                <strong>Order #${order.id}</strong>
                <span class="status">${order.status}</span>
                <strong>${formatPrice(order.total)}</strong>
              </div>
              <ul>
                ${order.items.map((item) => `<li>${item.product_name} × ${item.quantity} — ${formatPrice(item.price * item.quantity)}</li>`).join('')}
              </ul>
              <p>Delivery address: ${order.address}</p>
            </article>`
          )
          .join('');
}

let searchTimer;
document.getElementById('searchInput').addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    showHome();
  }, 300);
});

renderCategories();
updateAuthButton();
loadProducts().then(renderCart);
