import { Router } from "express";
import authRoutes from "./auth/auth.route.js";
import analyzeRoutes from "./analyze/analyze.route.js";

const router = Router();

router.use("/auth", authRoutes)
router.use("/analyze", analyzeRoutes)

export default router;
