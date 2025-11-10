// --- 1. Variables Globales y Estado Inicial ---
const API_URL = 'https://fakestoreapi.com/products';
const productGrid = document.getElementById('product-grid');
const cartCountElement = document.getElementById('cart-count');
const cartTotalElement = document.getElementById('cart-total');
const cartItemsContainer = document.getElementById('cart-items-container');
const btnCheckout = document.getElementById('btn-checkout');
const btnClearCart = document.getElementById('btn-clear-cart');
const paymentForm = document.getElementById('payment-form');

// Usamos el objeto global window.jspdf para acceder a jsPDF (cargado vía CDN)
const { jsPDF } = window.jspdf;

let products = []; // Almacenará todos los productos de la API
let cart = JSON.parse(localStorage.getItem('shopMasterCart')) || []; // Carrito persistente

// --- 2. Funciones de Ayuda (CRUD del Carrito) ---

/**
 * Guarda el estado actual del carrito en LocalStorage y actualiza la UI.
 */
function saveCart() {
    localStorage.setItem('shopMasterCart', JSON.stringify(cart));
    updateCartUI();
}

/**
 * Agrega un producto al carrito o incrementa su cantidad.
 * @param {number} productId - ID del producto.
 * @param {number} quantity - Cantidad a agregar.
 */
function addToCart(productId, quantity = 1) {
    const product = products.find(p => p.id === productId);
    if (!product) return;

    const existingItem = cart.find(item => item.id === productId);

    if (existingItem) {
        // Si ya existe, solo actualiza la cantidad
        existingItem.quantity += quantity;
    } else {
        // Si es nuevo, añade el objeto completo + cantidad
        cart.push({
            id: product.id,
            title: product.title,
            price: product.price,
            image: product.image,
            quantity: quantity,
        });
    }

    saveCart();
    // Opcional: Mensaje de confirmación (Alerta de Bootstrap)
    alert(`✅ ${quantity}x "${product.title}" agregado al carrito.`);
}

/**
 * Renderiza el contenido del carrito en el Offcanvas.
 */
function renderCart() {
    cartItemsContainer.innerHTML = '';
    let total = 0;

    if (cart.length === 0) {
        cartItemsContainer.innerHTML = '<p class="text-center text-muted mt-5">Tu carrito está vacío. ¡Añade productos! 🛍️</p>';
    } else {
        cart.forEach(item => {
            const itemTotal = item.price * item.quantity;
            total += itemTotal;

            const cartItemHTML = `
                <div class="d-flex align-items-center cart-item">
                    <img src="${item.image}" alt="${item.title}" style="width: 50px; height: 50px; object-fit: cover;" class="rounded me-3">
                    <div class="flex-grow-1">
                        <h6 class="mb-0">${item.title}</h6>
                        <small class="text-muted">$${item.price.toFixed(2)} c/u</small>
                    </div>
                    <div class="d-flex align-items-center">
                        <button class="btn btn-sm btn-outline-secondary btn-quantity me-1" data-action="decrement" data-id="${item.id}">-</button>
                        <span class="mx-2">${item.quantity}</span>
                        <button class="btn btn-sm btn-outline-secondary btn-quantity me-2" data-action="increment" data-id="${item.id}">+</button>
                        <button class="btn btn-sm btn-danger" data-action="remove" data-id="${item.id}">
                            <i class="fas fa-trash-alt"></i>
                        </button>
                    </div>
                </div>
            `;
            cartItemsContainer.innerHTML += cartItemHTML;
        });
    }

    cartTotalElement.textContent = `$${total.toFixed(2)}`;
    cartCountElement.textContent = cart.reduce((sum, item) => sum + item.quantity, 0);
    
    // Habilitar/Deshabilitar botón de pago
    btnCheckout.disabled = cart.length === 0;
}

/**
 * Controla las interacciones de los botones en el carrito.
 */
function handleCartActions(event) {
    const target = event.target.closest('button');
    if (!target) return;

    const action = target.getAttribute('data-action');
    const id = parseInt(target.getAttribute('data-id'));
    const itemIndex = cart.findIndex(item => item.id === id);

    if (itemIndex === -1) return;

    switch (action) {
        case 'increment':
            cart[itemIndex].quantity++;
            break;
        case 'decrement':
            if (cart[itemIndex].quantity > 1) {
                cart[itemIndex].quantity--;
            }
            break;
        case 'remove':
            cart.splice(itemIndex, 1); // Elimina el elemento
            break;
        default:
            return;
    }

    saveCart();
}

/**
 * Actualiza la interfaz del carrito y asocia los listeners.
 */
function updateCartUI() {
    renderCart();
    // (Re)asigna el listener cada vez que el carrito se actualiza para los botones dinámicos
    cartItemsContainer.removeEventListener('click', handleCartActions);
    cartItemsContainer.addEventListener('click', handleCartActions);
}

// --- 3. Carga de Productos y Renderizado ---

/**
 * Crea el HTML para una tarjeta de producto.
 * @param {object} product - Objeto producto.
 */
function createProductCard(product) {
    const cardHTML = `
        <div class="col">
            <div class="card product-card shadow-sm">
                <img src="${product.image}" class="card-img-top" alt="${product.title}">
                <div class="card-body">
                    <h5 class="card-title">${product.title}</h5>
                    <p class="card-text-description">${product.description.substring(0, 50)}...</p>
                </div>
                <div class="card-footer d-flex justify-content-between align-items-center">
                    <span class="h4 text-success">$${product.price.toFixed(2)}</span>
                    <button class="btn btn-primary btn-sm" data-bs-toggle="modal" data-bs-target="#productModal" data-product-id="${product.id}">
                        Ver más 🔍
                    </button>
                </div>
            </div>
        </div>
    `;
    productGrid.innerHTML += cardHTML;
}

/**
 * Obtiene los productos de la API y los renderiza.
 */
async function fetchProducts() {
    try {
        const response = await fetch(API_URL);
        if (!response.ok) {
            throw new Error('Error al cargar los productos de la API.');
        }
        products = await response.json();
        products.forEach(createProductCard);
    } catch (error) {
        console.error('Error:', error);
        productGrid.innerHTML = '<p class="alert alert-danger">No se pudieron cargar los productos. Intenta más tarde.</p>';
    }
}

// --- 4. Lógica del Modal de Producto ---

const productModal = document.getElementById('productModal');
productModal.addEventListener('show.bs.modal', function (event) {
    // Obtiene el ID del producto del botón "Ver más" que activó el modal
    const button = event.relatedTarget;
    const productId = parseInt(button.getAttribute('data-product-id'));
    const product = products.find(p => p.id === productId);

    if (product) {
        // Inyecta los detalles en el modal
        document.getElementById('modal-image').src = product.image;
        document.getElementById('modal-image').alt = product.title;
        document.getElementById('modal-title').textContent = product.title;
        document.getElementById('modal-category').textContent = product.category;
        document.getElementById('modal-price').textContent = `$${product.price.toFixed(2)}`;
        document.getElementById('modal-description').textContent = product.description;
        
        // Asigna el ID del producto al botón de "Agregar al carrito"
        const addToCartBtn = document.getElementById('modal-add-to-cart');
        addToCartBtn.setAttribute('data-product-id', productId);
        
        // Resetea la cantidad
        document.getElementById('modal-quantity').value = 1;
    }
});

// Listener para agregar al carrito desde el modal
document.getElementById('modal-add-to-cart').addEventListener('click', function (event) {
    const productId = parseInt(event.target.getAttribute('data-product-id'));
    const quantity = parseInt(document.getElementById('modal-quantity').value);

    if (productId && quantity > 0) {
        addToCart(productId, quantity);
        // Cierra el modal después de agregar
        const modalInstance = bootstrap.Modal.getInstance(productModal);
        modalInstance.hide();
    }
});

// --- 5. Lógica de Pago y Generación de PDF ---

/**
 * Genera el ticket de compra en formato PDF.
 * @param {object} userData - Datos del cliente.
 */
function generatePDFTicket(userData) {
    // Se usa un tamaño pequeño para simular un recibo térmico (58mm aprox)
    // 58mm es ~ 164 puntos. Usaremos un tamaño personalizado pequeño.
    const doc = new jsPDF({
        unit: 'mm',
        format: [58, 200] // Ancho de 58mm, Altura de 200mm (será autoajustable)
    });

    const lineHeight = 4;
    let y = 5;
    const margin = 2;

    doc.setFont('Courier', 'normal'); // Fuente monoespaciada para simular recibo
    doc.setFontSize(8);

    // Encabezado
    doc.text('==============================', margin, y);
    y += lineHeight;
    doc.setFontSize(10);
    doc.text('       🛒 ShopMaster 🛒       ', margin, y);
    y += lineHeight;
    doc.setFontSize(8);
    doc.text(`Fecha: ${new Date().toLocaleString()}`, margin, y);
    y += lineHeight;
    doc.text('------------------------------', margin, y);
    y += lineHeight;

    // Datos del Cliente
    doc.text('Cliente:', margin, y);
    y += lineHeight;
    doc.text(`> ${userData.name}`, margin + 2, y);
    y += lineHeight;
    doc.text('------------------------------', margin, y);
    y += lineHeight;

    // Productos (Formato: Cant x Producto @ Precio | Total)
    let totalAmount = 0;
    doc.text('PRODUCTOS:', margin, y);
    y += lineHeight;

    cart.forEach(item => {
        const itemTotal = item.price * item.quantity;
        totalAmount += itemTotal;

        // Línea 1: Nombre del producto
        doc.text(item.title.substring(0, 26) + '...', margin + 2, y);
        y += lineHeight;

        // Línea 2: Detalles (Cantidad, Precio unitario, Subtotal)
        const line2 = `${item.quantity} x $${item.price.toFixed(2)}`;
        const line3 = `$${itemTotal.toFixed(2)}`;
        // Ajuste manual de posición para simular la alineación derecha
        doc.text(line2, margin + 4, y);
        doc.text(line3, 58 - margin - doc.getStringUnitWidth(line3) * 0.2, y); // Posición derecha
        y += lineHeight;
    });

    // Pie de página
    doc.text('------------------------------', margin, y);
    y += lineHeight;
    doc.setFontSize(10);
    doc.text('TOTAL FINAL:', margin, y);
    // Calcular posición para alinear el total a la derecha
    const totalText = `$${totalAmount.toFixed(2)}`;
    doc.text(totalText, 58 - margin - doc.getStringUnitWidth(totalText) * 0.2, y);
    y += lineHeight;
    doc.setFontSize(8);
    doc.text('==============================', margin, y);
    y += lineHeight;
    doc.text(' GRACIAS POR SU COMPRA! ✅', margin, y);
    y += lineHeight;
    doc.text('==============================', margin, y);


    // Ajusta la altura del documento si es necesario
    if (y > 200) {
         doc.setProperties({
            'page-height': y + 5
        });
    }

    doc.save(`ticket-shopmaster-${Date.now()}.pdf`);
}

/**
 * Maneja el envío del formulario de pago.
 */
paymentForm.addEventListener('submit', function (event) {
    event.preventDefault();
    
    // Obtener datos del cliente
    const cardHolder = document.getElementById('card-holder').value;
    
    const userData = {
        name: cardHolder,
    };

    // 1. Generar el ticket PDF
    generatePDFTicket(userData);

    // 2. Simulación de transacción exitosa (y cierre de Modals)
    const paymentModalInstance = bootstrap.Modal.getInstance(document.getElementById('paymentModal'));
    paymentModalInstance.hide();
    
    const offcanvasInstance = bootstrap.Offcanvas.getInstance(document.getElementById('offcanvasCart'));
    if(offcanvasInstance) offcanvasInstance.hide();

    // 3. Limpiar carrito y resetear UI
    cart = [];
    saveCart();
    
    // 4. Mostrar alerta de éxito
    alert('✅ Pago realizado con éxito y ticket generado. ¡Gracias por tu compra!');
    paymentForm.reset();
});

// Listener para el botón "Vaciar Carrito"
btnClearCart.addEventListener('click', () => {
    if(confirm("¿Estás seguro de que quieres vaciar todo el carrito?")) {
        cart = [];
        saveCart();
    }
});


// --- 6. Inicialización del Proyecto ---
document.addEventListener('DOMContentLoaded', () => {
    fetchProducts(); // Carga productos al iniciar
    updateCartUI(); // Carga carrito de localStorage
});