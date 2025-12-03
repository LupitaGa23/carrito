// =================== Estado global ===================

// Productos vienen ahora de la BD
let productos = [];
let carrito = [];
let mostrarCarrito = false;

let usuario = { nombre: "", email: "", logueado: false };
let mostrarLogin = false;

let busqueda = "";
let categoriaSeleccionada = "Todos";

let emailLogin = "";
let passwordLogin = "";
let nombreRegistro = "";
let esRegistro = false;

// =================== Helpers DOM ===================
const $ = (sel) => document.querySelector(sel);

const grid = $("#gridProductos");
const badgeCarrito = $("#badgeCarrito");
const tituloCategoria = $("#tituloCategoria");
const contadorProductos = $("#contadorProductos");
const navCatDesktop = $("#navCategoriasDesktop");
const navCatMobile = $("#navCategoriasMobile");
const cajaBusqueda = $("#cajaBusqueda");
const inputBusqueda = $("#inputBusqueda");
const bloqueUsuario = $("#bloqueUsuario");

const drawer = $("#drawerCarrito");
const listaCarrito = $("#listaCarrito");
const subtotal = $("#subtotal");

const modalLogin = $("#modalLogin");
const tituloModal = $("#tituloModal");
const grupoNombre = $("#grupoNombre");
const inputNombre = $("#inputNombre");
const inputEmail = $("#inputEmail");
const inputPass = $("#inputPass");

// puede no existir en tu HTML actual, así que lo hacemos opcional
const bloqueDemo = $("#bloqueDemo");

const categorias = [
  "Todos",
  "Best Sellers",
  "Labios",
  "Rostro",
  "Ojos",
  "Accesorios",
  "Skincare",
];

// =================== Utilidades de carrito ===================
const agregarAlCarrito = (producto) => {
  const itemExistente = carrito.find((item) => item.producto.id === producto.id);

  if (itemExistente) {
    if (itemExistente.cantidad < producto.stock) {
      itemExistente.cantidad += 1;
    } else {
      alert(`Stock máximo: ${producto.stock} unidades`);
    }
  } else {
    carrito.push({ producto, cantidad: 1 });
  }
  renderCarrito();
  renderProductos();
};

const incrementarCantidad = (productoId) => {
  const item = carrito.find((i) => i.producto.id === productoId);
  if (item && item.cantidad < item.producto.stock) {
    item.cantidad += 1;
  } else if (item) {
    alert(`Stock máximo: ${item.producto.stock} unidades`);
  }
  renderCarrito();
  renderProductos();
};

const disminuirCantidad = (productoId) => {
  const item = carrito.find((i) => i.producto.id === productoId);
  if (item && item.cantidad > 1) {
    item.cantidad -= 1;
  }
  renderCarrito();
  renderProductos();
};

const eliminarDelCarrito = (productoId) => {
  carrito = carrito.filter((item) => item.producto.id !== productoId);
  renderCarrito();
  renderProductos();
};

const calcularTotal = () =>
  carrito.reduce(
    (total, item) => total + item.producto.precio * item.cantidad,
    0
  );

const cantidadTotalItems = () =>
  carrito.reduce((total, item) => total + item.cantidad, 0);

// =================== Auth (API) ===================

const resetFormulario = () => {
  emailLogin = "";
  passwordLogin = "";
  nombreRegistro = "";
  esRegistro = false;
  if (inputEmail) inputEmail.value = "";
  if (inputPass) inputPass.value = "";
  if (inputNombre) inputNombre.value = "";
};

const cargarUsuario = async () => {
  try {
    const res = await fetch("/api/usuario");
    if (!res.ok) return; // 401 si no hay sesión
    const data = await res.json();
    usuario = {
      nombre: data.user.nombre,
      email: data.user.email,
      logueado: true,
    };
  } catch (e) {
    console.warn("No se pudo cargar usuario:", e);
  }
};

const handleLogin = async () => {
  try {
    if (esRegistro) {
      // Registro
      if (!nombreRegistro || !emailLogin || !passwordLogin) {
        alert("Por favor, completa todos los campos");
        return;
      }
      if (passwordLogin.length < 6) {
        alert("La contraseña debe tener al menos 6 caracteres");
        return;
      }

      const res = await fetch("/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre: nombreRegistro,
          email: emailLogin,
          password: passwordLogin,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "Error en el registro");
        return;
      }

      usuario = {
        nombre: data.user.nombre,
        email: data.user.email,
        logueado: true,
      };
      mostrarLogin = false;
      resetFormulario();
      render();
    } else {
      // Login
      if (!emailLogin || !passwordLogin) {
        alert("Por favor, completa todos los campos");
        return;
      }

      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: emailLogin,
          password: passwordLogin,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "Email o contraseña incorrectos");
        return;
      }

      usuario = {
        nombre: data.user.nombre,
        email: data.user.email,
        logueado: true,
      };
      mostrarLogin = false;
      resetFormulario();
      render();
    }
  } catch (e) {
    console.error(e);
    alert("Error de conexión con el servidor");
  }
};

const handleLogout = async () => {
  try {
    await fetch("/api/logout", { method: "POST" });
  } catch (e) {
    console.warn("Error cerrando sesión en servidor:", e);
  }
  usuario = { nombre: "", email: "", logueado: false };
  render();
};

// =================== Checkout (API) ===================

const handleCompra = async () => {
  if (!usuario.logueado) {
    alert("Por favor, inicia sesión para completar tu compra");
    mostrarLogin = true;
    renderLogin();
    return;
  }

  if (carrito.length === 0) {
    alert("Tu carrito está vacío");
    return;
  }

  try {
    const items = carrito.map((item) => ({
      id: item.producto.id,
      cantidad: item.cantidad,
    }));

    const res = await fetch("/api/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items }),
    });

    const data = await res.json();

    if (!res.ok) {
      alert(data.error || "Error al procesar la compra");
      return;
    }

    alert("¡Gracias por tu compra!");
    // Abrir ticket PDF
    window.open(`/api/ticket/${data.orderId}`, "_blank");

    carrito = [];
    mostrarCarrito = false;
    // actualizamos productos (por si bajó stock)
    await cargarProductos();
    render();
  } catch (e) {
    console.error(e);
    alert("Error de conexión con el servidor");
  }
};

// =================== Productos (API) ===================

const cargarProductos = async () => {
  try {
    const res = await fetch("/api/productos");
    if (!res.ok) throw new Error("No se pudieron cargar productos");
    productos = await res.json();
  } catch (e) {
    console.error(e);
    alert("Error cargando productos");
    productos = [];
  }
};

const productosFiltrados = () => {
  const b = busqueda.toLowerCase();
  return productos.filter((p) => {
    const matchBusqueda =
      p.nombre.toLowerCase().includes(b) ||
      p.marca.toLowerCase().includes(b);
    const matchCategoria =
      categoriaSeleccionada === "Todos" ||
      categoriaSeleccionada === "Best Sellers" ||
      p.categoria === categoriaSeleccionada;
    return matchBusqueda && matchCategoria;
  });
};

const obtenerStockRestante = (productoId) => {
  const itemCarrito = carrito.find((i) => i.producto.id === productoId);
  const producto = productos.find((p) => p.id === productoId);
  return producto
    ? producto.stock - ((itemCarrito?.cantidad) || 0)
    : 0;
};

// =================== Renderizado ===================

function renderCategorias() {
  const tmplBtn = (cat, mobile = false) => {
    const activo = categoriaSeleccionada === cat;
    const base = mobile
      ? `text-xs tracking-wide uppercase whitespace-nowrap px-4 py-2 transition ${
          activo
            ? "bg-gray-900 text-white"
            : "bg-white text-gray-600 hover:bg-gray-200"
        }`
      : `text-sm tracking-wide uppercase transition ${
          activo
            ? "text-gray-900 font-medium border-b-2 border-gray-900 pb-1"
            : "text-gray-600 hover:text-gray-900"
        }`;
    return `<button data-cat="${cat}" class="${base}">${cat}</button>`;
  };

  navCatDesktop.innerHTML = categorias.map((c) => tmplBtn(c, false)).join("");
  navCatMobile.innerHTML = categorias.map((c) => tmplBtn(c, true)).join("");

  [...navCatDesktop.querySelectorAll("button"), ...navCatMobile.querySelectorAll("button")].forEach(
    (btn) =>
      btn.addEventListener("click", (e) => {
        const cat = e.currentTarget.dataset.cat;
        categoriaSeleccionada = cat;
        renderProductos();
      })
  );
}

function renderUsuario() {
  if (usuario.logueado) {
    bloqueUsuario.innerHTML = `
      <div class="relative">
        <button id="btnUsuario" class="flex items-center space-x-2 text-gray-700 hover:text-gray-900">
          <span class="inline-block w-5 h-5">👤</span>
          <span class="text-sm">${usuario.nombre}</span>
        </button>
        <div id="menuUsuario" class="hidden absolute right-0 top-full mt-2 bg-white border border-gray-200 shadow-lg py-2 w-48">
          <button id="btnLogout" class="w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-50">Cerrar Sesión</button>
        </div>
      </div>`;

    const btnUsuario = $("#btnUsuario");
    const menu = $("#menuUsuario");

    btnUsuario.addEventListener("mouseenter", () => menu.classList.remove("hidden"));
    btnUsuario.addEventListener("mouseleave", () => menu.classList.add("hidden"));
    menu.addEventListener("mouseenter", () => menu.classList.remove("hidden"));
    menu.addEventListener("mouseleave", () => menu.classList.add("hidden"));

    $("#btnLogout").addEventListener("click", handleLogout);
  } else {
    bloqueUsuario.innerHTML = `
      <button id="btnLogin" class="text-sm text-gray-700 hover:text-gray-900 uppercase tracking-wide">
        Cuenta
      </button>`;
    $("#btnLogin").addEventListener("click", () => {
      mostrarLogin = true;
      renderLogin();
    });
  }
}

function renderProductos() {
  const lista = productosFiltrados();
  tituloCategoria.textContent = categoriaSeleccionada;
  contadorProductos.textContent = `${lista.length} productos`;

  grid.innerHTML = lista
    .map((p) => {
      const stockRestante = obtenerStockRestante(p.id);
      const enCarrito = carrito.find((i) => i.producto.id === p.id);

      return `
      <div class="group">
        <div class="relative aspect-square mb-4 overflow-hidden bg-gray-50">
          <img src="${p.imagen}" alt="${p.nombre}" class="w-full h-full object-cover"/>
          <div class="absolute top-3 right-3 bg-white px-2 py-1 text-xs">Stock: ${p.stock}</div>
          ${
            stockRestante < 5 && stockRestante > 0
              ? `<div class="absolute top-3 left-3 bg-red-600 text-white px-2 py-1 text-xs">Últimas ${stockRestante}</div>`
              : ""
          }
          <button data-add="${p.id}" ${
        stockRestante === 0 ? "disabled" : ""
      }
            class="absolute bottom-0 left-0 right-0 py-3 text-sm uppercase tracking-wide transition
                   ${
                     stockRestante === 0
                       ? "bg-gray-300 text-gray-500"
                       : "bg-white text-gray-900"
                   }">
            ${stockRestante === 0 ? "Agotado" : "Agregar al carrito"}
          </button>
        </div>
        <div class="space-y-1">
          <p class="text-xs text-gray-500 uppercase tracking-wider">${p.marca}</p>
          <h3 class="text-sm text-gray-900">${p.nombre}</h3>
          <p class="text-xs text-gray-500">${p.descripcion || ""}</p>
          <p class="text-sm font-medium text-gray-900 pt-1">$${p.precio} MXN</p>
          ${
            enCarrito
              ? `<p class="text-xs text-gray-600 pt-1">${enCarrito.cantidad} en carrito</p>`
              : ""
          }
        </div>
      </div>`;
    })
    .join("");

  grid.querySelectorAll("button[data-add]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = Number(btn.dataset.add);
      const prod = productos.find((p) => p.id === id);
      if (prod) agregarAlCarrito(prod);
    });
  });
}

function renderCarrito() {
  const cant = cantidadTotalItems();
  if (cant > 0) {
    badgeCarrito.classList.remove("hidden");
    badgeCarrito.textContent = String(cant);
  } else {
    badgeCarrito.classList.add("hidden");
  }

  if (!mostrarCarrito) {
    drawer.classList.add("hidden");
    return;
  }
  drawer.classList.remove("hidden");

  if (carrito.length === 0) {
    listaCarrito.innerHTML = `
      <div class="flex-1 flex items-center justify-center p-8 text-center">
        <div>
          <div class="text-6xl mb-4 text-gray-300">🛒</div>
          <p class="text-gray-500">Tu carrito está vacío</p>
        </div>
      </div>`;
  } else {
    listaCarrito.innerHTML = carrito
      .map(
        (item) => `
      <div class="flex space-x-4 pb-6 border-b border-gray-200">
        <img src="${item.producto.imagen}" alt="${
          item.producto.nombre
        }" class="w-24 h-24 object-cover bg-gray-50"/>
        <div class="flex-1">
          <h3 class="text-sm font-medium text-gray-900">${item.producto.nombre}</h3>
          <p class="text-xs text-gray-500 mt-1">${item.producto.marca}</p>
          <p class="text-sm text-gray-900 mt-2">$${item.producto.precio}</p>
          <div class="flex items-center justify-between mt-3">
            <div class="flex items-center border border-gray-300">
              <button data-dec="${
                item.producto.id
              }" class="p-2 hover:bg-gray-50">−</button>
              <span class="px-4 text-sm">${item.cantidad}</span>
              <button data-inc="${
                item.producto.id
              }" class="p-2 hover:bg-gray-50">+</button>
            </div>
            <button data-del="${
              item.producto.id
            }" class="text-gray-400 hover:text-red-600">🗑️</button>
          </div>
        </div>
      </div>`
      )
      .join("");
  }

  subtotal.textContent = `$${calcularTotal().toFixed(2)} MXN`;

  listaCarrito.querySelectorAll("button[data-inc]").forEach((b) => {
    b.addEventListener("click", () =>
      incrementarCantidad(Number(b.dataset.inc))
    );
  });
  listaCarrito.querySelectorAll("button[data-dec]").forEach((b) => {
    b.addEventListener("click", () =>
      disminuirCantidad(Number(b.dataset.dec))
    );
  });
  listaCarrito.querySelectorAll("button[data-del]").forEach((b) => {
    b.addEventListener("click", () =>
      eliminarDelCarrito(Number(b.dataset.del))
    );
  });
}

function renderLogin() {
  if (!mostrarLogin) {
    modalLogin.classList.add("hidden");
    return;
  }
  modalLogin.classList.remove("hidden");

  tituloModal.textContent = esRegistro ? "REGISTRO" : "INICIAR SESIÓN";
  grupoNombre.classList.toggle("hidden", !esRegistro);
  if (bloqueDemo) {
    bloqueDemo.classList.toggle("hidden", esRegistro);
  }
}

function render() {
  renderCategorias();
  renderUsuario();
  renderProductos();
  renderCarrito();
  renderLogin();
}

// =================== Eventos globales ===================

$("#btnBuscar").addEventListener("click", () => {
  cajaBusqueda.classList.toggle("hidden");
  if (!cajaBusqueda.classList.contains("hidden")) inputBusqueda.focus();
});

inputBusqueda.addEventListener("input", (e) => {
  busqueda = e.target.value;
  renderProductos();
});

$("#btnCarrito").addEventListener("click", () => {
  mostrarCarrito = true;
  renderCarrito();
});

$("#btnCerrarCarrito").addEventListener("click", () => {
  mostrarCarrito = false;
  renderCarrito();
});

$("#btnComprar").addEventListener("click", handleCompra);

$("#btnCerrarLogin").addEventListener("click", () => {
  mostrarLogin = false;
  resetFormulario();
  renderLogin();
});

$("#btnToggleRegistro").addEventListener("click", () => {
  esRegistro = !esRegistro;
  renderLogin();
});

$("#btnAccionLogin").addEventListener("click", handleLogin);

inputEmail.addEventListener("input", (e) => (emailLogin = e.target.value));
inputPass.addEventListener("input", (e) => (passwordLogin = e.target.value));
inputNombre.addEventListener("input", (e) => (nombreRegistro = e.target.value));

// =================== Inicio ===================

(async function init() {
  await Promise.all([cargarUsuario(), cargarProductos()]);
  render();
})();
