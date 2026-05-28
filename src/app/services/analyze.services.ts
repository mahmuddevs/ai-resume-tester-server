import { GoogleGenerativeAI, SchemaType } from "@google/generative-ai";
import type { Schema } from "@google/generative-ai";
import fs from "node:fs/promises";
import { PDFParse } from "pdf-parse";
import { Analysis } from "../models/analysis.js";
import type { Types } from "mongoose";
import { env } from "../config/env.js";

const ai = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "");

const responseSchema: Schema = {
  type: SchemaType.OBJECT,
  properties: {
    matchScore: {
      type: SchemaType.INTEGER,
      description: "Candidate's match score against the job description out of 100",
    },
    missingKeywords: {
      type: SchemaType.ARRAY,
      items: {
        type: SchemaType.STRING,
      },
      description: "Keywords or skills missing in the candidate's resume compared to the job description",
    },
    strengths: {
      type: SchemaType.ARRAY,
      items: {
        type: SchemaType.STRING,
      },
      description: "Strengths of the candidate relative to the job description",
    },
    weaknesses: {
      type: SchemaType.ARRAY,
      items: {
        type: SchemaType.STRING,
      },
      description: "Weaknesses of the candidate relative to the job description",
    },
    actionableImprovements: {
      type: SchemaType.ARRAY,
      items: {
        type: SchemaType.STRING,
      },
      description: "Actionable recommendations or improvements to make the resume a better fit",
    },
  },
  required: ["matchScore", "missingKeywords", "strengths", "weaknesses", "actionableImprovements"],
};

export const AnalyzeService = {
  // Parse raw text from PDF resume using in-memory buffer via PDFParse
  parsePdfText: async (filePath: string): Promise<string> => {
    let parser: PDFParse | null = null;
    try {
      const pdfBuffer = await fs.readFile(filePath);
      parser = new PDFParse({ data: pdfBuffer });
      const textResult = await parser.getText();
      return textResult.text;
    } finally {
      if (parser) {
        try {
          await parser.destroy();
        } catch { }
      }
    }
  },

  // Calls Gemini API with structured instructions and explicit schema constraints
  getGeminiAnalysis: async (jobDescription: string, resumeText: string) => {
    const systemInstruction =
      "You are an expert ATS (Applicant Tracking System) recruiter and resume analyst. " +
      "Your task is to analyze the candidate's resume plain text against the given Job Description. " +
      "Determine the fit, extract missing keywords, strengths, weaknesses, and recommend actionable improvements. " +
      "You must return a deterministic, clean JSON object matching the requested schema. " +
      "Do not wrap the JSON output in markdown formatting, code blocks (such as ```json), or write any other conversational text.";

    const model = ai.getGenerativeModel({
      model: env.geminiModel,
      systemInstruction,
    });

    const result = await model.generateContent({
      contents: [
        {
          role: "user",
          parts: [
            {
              text: `Job Description:\n${jobDescription}\n\nCandidate Resume Text:\n${resumeText}`,
            },
          ],
        },
      ],
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: responseSchema,
      },
    });

    const textResponse = result.response.text();
    if (!textResponse) {
      throw new Error("No response received from Gemini API.");
    }

    let sanitizedText = textResponse.trim();
    if (sanitizedText.startsWith("```")) {
      sanitizedText = sanitizedText.replace(/^```json\s*/i, "").replace(/```$/, "").trim();
    }

    return {
      parsedMetrics: JSON.parse(sanitizedText),
      rawAiResponse: textResponse,
    };
  },

  // Save finalized ATS analysis report permanently to MongoDB
  saveAnalysis: async (params: {
    userId: Types.ObjectId;
    jobDescription: string;
    resumeFileName: string;
    resumeFilePath: string;
    metrics: any;
    rawAiResponse: string;
  }) => {
    const newAnalysis = new Analysis(params);
    return await newAnalysis.save();
  },
};
