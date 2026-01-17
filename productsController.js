import { pool } from "../db.js";

export const createProduct = async (req, res) => {
  const { name, description, price, type, metadata } = req.body;

  if (!name || !price || !type) {
    return res.status(400).json({ message: "name, price, and type are required" });
  }

  try {
    const result = await pool.query(
      `INSERT INTO products (name, description, price, type, metadata)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [name, description || null, price, type, metadata || null]
    );

    res.status(201).json({ product: result.rows[0] });
  } catch (err) {
    console.error("Create product error:", err);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const listProducts = async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT * FROM products ORDER BY created_at DESC"
    );
    res.json({ products: result.rows });
  } catch (err) {
    console.error("List products error:", err);
    res.status(500).json({ message: "Internal server error" });
  }
};
