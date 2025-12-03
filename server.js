// server.js
import "dotenv/config";
import express from "express";
import session from "express-session";
import bcrypt from "bcryptjs";
import PDFDocument from "pdfkit";
import dayjs from "dayjs";
import path from "path";
import { fileURLToPath } from "url";
import { q } from "./db.js";

const app = express();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// middlewares básicos
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(
  session({
    secret: process.env.SESSION_SECRET || "secret",
    resave: false,
    saveUninitialized: false,
  })
);

// servir tu front (index.html + app.js + Tailwind CDN)
app.use(express.static(path.join(__dirname, "public")));

// helper de auth
function requireAuth(req, res, next) {
  if (!req.session.user) {
    return res.status(401).json({ error: "No autenticado" });
  }
  next();
}

// ================= AUTH =================
app.get("/api/usuario", (req, res) => {
  if (!req.session.user) return res.status(401).json({ error: "No autenticado" });
  res.json({ user: req.session.user });
});

app.post("/api/register", async (req, res) => {
  const { nombre, email, password } = req.body;
  if (!nombre || !email || !password || password.length < 6) {
    return res.status(400).json({ error: "Datos inválidos" });
  }
  const hash = await bcrypt.hash(password, 10);
  try {
    const result = await q(
      "INSERT INTO users (nombre, email, password_hash) VALUES (?,?,?)",
      [nombre, email, hash]
    );
    req.session.user = { id: result.insertId, nombre, email };
    res.json({ ok: true, user: req.session.user });
  } catch (e) {
    return res.status(400).json({ error: "El correo ya está registrado" });
  }
});

app.post("/api/login", async (req, res) => {
  const { email, password } = req.body;
  const user = (await q("SELECT * FROM users WHERE email = ?", [email]))[0];
  if (!user) return res.status(400).json({ error: "Credenciales inválidas" });

  const ok = await bcrypt.compare(password, user.password_hash);
  if (!ok) return res.status(400).json({ error: "Credenciales inválidas" });

  req.session.user = { id: user.id, nombre: user.nombre, email: user.email };
  res.json({ ok: true, user: req.session.user });
});

app.post("/api/logout", (req, res) => {
  req.session.destroy(() => res.json({ ok: true }));
});

// ================= PRODUCTOS =================
app.get("/api/productos", async (req, res) => {
  const productos = await q("SELECT * FROM products ORDER BY id DESC");
  res.json(productos);
});

// ================= CHECKOUT =================
app.post("/api/checkout", requireAuth, async (req, res) => {
  const { items } = req.body; // [{id, cantidad}]
  if (!Array.isArray(items) || !items.length) {
    return res.status(400).json({ error: "Carrito vacío" });
  }

  const ids = items.map((i) => i.id);
  const placeholders = ids.map(() => "?").join(",");
  const productos = await q(
    `SELECT * FROM products WHERE id IN (${placeholders})`,
    ids
  );

  let total = 0;
  for (const item of items) {
    const p = productos.find((pr) => pr.id === item.id);
    if (!p || item.cantidad > p.stock) {
      return res.status(400).json({ error: "Stock insuficiente" });
    }
    total += Number(p.precio) * item.cantidad;
  }

  const result = await q(
    "INSERT INTO orders (user_id, total) VALUES (?, ?)",
    [req.session.user.id, total]
  );
  const orderId = result.insertId;

  for (const item of items) {
    const p = productos.find((pr) => pr.id === item.id);
    await q(
      "INSERT INTO order_items (order_id, product_id, qty, precio_unit) VALUES (?,?,?,?)",
      [orderId, p.id, item.cantidad, p.precio]
    );
    await q("UPDATE products SET stock = stock - ? WHERE id = ?", [
      item.cantidad,
      p.id,
    ]);
  }

  res.json({ ok: true, orderId });
});

// ================= TICKET PDF =================
app.get("/api/ticket/:id", requireAuth, async (req, res) => {
  const orderId = req.params.id;
  const order = (
    await q("SELECT * FROM orders WHERE id=? AND user_id=?", [
      orderId,
      req.session.user.id,
    ])
  )[0];

  if (!order) return res.status(404).send("No encontrado");

  const items = await q(
    "SELECT oi.*, p.nombre FROM order_items oi JOIN products p ON p.id=oi.product_id WHERE order_id=?",
    [orderId]
  );

  const doc = new PDFDocument({ margin: 40 });
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader(
    "Content-Disposition",
    `inline; filename=ticket-${orderId}.pdf`
  );

  doc.fontSize(18).text("BEAUTÈ · Ticket de compra", { align: "center" });
  doc.moveDown();
  doc.fontSize(12).text(`Pedido #${orderId}`);
  doc.text(`Fecha: ${dayjs(order.created_at).format("YYYY-MM-DD HH:mm")}`);
  doc.text(`Cliente: ${req.session.user.email}`);
  doc.moveDown().text("Detalle:");

  items.forEach((it) => {
    doc.text(
      `- ${it.nombre} x${it.qty}   $${Number(it.precio_unit).toFixed(2)} c/u`
    );
  });

  doc.moveDown();
  doc.fontSize(14).text(`Total: $${Number(order.total).toFixed(2)}`, {
    align: "right",
  });

  doc.end();
  doc.pipe(res);
});

// ================= INICIO =================
const PORT = process.env.PORT || 3000;
app.listen(PORT, () =>
  console.log(`Servidor BEAUTÈ en http://localhost:${PORT}`)
);
