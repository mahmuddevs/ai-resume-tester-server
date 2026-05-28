import type { Request, Response } from "express";
import fs from "node:fs/promises";
import { response } from "../utils/apiResponse.js";
import { Analysis, type IAnalysis } from "../models/analysis.js";
import { AnalyzeService } from "../services/analyze.services.js";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { existsSync } from "node:fs";
import { runWorker } from "../utils/workerRunner.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Dynamically resolve worker file path supporting both TS (dev) and JS (compiled production)
let workerPath = path.resolve(__dirname, "./workers/analyze.worker.js");
if (!existsSync(workerPath)) {
  workerPath = path.resolve(__dirname, "./workers/analyze.worker.ts");
}

const analyzeResume = async (req: Request, res: Response) => {
  try {
    const { jobDescription } = req.body;



    let analysisResult;
    try {
      analysisResult = await runWorker<{
        parsedMetrics: IAnalysis["metrics"];
        rawAiResponse: string;
      }>(workerPath, { filePath: req.file!.path, jobDescription });
    } catch (err: unknown) {
      try {
        await fs.unlink(req.file!.path);
      } catch { }

      const workerErr = err as {
        message: string;
        statusCode?: number;
        isWarning?: boolean;
      };
      const statusCode = workerErr.statusCode || 500;
      const isWarning = workerErr.isWarning || false;

      if (isWarning) {
        return response.warning(res, {
          message: workerErr.message,
          statusCode,
        });
      } else {
        return response.error(res, {
          message: workerErr.message,
          statusCode,
        });
      }
    }

    const record = await AnalyzeService.saveAnalysis({
      userId: req.user!._id,
      jobDescription,
      resumeFileName: req.file!.originalname,
      resumeFilePath: req.file!.path,
      metrics: analysisResult.parsedMetrics,
      rawAiResponse: analysisResult.rawAiResponse,
    });

    return response.success(res, {
      message: "Resume analysis completed and saved successfully.",
      data: record,
      statusCode: 201,
    });

  } catch (err: unknown) {
    if (req.file) {
      try {
        await fs.unlink(req.file!.path);
      } catch { }
    }

    const message = err instanceof Error ? err.message : String(err);
    return response.error(res, {
      message: message || "An unexpected error occurred during resume analysis.",
      statusCode: 500,
    });
  }
};

const getAnalysisHistory = async (req: Request, res: Response) => {
  try {
    if (!req.user) {
      return response.error(res, {
        message: "Unauthorized access: user context missing.",
        statusCode: 401,
      });
    }

    const history = await Analysis.find({ userId: req.user._id })
      .sort({ createdAt: -1 });

    return response.success(res, {
      message: "Analysis history retrieved successfully.",
      data: history,
      statusCode: 200,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return response.error(res, {
      message: message || "Failed to retrieve analysis history.",
      statusCode: 500,
    });
  }
};

const getAnalysisById = async (req: Request, res: Response) => {
  try {
    if (!req.user) {
      return response.error(res, {
        message: "Unauthorized access: user context missing.",
        statusCode: 401,
      });
    }

    const { id } = req.params;
    const analysis = await Analysis.findOne({ _id: id, userId: req.user._id });

    if (!analysis) {
      return response.warning(res, {
        message: "Analysis report not found or unauthorized access.",
        statusCode: 404,
      });
    }

    return response.success(res, {
      message: "Analysis report retrieved successfully.",
      data: analysis,
      statusCode: 200,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return response.error(res, {
      message: message || "Failed to retrieve analysis report.",
      statusCode: 500,
    });
  }
};

export { analyzeResume, getAnalysisHistory, getAnalysisById };