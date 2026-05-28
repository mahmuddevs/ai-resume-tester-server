import { parentPort, workerData } from "worker_threads";
import { AnalyzeService } from "../../services/analyze.services.js";

if (!parentPort) {
  process.exit(1);
}

interface WorkerInput {
  filePath: string;
  jobDescription: string;
}

const getErrorMessage = (err: unknown): string => {
  if (err instanceof Error) return err.message;
  return String(err);
};

async function runWorkerPipeline() {
  try {
    const { filePath, jobDescription } = workerData as WorkerInput;

    if (!filePath || !jobDescription) {
      parentPort!.postMessage({
        error: {
          message: "Missing required worker inputs: filePath or jobDescription.",
          statusCode: 400,
        },
      });
      return;
    }

    let resumeText = "";
    try {
      resumeText = await AnalyzeService.parsePdfText(filePath);
    } catch (pdfErr: unknown) {
      parentPort!.postMessage({
        error: {
          message: `Failed to parse PDF resume: ${getErrorMessage(pdfErr)}`,
          statusCode: 400,
        },
      });
      return;
    }

    if (!resumeText || resumeText.trim() === "") {
      parentPort!.postMessage({
        error: {
          message: "Could not extract readable text from the uploaded PDF resume.",
          statusCode: 400,
          isWarning: true,
        },
      });
      return;
    }

    let analysisResult;
    try {
      analysisResult = await AnalyzeService.getGeminiAnalysis(jobDescription, resumeText);
    } catch (aiErr: unknown) {
      parentPort!.postMessage({
        error: {
          message: `Failed to analyze resume via AI: ${getErrorMessage(aiErr)}`,
          statusCode: 502,
        },
      });
      return;
    }

    parentPort!.postMessage({
      result: analysisResult,
    });
  } catch (err: unknown) {
    parentPort!.postMessage({
      error: {
        message: getErrorMessage(err) || "An unexpected error occurred during worker analysis.",
        statusCode: 500,
      },
    });
  }
}

runWorkerPipeline();