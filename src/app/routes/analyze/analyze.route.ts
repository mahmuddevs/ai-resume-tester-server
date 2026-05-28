import { Router } from "express";
import verifyAuth from "../../middlewares/verify-auth.middleware.js";
import { upload } from "../../config/multer.js";
import { analyzeResume, getAnalysisById, getAnalysisHistory } from "../../controllers/analyze.controller.js";

import { validate } from "../../middlewares/validate.middleware.js";
import { AnalyzeResumeSchema } from "../../schemas/analyze.schema.js";

const analyzeRoutes = Router();

analyzeRoutes.post("/run", verifyAuth, upload.single("resume"), validate(AnalyzeResumeSchema), analyzeResume);

analyzeRoutes.get("/report/:id", verifyAuth, getAnalysisById);

analyzeRoutes.get("/history", verifyAuth, getAnalysisHistory);

export default analyzeRoutes;