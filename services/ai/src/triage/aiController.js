import { reserveCall } from "./aiBudget.js";
import { issueAssessment } from "@nagar/runtime/triage/assessment.js";
import { requireInput } from "@nagar/runtime/utils/validation.js";
import { asyncHandler } from "@nagar/runtime/utils/apiError.js";
import { getReasonLabelByCategory } from "@nagar/contracts/taxonomy";

import { assessPhoto, buildHeuristicSuggestion, severityToScore } from "./analysis.js";
import { runGeminiTextAssessment } from "./gemini.js";

export const classifyComplaint = asyncHandler(async (req, res) => {
  const {
    title = "",
    description = "",
    category = "",
    imageData = "",
    imageMimeType = "image/jpeg",
    imageUrl = "",
  } = req.body || {};

  requireInput(
    typeof title === "string" &&
      title.length <= 160 &&
      typeof description === "string" &&
      description.length <= 4000,
    "Invalid report text",
  );
  const send = ({ suggestion }) => res.status(200).json(issueAssessment(req, suggestion));
  requireInput(!imageUrl, "Use inline image data instead of an external URL");
  requireInput(typeof imageData === "string", "Invalid image");
  const hasImage = Boolean(imageData);
  if (hasImage) {
    requireInput(
      imageData.length <= 4194304 && /^[A-Za-z0-9+/]+={0,2}$/.test(imageData),
      "Use a valid image up to 3 MiB",
    );
    const bytes = Buffer.from(imageData, "base64");
    const signature = new Map([
      ["image/jpeg", "ffd8ff"],
      ["image/png", "89504e470d0a1a0a"],
      ["image/webp", "52494646"],
    ]).get(imageMimeType);
    requireInput(
      signature &&
        bytes.toString("base64") === imageData &&
        bytes.subarray(0, 8).toString("hex").startsWith(signature) &&
        (imageMimeType !== "image/webp" || bytes.toString("ascii", 8, 12) === "WEBP"),
      "Invalid JPEG, PNG or WebP image",
    );
  }
  const heuristic = buildHeuristicSuggestion(title, description);

  if (
    req.body.allowAI !== true ||
    process.env.GEMINI_ENABLED !== "true" ||
    !process.env.GEMINI_API_KEY ||
    !(await reserveCall(req.user.id))
  )
    return send({ suggestion: heuristic });
  if (!hasImage) {
    try {
      const textAssessment = await runGeminiTextAssessment({ title, description });
      const textScore = severityToScore(textAssessment.severity);
      return send({
        suggestion: {
          category: textAssessment.category,
          reasonLabel: getReasonLabelByCategory(textAssessment.category),
          severity: textAssessment.severity,
          confidence: Number((textAssessment.confidence || 0.62).toFixed(2)),
          finalSeverityScore: textScore,
          textImageConsistency: null,
          manipulationRisk: null,
          evidenceQuality: null,
          reliabilityClass: "needs_review",
          imagePrimary: false,
          aiSource: "gemini-text",
          rationale: textAssessment.rationaleShort || "Gemini text assessment completed.",
        },
      });
    } catch (_error) {
      return send({ suggestion: heuristic });
    }
  }

  return send({
    suggestion: await assessPhoto({ title, description, category, imageData, imageMimeType }),
  });
});
