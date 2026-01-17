import express from "express";
import { createOrder, listUserOrders } from "../controllers/ordersController.js";
import { authMiddleware } from "../middleware/authMiddleware.js";

const router = express.Router();

router.post("/", authMiddleware, createOrder);
router.get("/", authMiddleware, listUserOrders);

export default router;
