import { z } from "zod";

export const AnalyzeResumeSchema = z.object({
  body: z.object({
    jobDescription: z
      .string({ message: "Job description is required and must be a valid string." })
      .trim()
      .min(10, "Job description must be at least 10 characters long."),
  }),
  file: z.object({
    mimetype: z.string({ message: "Resume PDF file is required." }),
    originalname: z.string({ message: "Resume PDF file is required." }),
  }, { message: "Resume PDF file is required." })
  .refine(
    (fileObj) => {
      const fileExtension = fileObj.originalname.split('.').pop()?.toLowerCase();
      const isPdfMime = [
        "application/pdf",
        "application/x-pdf",
        "application/acrobat",
        "applications/vnd.pdf",
        "text/pdf"
      ].includes(fileObj.mimetype);
      const isPdfExt = fileExtension === "pdf";
      return isPdfMime || isPdfExt;
    },
    {
      message: "Invalid file type. Only PDF documents are allowed.",
      path: ["mimetype"]
    }
  ),
});

export type AnalyzeResumeType = z.infer<typeof AnalyzeResumeSchema>;
