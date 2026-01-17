import { pool } from "../db.js";
import { transporter } from "../config/mailer.js";

export const createOrder = async (req, res) => {
  const userId = req.userId;
  const { items } = req.body;
  // items: [{ productId, quantity }]

  if (!items || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ message: "Items are required" });
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // Fetch product prices and calculate total
    let total = 0;
    const detailedItems = [];

    for (const item of items) {
      const { productId, quantity } = item;
      const q = quantity || 1;

      const result = await client.query(
        "SELECT id, name, price FROM products WHERE id = $1",
        [productId]
      );

      if (result.rows.length === 0) {
        throw new Error("Product not found: " + productId);
      }

      const product = result.rows[0];
      const itemTotal = Number(product.price) * q;
      total += itemTotal;

      detailedItems.push({
        productId: product.id,
        name: product.name,
        price: product.price,
        quantity: q,
      });
    }

    // Create order
    const orderResult = await client.query(
      `INSERT INTO orders (user_id, total_amount)
       VALUES ($1, $2)
       RETURNING id, created_at`,
      [userId, total]
    );

    const order = orderResult.rows[0];

    // Insert order items
    for (const item of detailedItems) {
      await client.query(
        `INSERT INTO order_items (order_id, product_id, quantity, price)
         VALUES ($1, $2, $3, $4)`,
        [order.id, item.productId, item.quantity, item.price]
      );
    }

    // Get user email for sending confirmation
    const userResult = await client.query(
      "SELECT email FROM users WHERE id = $1",
      [userId]
    );
    const userEmail = userResult.rows[0]?.email;

    await client.query("COMMIT");

    // Send email (not part of transaction)
    if (userEmail) {
      await sendOrderEmail(userEmail, order, detailedItems, total);
    }

    res.status(201).json({
      message: "Order created successfully",
      orderId: order.id,
      total,
      items: detailedItems,
    });

  } catch (err) {
    await client.query("ROLLBACK");
    console.error("Create order error:", err);
    res.status(500).json({ message: "Failed to create order" });
  } finally {
    client.release();
  }
};

const sendOrderEmail = async (email, order, items, total) => {
  const itemsHtml = items
    .map(
      (i) =>
        `<li>${i.name} x ${i.quantity} — $${Number(i.price).toFixed(2)}</li>`
    )
    .join("");

  const html = `
    <h2>Thank you for your purchase!</h2>
    <p>Order ID: ${order.id}</p>
    <p>Date: ${order.created_at}</p>
    <ul>${itemsHtml}</ul>
    <p><strong>Total: $${total.toFixed(2)}</strong></p>
  `;

  await transporter.sendMail({
    from: `Aether UI <${process.env.EMAIL_USER}>`,
    to: email,
    subject: "Your Aether UI Order Confirmation",
    html,
  });
};

export const listUserOrders = async (req, res) => {
  const userId = req.userId;

  try {
    const ordersResult = await pool.query(
      "SELECT * FROM orders WHERE user_id = $1 ORDER BY created_at DESC",
      [userId]
    );

    res.json({ orders: ordersResult.rows });
  } catch (err) {
    console.error("List user orders error:", err);
    res.status(500).json({ message: "Internal server error" });
  }
};
