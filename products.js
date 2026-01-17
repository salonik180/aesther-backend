import express from "express";
import { createProduct, listProducts } from "../controllers/productsController.js";
// later you can protect createProduct with admin middleware

const router = express.Router();

router.get("/", listProducts);
router.post("/", createProduct);

export default router;
